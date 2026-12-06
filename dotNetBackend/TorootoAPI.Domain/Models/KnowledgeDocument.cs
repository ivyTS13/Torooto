using TorootoAPI.Domain.Enums;

namespace TorootoAPI.Domain.Models;

public class KnowledgeDocument
{
    private readonly List<KnowledgeChunk> _chunks = [];

    private KnowledgeDocument() { }

    public Guid DocumentId { get; private set; }
    public string Title { get; private set; } = null!;
    public KnowledgeCategory Category { get; private set; }
    public Guid? DeckId { get; private set; }
    public string Sha256Hash { get; private set; } = null!;
    public long FileSizeBytes { get; private set; }
    public int PageCount { get; private set; }
    public int ChunkCount { get; private set; }
    public KnowledgeDocumentStatus Status { get; private set; }
    public string? FailureReason { get; private set; }
    public int LastProcessedPage { get; private set; }
    public bool IsDeleted { get; private set; }
    public DateTime? DeletedAt { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime UpdatedAt { get; private set; }

    public virtual Deck? Deck { get; private set; }
    public virtual IReadOnlyCollection<KnowledgeChunk> Chunks => _chunks.AsReadOnly();

    public static KnowledgeDocument Create(
        string title,
        KnowledgeCategory category,
        string sha256Hash,
        long fileSizeBytes,
        DateTime utcNow,
        Guid? deckId = null)
    {
        if (string.IsNullOrWhiteSpace(title))
            throw new ArgumentException("Document title is required.", nameof(title));
        if (string.IsNullOrWhiteSpace(sha256Hash))
            throw new ArgumentException("SHA-256 hash is required.", nameof(sha256Hash));
        if (fileSizeBytes <= 0)
            throw new ArgumentOutOfRangeException(nameof(fileSizeBytes), "File size must be positive.");

        return new KnowledgeDocument
        {
            DocumentId = Guid.NewGuid(),
            Title = title.Trim(),
            Category = category,
            DeckId = deckId,
            Sha256Hash = sha256Hash.Trim().ToLowerInvariant(),
            FileSizeBytes = fileSizeBytes,
            PageCount = 0,
            ChunkCount = 0,
            Status = KnowledgeDocumentStatus.Pending,
            FailureReason = null,
            LastProcessedPage = 0,
            IsDeleted = false,
            DeletedAt = null,
            CreatedAt = utcNow,
            UpdatedAt = utcNow
        };
    }

    public void MarkProcessing(DateTime utcNow)
    {
        Status = KnowledgeDocumentStatus.Processing;
        FailureReason = null;
        UpdatedAt = utcNow;
    }

    public void UpdateProgress(int lastProcessedPage, int chunkCount, DateTime utcNow)
    {
        if (lastProcessedPage < 0)
            throw new ArgumentOutOfRangeException(nameof(lastProcessedPage));
        if (chunkCount < 0)
            throw new ArgumentOutOfRangeException(nameof(chunkCount));

        LastProcessedPage = lastProcessedPage;
        ChunkCount = chunkCount;
        UpdatedAt = utcNow;
    }

    public void MarkIndexed(int pageCount, int chunkCount, DateTime utcNow)
    {
        if (pageCount <= 0)
            throw new ArgumentOutOfRangeException(nameof(pageCount), "Page count must be positive.");
        if (chunkCount <= 0)
            throw new ArgumentOutOfRangeException(nameof(chunkCount), "Chunk count must be positive.");

        PageCount = pageCount;
        ChunkCount = chunkCount;
        LastProcessedPage = pageCount;
        Status = KnowledgeDocumentStatus.Indexed;
        FailureReason = null;
        UpdatedAt = utcNow;
    }

    public void MarkFailed(string reason, DateTime utcNow)
    {
        FailureReason = string.IsNullOrWhiteSpace(reason) ? "Unknown ingestion failure." : reason.Trim();
        Status = KnowledgeDocumentStatus.Failed;
        UpdatedAt = utcNow;
    }

    public void SoftDelete(DateTime utcNow)
    {
        IsDeleted = true;
        DeletedAt = utcNow;
        UpdatedAt = utcNow;
    }
}
