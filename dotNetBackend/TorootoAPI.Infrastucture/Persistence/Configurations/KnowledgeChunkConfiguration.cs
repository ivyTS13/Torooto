using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Infrastucture.Persistence.Configurations;

public sealed class KnowledgeChunkConfiguration : IEntityTypeConfiguration<KnowledgeChunk>
{
    public void Configure(EntityTypeBuilder<KnowledgeChunk> builder)
    {
        builder.ToTable("knowledge_chunks");

        builder.HasKey(e => e.ChunkId).HasName("knowledge_chunks_pkey");

        builder.Property(e => e.ChunkId)
            .HasColumnName("chunk_id")
            .ValueGeneratedNever();

        builder.Property(e => e.DocumentId)
            .HasColumnName("document_id");

        builder.Property(e => e.ChunkIndex)
            .HasColumnName("chunk_index");

        builder.Property(e => e.PageNumber)
            .HasColumnName("page_number");

        builder.Property(e => e.SectionHeading)
            .HasColumnName("section_heading")
            .HasMaxLength(255);

        builder.Property(e => e.Content)
            .HasColumnName("content")
            .IsRequired();

        builder.Property(e => e.TokenEstimate)
            .HasColumnName("token_estimate");

        builder.Property(e => e.Embedding)
            .HasColumnName("embedding");

        builder.HasOne(c => c.Document)
            .WithMany(d => d.Chunks)
            .HasForeignKey(c => c.DocumentId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("knowledge_chunks_document_id_fkey");

        builder.HasQueryFilter(c => !c.Document.IsDeleted);
    }
}
