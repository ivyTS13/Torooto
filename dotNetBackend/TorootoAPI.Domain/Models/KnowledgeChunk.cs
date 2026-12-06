namespace TorootoAPI.Domain.Models;

public class KnowledgeChunk
{
    private KnowledgeChunk() { }

    public Guid ChunkId { get; private set; }
    public Guid DocumentId { get; private set; }
    public int ChunkIndex { get; private set; }
    public int PageNumber { get; private set; }
    public string? SectionHeading { get; private set; }
    public string Content { get; private set; } = null!;
    public int TokenEstimate { get; private set; }
    public float[]? Embedding { get; private set; }

    public virtual KnowledgeDocument Document { get; private set; } = null!;

    public static KnowledgeChunk Create(
        Guid documentId,
        int chunkIndex,
        int pageNumber,
        string content,
        int tokenEstimate,
        string? sectionHeading = null,
        float[]? embedding = null)
    {
        if (documentId == Guid.Empty)
            throw new ArgumentException("DocumentId cannot be empty.", nameof(documentId));
        if (chunkIndex < 0)
            throw new ArgumentOutOfRangeException(nameof(chunkIndex), "ChunkIndex cannot be negative.");
        if (pageNumber < 1)
            throw new ArgumentOutOfRangeException(nameof(pageNumber), "PageNumber must be >= 1.");
        if (string.IsNullOrWhiteSpace(content))
            throw new ArgumentException("Chunk content is required.", nameof(content));
        if (tokenEstimate <= 0)
            throw new ArgumentOutOfRangeException(nameof(tokenEstimate), "TokenEstimate must be positive.");

        return new KnowledgeChunk
        {
            ChunkId = Guid.NewGuid(),
            DocumentId = documentId,
            ChunkIndex = chunkIndex,
            PageNumber = pageNumber,
            SectionHeading = string.IsNullOrWhiteSpace(sectionHeading) ? null : sectionHeading.Trim(),
            Content = content.Trim(),
            TokenEstimate = tokenEstimate,
            Embedding = embedding is null ? null : [.. embedding]
        };
    }

    public void SetEmbedding(float[] embedding)
    {
        if (embedding is null || embedding.Length == 0)
            throw new ArgumentException("Embedding cannot be empty.", nameof(embedding));

        Embedding = [.. embedding];
    }
}
