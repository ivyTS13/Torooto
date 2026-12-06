using TorootoAPI.Domain.Enums;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Application.Interfaces;

public interface IRagPolicyRepository
{
    Task<RagPolicySetting?> GetActivePolicyAsync(CancellationToken ct = default);
    Task<RagPolicySetting?> GetTrackedPolicyAsync(CancellationToken ct = default);
    Task AddAsync(RagPolicySetting policy, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}

public interface IKnowledgeRepository
{
    Task<KnowledgeDocument?> GetDocumentByIdAsync(Guid documentId, CancellationToken ct = default);
    Task<KnowledgeDocument?> GetDocumentWithChunksAsync(Guid documentId, int maxChunks = 100, CancellationToken ct = default);
    Task<KnowledgeDocument?> GetActiveBySha256Async(string sha256Hash, CancellationToken ct = default);
    Task<List<KnowledgeDocument>> ListDocumentsAsync(KnowledgeCategory? category = null, CancellationToken ct = default);
    Task<List<KnowledgeDocument>> ListStaleInFlightDocumentsAsync(CancellationToken ct = default);
    Task AddDocumentAsync(KnowledgeDocument document, CancellationToken ct = default);
    Task ReplaceChunksAsync(Guid documentId, IReadOnlyList<KnowledgeChunk> chunks, CancellationToken ct = default);
    Task SaveChangesAsync(CancellationToken ct = default);
}

public sealed record PdfPageContent(int PageNumber, string Text);

public sealed record PdfExtractionResult(int PageCount, IReadOnlyList<PdfPageContent> Pages);

public sealed record ChunkCandidate(
    int ChunkIndex,
    int PageNumber,
    string? SectionHeading,
    string Content,
    int TokenEstimate);

public sealed record KnowledgeIngestionJob(Guid DocumentId, string StagingKey);

public interface IPdfTextExtractor
{
    Task<PdfExtractionResult> ExtractPagesAsync(Stream pdfStream, int maxPages, CancellationToken ct = default);
}

public interface ITextChunker
{
    IReadOnlyList<ChunkCandidate> ChunkPages(string documentTitle, IReadOnlyList<PdfPageContent> pages);
}

public interface IEmbeddingClient
{
    Task<IReadOnlyList<float[]>> EmbedBatchAsync(
        IReadOnlyList<string> texts,
        string taskType = "RETRIEVAL_DOCUMENT",
        CancellationToken ct = default);
}

public interface ITempPdfStaging
{
    Task<string> SaveTempPdfAsync(Guid documentId, Stream pdfStream, CancellationToken ct = default);
    Stream OpenRead(string stagingKey);
    void DeleteTempPdf(string stagingKey);
}

public interface IKnowledgeIngestionQueue
{
    ValueTask EnqueueAsync(KnowledgeIngestionJob job, CancellationToken ct = default);
}
