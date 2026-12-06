using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Domain.Common;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Application.UseCases;

public interface IAdminSecurityReportService
{
    Task<Result<AdminRagSecurityReportDto>> GetUsageAndSecurityReportAsync(
        int windowDays = 7,
        CancellationToken ct = default);

    Task<Result<AdminUserUsageRowDto>> UpdateUserDailyLimitAsync(
        Guid targetUserId,
        int? customDailyLimit,
        CancellationToken ct = default);

    Task<Result<AdminUserUsageRowDto>> BanUserAsync(
        Guid actingAdminId,
        Guid targetUserId,
        string? reason,
        CancellationToken ct = default);

    Task<Result<AdminUserUsageRowDto>> UnbanUserAsync(
        Guid targetUserId,
        CancellationToken ct = default);

    Task<Result<BlockedIpDto>> BlockIpAsync(
        Guid actingAdminId,
        BlockIpRequestDto request,
        CancellationToken ct = default);

    Task<Result<bool>> UnblockIpAsync(
        string ipHash,
        CancellationToken ct = default);
}

public sealed class AdminSecurityReportService(
    IUserRepository userRepository,
    IRagUsageRepository usageRepository,
    IRagPolicyRepository policyRepository,
    IBlockedIpRepository blockedIpRepository,
    ISecurityModerationGuard securityGuard) : IAdminSecurityReportService
{
    public async Task<Result<AdminRagSecurityReportDto>> GetUsageAndSecurityReportAsync(
        int windowDays = 7,
        CancellationToken ct = default)
    {
        var clampedDays = Math.Clamp(windowDays <= 0 ? 7 : windowDays, 1, 90);
        var utcNow = DateTime.UtcNow;
        var utcSince = utcNow.AddDays(-clampedDays);
        var utcTodayStart = utcNow.Date;

        var policy = await policyRepository.GetActivePolicyAsync(ct) ?? RagPolicySetting.CreateDefault(utcNow);
        var logs = await usageRepository.ListLogsSinceAsync(utcSince, ct);
        var allUsers = await userRepository.ListAllUsersAsync(ct);
        var activeBlockedIps = (await blockedIpRepository.ListActiveAsync(ct))
            .Where(b => b.IsCurrentlyEffective(utcNow))
            .OrderByDescending(b => b.CreatedAt)
            .ToList();

        var blockedByHash = activeBlockedIps
            .GroupBy(b => b.IpHash)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);

        var logsByUser = logs
            .Where(l => l.UserId.HasValue && l.UserId.Value != Guid.Empty)
            .GroupBy(l => l.UserId!.Value)
            .ToDictionary(g => g.Key, g => g.ToList());

        var userRows = allUsers
            .Select(user =>
            {
                logsByUser.TryGetValue(user.Id, out var userLogs);
                return BuildUserUsageRow(user, userLogs ?? [], policy.DailyLimitPerUser, utcTodayStart);
            })
            .Where(row => row.TotalRequests > 0 || !row.IsActive || row.CustomDailyRagLimit.HasValue || row.IsSuperuser)
            .OrderByDescending(row => row.TotalTokens)
            .ThenByDescending(row => row.TotalRequests)
            .ThenBy(row => row.Email, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var ipRows = logs
            .Where(l => !string.IsNullOrWhiteSpace(l.IpHash))
            .GroupBy(l => l.IpHash!.Trim().ToLowerInvariant())
            .Select(group =>
            {
                var ipHash = group.Key;
                blockedByHash.TryGetValue(ipHash, out var blocked);
                return BuildIpActivityRow(ipHash, group.ToList(), blocked, clampedDays);
            })
            .OrderByDescending(r => r.IsBlocked)
            .ThenByDescending(r => r.RiskFlags.Count)
            .ThenByDescending(r => r.TotalTokens)
            .ThenByDescending(r => r.TotalRequests)
            .ToList();

        var blockedDtos = activeBlockedIps
            .Select(MapBlockedIp)
            .ToList();

        var totalInputTokens = logs.Sum(l => (long)Math.Max(0, l.InputTokens));
        var totalOutputTokens = logs.Sum(l => (long)Math.Max(0, l.OutputTokens));
        var totalRequests = logs.Count;
        var cachedRequests = logs.Count(l => string.Equals(l.ProviderUsed, "Cache", StringComparison.OrdinalIgnoreCase));
        var failedRequests = logs.Count(l => !l.WasSuccess);
        var liveRequests = logs.Count(l =>
            !string.Equals(l.ProviderUsed, "Cache", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(l.ProviderUsed, "RetrievalOnly", StringComparison.OrdinalIgnoreCase));

        var summary = new AdminRagReportSummaryDto(
            WindowDays: clampedDays,
            DefaultDailyLimit: policy.DailyLimitPerUser,
            TotalRequests: totalRequests,
            LiveRequests: liveRequests,
            CachedRequests: cachedRequests,
            FailedRequests: failedRequests,
            TotalInputTokens: totalInputTokens,
            TotalOutputTokens: totalOutputTokens,
            TotalTokens: totalInputTokens + totalOutputTokens,
            EstimatedCostUsd: Math.Round(logs.Sum(l => l.EstimatedCostUsd), 6),
            ActiveBlockedIps: blockedDtos.Count,
            BannedUsers: allUsers.Count(u => !u.IsActive),
            SuspiciousUserCount: userRows.Count(u => u.RiskFlags.Count > 0),
            SuspiciousIpCount: ipRows.Count(i => i.RiskFlags.Count > 0));

        return Result.Success(new AdminRagSecurityReportDto(summary, userRows, ipRows, blockedDtos));
    }

    public async Task<Result<AdminUserUsageRowDto>> UpdateUserDailyLimitAsync(
        Guid targetUserId,
        int? customDailyLimit,
        CancellationToken ct = default)
    {
        if (customDailyLimit.HasValue && (customDailyLimit.Value < 0 || customDailyLimit.Value > 500))
            return Result.Failure<AdminUserUsageRowDto>(DomainError.Validation("Custom daily RAG limit must be between 0 and 500."));

        var user = await userRepository.GetTrackedUserByIdAsync(targetUserId, ct);
        if (user is null)
            return Result.Failure<AdminUserUsageRowDto>(DomainError.NotFound($"User '{targetUserId}' was not found."));

        user.SetCustomDailyRagLimit(customDailyLimit);
        await userRepository.UpdateUserAsync(user, ct);
        await securityGuard.InvalidateUserCacheAsync(targetUserId, ct);

        return await BuildSingleUserSnapshotAsync(user, ct);
    }

    public async Task<Result<AdminUserUsageRowDto>> BanUserAsync(
        Guid actingAdminId,
        Guid targetUserId,
        string? reason,
        CancellationToken ct = default)
    {
        if (actingAdminId == targetUserId)
            return Result.Failure<AdminUserUsageRowDto>(DomainError.Validation("You cannot ban your own administrator account."));

        var user = await userRepository.GetTrackedUserByIdAsync(targetUserId, ct);
        if (user is null)
            return Result.Failure<AdminUserUsageRowDto>(DomainError.NotFound($"User '{targetUserId}' was not found."));

        if (user.IsSuperuser)
            return Result.Failure<AdminUserUsageRowDto>(DomainError.Forbidden("Superuser accounts cannot be banned."));

        user.Ban(reason, DateTime.UtcNow);
        await userRepository.UpdateUserAsync(user, ct);
        await securityGuard.InvalidateUserCacheAsync(targetUserId, ct);

        return await BuildSingleUserSnapshotAsync(user, ct);
    }

    public async Task<Result<AdminUserUsageRowDto>> UnbanUserAsync(
        Guid targetUserId,
        CancellationToken ct = default)
    {
        var user = await userRepository.GetTrackedUserByIdAsync(targetUserId, ct);
        if (user is null)
            return Result.Failure<AdminUserUsageRowDto>(DomainError.NotFound($"User '{targetUserId}' was not found."));

        user.Unban();
        await userRepository.UpdateUserAsync(user, ct);
        await securityGuard.InvalidateUserCacheAsync(targetUserId, ct);

        return await BuildSingleUserSnapshotAsync(user, ct);
    }

    public async Task<Result<BlockedIpDto>> BlockIpAsync(
        Guid actingAdminId,
        BlockIpRequestDto request,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.IpHash))
            return Result.Failure<BlockedIpDto>(DomainError.Validation("An IP hash is required."));

        var normalizedHash = request.IpHash.Trim().ToLowerInvariant();
        if (normalizedHash.Length < 8 || normalizedHash.Length > 128)
            return Result.Failure<BlockedIpDto>(DomainError.Validation("IP hash must be between 8 and 128 characters."));

        if (request.ExpiresHours.HasValue && (request.ExpiresHours.Value < 1 || request.ExpiresHours.Value > 8760))
            return Result.Failure<BlockedIpDto>(DomainError.Validation("Block expiration hours must be between 1 and 8760."));

        var utcNow = DateTime.UtcNow;
        DateTime? expiresAt = request.ExpiresHours.HasValue
            ? utcNow.AddHours(request.ExpiresHours.Value)
            : null;

        var existing = await blockedIpRepository.GetByIpHashAsync(normalizedHash, ct);
        if (existing is null)
        {
            existing = BlockedIp.Create(
                normalizedHash,
                request.IpPreview,
                request.Reason,
                actingAdminId,
                utcNow,
                expiresAt);
            await blockedIpRepository.AddAsync(existing, ct);
        }
        else
        {
            existing.Reblock(
                request.IpPreview,
                request.Reason,
                actingAdminId,
                utcNow,
                expiresAt);
        }

        await blockedIpRepository.SaveChangesAsync(ct);
        await securityGuard.InvalidateIpCacheAsync(normalizedHash, ct);

        return Result.Success(MapBlockedIp(existing));
    }

    public async Task<Result<bool>> UnblockIpAsync(
        string ipHash,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(ipHash))
            return Result.Failure<bool>(DomainError.Validation("An IP hash is required."));

        var normalizedHash = ipHash.Trim().ToLowerInvariant();
        var existing = await blockedIpRepository.GetByIpHashAsync(normalizedHash, ct);
        if (existing is null || !existing.IsActive)
            return Result.Failure<bool>(DomainError.NotFound($"No active IP block found for '{normalizedHash}'."));

        existing.Unblock();
        await blockedIpRepository.SaveChangesAsync(ct);
        await securityGuard.InvalidateIpCacheAsync(normalizedHash, ct);

        return Result.Success(true);
    }

    private async Task<Result<AdminUserUsageRowDto>> BuildSingleUserSnapshotAsync(User user, CancellationToken ct)
    {
        var utcNow = DateTime.UtcNow;
        var policy = await policyRepository.GetActivePolicyAsync(ct) ?? RagPolicySetting.CreateDefault(utcNow);
        var logs = (await usageRepository.ListLogsSinceAsync(utcNow.AddDays(-7), ct))
            .Where(l => l.UserId == user.Id)
            .ToList();

        return Result.Success(BuildUserUsageRow(user, logs, policy.DailyLimitPerUser, utcNow.Date));
    }

    private static AdminUserUsageRowDto BuildUserUsageRow(
        User user,
        List<RagUsageLog> userLogs,
        int defaultDailyLimit,
        DateTime utcTodayStart)
    {
        var inputTokens = userLogs.Sum(l => (long)Math.Max(0, l.InputTokens));
        var outputTokens = userLogs.Sum(l => (long)Math.Max(0, l.OutputTokens));
        var totalTokens = inputTokens + outputTokens;
        var totalRequests = userLogs.Count;
        var cachedRequests = userLogs.Count(l => string.Equals(l.ProviderUsed, "Cache", StringComparison.OrdinalIgnoreCase));
        var failedRequests = userLogs.Count(l => !l.WasSuccess);
        var liveRequests = userLogs.Count(l =>
            !string.Equals(l.ProviderUsed, "Cache", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(l.ProviderUsed, "RetrievalOnly", StringComparison.OrdinalIgnoreCase));

        var requestsToday = userLogs.Count(l =>
            l.CreatedAt >= utcTodayStart &&
            l.WasSuccess &&
            !string.Equals(l.ProviderUsed, "Cache", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(l.ProviderUsed, "RetrievalOnly", StringComparison.OrdinalIgnoreCase));

        var distinctIps = userLogs
            .Select(l => l.IpHash)
            .Where(h => !string.IsNullOrWhiteSpace(h))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Count();

        var lastActivity = userLogs.Count > 0 ? userLogs.Max(l => (DateTime?)l.CreatedAt) : null;

        var flags = new List<string>();
        if (totalTokens >= 40_000)
            flags.Add("HIGH_TOKEN_SPEND");
        if (distinctIps >= 4)
            flags.Add("MULTI_IP_HOPPING");
        if (failedRequests >= 5 && totalRequests > 0 && (double)failedRequests / totalRequests >= 0.4)
            flags.Add("HIGH_FAILURE_RATE");

        return new AdminUserUsageRowDto(
            UserId: user.Id,
            Email: user.Email,
            Name: user.Name,
            IsActive: user.IsActive,
            IsSuperuser: user.IsSuperuser,
            CustomDailyRagLimit: user.CustomDailyRagLimit,
            EffectiveDailyLimit: user.CustomDailyRagLimit ?? defaultDailyLimit,
            BanReason: user.BanReason,
            BannedAt: user.BannedAt,
            TotalRequests: totalRequests,
            LiveRequests: liveRequests,
            CachedRequests: cachedRequests,
            FailedRequests: failedRequests,
            RequestsToday: requestsToday,
            InputTokens: inputTokens,
            OutputTokens: outputTokens,
            TotalTokens: totalTokens,
            EstimatedCostUsd: Math.Round(userLogs.Sum(l => l.EstimatedCostUsd), 6),
            DistinctIpCount: distinctIps,
            LastActivityUtc: lastActivity,
            RiskFlags: flags);
    }

    private static AdminIpActivityRowDto BuildIpActivityRow(
        string ipHash,
        List<RagUsageLog> ipLogs,
        BlockedIp? blocked,
        int windowDays)
    {
        var inputTokens = ipLogs.Sum(l => (long)Math.Max(0, l.InputTokens));
        var outputTokens = ipLogs.Sum(l => (long)Math.Max(0, l.OutputTokens));
        var totalTokens = inputTokens + outputTokens;
        var totalRequests = ipLogs.Count;
        var failedRequests = ipLogs.Count(l => !l.WasSuccess);
        var distinctUsers = ipLogs
            .Where(l => l.UserId.HasValue && l.UserId.Value != Guid.Empty)
            .Select(l => l.UserId!.Value)
            .Distinct()
            .Count();

        var latestPreview = ipLogs
            .OrderByDescending(l => l.CreatedAt)
            .Select(l => l.IpPreview)
            .FirstOrDefault(p => !string.IsNullOrWhiteSpace(p));

        var displayPreview = !string.IsNullOrWhiteSpace(latestPreview)
            ? latestPreview
            : !string.IsNullOrWhiteSpace(blocked?.IpPreview)
                ? blocked.IpPreview!
                : $"hash:{ipHash[..Math.Min(10, ipHash.Length)]}…";

        var volumeThreshold = windowDays <= 1 ? 15 : 30;
        var flags = new List<string>();
        if (distinctUsers >= 3)
            flags.Add("MULTI_ACCOUNT");
        if (totalRequests >= volumeThreshold)
            flags.Add("HIGH_VOLUME");
        if (failedRequests >= 5 && totalRequests > 0 && (double)failedRequests / totalRequests >= 0.4)
            flags.Add("HIGH_FAILURE_RATE");
        if (totalTokens >= 50_000)
            flags.Add("HIGH_TOKEN_SPEND");

        return new AdminIpActivityRowDto(
            IpHash: ipHash,
            IpPreview: displayPreview,
            IsBlocked: blocked is not null,
            BlockReason: blocked?.Reason,
            BlockExpiresAt: blocked?.ExpiresAt,
            DistinctUserCount: distinctUsers,
            TotalRequests: totalRequests,
            FailedRequests: failedRequests,
            InputTokens: inputTokens,
            OutputTokens: outputTokens,
            TotalTokens: totalTokens,
            EstimatedCostUsd: Math.Round(ipLogs.Sum(l => l.EstimatedCostUsd), 6),
            LastSeenUtc: ipLogs.Max(l => l.CreatedAt),
            RiskFlags: flags);
    }

    private static BlockedIpDto MapBlockedIp(BlockedIp entity) =>
        new(
            entity.BlockedIpId,
            entity.IpHash,
            !string.IsNullOrWhiteSpace(entity.IpPreview)
                ? entity.IpPreview!
                : $"hash:{entity.IpHash[..Math.Min(10, entity.IpHash.Length)]}…",
            entity.Reason,
            entity.IsActive,
            entity.CreatedAt,
            entity.ExpiresAt);
}
