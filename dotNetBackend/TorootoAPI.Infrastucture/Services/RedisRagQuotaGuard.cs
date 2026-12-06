using Microsoft.Extensions.Logging;
using StackExchange.Redis;
using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Infrastucture.Services;

public sealed class RedisRagQuotaGuard(
    ILogger<RedisRagQuotaGuard> logger,
    IRagUsageRepository usageRepository,
    IConnectionMultiplexer? connectionMultiplexer = null) : IRagQuotaGuard
{
    // Atomic reservation script: lock -> cooldown -> user limit -> global limit -> increment
    private const string ReserveLua = """
        if redis.call('EXISTS', KEYS[1]) == 1 then
            return { 0, 'Rag.ConcurrentRequest', 0, 0 }
        end

        local cooldownTtl = redis.call('TTL', KEYS[2])
        if cooldownTtl and cooldownTtl > 0 then
            local usedUser = tonumber(redis.call('GET', KEYS[3]) or '0')
            local remUser = math.max(0, tonumber(ARGV[2]) - usedUser)
            return { 0, 'Rag.CooldownActive', cooldownTtl, remUser }
        end

        local userUsed = tonumber(redis.call('GET', KEYS[3]) or '0')
        local userLimit = tonumber(ARGV[2])
        if userUsed >= userLimit then
            return { 0, 'Rag.UserLimitReached', 0, 0 }
        end

        local globalUsed = tonumber(redis.call('GET', KEYS[4]) or '0')
        local globalLimit = tonumber(ARGV[3])
        if globalUsed >= globalLimit then
            return { 0, 'Rag.GlobalCapReached', 0, math.max(0, userLimit - userUsed) }
        end

        redis.call('SET', KEYS[1], ARGV[1], 'EX', 45)

        local nextUser = redis.call('INCR', KEYS[3])
        if nextUser == 1 then
            redis.call('EXPIRE', KEYS[3], tonumber(ARGV[5]))
        end

        local nextGlobal = redis.call('INCR', KEYS[4])
        if nextGlobal == 1 then
            redis.call('EXPIRE', KEYS[4], tonumber(ARGV[5]))
        end

        local cooldownSecs = tonumber(ARGV[4])
        if cooldownSecs > 0 then
            redis.call('SET', KEYS[2], '1', 'EX', cooldownSecs)
        end

        return { 1, 'OK', 0, math.max(0, userLimit - nextUser) }
        """;

    private const string ReleaseLockLua = """
        if redis.call('GET', KEYS[1]) == ARGV[1] then
            return redis.call('DEL', KEYS[1])
        end
        return 0
        """;

    private const string RefundCreditLua = """
        local u = tonumber(redis.call('GET', KEYS[1]) or '0')
        if u > 0 then redis.call('DECR', KEYS[1]) end
        local g = tonumber(redis.call('GET', KEYS[2]) or '0')
        if g > 0 then redis.call('DECR', KEYS[2]) end
        redis.call('DEL', KEYS[3])
        return 1
        """;

    public async Task<RagQuotaStatusDto> GetQuotaStatusAsync(
        RagQuotaActor actor,
        RagPolicySetting policy,
        CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();

        var utcNow = DateTime.UtcNow;
        var dayStart = utcNow.Date;
        var nextReset = dayStart.AddDays(1);
        var userLimit = actor.IsAuthenticated
            ? (actor.CustomDailyLimit ?? policy.DailyLimitPerUser)
            : (policy.AllowGuestAccess ? policy.GuestDailyLimitPerIp : 0);

        if (connectionMultiplexer is { IsConnected: true })
        {
            try
            {
                var db = connectionMultiplexer.GetDatabase();
                var userKey = BuildUserDayKey(actor, utcNow);
                var cooldownKey = BuildCooldownKey(actor);

                var usedRaw = await db.StringGetAsync(userKey);
                var cooldownTtl = await db.KeyTimeToLiveAsync(cooldownKey);

                var used = usedRaw.HasValue && int.TryParse(usedRaw.ToString(), out var parsed) ? parsed : 0;
                var remaining = Math.Max(0, userLimit - used);
                var cooldownLeft = cooldownTtl.HasValue && cooldownTtl.Value.TotalSeconds > 0
                    ? (int)Math.Ceiling(cooldownTtl.Value.TotalSeconds)
                    : 0;

                return new RagQuotaStatusDto(
                    policy.IsEnabled,
                    userLimit,
                    used,
                    remaining,
                    policy.CooldownSeconds,
                    cooldownLeft,
                    nextReset,
                    policy.AllowGuestAccess,
                    policy.MaxQuestionLength);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Redis unavailable reading quota status; falling back to PostgreSQL usage count.");
            }
        }

        // PostgreSQL fallback when Redis is unavailable
        var dbUsed = await usageRepository.CountDailyUsageAsync(actor.UserId, actor.IpHash, dayStart, ct);
        var lastUsed = await usageRepository.GetLastUsageTimestampAsync(actor.UserId, actor.IpHash, ct);
        var cooldownRemaining = 0;
        if (lastUsed.HasValue && policy.CooldownSeconds > 0)
        {
            var elapsed = (utcNow - lastUsed.Value).TotalSeconds;
            if (elapsed < policy.CooldownSeconds)
            {
                cooldownRemaining = (int)Math.Ceiling(policy.CooldownSeconds - elapsed);
            }
        }

        return new RagQuotaStatusDto(
            policy.IsEnabled,
            userLimit,
            dbUsed,
            Math.Max(0, userLimit - dbUsed),
            policy.CooldownSeconds,
            cooldownRemaining,
            nextReset,
            policy.AllowGuestAccess,
            policy.MaxQuestionLength);
    }

    public async Task<QuotaReservationResult> TryReserveAsync(
        RagQuotaActor actor,
        RagPolicySetting policy,
        CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();

        var utcNow = DateTime.UtcNow;
        var dayStart = utcNow.Date;
        var nextReset = dayStart.AddDays(1);
        var ttlSeconds = Math.Max(60, (int)Math.Ceiling((nextReset - utcNow).TotalSeconds) + 60);
        var userLimit = actor.IsAuthenticated
            ? (actor.CustomDailyLimit ?? policy.DailyLimitPerUser)
            : (policy.AllowGuestAccess ? policy.GuestDailyLimitPerIp : 0);

        if (connectionMultiplexer is { IsConnected: true })
        {
            try
            {
                var db = connectionMultiplexer.GetDatabase();
                var lockToken = Guid.NewGuid().ToString("N");
                var keys = new RedisKey[]
                {
                    BuildLockKey(actor),
                    BuildCooldownKey(actor),
                    BuildUserDayKey(actor, utcNow),
                    BuildGlobalDayKey(utcNow)
                };
                var values = new RedisValue[]
                {
                    lockToken,
                    userLimit,
                    policy.GlobalDailyLimit,
                    policy.CooldownSeconds,
                    ttlSeconds
                };

                var result = (RedisResult[]?)await db.ScriptEvaluateAsync(ReserveLua, keys, values);
                if (result is { Length: >= 4 })
                {
                    var allowed = (int)result[0] == 1;
                    var code = result[1].ToString();
                    var cooldownLeft = (int)result[2];
                    var remaining = (int)result[3];

                    var message = code switch
                    {
                        "Rag.ConcurrentRequest" => "Another AI consultation is already streaming for your session. Please wait a moment.",
                        "Rag.CooldownActive" => $"Please wait {cooldownLeft}s before consulting the archive again.",
                        "Rag.UserLimitReached" => $"You have reached your daily limit of {userLimit} consultations. Cached readings remain free.",
                        "Rag.GlobalCapReached" => "Global daily AI quota reached; returning grounded card meanings and archive excerpts.",
                        _ => null
                    };

                    return new QuotaReservationResult(
                        allowed,
                        allowed ? null : code,
                        message,
                        remaining,
                        cooldownLeft,
                        nextReset,
                        allowed ? lockToken : null);
                }
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Redis unavailable during quota reservation; falling back to PostgreSQL quota check.");
            }
        }

        // PostgreSQL fallback
        var userUsed = await usageRepository.CountDailyUsageAsync(actor.UserId, actor.IpHash, dayStart, ct);
        if (userUsed >= userLimit)
        {
            return new QuotaReservationResult(
                false,
                "Rag.UserLimitReached",
                $"You have reached your daily limit of {userLimit} consultations. Cached readings remain free.",
                0,
                0,
                nextReset,
                null);
        }

        var lastUsed = await usageRepository.GetLastUsageTimestampAsync(actor.UserId, actor.IpHash, ct);
        if (lastUsed.HasValue && policy.CooldownSeconds > 0)
        {
            var elapsed = (utcNow - lastUsed.Value).TotalSeconds;
            if (elapsed < policy.CooldownSeconds)
            {
                var left = (int)Math.Ceiling(policy.CooldownSeconds - elapsed);
                return new QuotaReservationResult(
                    false,
                    "Rag.CooldownActive",
                    $"Please wait {left}s before consulting the archive again.",
                    Math.Max(0, userLimit - userUsed),
                    left,
                    nextReset,
                    null);
            }
        }

        var globalUsed = await usageRepository.CountGlobalDailyUsageAsync(dayStart, ct);
        if (globalUsed >= policy.GlobalDailyLimit)
        {
            return new QuotaReservationResult(
                false,
                "Rag.GlobalCapReached",
                "Global daily AI quota reached.",
                Math.Max(0, userLimit - userUsed),
                0,
                nextReset,
                null);
        }

        return new QuotaReservationResult(
            true,
            null,
            null,
            Math.Max(0, userLimit - (userUsed + 1)),
            0,
            nextReset,
            null);
    }

    public async Task ReleaseLockAsync(RagQuotaActor actor, string? lockToken, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(lockToken) || connectionMultiplexer is not { IsConnected: true })
            return;

        try
        {
            var db = connectionMultiplexer.GetDatabase();
            await db.ScriptEvaluateAsync(
                ReleaseLockLua,
                [BuildLockKey(actor)],
                [lockToken]);
        }
        catch (Exception ex)
        {
            logger.LogDebug(ex, "Failed releasing Redis RAG lock cleanly.");
        }
    }

    public async Task RefundCreditAsync(RagQuotaActor actor, CancellationToken ct = default)
    {
        if (connectionMultiplexer is not { IsConnected: true })
            return;

        try
        {
            var utcNow = DateTime.UtcNow;
            var db = connectionMultiplexer.GetDatabase();
            await db.ScriptEvaluateAsync(
                RefundCreditLua,
                [BuildUserDayKey(actor, utcNow), BuildGlobalDayKey(utcNow), BuildCooldownKey(actor)]);
        }
        catch (Exception ex)
        {
            logger.LogDebug(ex, "Failed refunding Redis RAG quota credit.");
        }
    }

    private static RedisKey BuildLockKey(RagQuotaActor actor) => $"rag:lock:{actor.ActorKey}";
    private static RedisKey BuildCooldownKey(RagQuotaActor actor) => $"rag:cooldown:{actor.ActorKey}";
    private static RedisKey BuildUserDayKey(RagQuotaActor actor, DateTime utcNow) => $"rag:quota:user:{actor.ActorKey}:{utcNow:yyyyMMdd}";
    private static RedisKey BuildGlobalDayKey(DateTime utcNow) => $"rag:quota:global:{utcNow:yyyyMMdd}";
}
