namespace TorootoAPI.Domain.Models;

public class BlockedIp
{
    private BlockedIp() { }

    public Guid BlockedIpId { get; private set; }
    public string IpHash { get; private set; } = null!;
    public string? IpPreview { get; private set; }
    public string? Reason { get; private set; }
    public Guid? BlockedByUserId { get; private set; }
    public bool IsActive { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? ExpiresAt { get; private set; }

    public virtual User? BlockedByUser { get; private set; }

    public static BlockedIp Create(
        string ipHash,
        string? ipPreview,
        string? reason,
        Guid? blockedByUserId,
        DateTime utcNow,
        DateTime? expiresAt = null)
    {
        if (string.IsNullOrWhiteSpace(ipHash))
            throw new ArgumentException("IpHash is required.", nameof(ipHash));

        return new BlockedIp
        {
            BlockedIpId = Guid.NewGuid(),
            IpHash = ipHash.Trim().ToLowerInvariant(),
            IpPreview = NormalizeOptional(ipPreview, 64),
            Reason = NormalizeOptional(reason, 300),
            BlockedByUserId = blockedByUserId,
            IsActive = true,
            CreatedAt = utcNow,
            ExpiresAt = expiresAt
        };
    }

    public void Reblock(
        string? ipPreview,
        string? reason,
        Guid? blockedByUserId,
        DateTime utcNow,
        DateTime? expiresAt = null)
    {
        if (!string.IsNullOrWhiteSpace(ipPreview))
            IpPreview = NormalizeOptional(ipPreview, 64);

        Reason = NormalizeOptional(reason, 300);
        BlockedByUserId = blockedByUserId;
        IsActive = true;
        CreatedAt = utcNow;
        ExpiresAt = expiresAt;
    }

    public void Unblock()
    {
        IsActive = false;
    }

    public bool IsCurrentlyEffective(DateTime utcNow) =>
        IsActive && (!ExpiresAt.HasValue || ExpiresAt.Value > utcNow);

    private static string? NormalizeOptional(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        var trimmed = value.Trim();
        return trimmed.Length > maxLength ? trimmed[..maxLength] : trimmed;
    }
}
