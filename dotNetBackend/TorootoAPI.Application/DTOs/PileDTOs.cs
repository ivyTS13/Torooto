namespace TorootoAPI.Application.DTOs.Piles;

public record ApiResponse<T>(bool Success, T? Data, string Message);

public record CreatePileRequestDto(int NumberOfCards, bool IsReversed);

public record PileCitationSnapshotDto(
    Guid DocumentId,
    string Title,
    int PageNumber,
    string? SectionHeading = null,
    double? Score = null,
    string? Excerpt = null
);

public record PileConsultationMessageDto(
    string Role,
    string Content,
    DateTime? CreatedAtUtc = null,
    string? Provider = null,
    List<PileCitationSnapshotDto>? Citations = null
);

public record UpdatePileConsultationRequestDto(
    List<PileConsultationMessageDto> ConsultationMessages
);

public record SavePileRequestDto(
    List<FeCardRequestDto> Cards,
    Guid? PileId = null,
    List<PileConsultationMessageDto>? ConsultationMessages = null
);

public record FeCardRequestDto(
    Guid CardId,
    bool ReversedCard,
    int Position,
    bool IsClarifier = false,
    string? SlotLabel = null
);

public record SavePileResultDto(Guid PileId);

public record PileResponseDto(
    Guid PileId,
    Guid UserId,
    DateTime DrawnAt,
    bool IsDeleted,
    List<PileContentResponseDto> PileContents,
    bool HasConsultation = false
);

public record PileDetailResponseDto(
    Guid PileId,
    Guid UserId,
    DateTime DrawnAt,
    bool IsDeleted,
    List<PileContentResponseDto> Cards,
    List<PileConsultationMessageDto>? ConsultationMessages = null
);

public record PileContentResponseDto(
    Guid CardId,
    Guid PileContentId,
    string CardName,
    string CardSuit,
    string? ImageUrl,
    bool ReversedCard,
    int Position,
    Dictionary<string, object>? CardMetadata,
    bool IsClarifier = false,
    string? SlotLabel = null
);

public record PagedResultDto<T>(
    List<T> Items,
    int TotalCount,
    int Page,
    int PageSize,
    int TotalPages
);
