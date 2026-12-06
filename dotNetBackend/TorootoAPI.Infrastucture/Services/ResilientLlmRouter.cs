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
/// Resilient multi-provider streaming LLM router with circuit breaker and Gemini <-> Groq failover.
/// </summary>
public sealed class ResilientLlmRouter(
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration,
    ILogger<ResilientLlmRouter> logger) : ILlmStreamingRouter
{
    private const string DefaultGeminiModel = "gemini-2.5-flash";
    private const string DefaultGroqModel = "openai/gpt-oss-20b";
    private static readonly TimeSpan CircuitBreakDuration = TimeSpan.FromSeconds(60);

    private readonly ConcurrentDictionary<RagProviderPreference, DateTimeOffset> _openCircuits = new();

    private static readonly JsonSerializerOptions CamelCaseJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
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
}
