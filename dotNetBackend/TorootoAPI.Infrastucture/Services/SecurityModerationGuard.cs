using TorootoAPI.Application.Interfaces;

namespace TorootoAPI.Infrastucture.Services;

public sealed class SecurityModerationGuard(
    IUserRepository userRepository,
    IBlockedIpRepository blockedIpRepository,
    ICacheService cacheService) : ISecurityModerationGuard
{
    private static readonly TimeSpan ModerationCacheTtl = TimeSpan.FromMinutes(5);

    public async Task<UserAccessState> GetUserAccessStateAsync(Guid userId, CancellationToken ct = default)
    {
        if (userId == Guid.Empty)
            return new UserAccessState(false, false, false, null, null);

        var cacheKey = BuildUserCacheKey(userId);
        var cached = await cacheService.GetAsync<CachedUserAccessState>(cacheKey, ct);
        if (cached is not null)
        {
            return new UserAccessState(
                cached.Exists,
                cached.IsActive,
                cached.IsSuperuser,
                cached.CustomDailyRagLimit,
                cached.BanReason);
        }

        var user = await userRepository.GetUserByIdAsync(userId, ct);
        var state = user is null
            ? new UserAccessState(false, false, false, null, null)
            : new UserAccessState(true, user.IsActive, user.IsSuperuser, user.CustomDailyRagLimit, user.BanReason);

        await cacheService.SetAsync(
            cacheKey,
            new CachedUserAccessState(state.Exists, state.IsActive, state.IsSuperuser, state.CustomDailyRagLimit, state.BanReason),
            ModerationCacheTtl,
            null,
            ct);

        return state;
    }

    public async Task<bool> IsIpBlockedAsync(string ipHash, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(ipHash))
            return false;

        var normalized = ipHash.Trim().ToLowerInvariant();
        var cacheKey = BuildIpCacheKey(normalized);
        var cached = await cacheService.GetAsync<CachedIpBlockState>(cacheKey, ct);
        var utcNow = DateTime.UtcNow;

        if (cached is not null)
            return cached.IsActive && (!cached.ExpiresAt.HasValue || cached.ExpiresAt.Value > utcNow);

        var record = await blockedIpRepository.GetByIpHashAsync(normalized, ct);
        var isBlocked = record is not null && record.IsCurrentlyEffective(utcNow);

        await cacheService.SetAsync(
            cacheKey,
            new CachedIpBlockState(record?.IsActive ?? false, record?.ExpiresAt),
            ModerationCacheTtl,
            null,
            ct);

        return isBlocked;
    }

    public async Task InvalidateUserCacheAsync(Guid userId, CancellationToken ct = default)
    {
        if (userId != Guid.Empty)
        {
            await cacheService.RemoveAsync(BuildUserCacheKey(userId), ct);
        }
    }

    public async Task InvalidateIpCacheAsync(string ipHash, CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(ipHash))
        {
            await cacheService.RemoveAsync(BuildIpCacheKey(ipHash.Trim().ToLowerInvariant()), ct);
        }
    }

    private static string BuildUserCacheKey(Guid userId) => $"security:user:{userId:N}";
    private static string BuildIpCacheKey(string ipHash) => $"security:ipblock:{ipHash}";

    private sealed record CachedUserAccessState(
        bool Exists,
        bool IsActive,
        bool IsSuperuser,
        int? CustomDailyRagLimit,
        string? BanReason);

    private sealed record CachedIpBlockState(bool IsActive, DateTime? ExpiresAt);
}
