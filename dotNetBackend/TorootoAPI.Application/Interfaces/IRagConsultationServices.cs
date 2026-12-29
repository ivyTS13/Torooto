using System.Text.Json;
using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Domain.Enums;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Application.Interfaces;

public sealed record HybridChunkMatch(
    Guid ChunkId,
    Guid DocumentId,
    string DocumentTitle,
    int PageNumber,
    string? SectionHeading,
    string Content,
    double VectorScore,
    double KeywordScore,
    double RrfScore
);

public interface IKnowledgeSearchService
{
    Task<IReadOnlyList<HybridChunkMatch>> SearchAsync(
        string queryText,
        float[]? queryEmbedding,
        KnowledgeCategory category,
        Guid? deckId,
        int topK,
        double minSimilarity,
        CancellationToken ct = default);
}

public sealed record RagQuotaActor(
    Guid? UserId,
    string? IpHash,
    int? CustomDailyLimit = null)
{
    public bool IsAuthenticated => UserId.HasValue && UserId.Value != Guid.Empty;
    public string ActorKey => IsAuthenticated ? $"u:{UserId!.Value:N}" : $"ip:{(string.IsNullOrWhiteSpace(IpHash) ? "anon" : IpHash)}";
}

public sealed record QuotaReservationResult(
    bool Allowed,
    string? RejectionCode,
    string? RejectionMessage,
    int RemainingToday,
    int CooldownRemainingSeconds,
    DateTime NextResetUtc,
    string? LockToken
);

public interface IRagQuotaGuard
{
    Task<RagQuotaStatusDto> GetQuotaStatusAsync(
        RagQuotaActor actor,
        RagPolicySetting policy,
        CancellationToken ct = default);

    Task<QuotaReservationResult> TryReserveAsync(
        RagQuotaActor actor,
        RagPolicySetting policy,
        CancellationToken ct = default);

    Task ReleaseLockAsync(
        RagQuotaActor actor,
        string? lockToken,
        CancellationToken ct = default);

    Task RefundCreditAsync(
        RagQuotaActor actor,
        CancellationToken ct = default);
}

public sealed record LlmGenerationRequest(
    string SystemPrompt,
    string UserPrompt,
    int MaxOutputTokens
);

public sealed class LlmStreamUsage
{
    public int InputTokens { get; set; }
    public int OutputTokens { get; set; }
}

public sealed record LlmStreamAttempt(
    bool Success,
    string ProviderUsed,
    IAsyncEnumerable<string> Tokens,
    string? ErrorMessage,
    LlmStreamUsage? Usage = null
);

public interface ILlmStreamingRouter
{
    Task<LlmStreamAttempt> OpenStreamAsync(
        LlmGenerationRequest request,
        RagPolicySetting policy,
        CancellationToken ct = default);
}

public sealed record AgentToolDefinition(
    string Name,
    string Description,
    JsonElement ParametersJsonSchema
);

public sealed record AgentToolCall(
    string CallId,
    string Name,
    string ArgumentsJson,
    string? ThoughtSignature = null
);

public sealed record AgentToolResult(
    string CallId,
    string Name,
    string ResultJson
);

public sealed record AgentConversationTurn(
    IReadOnlyList<AgentToolCall> ModelToolCalls,
    IReadOnlyList<AgentToolResult> ToolResults
);

public sealed record LlmToolPlanRequest(
    string SystemPrompt,
    string UserPrompt,
    IReadOnlyList<AgentToolDefinition> Tools,
    IReadOnlyList<AgentConversationTurn> PriorToolTurns,
    int MaxOutputTokens
);

public sealed record LlmToolPlanAttempt(
    bool Success,
    string ProviderUsed,
    IReadOnlyList<AgentToolCall> ToolCalls,
    string? DirectText,
    LlmStreamUsage Usage,
    string? ErrorMessage = null
);

public interface ILlmToolAgentRouter
{
    Task<LlmToolPlanAttempt> RunToolRoundAsync(
        LlmToolPlanRequest request,
        RagPolicySetting policy,
        CancellationToken ct = default);
}

public interface IRagUsageRepository
{
    Task AddUsageLogAsync(RagUsageLog log, CancellationToken ct = default);
    Task<int> CountDailyUsageAsync(Guid? userId, string? ipHash, DateTime utcDayStart, CancellationToken ct = default);
    Task<int> CountGlobalDailyUsageAsync(DateTime utcDayStart, CancellationToken ct = default);
    Task<DateTime?> GetLastUsageTimestampAsync(Guid? userId, string? ipHash, CancellationToken ct = default);
    Task<List<RagUsageLog>> ListLogsSinceAsync(DateTime utcSince, CancellationToken ct = default);
}

public interface IBlockedIpRepository
{
    Task<BlockedIp?> GetByIpHashAsync(string ipHash, CancellationToken ct = default);
    Task<List<BlockedIp>> ListActiveAsync(CancellationToken ct = default);
    Task AddAsync(BlockedIp entity, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}

public sealed record UserAccessState(
    bool Exists,
    bool IsActive,
    bool IsSuperuser,
    int? CustomDailyRagLimit,
    string? BanReason
);

public interface ISecurityModerationGuard
{
    Task<UserAccessState> GetUserAccessStateAsync(Guid userId, CancellationToken ct = default);
    Task<bool> IsIpBlockedAsync(string ipHash, CancellationToken ct = default);
    Task InvalidateUserCacheAsync(Guid userId, CancellationToken ct = default);
    Task InvalidateIpCacheAsync(string ipHash, CancellationToken ct = default);
}
