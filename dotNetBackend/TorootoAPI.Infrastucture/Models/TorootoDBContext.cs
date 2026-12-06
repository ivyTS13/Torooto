using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using NpgsqlTypes;
using Pgvector;
using System.Text.Json;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Infrastucture.Models;

public partial class TorootoDBContext : DbContext
{
    public TorootoDBContext(DbContextOptions<TorootoDBContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Card> Cards { get; set; }
    public virtual DbSet<Deck> Decks { get; set; }
    public virtual DbSet<Pile> Piles { get; set; }
    public virtual DbSet<PileContent> PileContents { get; set; }
    public virtual DbSet<User> Users { get; set; }
    public virtual DbSet<KnowledgeDocument> KnowledgeDocuments { get; set; }
    public virtual DbSet<KnowledgeChunk> KnowledgeChunks { get; set; }
    public virtual DbSet<RagPolicySetting> RagPolicySettings { get; set; }
    public virtual DbSet<RagUsageLog> RagUsageLogs { get; set; }
    public virtual DbSet<BlockedIp> BlockedIps { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder
            .HasPostgresEnum("auth", "aal_level", new[] { "aal1", "aal2", "aal3" })
            .HasPostgresEnum("auth", "code_challenge_method", new[] { "s256", "plain" })
            .HasPostgresEnum("auth", "factor_status", new[] { "unverified", "verified" })
            .HasPostgresEnum("auth", "factor_type", new[] { "totp", "webauthn", "phone" })
            .HasPostgresEnum("auth", "oauth_authorization_status", new[] { "pending", "approved", "denied", "expired" })
            .HasPostgresEnum("auth", "oauth_client_type", new[] { "public", "confidential" })
            .HasPostgresEnum("auth", "oauth_registration_type", new[] { "dynamic", "manual" })
            .HasPostgresEnum("auth", "oauth_response_type", new[] { "code" })
            .HasPostgresEnum("auth", "one_time_token_type", new[] { "confirmation_token", "reauthentication_token", "recovery_token", "email_change_token_new", "email_change_token_current", "phone_change_token" })
            .HasPostgresEnum("realtime", "action", new[] { "INSERT", "UPDATE", "DELETE", "TRUNCATE", "ERROR" })
            .HasPostgresEnum("realtime", "equality_op", new[] { "eq", "neq", "lt", "lte", "gt", "gte", "in", "like", "ilike", "is", "match", "imatch", "isdistinct" })
            .HasPostgresEnum("storage", "buckettype", new[] { "STANDARD", "ANALYTICS", "VECTOR" })
            .HasPostgresExtension("extensions", "pg_stat_statements")
            .HasPostgresExtension("extensions", "pgcrypto")
            .HasPostgresExtension("extensions", "uuid-ossp")
            .HasPostgresExtension("vault", "supabase_vault");

        var isNpgsql = Database.IsNpgsql();
        if (isNpgsql)
        {
            modelBuilder.HasPostgresExtension("vector");
        }

        modelBuilder.ApplyConfigurationsFromAssembly(typeof(TorootoDBContext).Assembly);
        ConfigureKnowledgeVectorMapping(modelBuilder, isNpgsql);

        OnModelCreatingPartial(modelBuilder);
    }

    private static void ConfigureKnowledgeVectorMapping(ModelBuilder modelBuilder, bool isNpgsql)
    {
        var floatArrayComparer = new ValueComparer<float[]?>(
            (a, b) => ReferenceEquals(a, b) || (a != null && b != null && a.SequenceEqual(b)),
            a => a == null ? 0 : ComputeFloatArrayHash(a),
            a => a == null ? null : a.ToArray());

        if (isNpgsql)
        {
            var halfVectorConverter = new ValueConverter<float[]?, HalfVector?>(
                arr => arr == null ? null : new HalfVector(Array.ConvertAll(arr, v => (Half)v)),
                hv => hv == null ? null : Array.ConvertAll(hv.ToArray(), h => (float)h));

            modelBuilder.Entity<KnowledgeChunk>(entity =>
            {
                entity.Property(e => e.Embedding)
                    .HasColumnType("halfvec(768)")
                    .HasConversion(halfVectorConverter, floatArrayComparer);

                entity.HasIndex(e => e.Embedding)
                    .HasMethod("hnsw")
                    .HasOperators("halfvec_cosine_ops");

                entity.Property<NpgsqlTsVector>("SearchVector")
                    .HasColumnName("search_vector")
                    .HasColumnType("tsvector")
                    .HasComputedColumnSql(
                        "to_tsvector('english', coalesce(section_heading, '') || ' ' || content)",
                        stored: true);

                entity.HasIndex("SearchVector")
                    .HasMethod("gin");
            });

            return;
        }

        var jsonVectorConverter = new ValueConverter<float[]?, string?>(
            arr => arr == null ? null : JsonSerializer.Serialize(arr, (JsonSerializerOptions?)null),
            json => string.IsNullOrEmpty(json) ? null : JsonSerializer.Deserialize<float[]>(json, (JsonSerializerOptions?)null));

        modelBuilder.Entity<KnowledgeChunk>(entity =>
        {
            entity.Property(e => e.Embedding)
                .HasConversion(jsonVectorConverter, floatArrayComparer);
        });
    }

    private static int ComputeFloatArrayHash(float[] values)
    {
        var hash = new HashCode();
        hash.Add(values.Length);
        foreach (var value in values)
        {
            hash.Add(value);
        }
        return hash.ToHashCode();
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
