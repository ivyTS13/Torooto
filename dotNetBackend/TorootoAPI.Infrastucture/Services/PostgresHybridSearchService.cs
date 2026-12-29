using System.Data;
using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Application.UseCases;
using TorootoAPI.Domain.Enums;
using TorootoAPI.Infrastucture.Models;

namespace TorootoAPI.Infrastucture.Services;

public sealed class PostgresHybridSearchService(TorootoDBContext context) : IKnowledgeSearchService
{
    public async Task<IReadOnlyList<HybridChunkMatch>> SearchAsync(
        string queryText,
        float[]? queryEmbedding,
        KnowledgeCategory category,
        Guid? deckId,
        int topK,
        double minSimilarity,
        CancellationToken ct = default)
    {
        if (topK <= 0)
            return [];

        if (context.Database.IsNpgsql())
        {
            return await SearchPostgresAsync(
                queryText,
                queryEmbedding,
                category,
                deckId,
                topK,
                minSimilarity,
                ct);
        }

        return await SearchInMemoryFallbackAsync(
            queryText,
            queryEmbedding,
            category,
            deckId,
            topK,
            minSimilarity,
            ct);
    }

    private async Task<IReadOnlyList<HybridChunkMatch>> SearchPostgresAsync(
        string queryText,
        float[]? queryEmbedding,
        KnowledgeCategory category,
        Guid? deckId,
        int topK,
        double minSimilarity,
        CancellationToken ct)
    {
        var candidateLimit = Math.Clamp(topK * 3, 6, 40);
        var connection = context.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;

        if (shouldClose)
        {
            await context.Database.OpenConnectionAsync(ct);
        }

        try
        {
            IReadOnlyList<RankedChunkCandidate> vectorMatches = [];
            if (queryEmbedding is { Length: > 0 })
            {
                vectorMatches = await QueryPostgresVectorAsync(
                    connection,
                    queryEmbedding,
                    category,
                    deckId,
                    minSimilarity,
                    candidateLimit,
                    ct);
            }

            IReadOnlyList<RankedChunkCandidate> keywordMatches = [];
            if (!string.IsNullOrWhiteSpace(queryText))
            {
                keywordMatches = await QueryPostgresKeywordAsync(
                    connection,
                    queryText,
                    category,
                    deckId,
                    candidateLimit,
                    ct);
            }

            return RrfFusion.Fuse(vectorMatches, keywordMatches, topK);
        }
        finally
        {
            if (shouldClose)
            {
                await context.Database.CloseConnectionAsync();
            }
        }
    }

    private static async Task<IReadOnlyList<RankedChunkCandidate>> QueryPostgresVectorAsync(
        System.Data.Common.DbConnection connection,
        float[] queryEmbedding,
        KnowledgeCategory category,
        Guid? deckId,
        double minSimilarity,
        int limit,
        CancellationToken ct)
    {
        const string sql = """
            SELECT c.chunk_id, d.document_id, d.title, c.page_number, c.section_heading, c.content,
                   (1.0 - (c.embedding <=> CAST(@qvec AS halfvec(768)))) AS score
            FROM knowledge_chunks c
            INNER JOIN knowledge_documents d ON c.document_id = d.document_id
            WHERE d.is_deleted = false
              AND d.status = @indexed_status
              AND d.category = @category
              AND c.embedding IS NOT NULL
              AND (@deck_id IS NULL OR d.deck_id IS NULL OR d.deck_id = @deck_id)
              AND (1.0 - (c.embedding <=> CAST(@qvec AS halfvec(768)))) >= @min_sim
            ORDER BY c.embedding <=> CAST(@qvec AS halfvec(768))
            LIMIT @limit;
            """;

        await using var cmd = connection.CreateCommand();
        cmd.CommandText = sql;

        AddParam(cmd, "@qvec", FormatVectorLiteral(queryEmbedding));
        AddParam(cmd, "@indexed_status", (int)KnowledgeDocumentStatus.Indexed);
        AddParam(cmd, "@category", (int)category);
        AddParam(cmd, "@deck_id", deckId.HasValue ? deckId.Value : DBNull.Value, DbType.Guid);
        AddParam(cmd, "@min_sim", minSimilarity);
        AddParam(cmd, "@limit", limit);

        var rows = new List<RankedChunkCandidate>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            rows.Add(new RankedChunkCandidate(
                reader.GetGuid(0),
                reader.GetGuid(1),
                reader.GetString(2),
                reader.GetInt32(3),
                reader.IsDBNull(4) ? null : reader.GetString(4),
                reader.GetString(5),
                reader.GetDouble(6)));
        }

