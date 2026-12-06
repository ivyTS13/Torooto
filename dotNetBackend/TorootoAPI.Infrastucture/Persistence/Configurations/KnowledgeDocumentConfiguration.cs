using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Infrastucture.Persistence.Configurations;

public sealed class KnowledgeDocumentConfiguration : IEntityTypeConfiguration<KnowledgeDocument>
{
    public void Configure(EntityTypeBuilder<KnowledgeDocument> builder)
    {
        builder.ToTable("knowledge_documents");

        builder.HasKey(e => e.DocumentId).HasName("knowledge_documents_pkey");

        builder.Property(e => e.DocumentId)
            .HasColumnName("document_id")
            .ValueGeneratedNever();

        builder.Property(e => e.Title)
            .HasColumnName("title")
            .HasMaxLength(255)
            .IsRequired();

        builder.Property(e => e.Category)
            .HasColumnName("category")
            .HasConversion<int>();

        builder.Property(e => e.DeckId)
            .HasColumnName("deck_id");

        builder.Property(e => e.Sha256Hash)
            .HasColumnName("sha256_hash")
            .HasMaxLength(64)
            .IsRequired();

        builder.Property(e => e.FileSizeBytes)
            .HasColumnName("file_size_bytes");

        builder.Property(e => e.PageCount)
            .HasColumnName("page_count");

        builder.Property(e => e.ChunkCount)
            .HasColumnName("chunk_count");

        builder.Property(e => e.Status)
            .HasColumnName("status")
            .HasConversion<int>();

        builder.Property(e => e.FailureReason)
            .HasColumnName("failure_reason");

        builder.Property(e => e.LastProcessedPage)
            .HasColumnName("last_processed_page");

        builder.Property(e => e.IsDeleted)
            .HasColumnName("is_deleted");

        builder.Property(e => e.DeletedAt)
            .HasColumnName("deleted_at");

        builder.Property(e => e.CreatedAt)
            .HasColumnName("created_at");

        builder.Property(e => e.UpdatedAt)
            .HasColumnName("updated_at");

        builder.HasOne(d => d.Deck)
            .WithMany()
            .HasForeignKey(d => d.DeckId)
            .OnDelete(DeleteBehavior.SetNull)
            .HasConstraintName("knowledge_documents_deck_id_fkey");

        builder.Navigation(d => d.Chunks).UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.HasQueryFilter(e => !e.IsDeleted);
    }
}
