using System.Security.Cryptography;
using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Domain.Common;
using TorootoAPI.Domain.Enums;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Application.UseCases;

public interface IKnowledgeManagementService
{
    Task<Result<KnowledgeDocumentDto>> UploadPdfAsync(KnowledgeUploadCommand command, CancellationToken ct = default);
    Task<Result<IReadOnlyList<KnowledgeDocumentDto>>> ListDocumentsAsync(string? category = null, CancellationToken ct = default);
    Task<Result<KnowledgeDocumentDetailDto>> GetDocumentDetailAsync(Guid documentId, CancellationToken ct = default);
    Task<Result<bool>> DeleteDocumentAsync(Guid documentId, CancellationToken ct = default);
    Task ProcessDocumentAsync(Guid documentId, Stream pdfStream, CancellationToken ct = default);
}

public sealed class KnowledgeManagementService(
    IKnowledgeRepository knowledgeRepository,
    IDeckRepository deckRepository,
    IRagPolicyRepository policyRepository,
    ICacheService cacheService,
    IPdfTextExtractor pdfTextExtractor,
    ITextChunker textChunker,
    IEmbeddingClient embeddingClient,
    ITempPdfStaging tempPdfStaging,
    IKnowledgeIngestionQueue ingestionQueue) : IKnowledgeManagementService
{
    private const int EmbeddingBatchSize = 20;
    private const double MinAverageCharsPerPage = 25.0;
    private static readonly byte[] PdfMagicBytes = "%PDF-"u8.ToArray();

    public async Task<Result<KnowledgeDocumentDto>> UploadPdfAsync(
        KnowledgeUploadCommand command,
        CancellationToken ct = default)
    {
        if (command.PdfStream is null || command.FileSizeBytes <= 0)
            return Result.Failure<KnowledgeDocumentDto>(DomainError.Validation("A non-empty PDF file is required."));

        if (!Enum.TryParse<KnowledgeCategory>(command.Category, ignoreCase: true, out var parsedCategory))
            return Result.Failure<KnowledgeDocumentDto>(DomainError.Validation("Category must be 'UserGuidance' or 'TarotInterpretation'."));

        var policy = await policyRepository.GetActivePolicyAsync(ct) ?? RagPolicySetting.CreateDefault(DateTime.UtcNow);
        var maxBytes = (long)policy.MaxPdfSizeMb * 1024L * 1024L;
        if (command.FileSizeBytes > maxBytes)
            return Result.Failure<KnowledgeDocumentDto>(DomainError.Validation($"PDF exceeds the configured limit of {policy.MaxPdfSizeMb} MB."));

        if (command.DeckId.HasValue)
        {
            if (parsedCategory != KnowledgeCategory.TarotInterpretation)
                return Result.Failure<KnowledgeDocumentDto>(DomainError.Validation("DeckId can only be linked when Category is 'TarotInterpretation'."));

            var deck = await deckRepository.GetDeckByIdAsync(command.DeckId.Value, ct);
            if (deck is null)
                return Result.Failure<KnowledgeDocumentDto>(DomainError.NotFound($"Deck '{command.DeckId.Value}' was not found."));
        }

        // Buffer into seekable stream once within size limit to validate %PDF- header and SHA-256 hash
        await using var buffer = new MemoryStream((int)Math.Min(command.FileSizeBytes, maxBytes));
        await command.PdfStream.CopyToAsync(buffer, ct);

        if (buffer.Length > maxBytes)
            return Result.Failure<KnowledgeDocumentDto>(DomainError.Validation($"PDF exceeds the configured limit of {policy.MaxPdfSizeMb} MB."));

        if (buffer.Length < PdfMagicBytes.Length)
            return Result.Failure<KnowledgeDocumentDto>(DomainError.Validation("Uploaded file is not a valid PDF document."));

        buffer.Position = 0;
        var headerBytes = new byte[PdfMagicBytes.Length];
        var bytesRead = await buffer.ReadAsync(headerBytes.AsMemory(0, PdfMagicBytes.Length), ct);
        if (bytesRead < PdfMagicBytes.Length || !headerBytes.AsSpan().SequenceEqual(PdfMagicBytes))
            return Result.Failure<KnowledgeDocumentDto>(DomainError.Validation("Invalid file signature. Only authentic PDF files are supported."));

        buffer.Position = 0;
        var hashBytes = await SHA256.HashDataAsync(buffer, ct);
        var sha256 = Convert.ToHexString(hashBytes).ToLowerInvariant();

        var existing = await knowledgeRepository.GetActiveBySha256Async(sha256, ct);
        if (existing is not null)
            return Result.Failure<KnowledgeDocumentDto>(DomainError.Conflict($"This PDF has already been catalogued as '{existing.Title}'."));

        var title = string.IsNullOrWhiteSpace(command.Title)
            ? Path.GetFileNameWithoutExtension(command.FileName)
            : command.Title.Trim();

        if (title.Length > 255)
            title = title[..255];

        var utcNow = DateTime.UtcNow;
        var document = KnowledgeDocument.Create(
            title,
            parsedCategory,
            sha256,
            buffer.Length,
            utcNow,
            command.DeckId);

        buffer.Position = 0;
        var stagingKey = await tempPdfStaging.SaveTempPdfAsync(document.DocumentId, buffer, ct);

        try
        {
            await knowledgeRepository.AddDocumentAsync(document, ct);
            await knowledgeRepository.SaveChangesAsync(ct);
            await ingestionQueue.EnqueueAsync(new KnowledgeIngestionJob(document.DocumentId, stagingKey), ct);
        }
        catch
        {
            tempPdfStaging.DeleteTempPdf(stagingKey);
            throw;
        }

        return Result.Success(MapDocument(document));
    }

    public async Task<Result<IReadOnlyList<KnowledgeDocumentDto>>> ListDocumentsAsync(
        string? category = null,
        CancellationToken ct = default)
    {
        KnowledgeCategory? parsedCategory = null;
        if (!string.IsNullOrWhiteSpace(category))
        {
            if (!Enum.TryParse<KnowledgeCategory>(category, ignoreCase: true, out var parsed))
                return Result.Failure<IReadOnlyList<KnowledgeDocumentDto>>(DomainError.Validation("Invalid knowledge category filter."));
            parsedCategory = parsed;
        }

        var docs = await knowledgeRepository.ListDocumentsAsync(parsedCategory, ct);
        IReadOnlyList<KnowledgeDocumentDto> result = docs.Select(MapDocument).ToList();
        return Result.Success(result);
    }

    public async Task<Result<KnowledgeDocumentDetailDto>> GetDocumentDetailAsync(
        Guid documentId,
        CancellationToken ct = default)
    {
        var doc = await knowledgeRepository.GetDocumentWithChunksAsync(documentId, maxChunks: 120, ct);
        if (doc is null)
            return Result.Failure<KnowledgeDocumentDetailDto>(DomainError.NotFound($"Knowledge document '{documentId}' was not found."));

        var chunkDtos = doc.Chunks
            .OrderBy(c => c.ChunkIndex)
            .Select(c => new KnowledgeChunkPreviewDto(
                c.ChunkId,
                c.ChunkIndex,
                c.PageNumber,
                c.SectionHeading,
                c.Content,
                c.TokenEstimate,
                c.Embedding is { Length: > 0 }))
            .ToList();

        return Result.Success(new KnowledgeDocumentDetailDto(MapDocument(doc), chunkDtos));
    }

    public async Task<Result<bool>> DeleteDocumentAsync(Guid documentId, CancellationToken ct = default)
    {
        var doc = await knowledgeRepository.GetDocumentByIdAsync(documentId, ct);
        if (doc is null)
            return Result.Failure<bool>(DomainError.NotFound($"Knowledge document '{documentId}' was not found."));

        var utcNow = DateTime.UtcNow;
        doc.SoftDelete(utcNow);

        var policy = await policyRepository.GetTrackedPolicyAsync(ct);
        if (policy is not null)
        {
            policy.IncrementKnowledgeVersion(utcNow);
        }

        await knowledgeRepository.SaveChangesAsync(ct);
        await InvalidatePolicyAndRagCachesAsync(ct);
        return Result.Success(true);
    }

    public async Task ProcessDocumentAsync(Guid documentId, Stream pdfStream, CancellationToken ct = default)
    {
        var doc = await knowledgeRepository.GetDocumentByIdAsync(documentId, ct);
        if (doc is null || doc.IsDeleted)
            return;

        var policy = await policyRepository.GetActivePolicyAsync(ct) ?? RagPolicySetting.CreateDefault(DateTime.UtcNow);
        doc.MarkProcessing(DateTime.UtcNow);
        await knowledgeRepository.SaveChangesAsync(ct);

        try
        {
            var extraction = await pdfTextExtractor.ExtractPagesAsync(pdfStream, policy.MaxPdfPages, ct);
            if (extraction.PageCount <= 0 || extraction.Pages.Count == 0)
            {
                doc.MarkFailed("PDF contains no pages.", DateTime.UtcNow);
                await knowledgeRepository.SaveChangesAsync(ct);
                return;
            }

            if (extraction.PageCount > policy.MaxPdfPages)
            {
                doc.MarkFailed($"PDF exceeds the configured page limit ({extraction.PageCount} > {policy.MaxPdfPages} pages).", DateTime.UtcNow);
                await knowledgeRepository.SaveChangesAsync(ct);
                return;
            }

            var totalNonWhitespaceChars = extraction.Pages.Sum(p => p.Text.Count(ch => !char.IsWhiteSpace(ch)));
            var avgCharsPerPage = (double)totalNonWhitespaceChars / extraction.PageCount;
            if (avgCharsPerPage < MinAverageCharsPerPage)
            {
                doc.MarkFailed("No selectable text layer detected (image/scanned PDF). Please upload a text-based or OCR'd PDF.", DateTime.UtcNow);
                await knowledgeRepository.SaveChangesAsync(ct);
                return;
            }

            var candidates = textChunker.ChunkPages(doc.Title, extraction.Pages);
            if (candidates.Count == 0)
            {
                doc.MarkFailed("No meaningful text passages could be extracted from this PDF.", DateTime.UtcNow);
                await knowledgeRepository.SaveChangesAsync(ct);
                return;
            }

            var chunks = new List<KnowledgeChunk>(candidates.Count);
            for (var offset = 0; offset < candidates.Count; offset += EmbeddingBatchSize)
            {
                ct.ThrowIfCancellationRequested();

                var batch = candidates.Skip(offset).Take(EmbeddingBatchSize).ToList();
                var embeddings = await embeddingClient.EmbedBatchAsync(
                    batch.Select(c => c.Content).ToList(),
                    "RETRIEVAL_DOCUMENT",
                    ct);

                if (embeddings.Count != batch.Count)
                    throw new InvalidOperationException($"Embedding batch count mismatch: expected {batch.Count}, received {embeddings.Count}.");

                for (var i = 0; i < batch.Count; i++)
                {
                    var candidate = batch[i];
                    var chunk = KnowledgeChunk.Create(
                        doc.DocumentId,
                        candidate.ChunkIndex,
                        candidate.PageNumber,
                        candidate.Content,
                        candidate.TokenEstimate,
                        candidate.SectionHeading,
                        embeddings[i]);
                    chunks.Add(chunk);
                }

                doc.UpdateProgress(batch[^1].PageNumber, chunks.Count, DateTime.UtcNow);

                // Pacing guard to respect free-tier Gemini RPM/TPM limits cleanly on large multi-batch documents
                if (offset + EmbeddingBatchSize < candidates.Count)
                {
                    await Task.Delay(TimeSpan.FromMilliseconds(200), ct);
                }
            }

            await knowledgeRepository.ReplaceChunksAsync(doc.DocumentId, chunks, ct);
            doc.MarkIndexed(extraction.PageCount, chunks.Count, DateTime.UtcNow);

            var trackedPolicy = await policyRepository.GetTrackedPolicyAsync(ct);
            if (trackedPolicy is not null)
            {
                trackedPolicy.IncrementKnowledgeVersion(DateTime.UtcNow);
            }

            await knowledgeRepository.SaveChangesAsync(ct);
            await InvalidatePolicyAndRagCachesAsync(ct);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            doc.MarkFailed(ex.Message, DateTime.UtcNow);
            await knowledgeRepository.SaveChangesAsync(ct);
        }
    }

    private async Task InvalidatePolicyAndRagCachesAsync(CancellationToken ct)
    {
        await cacheService.RemoveAsync(RagPolicyService.ActivePolicyCacheKey, ct);
        await cacheService.RemoveByPatternAsync("rag:response:*", ct);
    }

    private static KnowledgeDocumentDto MapDocument(KnowledgeDocument doc) =>
        new(
            doc.DocumentId,
            doc.Title,
            doc.Category.ToString(),
            doc.DeckId,
            doc.Deck?.DeckName,
            doc.Sha256Hash,
            doc.FileSizeBytes,
            doc.PageCount,
            doc.ChunkCount,
            doc.Status.ToString(),
            doc.FailureReason,
            doc.LastProcessedPage,
            doc.CreatedAt,
            doc.UpdatedAt);
}
