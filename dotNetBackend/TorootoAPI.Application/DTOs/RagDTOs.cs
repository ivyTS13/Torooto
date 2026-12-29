namespace TorootoAPI.Application.DTOs.Rag;

public record RagPolicyDto(
    Guid SettingId,
    bool IsEnabled,
    int DailyLimitPerUser,
    int GlobalDailyLimit,
    int CooldownSeconds,
    bool AllowGuestAccess,
    int GuestDailyLimitPerIp,
    int MaxQuestionLength,
    int TopK,
    double MinSimilarityThreshold,
    int MaxOutputTokens,
    int MaxPdfSizeMb,
    int MaxPdfPages,
    string PrimaryProvider,
    bool EnableFallback,
    int KnowledgeVersion,
    DateTime UpdatedAt
);

public record UpdateRagPolicyRequestDto(
    bool IsEnabled,
    int DailyLimitPerUser,
    int GlobalDailyLimit,
    int CooldownSeconds,
    bool AllowGuestAccess,
    int GuestDailyLimitPerIp,
    int MaxQuestionLength,
    int TopK,
    double MinSimilarityThreshold,
    int MaxOutputTokens,
    int MaxPdfSizeMb,
    int MaxPdfPages,
    string PrimaryProvider,
    bool EnableFallback
);

public record KnowledgeUploadCommand(
    string Title,
    string Category,
    Guid? DeckId,
    Stream PdfStream,
    string FileName,
    long FileSizeBytes
);

public record KnowledgeDocumentDto(
    Guid DocumentId,
    string Title,
    string Category,
    Guid? DeckId,
    string? DeckName,
    string Sha256Hash,
    long FileSizeBytes,
    int PageCount,
    int ChunkCount,
    string Status,
    string? FailureReason,
    int LastProcessedPage,
    DateTime CreatedAt,
    DateTime UpdatedAt
);

public record KnowledgeChunkPreviewDto(
    Guid ChunkId,
    int ChunkIndex,
    int PageNumber,
    string? SectionHeading,
    string Content,
    int TokenEstimate,
    bool HasEmbedding
);

public record KnowledgeDocumentDetailDto(
    KnowledgeDocumentDto Document,
    IReadOnlyList<KnowledgeChunkPreviewDto> Chunks
);

public record SpreadCardInputDto(
    Guid CardId,
    bool ReversedCard,
    int Position,
    bool IsClarifier = false,
    string? SlotLabel = null
);

public record RagChatTurnDto(
    string Role,
    string Content
);

public record InterpretSpreadRequestDto(
    Guid? PileId,
    List<SpreadCardInputDto>? Cards,
    string? Question,
    int ClarifierRound = 0,
    int TurnNumber = 1,
    List<RagChatTurnDto>? History = null,
    string? Locale = null
);

public record GuideQuestionRequestDto(
    string Question,
    string? Locale = null
);

public record RagCitationDto(
    Guid DocumentId,
    string Title,
    int PageNumber,
    string? SectionHeading,
    double Score,
    string Excerpt
);

public record RagQuotaStatusDto(
    bool IsEnabled,
    int DailyLimit,
    int UsedToday,
    int RemainingToday,
    int CooldownSeconds,
    int CooldownRemainingSeconds,
    DateTime NextResetUtc,
    bool AllowGuestAccess,
    int MaxQuestionLength
);

public record RagMetaEventDto(
    string Mode,
    bool CacheHit,
    bool DegradedRetrievalOnly,
    string Provider,
    int RetrievedChunkCount
);

public record RagDeltaEventDto(string Text);

public record RagDoneEventDto(
    int RemainingToday,
    int CooldownSeconds,
    string Provider,
    int LatencyMs,
    bool FromCache
);

public record RagErrorEventDto(
    string Code,
    string Message
);

public record RagAgentStepEventDto(
    string Tool,
    string Status,
    string Label
);

public record RagAdvisorActionDto(
    string Reason,
    IReadOnlyList<string> FollowUpQuestions,
    int RecommendedCardCount,
    IReadOnlyList<string> SlotLabels
);

public record CachedRagResponseDto(
    string Mode,
    string FullText,
    List<RagCitationDto> Citations,
    string ProviderUsed,
    bool DegradedRetrievalOnly,
    RagAdvisorActionDto? AdvisorAction = null
);

public record AdminRagReportSummaryDto(
    int WindowDays,
    int DefaultDailyLimit,
    int TotalRequests,
    int LiveRequests,
    int CachedRequests,
    int FailedRequests,
    long TotalInputTokens,
    long TotalOutputTokens,
    long TotalTokens,
    decimal EstimatedCostUsd,
    int ActiveBlockedIps,
    int BannedUsers,
    int SuspiciousUserCount,
    int SuspiciousIpCount
);

public record AdminUserUsageRowDto(
    Guid UserId,
    string Email,
    string? Name,
    bool IsActive,
    bool IsSuperuser,
    int? CustomDailyRagLimit,
    int EffectiveDailyLimit,
    string? BanReason,
    DateTime? BannedAt,
    int TotalRequests,
    int LiveRequests,
    int CachedRequests,
    int FailedRequests,
    int RequestsToday,
    long InputTokens,
    long OutputTokens,
    long TotalTokens,
    decimal EstimatedCostUsd,
    int DistinctIpCount,
    DateTime? LastActivityUtc,
    IReadOnlyList<string> RiskFlags
);

public record AdminIpActivityRowDto(
    string IpHash,
    string IpPreview,
    bool IsBlocked,
    string? BlockReason,
    DateTime? BlockExpiresAt,
    int DistinctUserCount,
    int TotalRequests,
    int FailedRequests,
    long InputTokens,
    long OutputTokens,
    long TotalTokens,
    decimal EstimatedCostUsd,
    DateTime LastSeenUtc,
    IReadOnlyList<string> RiskFlags
);

public record BlockedIpDto(
    Guid BlockedIpId,
    string IpHash,
    string IpPreview,
    string? Reason,
    bool IsActive,
    DateTime CreatedAt,
    DateTime? ExpiresAt
);

public record AdminRagSecurityReportDto(
    AdminRagReportSummaryDto Summary,
    IReadOnlyList<AdminUserUsageRowDto> Users,
    IReadOnlyList<AdminIpActivityRowDto> Ips,
    IReadOnlyList<BlockedIpDto> BlockedIps
);

public record UpdateUserRagLimitRequestDto(int? CustomDailyLimit);

public record BanUserRequestDto(string? Reason);

public record BlockIpRequestDto(
    string IpHash,
    string? IpPreview,
    string? Reason,
    int? ExpiresHours
);
