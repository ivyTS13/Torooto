using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Configuration;
using TorootoAPI.Application.Interfaces;

namespace TorootoAPI.Infrastucture.Services;

public sealed class GeminiEmbeddingClient(
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration) : IEmbeddingClient
{
    public const int EmbeddingDimensions = 768;
    private const string DefaultModel = "gemini-embedding-001";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public async Task<IReadOnlyList<float[]>> EmbedBatchAsync(
        IReadOnlyList<string> texts,
        string taskType = "RETRIEVAL_DOCUMENT",
        CancellationToken ct = default)
    {
        if (texts is null || texts.Count == 0)
            return [];

        var apiKey = configuration["Gemini:ApiKey"];
        if (string.IsNullOrWhiteSpace(apiKey))
            apiKey = Environment.GetEnvironmentVariable("GEMINI_API_KEY");

        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("Gemini API key is not configured (Gemini:ApiKey or GEMINI_API_KEY).");

        var model = configuration["Gemini:EmbeddingModel"];
        if (string.IsNullOrWhiteSpace(model))
            model = DefaultModel;

        var modelPath = model.StartsWith("models/", StringComparison.OrdinalIgnoreCase)
            ? model
            : $"models/{model}";

        var endpoint = $"https://generativelanguage.googleapis.com/v1beta/{modelPath}:batchEmbedContents";
        var payload = new BatchEmbedRequest(
            texts.Select(t => new EmbedItemRequest(
                modelPath,
                new EmbedContent([new EmbedPart(t)]),
                taskType,
                EmbeddingDimensions)).ToList());

        var client = httpClientFactory.CreateClient("GeminiEmbeddings");

        for (var attempt = 0; attempt < 2; attempt++)
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, endpoint);
            req.Headers.TryAddWithoutValidation("x-goog-api-key", apiKey);
            req.Content = JsonContent.Create(payload, options: JsonOptions);

            using var resp = await client.SendAsync(req, ct);
            if ((resp.StatusCode == HttpStatusCode.TooManyRequests ||
                 resp.StatusCode == HttpStatusCode.ServiceUnavailable) && attempt == 0)
            {
                await Task.Delay(TimeSpan.FromSeconds(2), ct);
                continue;
            }

            if (!resp.IsSuccessStatusCode)
            {
                var body = await resp.Content.ReadAsStringAsync(ct);
                throw new InvalidOperationException(
                    $"Gemini embedding API failed ({(int)resp.StatusCode}): {Truncate(body, 220)}");
            }

            var parsed = await resp.Content.ReadFromJsonAsync<BatchEmbedResponse>(JsonOptions, ct)
                ?? throw new InvalidOperationException("Gemini embedding response body was empty.");

            if (parsed.Embeddings is null || parsed.Embeddings.Count != texts.Count)
                throw new InvalidOperationException("Gemini embedding count did not match request batch size.");

            return parsed.Embeddings
                .Select(e => L2Normalize(e.Values ?? []))
                .ToList();
        }

        throw new InvalidOperationException("Gemini embedding request exhausted retries.");
    }

    public static float[] L2Normalize(float[] vector)
    {
        if (vector.Length == 0)
            return vector;

        double sumSquares = 0;
        for (var i = 0; i < vector.Length; i++)
        {
            sumSquares += (double)vector[i] * vector[i];
        }

        if (sumSquares <= 0)
            return vector;

        var invNorm = (float)(1.0 / Math.Sqrt(sumSquares));
        var normalized = new float[vector.Length];
        for (var i = 0; i < vector.Length; i++)
        {
            normalized[i] = vector[i] * invNorm;
        }
        return normalized;
    }

    private static string Truncate(string text, int maxLen) =>
        string.IsNullOrEmpty(text) ? string.Empty : (text.Length <= maxLen ? text : text[..maxLen]);

    private sealed record BatchEmbedRequest(List<EmbedItemRequest> Requests);

    private sealed record EmbedItemRequest(
        string Model,
        EmbedContent Content,
        string TaskType,
        int OutputDimensionality);

    private sealed record EmbedContent(List<EmbedPart> Parts);

    private sealed record EmbedPart(string Text);

    private sealed record BatchEmbedResponse(
        [property: JsonPropertyName("embeddings")] List<EmbedValueItem>? Embeddings);

    private sealed record EmbedValueItem(
        [property: JsonPropertyName("values")] float[]? Values);
}