        return rows;
    }

    private static readonly HashSet<string> KeywordStopwords = new(StringComparer.OrdinalIgnoreCase)
    {
        "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
        "should", "would", "could", "what", "when", "where", "which", "who", "how",
        "why", "can", "will", "not", "but", "into", "about", "your", "have", "has",
        "right", "now", "more", "than", "then", "also", "just", "very", "here", "there",
        "tarot", "card", "cards", "spread", "reading", "readings", "major", "arcana",
        "provide", "complete", "integrated", "interpret", "newly", "drawn", "within"
    };

    private static async Task<IReadOnlyList<RankedChunkCandidate>> QueryPostgresKeywordAsync(
        System.Data.Common.DbConnection connection,
        string queryText,
        KnowledgeCategory category,
        Guid? deckId,
        int limit,
        CancellationToken ct)
    {
        var orQuery = BuildOrTsQuery(queryText);
        if (string.IsNullOrEmpty(orQuery))
            return [];

        const string sql = """
            SELECT c.chunk_id, d.document_id, d.title, c.page_number, c.section_heading, c.content,
                   ts_rank_cd(c.search_vector, to_tsquery('english', @or_query))::double precision AS score
            FROM knowledge_chunks c
            INNER JOIN knowledge_documents d ON c.document_id = d.document_id
            WHERE d.is_deleted = false
              AND d.status = @indexed_status
              AND d.category = @category
              AND (@deck_id IS NULL OR d.deck_id IS NULL OR d.deck_id = @deck_id)
              AND c.search_vector @@ to_tsquery('english', @or_query)
            ORDER BY score DESC
            LIMIT @limit;
            """;

        await using var cmd = connection.CreateCommand();
        cmd.CommandText = sql;

        AddParam(cmd, "@or_query", orQuery);
        AddParam(cmd, "@indexed_status", (int)KnowledgeDocumentStatus.Indexed);
        AddParam(cmd, "@category", (int)category);
        AddParam(cmd, "@deck_id", deckId.HasValue ? deckId.Value : DBNull.Value, DbType.Guid);
        AddParam(cmd, "@limit", limit);

        var rows = new List<RankedChunkCandidate>();
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            rows.Add(new RankedChunkCandidate(
                reader.GetGuid(0),
                reader.GetGuid(1),
                reader.GetString(2),
                reader.GetInt32(3),
                reader.IsDBNull(4) ? null : reader.GetString(4),
                reader.GetString(5),
                reader.GetDouble(6)));
        }

        return rows;
    }

    private static string BuildOrTsQuery(string rawQuery)
    {
        if (string.IsNullOrWhiteSpace(rawQuery))
            return string.Empty;

        var tokens = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var current = new StringBuilder();

        void Flush()
        {
            if (current.Length >= 3)
            {
                var word = current.ToString();
                if (!KeywordStopwords.Contains(word) && seen.Add(word))
                {
                    tokens.Add(word);
                }
            }
            current.Clear();
        }

        foreach (var ch in rawQuery)
        {
            if (ch is (>= 'a' and <= 'z') or (>= 'A' and <= 'Z') or (>= '0' and <= '9'))
            {
                current.Append(char.ToLowerInvariant(ch));
            }
            else
            {
                Flush();
            }
        }
        Flush();

        return tokens.Count == 0
            ? string.Empty
            : string.Join(" | ", tokens.Take(24));
    }

    private async Task<IReadOnlyList<HybridChunkMatch>> SearchInMemoryFallbackAsync(
        string queryText,
        float[]? queryEmbedding,
        KnowledgeCategory category,
        Guid? deckId,
        int topK,
        double minSimilarity,
        CancellationToken ct)
    {
        var chunks = await context.KnowledgeChunks
            .AsNoTracking()
            .Include(c => c.Document)
            .Where(c =>
                !c.Document.IsDeleted &&
                c.Document.Status == KnowledgeDocumentStatus.Indexed &&
                c.Document.Category == category &&
                (deckId == null || c.Document.DeckId == null || c.Document.DeckId == deckId))
            .ToListAsync(ct);

        if (chunks.Count == 0)
            return [];

        var candidateLimit = Math.Clamp(topK * 3, 6, 40);

        var vectorMatches = queryEmbedding is { Length: > 0 }
            ? chunks
                .Where(c => c.Embedding is { Length: > 0 })
                .Select(c => new RankedChunkCandidate(
                    c.ChunkId,
                    c.DocumentId,
                    c.Document.Title,
                    c.PageNumber,
                    c.SectionHeading,
                    c.Content,
                    ComputeCosineSimilarity(queryEmbedding, c.Embedding!)))
                .Where(x => x.Score >= minSimilarity)
                .OrderByDescending(x => x.Score)
                .Take(candidateLimit)
                .ToList()
            : [];

        var terms = queryText
            .ToLowerInvariant()
            .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(t => t.Length >= 3)
            .Distinct()
            .ToList();

        var keywordMatches = terms.Count == 0
            ? []
            : chunks
                .Select(c =>
                {
                    var haystack = $"{c.SectionHeading} {c.Content}".ToLowerInvariant();
                    var hits = terms.Count(t => haystack.Contains(t, StringComparison.Ordinal));
                    var score = (double)hits / terms.Count;
                    return new RankedChunkCandidate(
                        c.ChunkId,
                        c.DocumentId,
                        c.Document.Title,
                        c.PageNumber,
                        c.SectionHeading,
                        c.Content,
                        score);
                })
                .Where(x => x.Score > 0)
                .OrderByDescending(x => x.Score)
                .Take(candidateLimit)
                .ToList();

        return RrfFusion.Fuse(vectorMatches, keywordMatches, topK);
    }

    private static double ComputeCosineSimilarity(float[] a, float[] b)
    {
        var len = Math.Min(a.Length, b.Length);
        if (len == 0) return 0;

        double dot = 0;
        double normA = 0;
        double normB = 0;
        for (var i = 0; i < len; i++)
        {
            dot += (double)a[i] * b[i];
            normA += (double)a[i] * a[i];
            normB += (double)b[i] * b[i];
        }

        if (normA <= 0 || normB <= 0) return 0;
        return dot / (Math.Sqrt(normA) * Math.Sqrt(normB));
    }

    private static string FormatVectorLiteral(float[] values)
    {
        var sb = new StringBuilder("[");
        for (var i = 0; i < values.Length; i++)
        {
            if (i > 0) sb.Append(',');
            sb.Append(values[i].ToString("G9", CultureInfo.InvariantCulture));
        }
        sb.Append(']');
        return sb.ToString();
    }

    private static void AddParam(System.Data.Common.DbCommand cmd, string name, object value, DbType? dbType = null)
    {
        var param = cmd.CreateParameter();
        param.ParameterName = name;
        param.Value = value;
        if (dbType.HasValue)
            param.DbType = dbType.Value;
        cmd.Parameters.Add(param);
    }
}
