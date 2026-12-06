using Microsoft.EntityFrameworkCore;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Domain.Models;
using TorootoAPI.Infrastucture.Models;

namespace TorootoAPI.Infrastucture.Repositories;

public sealed class RagUsageRepository(TorootoDBContext context) : IRagUsageRepository
{
    public async Task AddUsageLogAsync(RagUsageLog log, CancellationToken ct = default)
    {
        await context.RagUsageLogs.AddAsync(log, ct);
        await context.SaveChangesAsync(ct);
    }

    public async Task<int> CountDailyUsageAsync(
        Guid? userId,
        string? ipHash,
        DateTime utcDayStart,
        CancellationToken ct = default)
    {
        var query = context.RagUsageLogs
            .AsNoTracking()
            .Where(l =>
                l.CreatedAt >= utcDayStart &&
                l.WasSuccess &&
                l.ProviderUsed != "Cache" &&
                l.ProviderUsed != "RetrievalOnly");

        if (userId.HasValue && userId.Value != Guid.Empty)
        {
            return await query.CountAsync(l => l.UserId == userId.Value, ct);
        }

        if (!string.IsNullOrWhiteSpace(ipHash))
        {
            return await query.CountAsync(l => l.IpHash == ipHash, ct);
        }

        return 0;
    }

    public async Task<int> CountGlobalDailyUsageAsync(DateTime utcDayStart, CancellationToken ct = default)
    {
        return await context.RagUsageLogs
            .AsNoTracking()
            .CountAsync(l =>
                l.CreatedAt >= utcDayStart &&
                l.WasSuccess &&
                l.ProviderUsed != "Cache" &&
                l.ProviderUsed != "RetrievalOnly",
                ct);
    }

    public async Task<DateTime?> GetLastUsageTimestampAsync(
        Guid? userId,
        string? ipHash,
        CancellationToken ct = default)
    {
        var query = context.RagUsageLogs
            .AsNoTracking()
            .Where(l =>
                l.ProviderUsed != "Cache" &&
                l.ProviderUsed != "RetrievalOnly");

        if (userId.HasValue && userId.Value != Guid.Empty)
        {
            return await query
                .Where(l => l.UserId == userId.Value)
                .OrderByDescending(l => l.CreatedAt)
                .Select(l => (DateTime?)l.CreatedAt)
                .FirstOrDefaultAsync(ct);
        }

        if (!string.IsNullOrWhiteSpace(ipHash))
        {
            return await query
                .Where(l => l.IpHash == ipHash)
                .OrderByDescending(l => l.CreatedAt)
                .Select(l => (DateTime?)l.CreatedAt)
                .FirstOrDefaultAsync(ct);
        }

        return null;
    }

    public async Task<List<RagUsageLog>> ListLogsSinceAsync(DateTime utcSince, CancellationToken ct = default)
    {
        return await context.RagUsageLogs
            .AsNoTracking()
            .Where(l => l.CreatedAt >= utcSince)
            .OrderByDescending(l => l.CreatedAt)
            .ToListAsync(ct);
    }
}
