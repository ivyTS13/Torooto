using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Infrastucture.Persistence.Configurations;

public sealed class RagUsageLogConfiguration : IEntityTypeConfiguration<RagUsageLog>
{
    public void Configure(EntityTypeBuilder<RagUsageLog> builder)
    {
        builder.ToTable("rag_usage_logs");

        builder.HasKey(e => e.LogId).HasName("rag_usage_logs_pkey");

        builder.Property(e => e.LogId)
            .HasColumnName("log_id")
            .ValueGeneratedNever();

        builder.Property(e => e.UserId).HasColumnName("user_id");
        builder.Property(e => e.IpHash).HasColumnName("ip_hash").HasMaxLength(128);
        builder.Property(e => e.IpPreview).HasColumnName("ip_preview").HasMaxLength(64);
        builder.Property(e => e.PileId).HasColumnName("pile_id");
        builder.Property(e => e.Mode).HasColumnName("mode").HasConversion<int>();
        builder.Property(e => e.ProviderUsed).HasColumnName("provider_used").HasMaxLength(32).IsRequired();
        builder.Property(e => e.LatencyMs).HasColumnName("latency_ms");
        builder.Property(e => e.RetrievedChunkCount).HasColumnName("retrieved_chunk_count");
        builder.Property(e => e.InputTokens).HasColumnName("input_tokens");
        builder.Property(e => e.OutputTokens).HasColumnName("output_tokens");
        builder.Property(e => e.EstimatedCostUsd).HasColumnName("estimated_cost_usd").HasColumnType("numeric(12,6)");
        builder.Property(e => e.WasSuccess).HasColumnName("was_success");
        builder.Property(e => e.CreatedAt).HasColumnName("created_at");

        builder.HasOne(l => l.User)
            .WithMany()
            .HasForeignKey(l => l.UserId)
            .OnDelete(DeleteBehavior.SetNull)
            .HasConstraintName("rag_usage_logs_user_id_fkey");

        builder.HasOne(l => l.Pile)
            .WithMany()
            .HasForeignKey(l => l.PileId)
            .OnDelete(DeleteBehavior.SetNull)
            .HasConstraintName("rag_usage_logs_pile_id_fkey");
    }
}
