using Microsoft.EntityFrameworkCore;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Domain.Enums;
using TorootoAPI.Domain.Models;
using TorootoAPI.Infrastucture.Models;

namespace TorootoAPI.Infrastucture.Repositories;

public sealed class RagPolicyRepository(TorootoDBContext context) : IRagPolicyRepository
{
    public async Task<RagPolicySetting?> GetActivePolicyAsync(CancellationToken ct = default)
    {
        return await context.RagPolicySettings
            .AsNoTracking()
            .OrderBy(s => s.SettingId)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<RagPolicySetting?> GetTrackedPolicyAsync(CancellationToken ct = default)
    {
        return await context.RagPolicySettings
            .OrderBy(s => s.SettingId)
            .FirstOrDefaultAsync(ct);
    }

    public async Task AddAsync(RagPolicySetting policy, CancellationToken ct = default)
    {
        await context.RagPolicySettings.AddAsync(policy, ct);
    }

    public async Task SaveChangesAsync(CancellationToken ct = default)
    {
        await context.SaveChangesAsync(ct);
    }
}

public sealed class KnowledgeRepository(TorootoDBContext context) : IKnowledgeRepository
{
    public async Task<KnowledgeDocument?> GetDocumentByIdAsync(Guid documentId, CancellationToken ct = default)
    {
        return await context.KnowledgeDocuments
            .Include(d => d.Deck)
            .FirstOrDefaultAsync(d => d.DocumentId == documentId, ct);
    }

    public async Task<KnowledgeDocument?> GetDocumentWithChunksAsync(
        Guid documentId,
        int maxChunks = 100,
        CancellationToken ct = default)
    {
        return await context.KnowledgeDocuments
            .AsNoTracking()
            .Include(d => d.Deck)
            .Include(d => d.Chunks.OrderBy(c => c.ChunkIndex).Take(maxChunks))
            .AsSplitQuery()
            .FirstOrDefaultAsync(d => d.DocumentId == documentId, ct);
    }

    public async Task<KnowledgeDocument?> GetActiveBySha256Async(string sha256Hash, CancellationToken ct = default)
    {
        var normalized = sha256Hash.Trim().ToLowerInvariant();
        return await context.KnowledgeDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.Sha256Hash == normalized, ct);
    }

    public async Task<List<KnowledgeDocument>> ListDocumentsAsync(
        KnowledgeCategory? category = null,
        CancellationToken ct = default)
    {
        var query = context.KnowledgeDocuments
            .AsNoTracking()
            .Include(d => d.Deck)
            .AsQueryable();

        if (category.HasValue)
        {
            query = query.Where(d => d.Category == category.Value);
        }

        return await query
            .OrderByDescending(d => d.CreatedAt)
            .ToListAsync(ct);
    }

    public async Task<List<KnowledgeDocument>> ListStaleInFlightDocumentsAsync(CancellationToken ct = default)
    {
        var cutoff = DateTime.UtcNow.AddMinutes(-2);
        return await context.KnowledgeDocuments
            .Where(d =>
                (d.Status == KnowledgeDocumentStatus.Pending || d.Status == KnowledgeDocumentStatus.Processing) &&
                d.UpdatedAt < cutoff)
            .ToListAsync(ct);
    }

    public async Task AddDocumentAsync(KnowledgeDocument document, CancellationToken ct = default)
    {
        await context.KnowledgeDocuments.AddAsync(document, ct);
    }

    public async Task ReplaceChunksAsync(
        Guid documentId,
        IReadOnlyList<KnowledgeChunk> chunks,
        CancellationToken ct = default)
    {
        var existing = await context.KnowledgeChunks
            .Where(c => c.DocumentId == documentId)
            .ToListAsync(ct);

        if (existing.Count > 0)
        {
            context.KnowledgeChunks.RemoveRange(existing);
        }

        if (chunks.Count > 0)
        {
            await context.KnowledgeChunks.AddRangeAsync(chunks, ct);
        }
    }

    public async Task SaveChangesAsync(CancellationToken ct = default)
    {
        await context.SaveChangesAsync(ct);
    }
}
