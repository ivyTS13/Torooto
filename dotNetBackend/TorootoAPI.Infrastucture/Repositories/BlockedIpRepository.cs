using Microsoft.EntityFrameworkCore;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Domain.Models;
using TorootoAPI.Infrastucture.Models;

namespace TorootoAPI.Infrastucture.Repositories;

public sealed class BlockedIpRepository(TorootoDBContext context) : IBlockedIpRepository
{
    public async Task<BlockedIp?> GetByIpHashAsync(string ipHash, CancellationToken ct = default)
    {
        var normalized = ipHash.Trim().ToLowerInvariant();
        return await context.BlockedIps
            .OrderByDescending(b => b.CreatedAt)
            .FirstOrDefaultAsync(b => b.IpHash == normalized, ct);
    }

    public async Task<List<BlockedIp>> ListActiveAsync(CancellationToken ct = default)
    {
        return await context.BlockedIps
            .AsNoTracking()
            .Where(b => b.IsActive)
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync(ct);
    }

    public async Task AddAsync(BlockedIp entity, CancellationToken ct = default)
    {
        await context.BlockedIps.AddAsync(entity, ct);
    }

    public async Task SaveChangesAsync(CancellationToken ct = default)
    {
        await context.SaveChangesAsync(ct);
    }
}
