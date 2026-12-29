namespace TorootoAPI.Domain.Models;

public sealed record PileDrawCardSpec(
    Guid CardId,
    int Position,
    bool ReversedCard,
    bool IsClarifier = false,
    string? SlotLabel = null);

public sealed record PileCitationSnapshot(
    Guid DocumentId,
    string Title,
    int PageNumber,
    string? SectionHeading = null,
    double? Score = null,
    string? Excerpt = null);

public sealed record PileConsultationMessage(
    string Role,
    string Content,
    DateTime? CreatedAtUtc = null,
    string? Provider = null,
    IReadOnlyList<PileCitationSnapshot>? Citations = null);

public class Pile
{
    private const int MaxConsultationMessages = 40;
    private const int MaxMessageContentLength = 12000;
    private const int MaxProviderLength = 32;
    private const int MaxCitationsPerMessage = 10;

    private readonly List<PileContent> _pileContents = [];

    private Pile() { }

    public Guid PileId { get; private set; }
    public Guid UserId { get; private set; }
    public DateTime? DrawnAt { get; private set; }
    public List<PileConsultationMessage>? ConsultationMessages { get; private set; }
    public bool? IsDeleted { get; private set; }
    public DateTime? DeletedAt { get; private set; }

    public virtual IReadOnlyCollection<PileContent> PileContents => _pileContents.AsReadOnly();
    public virtual User User { get; private set; } = null!;

    public static Pile Create(
        Guid userId,
        DateTime utcNow,
        IEnumerable<(Guid CardId, int Position, bool ReversedCard)> drawnCards) =>
        Create(
            userId,
            utcNow,
            drawnCards.Select(x => new PileDrawCardSpec(x.CardId, x.Position, x.ReversedCard)));

    public static Pile Create(
        Guid userId,
        DateTime utcNow,
        IEnumerable<PileDrawCardSpec> drawnCards,
        IEnumerable<PileConsultationMessage>? consultationMessages = null)
    {
        if (userId == Guid.Empty)
            throw new ArgumentException("UserId cannot be empty.", nameof(userId));

        var items = drawnCards.ToList();
        if (items.Count == 0)
            throw new ArgumentException("A pile must contain at least one card.", nameof(drawnCards));

        if (items.Select(x => x.CardId).Distinct().Count() != items.Count)
            throw new ArgumentException("A pile cannot contain duplicate cards.", nameof(drawnCards));

        var pile = new Pile
        {
            PileId = Guid.NewGuid(),
            UserId = userId,
            DrawnAt = utcNow,
            IsDeleted = false,
            DeletedAt = null
        };

        foreach (var spec in items.OrderBy(x => x.Position))
        {
            pile._pileContents.Add(PileContent.Create(
                pile.PileId,
                spec.CardId,
                spec.Position,
                spec.ReversedCard,
                spec.IsClarifier,
                spec.SlotLabel));
        }

        if (consultationMessages is not null)
        {
            pile.ReplaceConsultationMessages(consultationMessages);
        }

        return pile;
    }

    public IReadOnlyList<PileContent> SyncCards(IEnumerable<PileDrawCardSpec> updatedCards, DateTime utcNow)
    {
        var items = updatedCards.ToList();
        if (items.Count == 0)
            throw new ArgumentException("A pile must contain at least one card.", nameof(updatedCards));

        if (items.Select(x => x.CardId).Distinct().Count() != items.Count)
            throw new ArgumentException("A pile cannot contain duplicate cards.", nameof(updatedCards));

        var activeByCardId = _pileContents
            .Where(pc => pc.IsDeleted != true)
            .ToDictionary(pc => pc.CardId);

        var incomingIds = items.Select(x => x.CardId).ToHashSet();

        foreach (var existing in activeByCardId.Values)
        {
            if (!incomingIds.Contains(existing.CardId))
            {
                existing.SoftDelete(utcNow);
            }
        }

        var newlyAdded = new List<PileContent>();
        foreach (var spec in items.OrderBy(x => x.Position))
        {
            if (activeByCardId.TryGetValue(spec.CardId, out var existing))
            {
                existing.UpdateSlot(spec.Position, spec.ReversedCard, spec.IsClarifier, spec.SlotLabel);
            }
            else
            {
                var added = PileContent.Create(
                    PileId,
                    spec.CardId,
                    spec.Position,
                    spec.ReversedCard,
                    spec.IsClarifier,
                    spec.SlotLabel);
                _pileContents.Add(added);
                newlyAdded.Add(added);
            }
        }

        return newlyAdded;
    }

    public void ReplaceConsultationMessages(IEnumerable<PileConsultationMessage>? messages)
    {
        if (messages is null)
        {
            ConsultationMessages = null;
            return;
        }

        var cleaned = messages
            .Where(m => m is not null && !string.IsNullOrWhiteSpace(m.Content))
            .TakeLast(MaxConsultationMessages)
            .Select(m =>
            {
                var role = string.Equals(m.Role, "assistant", StringComparison.OrdinalIgnoreCase)
                    ? "assistant"
                    : "user";
                var content = Truncate(m.Content.Trim(), MaxMessageContentLength)!;
                var provider = string.IsNullOrWhiteSpace(m.Provider)
                    ? null
                    : Truncate(m.Provider.Trim(), MaxProviderLength);

                IReadOnlyList<PileCitationSnapshot>? citations = null;
                if (m.Citations is { Count: > 0 })
                {
                    var sanitizedCitations = m.Citations
                        .Where(c => c is not null && !string.IsNullOrWhiteSpace(c.Title))
                        .Take(MaxCitationsPerMessage)
                        .Select(c => new PileCitationSnapshot(
                            c.DocumentId,
                            Truncate(c.Title.Trim(), 255)!,
                            Math.Max(0, c.PageNumber),
                            string.IsNullOrWhiteSpace(c.SectionHeading) ? null : Truncate(c.SectionHeading.Trim(), 255),
                            c.Score,
                            string.IsNullOrWhiteSpace(c.Excerpt) ? null : Truncate(c.Excerpt.Trim(), 400)))
                        .ToList();
                    if (sanitizedCitations.Count > 0)
                        citations = sanitizedCitations;
                }

                return new PileConsultationMessage(role, content, m.CreatedAtUtc, provider, citations);
            })
            .ToList();

        ConsultationMessages = cleaned.Count > 0 ? cleaned : null;
    }

    public void SoftDelete(DateTime utcNow)
    {
        IsDeleted = true;
        DeletedAt = utcNow;
    }

    private static string? Truncate(string? value, int maxLen)
    {
        if (string.IsNullOrEmpty(value)) return value;
        return value.Length <= maxLen ? value : value[..maxLen];
    }
}
