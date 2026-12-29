using System.Collections.Concurrent;
using System.Net.Http.Json;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Domain.Enums;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Infrastucture.Services;

/// <summary>
/// Resilient multi-provider streaming LLM router and bounded tool-calling agent router
/// with circuit breaker and Gemini <-> Groq failover.
/// </summary>
public sealed class ResilientLlmRouter(
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration,
    ILogger<ResilientLlmRouter> logger) : ILlmStreamingRouter, ILlmToolAgentRouter
{
    private const string DefaultGeminiModel = "gemini-2.5-flash";
    private const string DefaultGroqModel = "openai/gpt-oss-20b";
    private static readonly TimeSpan CircuitBreakDuration = TimeSpan.FromSeconds(60);

    private readonly ConcurrentDictionary<RagProviderPreference, DateTimeOffset> _openCircuits = new();

    private static readonly JsonSerializerOptions CamelCaseJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private static readonly JsonSerializerOptions OmitNullJson = new()
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    public async Task<LlmStreamAttempt> OpenStreamAsync(
        LlmGenerationRequest request,
        RagPolicySetting policy,
        CancellationToken ct = default)
    {
        var candidates = BuildProviderOrder(policy);
        string? lastError = null;

        foreach (var provider in candidates)
        {
            if (IsCircuitOpen(provider))
            {
                lastError = $"{provider} circuit breaker is open.";
                continue;
            }

            var attempt = provider switch
            {
                RagProviderPreference.Gemini => await TryOpenGeminiStreamAsync(request, ct),
                RagProviderPreference.Groq => await TryOpenGroqStreamAsync(request, ct),
                _ => new LlmStreamAttempt(false, provider.ToString(), EmptyAsync(), "Unsupported provider.")
            };

            if (attempt.Success)
                return attempt;

            lastError = attempt.ErrorMessage;
        }

        return new LlmStreamAttempt(false, "None", EmptyAsync(), lastError ?? "All LLM providers unavailable.");
    }

    public async Task<LlmToolPlanAttempt> RunToolRoundAsync(
        LlmToolPlanRequest request,
        RagPolicySetting policy,
        CancellationToken ct = default)
    {
        var candidates = BuildProviderOrder(policy);
        string? lastError = null;

        foreach (var provider in candidates)
        {
            if (IsCircuitOpen(provider))
            {
                lastError = $"{provider} circuit breaker is open.";
                continue;
            }

            var attempt = provider switch
            {
                RagProviderPreference.Gemini => await TryRunGeminiToolRoundAsync(request, ct),
                RagProviderPreference.Groq => await TryRunGroqToolRoundAsync(request, ct),
                _ => new LlmToolPlanAttempt(false, provider.ToString(), [], null, new LlmStreamUsage(), "Unsupported provider.")
            };

            if (attempt.Success)
                return attempt;

            lastError = attempt.ErrorMessage;
        }

        return new LlmToolPlanAttempt(false, "None", [], null, new LlmStreamUsage(), lastError ?? "All LLM providers unavailable for tool round.");
    }

    private async Task<LlmToolPlanAttempt> TryRunGeminiToolRoundAsync(LlmToolPlanRequest request, CancellationToken ct)
    {
        var apiKey = ResolveSetting("Gemini:ApiKey", "GEMINI_API_KEY");
        if (string.IsNullOrWhiteSpace(apiKey))
            return new LlmToolPlanAttempt(false, "Gemini", [], null, new LlmStreamUsage(), "Gemini API key not configured.");

        var model = ResolveSetting("Gemini:ChatModel", "GEMINI_CHAT_MODEL") ?? DefaultGeminiModel;
        var modelPath = model.StartsWith("models/", StringComparison.OrdinalIgnoreCase) ? model : $"models/{model}";
        var endpoint = $"https://generativelanguage.googleapis.com/v1beta/{modelPath}:generateContent";

        var contents = new List<object>
        {
            new
            {
                role = "user",
                parts = new object[] { new { text = request.UserPrompt } }
            }
        };

        foreach (var turn in request.PriorToolTurns)
        {
            var modelParts = turn.ModelToolCalls.Select(tc => new GeminiFunctionCallPart(
                new GeminiFunctionCallPayload(tc.Name, ParseJsonObject(tc.ArgumentsJson)),
                tc.ThoughtSignature)).ToList();

            contents.Add(new { role = "model", parts = modelParts });

            var userParts = turn.ToolResults.Select(tr => new
            {
                functionResponse = new
                {
                    name = tr.Name,
                    response = ParseJsonObject(tr.ResultJson)
                }
            }).ToList();

            contents.Add(new { role = "user", parts = userParts });
        }

        var body = new
        {
            system_instruction = new
            {
                parts = new[] { new { text = request.SystemPrompt } }
            },
            contents,
            tools = new[]
            {
                new
                {
                    functionDeclarations = request.Tools.Select(t => new
                    {
                        name = t.Name,
                        description = t.Description,
                        parameters = t.ParametersJsonSchema
                    }).ToList()
                }
            },
            generationConfig = new
            {
                maxOutputTokens = ComputeEffectiveMaxTokens(request.MaxOutputTokens),
                temperature = 0.35
            }
        };

        var client = httpClientFactory.CreateClient("GeminiChat");
        using var httpReq = new HttpRequestMessage(HttpMethod.Post, endpoint);
        httpReq.Headers.TryAddWithoutValidation("x-goog-api-key", apiKey);
        httpReq.Content = JsonContent.Create(body, options: OmitNullJson);

        try
        {
            using var response = await client.SendAsync(httpReq, ct);
            var rawBody = await response.Content.ReadAsStringAsync(ct);

            if (!response.IsSuccessStatusCode)
            {
                var statusCode = (int)response.StatusCode;
                if (statusCode == 429 || statusCode >= 500)
                {
                    TripCircuit(RagProviderPreference.Gemini);
                }
                logger.LogWarning("Gemini tool round failed with HTTP {Status}: {Body}", statusCode, Truncate(rawBody, 220));
                return new LlmToolPlanAttempt(false, "Gemini", [], null, new LlmStreamUsage(), $"Gemini returned HTTP {statusCode}.");
            }

            var parsed = TryDeserialize<GeminiToolResponse>(rawBody);
            var usage = new LlmStreamUsage();
            if (parsed?.UsageMetadata is { } gemUsage)
            {
                if (gemUsage.PromptTokenCount is > 0)
                    usage.InputTokens = gemUsage.PromptTokenCount.Value;
                var outTokens = (gemUsage.CandidatesTokenCount ?? 0) + (gemUsage.ThoughtsTokenCount ?? 0);
                if (outTokens > 0)
                    usage.OutputTokens = outTokens;
            }

            var parts = parsed?.Candidates?.FirstOrDefault()?.Content?.Parts ?? [];
            var calls = new List<AgentToolCall>();
            var textSegments = new List<string>();

            var callIndex = 0;
            foreach (var part in parts)
            {
                if (part.Thought == true)
                    continue;

                if (part.FunctionCall is { Name.Length: > 0 } fc)
                {
                    callIndex++;
                    var argsJson = fc.Args.HasValue && fc.Args.Value.ValueKind != JsonValueKind.Undefined
                        ? fc.Args.Value.GetRawText()
                        : "{}";
                    calls.Add(new AgentToolCall(
                        $"gemini_call_{callIndex}",
                        fc.Name,
                        argsJson,
                        part.ThoughtSignature));
                }
                else if (!string.IsNullOrWhiteSpace(part.Text))
                {
                    textSegments.Add(part.Text);
                }
            }

            var directText = textSegments.Count > 0 ? string.Join(string.Empty, textSegments) : null;
            return new LlmToolPlanAttempt(true, "Gemini", calls, directText, usage);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            TripCircuit(RagProviderPreference.Gemini);
            logger.LogWarning(ex, "Gemini tool round connection error; tripping circuit.");
            return new LlmToolPlanAttempt(false, "Gemini", [], null, new LlmStreamUsage(), ex.Message);
        }
    }

    private async Task<LlmToolPlanAttempt> TryRunGroqToolRoundAsync(LlmToolPlanRequest request, CancellationToken ct)
    {
        var apiKey = ResolveSetting("Groq:ApiKey", "GROQ_API_KEY");
        if (string.IsNullOrWhiteSpace(apiKey))
            return new LlmToolPlanAttempt(false, "Groq", [], null, new LlmStreamUsage(), "Groq API key not configured.");

        var model = ResolveSetting("Groq:ChatModel", "GROQ_CHAT_MODEL") ?? DefaultGroqModel;
        const string endpoint = "https://api.groq.com/openai/v1/chat/completions";

        var messages = new List<object>
        {
            new { role = "system", content = request.SystemPrompt },
            new { role = "user", content = request.UserPrompt }
        };

        foreach (var turn in request.PriorToolTurns)
        {
            messages.Add(new
            {
                role = "assistant",
                content = (string?)null,
                tool_calls = turn.ModelToolCalls.Select(tc => new
                {
                    id = tc.CallId,
                    type = "function",
                    function = new
                    {
                        name = tc.Name,
                        arguments = string.IsNullOrWhiteSpace(tc.ArgumentsJson) ? "{}" : tc.ArgumentsJson
                    }
                }).ToList()
            });

            foreach (var tr in turn.ToolResults)
            {
                messages.Add(new
                {
                    role = "tool",
                    tool_call_id = tr.CallId,
                    name = tr.Name,
                    content = tr.ResultJson
                });
            }
        }

        var toolSpecs = request.Tools.Select(t => new
        {
            type = "function",
            function = new
            {
                name = t.Name,
                description = t.Description,
                parameters = t.ParametersJsonSchema
            }
        }).ToList();

        var effectiveMaxTokens = ComputeEffectiveMaxTokens(request.MaxOutputTokens);
        object body = model.Contains("gpt-oss", StringComparison.OrdinalIgnoreCase)
            ? new
            {
                model,
                stream = false,
                max_completion_tokens = effectiveMaxTokens,
                reasoning_effort = "low",
                temperature = 0.35,
                messages,
                tools = toolSpecs,
                tool_choice = "auto"
            }
            : new
            {
                model,
                stream = false,
                max_completion_tokens = effectiveMaxTokens,
                temperature = 0.35,
                messages,
                tools = toolSpecs,
                tool_choice = "auto"
            };

        var client = httpClientFactory.CreateClient("GroqChat");
        using var httpReq = new HttpRequestMessage(HttpMethod.Post, endpoint);
        httpReq.Headers.TryAddWithoutValidation("Authorization", $"Bearer {apiKey}");
        httpReq.Content = JsonContent.Create(body, options: OmitNullJson);

        try
        {
            using var response = await client.SendAsync(httpReq, ct);
            var rawBody = await response.Content.ReadAsStringAsync(ct);

            if (!response.IsSuccessStatusCode)
            {
                var statusCode = (int)response.StatusCode;
                if (statusCode == 429 || statusCode >= 500)
                {
                    TripCircuit(RagProviderPreference.Groq);
                }
                logger.LogWarning("Groq tool round failed with HTTP {Status}: {Body}", statusCode, Truncate(rawBody, 220));
                return new LlmToolPlanAttempt(false, "Groq", [], null, new LlmStreamUsage(), $"Groq returned HTTP {statusCode}.");
            }

            var parsed = TryDeserialize<GroqToolResponse>(rawBody);
            var usage = new LlmStreamUsage();
            if (parsed?.Usage is { } grUsage)
            {
                if (grUsage.PromptTokens is > 0)
                    usage.InputTokens = grUsage.PromptTokens.Value;
                if (grUsage.CompletionTokens is > 0)
                    usage.OutputTokens = grUsage.CompletionTokens.Value;
            }

            var message = parsed?.Choices?.FirstOrDefault()?.Message;
            var calls = (message?.ToolCalls ?? [])
                .Where(tc => !string.IsNullOrWhiteSpace(tc.Function?.Name))
                .Select((tc, idx) => new AgentToolCall(
                    string.IsNullOrWhiteSpace(tc.Id) ? $"groq_call_{idx + 1}" : tc.Id,
                    tc.Function!.Name!,
                    string.IsNullOrWhiteSpace(tc.Function.Arguments) ? "{}" : tc.Function.Arguments!))
                .ToList();

            var directText = string.IsNullOrWhiteSpace(message?.Content) ? null : message!.Content;
            return new LlmToolPlanAttempt(true, "Groq", calls, directText, usage);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            TripCircuit(RagProviderPreference.Groq);
            logger.LogWarning(ex, "Groq tool round connection error; tripping circuit.");
            return new LlmToolPlanAttempt(false, "Groq", [], null, new LlmStreamUsage(), ex.Message);
        }
    }

    private static JsonElement ParseJsonObject(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(json) ? "{}" : json);
            if (doc.RootElement.ValueKind == JsonValueKind.Object)
                return doc.RootElement.Clone();
        }
        catch
        {
            // Fall through to empty JSON object
        }

        using var fallback = JsonDocument.Parse("{}");
        return fallback.RootElement.Clone();
    }

    private List<RagProviderPreference> BuildProviderOrder(RagPolicySetting policy)
    {
        var primary = policy.PrimaryProvider;
        var list = new List<RagProviderPreference> { primary };
        if (policy.EnableFallback)
        {
            var secondary = primary == RagProviderPreference.Gemini
                ? RagProviderPreference.Groq
                : RagProviderPreference.Gemini;
            list.Add(secondary);
        }
        return list;
    }

    private bool IsCircuitOpen(RagProviderPreference provider)
    {
        if (!_openCircuits.TryGetValue(provider, out var until))
            return false;

        if (DateTimeOffset.UtcNow < until)
            return true;

        _openCircuits.TryRemove(provider, out _);
        return false;
    }

    private void TripCircuit(RagProviderPreference provider)
    {
        _openCircuits[provider] = DateTimeOffset.UtcNow.Add(CircuitBreakDuration);
    }

    private async Task<LlmStreamAttempt> TryOpenGeminiStreamAsync(LlmGenerationRequest request, CancellationToken ct)
    {
        var apiKey = ResolveSetting("Gemini:ApiKey", "GEMINI_API_KEY");
        if (string.IsNullOrWhiteSpace(apiKey))
            return new LlmStreamAttempt(false, "Gemini", EmptyAsync(), "Gemini API key not configured.");

        var model = ResolveSetting("Gemini:ChatModel", "GEMINI_CHAT_MODEL") ?? DefaultGeminiModel;
        var modelPath = model.StartsWith("models/", StringComparison.OrdinalIgnoreCase) ? model : $"models/{model}";
        var endpoint = $"https://generativelanguage.googleapis.com/v1beta/{modelPath}:streamGenerateContent?alt=sse";

        var effectiveMaxTokens = ComputeEffectiveMaxTokens(request.MaxOutputTokens);

        var body = new
        {
            system_instruction = new
            {
                parts = new[] { new { text = request.SystemPrompt } }
            },
            contents = new[]
            {
                new
                {
                    role = "user",
                    parts = new[] { new { text = request.UserPrompt } }
                }
            },
            generationConfig = new
            {
                maxOutputTokens = effectiveMaxTokens,
                temperature = 0.45
            }
        };

        var client = httpClientFactory.CreateClient("GeminiChat");
        var httpReq = new HttpRequestMessage(HttpMethod.Post, endpoint);
        httpReq.Headers.TryAddWithoutValidation("x-goog-api-key", apiKey);
        httpReq.Content = JsonContent.Create(body, options: CamelCaseJson);

        try
        {
            var response = await client.SendAsync(httpReq, HttpCompletionOption.ResponseHeadersRead, ct);
            if (!response.IsSuccessStatusCode)
            {
                var err = await response.Content.ReadAsStringAsync(ct);
                response.Dispose();
                httpReq.Dispose();
                TripCircuit(RagProviderPreference.Gemini);
                logger.LogWarning("Gemini stream failed with HTTP {Status}: {Body}", (int)response.StatusCode, Truncate(err, 200));
                return new LlmStreamAttempt(false, "Gemini", EmptyAsync(), $"Gemini returned HTTP {(int)response.StatusCode}.");
            }

            var usage = new LlmStreamUsage();
            return new LlmStreamAttempt(true, "Gemini", ReadGeminiSseTokensAsync(httpReq, response, usage, ct), null, usage);
        }
        catch (OperationCanceledException)
        {
            httpReq.Dispose();
            throw;
        }
        catch (Exception ex)
        {
            httpReq.Dispose();
            TripCircuit(RagProviderPreference.Gemini);
            logger.LogWarning(ex, "Gemini streaming connection error; tripping circuit.");
            return new LlmStreamAttempt(false, "Gemini", EmptyAsync(), ex.Message);
        }
    }

    private async Task<LlmStreamAttempt> TryOpenGroqStreamAsync(LlmGenerationRequest request, CancellationToken ct)
    {
        var apiKey = ResolveSetting("Groq:ApiKey", "GROQ_API_KEY");
        if (string.IsNullOrWhiteSpace(apiKey))
            return new LlmStreamAttempt(false, "Groq", EmptyAsync(), "Groq API key not configured.");

        var model = ResolveSetting("Groq:ChatModel", "GROQ_CHAT_MODEL") ?? DefaultGroqModel;
        const string endpoint = "https://api.groq.com/openai/v1/chat/completions";

        var effectiveMaxTokens = ComputeEffectiveMaxTokens(request.MaxOutputTokens);

        object body = model.Contains("gpt-oss", StringComparison.OrdinalIgnoreCase)
            ? new
            {
                model,
                stream = true,
                max_completion_tokens = effectiveMaxTokens,
                reasoning_effort = "low",
                temperature = 0.45,
                messages = new object[]
                {
                    new { role = "system", content = request.SystemPrompt },
                    new { role = "user", content = request.UserPrompt }
                }
            }
            : new
            {
                model,
                stream = true,
                max_completion_tokens = effectiveMaxTokens,
                temperature = 0.45,
                messages = new object[]
                {
                    new { role = "system", content = request.SystemPrompt },
                    new { role = "user", content = request.UserPrompt }
                }
            };

        var client = httpClientFactory.CreateClient("GroqChat");
        var httpReq = new HttpRequestMessage(HttpMethod.Post, endpoint);
        httpReq.Headers.TryAddWithoutValidation("Authorization", $"Bearer {apiKey}");
        httpReq.Content = JsonContent.Create(body, options: CamelCaseJson);

        try
        {
            var response = await client.SendAsync(httpReq, HttpCompletionOption.ResponseHeadersRead, ct);
            if (!response.IsSuccessStatusCode)
            {
                var err = await response.Content.ReadAsStringAsync(ct);
                response.Dispose();
                httpReq.Dispose();
                TripCircuit(RagProviderPreference.Groq);
                logger.LogWarning("Groq stream failed with HTTP {Status}: {Body}", (int)response.StatusCode, Truncate(err, 200));
                return new LlmStreamAttempt(false, "Groq", EmptyAsync(), $"Groq returned HTTP {(int)response.StatusCode}.");
            }

            var usage = new LlmStreamUsage();
            return new LlmStreamAttempt(true, "Groq", ReadGroqSseTokensAsync(httpReq, response, usage, ct), null, usage);
        }
        catch (OperationCanceledException)
        {
            httpReq.Dispose();
            throw;
        }
        catch (Exception ex)
        {
            httpReq.Dispose();
            TripCircuit(RagProviderPreference.Groq);
            logger.LogWarning(ex, "Groq streaming connection error; tripping circuit.");
            return new LlmStreamAttempt(false, "Groq", EmptyAsync(), ex.Message);
        }
    }

    private static async IAsyncEnumerable<string> ReadGeminiSseTokensAsync(
        HttpRequestMessage req,
        HttpResponseMessage resp,
        LlmStreamUsage usage,
        [EnumeratorCancellation] CancellationToken ct)
    {
        using (req)
        using (resp)
        await using (var stream = await resp.Content.ReadAsStreamAsync(ct))
        using (var reader = new StreamReader(stream))
        {
            string? line;
            while ((line = await reader.ReadLineAsync(ct)) is not null)
            {
                if (!line.StartsWith("data:", StringComparison.Ordinal))
                    continue;

                var payload = line["data:".Length..].Trim();
                if (string.IsNullOrEmpty(payload) || payload == "[DONE]")
                    continue;

                var parsed = TryDeserialize<GeminiSseChunk>(payload);
                if (parsed?.UsageMetadata is { } gemUsage)
                {
                    if (gemUsage.PromptTokenCount is > 0)
                        usage.InputTokens = gemUsage.PromptTokenCount.Value;
                    var outTokens = (gemUsage.CandidatesTokenCount ?? 0) + (gemUsage.ThoughtsTokenCount ?? 0);
                    if (outTokens > 0)
                        usage.OutputTokens = outTokens;
                }

                var parts = parsed?.Candidates?.FirstOrDefault()?.Content?.Parts;
                if (parts is null)
                    continue;

                foreach (var part in parts)
                {
                    if (part.Thought == true)
                        continue;

                    if (!string.IsNullOrEmpty(part.Text))
                        yield return part.Text;
                }
            }
        }
    }

    private static async IAsyncEnumerable<string> ReadGroqSseTokensAsync(
        HttpRequestMessage req,
        HttpResponseMessage resp,
        LlmStreamUsage usage,
        [EnumeratorCancellation] CancellationToken ct)
    {
        using (req)
        using (resp)
        await using (var stream = await resp.Content.ReadAsStreamAsync(ct))
        using (var reader = new StreamReader(stream))
        {
            string? line;
            while ((line = await reader.ReadLineAsync(ct)) is not null)
            {
                if (!line.StartsWith("data:", StringComparison.Ordinal))
                    continue;

                var payload = line["data:".Length..].Trim();
                if (string.IsNullOrEmpty(payload) || payload == "[DONE]")
                    break;

                var parsed = TryDeserialize<GroqSseChunk>(payload);
                var tokenStats = parsed?.XGroq?.Usage ?? parsed?.Usage;
                if (tokenStats is not null)
                {
                    if (tokenStats.PromptTokens is > 0)
                        usage.InputTokens = tokenStats.PromptTokens.Value;
                    if (tokenStats.CompletionTokens is > 0)
                        usage.OutputTokens = tokenStats.CompletionTokens.Value;
                }

                var deltaText = parsed?.Choices?.FirstOrDefault()?.Delta?.Content;
                if (!string.IsNullOrEmpty(deltaText))
                    yield return deltaText;
            }
        }
    }

    private string? ResolveSetting(string configKey, string envKey)
    {
        var val = configuration[configKey];
        return string.IsNullOrWhiteSpace(val) ? Environment.GetEnvironmentVariable(envKey) : val;
    }

    private static T? TryDeserialize<T>(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<T>(json, CamelCaseJson);
        }
        catch
        {
            return default;
        }
    }

    private static async IAsyncEnumerable<string> EmptyAsync()
    {
        await Task.CompletedTask;
        yield break;
    }

    private static int ComputeEffectiveMaxTokens(int requestedTokens) =>
        Math.Clamp(Math.Max(requestedTokens * 2, 2400), 512, 4096);

    private static string Truncate(string s, int len) =>
        string.IsNullOrEmpty(s) ? string.Empty : (s.Length <= len ? s : s[..len]);

    private sealed record GeminiSseChunk(
        [property: JsonPropertyName("candidates")] List<GeminiCandidate>? Candidates,
        [property: JsonPropertyName("usageMetadata")] GeminiUsageMetadata? UsageMetadata);

    private sealed record GeminiUsageMetadata(
        [property: JsonPropertyName("promptTokenCount")] int? PromptTokenCount,
        [property: JsonPropertyName("candidatesTokenCount")] int? CandidatesTokenCount,
        [property: JsonPropertyName("thoughtsTokenCount")] int? ThoughtsTokenCount);

    private sealed record GeminiCandidate(
        [property: JsonPropertyName("content")] GeminiContent? Content);

    private sealed record GeminiContent(
        [property: JsonPropertyName("parts")] List<GeminiPart>? Parts);

    private sealed record GeminiPart(
        [property: JsonPropertyName("text")] string? Text,
        [property: JsonPropertyName("thought")] bool? Thought);

    private sealed record GroqSseChunk(
        [property: JsonPropertyName("choices")] List<GroqChoice>? Choices,
        [property: JsonPropertyName("usage")] GroqUsage? Usage,
        [property: JsonPropertyName("x_groq")] GroqExtension? XGroq);

    private sealed record GroqExtension(
        [property: JsonPropertyName("usage")] GroqUsage? Usage);

    private sealed record GroqUsage(
        [property: JsonPropertyName("prompt_tokens")] int? PromptTokens,
        [property: JsonPropertyName("completion_tokens")] int? CompletionTokens);

    private sealed record GroqChoice(
        [property: JsonPropertyName("delta")] GroqDelta? Delta);

    private sealed record GroqDelta(
        [property: JsonPropertyName("content")] string? Content);

    private sealed record GeminiFunctionCallPart(
        [property: JsonPropertyName("functionCall")] GeminiFunctionCallPayload FunctionCall,
        [property: JsonPropertyName("thoughtSignature")] string? ThoughtSignature);

    private sealed record GeminiFunctionCallPayload(
        [property: JsonPropertyName("name")] string Name,
        [property: JsonPropertyName("args")] JsonElement Args);

    private sealed record GeminiToolResponse(
        [property: JsonPropertyName("candidates")] List<GeminiToolCandidate>? Candidates,
        [property: JsonPropertyName("usageMetadata")] GeminiUsageMetadata? UsageMetadata);

    private sealed record GeminiToolCandidate(
        [property: JsonPropertyName("content")] GeminiToolContent? Content);

    private sealed record GeminiToolContent(
        [property: JsonPropertyName("parts")] List<GeminiToolPart>? Parts);

    private sealed record GeminiToolPart(
        [property: JsonPropertyName("text")] string? Text,
        [property: JsonPropertyName("thought")] bool? Thought,
        [property: JsonPropertyName("functionCall")] GeminiFunctionCallReadPayload? FunctionCall,
        [property: JsonPropertyName("thoughtSignature")] string? ThoughtSignature);

    private sealed record GeminiFunctionCallReadPayload(
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("args")] JsonElement? Args);

    private sealed record GroqToolResponse(
        [property: JsonPropertyName("choices")] List<GroqToolChoice>? Choices,
        [property: JsonPropertyName("usage")] GroqUsage? Usage);

    private sealed record GroqToolChoice(
        [property: JsonPropertyName("message")] GroqToolMessage? Message);

    private sealed record GroqToolMessage(
        [property: JsonPropertyName("content")] string? Content,
        [property: JsonPropertyName("tool_calls")] List<GroqToolCallItem>? ToolCalls);

    private sealed record GroqToolCallItem(
        [property: JsonPropertyName("id")] string? Id,
        [property: JsonPropertyName("function")] GroqToolFunction? Function);

    private sealed record GroqToolFunction(
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("arguments")] string? Arguments);
}
