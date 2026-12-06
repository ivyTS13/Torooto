using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Infrastucture.Persistence.Configurations;

public sealed class RagPolicySettingConfiguration : IEntityTypeConfiguration<RagPolicySetting>
{
    public void Configure(EntityTypeBuilder<RagPolicySetting> builder)
    {
        builder.ToTable("rag_policy_settings");

        builder.HasKey(e => e.SettingId).HasName("rag_policy_settings_pkey");

        builder.Property(e => e.SettingId)
            .HasColumnName("setting_id")
            .ValueGeneratedNever();

        builder.Property(e => e.IsEnabled).HasColumnName("is_enabled");
        builder.Property(e => e.DailyLimitPerUser).HasColumnName("daily_limit_per_user");
        builder.Property(e => e.GlobalDailyLimit).HasColumnName("global_daily_limit");
        builder.Property(e => e.CooldownSeconds).HasColumnName("cooldown_seconds");
        builder.Property(e => e.AllowGuestAccess).HasColumnName("allow_guest_access");
        builder.Property(e => e.GuestDailyLimitPerIp).HasColumnName("guest_daily_limit_per_ip");
        builder.Property(e => e.MaxQuestionLength).HasColumnName("max_question_length");
        builder.Property(e => e.TopK).HasColumnName("top_k");
        builder.Property(e => e.MinSimilarityThreshold).HasColumnName("min_similarity_threshold");
        builder.Property(e => e.MaxOutputTokens).HasColumnName("max_output_tokens");
        builder.Property(e => e.MaxPdfSizeMb).HasColumnName("max_pdf_size_mb");
        builder.Property(e => e.MaxPdfPages).HasColumnName("max_pdf_pages");
        builder.Property(e => e.PrimaryProvider).HasColumnName("primary_provider").HasConversion<int>();
        builder.Property(e => e.EnableFallback).HasColumnName("enable_fallback");
        builder.Property(e => e.KnowledgeVersion).HasColumnName("knowledge_version");
        builder.Property(e => e.UpdatedAt).HasColumnName("updated_at");
    }
}
