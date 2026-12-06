using TorootoAPI.Domain.Enums;

namespace TorootoAPI.Domain.Models;

public class RagUsageLog
{
    private RagUsageLog() { }

    public Guid LogId { get; private set; }
    public Guid? UserId { get; private set; }
    public string? IpHash { get; private set; }
    public string? IpPreview { get; private set; }
    public Guid? PileId { get; private set; }
    public RagConsultationMode Mode { get; private set; }
    public string ProviderUsed { get; private set; } = null!;
    public int LatencyMs { get; private set; }
    public int RetrievedChunkCount { get; private set; }
    public int InputTokens { get; private set; }
    public int OutputTokens { get; private set; }
    public decimal EstimatedCostUsd { get; private set; }
    public bool WasSuccess { get; private set; }
    public DateTime CreatedAt { get; private set; }

    public virtual User? User { get; private set; }
    public virtual Pile? Pile { get; private set; }

    public static RagUsageLog Create(
        RagConsultationMode mode,
        string providerUsed,
        int latencyMs,
        int retrievedChunkCount,
        bool wasSuccess,
        DateTime utcNow,
        Guid? userId = null,
        string? ipHash = null,
        Guid? pileId = null,
        string? ipPreview = null,
        int inputTokens = 0,
        int outputTokens = 0,
        decimal estimatedCostUsd = 0m)
    {
        if (string.IsNullOrWhiteSpace(providerUsed))
            throw new ArgumentException("ProviderUsed is required.", nameof(providerUsed));
        if (latencyMs < 0)
            throw new ArgumentOutOfRangeException(nameof(latencyMs));
        if (retrievedChunkCount < 0)
            throw new ArgumentOutOfRangeException(nameof(retrievedChunkCount));

        return new RagUsageLog
        {
            LogId = Guid.NewGuid(),
            UserId = userId,
            IpHash = string.IsNullOrWhiteSpace(ipHash) ? null : ipHash.Trim(),
            IpPreview = string.IsNullOrWhiteSpace(ipPreview) ? null : ipPreview.Trim(),
            PileId = pileId,
            Mode = mode,
            ProviderUsed = providerUsed.Trim(),
            LatencyMs = latencyMs,
            RetrievedChunkCount = retrievedChunkCount,
            InputTokens = Math.Max(0, inputTokens),
            OutputTokens = Math.Max(0, outputTokens),
            EstimatedCostUsd = Math.Max(0m, estimatedCostUsd),
            WasSuccess = wasSuccess,
            CreatedAt = utcNow
        };
    }
}
