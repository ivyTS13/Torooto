using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Infrastucture.Persistence.Configurations;

public sealed class BlockedIpConfiguration : IEntityTypeConfiguration<BlockedIp>
{
    public void Configure(EntityTypeBuilder<BlockedIp> builder)
    {
        builder.ToTable("blocked_ips");

        builder.HasKey(e => e.BlockedIpId).HasName("blocked_ips_pkey");

        builder.Property(e => e.BlockedIpId)
            .HasColumnName("blocked_ip_id")
            .ValueGeneratedNever();

        builder.Property(e => e.IpHash)
            .HasColumnName("ip_hash")
            .HasMaxLength(128)
            .IsRequired();

        builder.Property(e => e.IpPreview)
            .HasColumnName("ip_preview")
            .HasMaxLength(64);

        builder.Property(e => e.Reason)
            .HasColumnName("reason");

        builder.Property(e => e.BlockedByUserId)
            .HasColumnName("blocked_by_user_id");

        builder.Property(e => e.IsActive)
            .HasColumnName("is_active");

        builder.Property(e => e.CreatedAt)
            .HasColumnName("created_at");

        builder.Property(e => e.ExpiresAt)
            .HasColumnName("expires_at");

        builder.HasOne(b => b.BlockedByUser)
            .WithMany()
            .HasForeignKey(b => b.BlockedByUserId)
            .OnDelete(DeleteBehavior.SetNull)
            .HasConstraintName("blocked_ips_blocked_by_user_id_fkey");
    }
}
