using TorootoAPI.Application.Interfaces;

namespace TorootoAPI.Application.UseCases;

public sealed record RankedChunkCandidate(
    Guid ChunkId,
    Guid DocumentId,
    string DocumentTitle,
    int PageNumber,
    string? SectionHeading,
    string Content,
    double Score
);

/// <summary>
/// Combines dense semantic vector results with PostgreSQL full-text keyword results using Reciprocal Rank Fusion (RRF).
/// </summary>
public static class RrfFusion
{
    public const int DefaultK = 60;

    public static IReadOnlyList<HybridChunkMatch> Fuse(
        IReadOnlyList<RankedChunkCandidate> vectorMatches,
        IReadOnlyList<RankedChunkCandidate> keywordMatches,
        int topK,
        int rrfK = DefaultK)
    {
        if (topK <= 0)
            return [];

        var accumulator = new Dictionary<Guid, MutableMatch>();

        for (var i = 0; i < vectorMatches.Count; i++)
        {
            var item = vectorMatches[i];
            var contribution = 1.0 / (rrfK + i + 1);
            if (!accumulator.TryGetValue(item.ChunkId, out var existing))
            {
                accumulator[item.ChunkId] = new MutableMatch(item, VectorScore: item.Score, KeywordScore: 0, RrfScore: contribution);
            }
            else
            {
                existing.VectorScore = Math.Max(existing.VectorScore, item.Score);
                existing.RrfScore += contribution;
            }
        }

        for (var i = 0; i < keywordMatches.Count; i++)
        {
            var item = keywordMatches[i];
            var contribution = 1.0 / (rrfK + i + 1);
            if (!accumulator.TryGetValue(item.ChunkId, out var existing))
            {
                accumulator[item.ChunkId] = new MutableMatch(item, VectorScore: 0, KeywordScore: item.Score, RrfScore: contribution);
            }
            else
            {
                existing.KeywordScore = Math.Max(existing.KeywordScore, item.Score);
                existing.RrfScore += contribution;
            }
        }

        return accumulator.Values
            .OrderByDescending(m => m.RrfScore)
            .ThenByDescending(m => m.VectorScore)
            .ThenByDescending(m => m.KeywordScore)
            .Take(topK)
            .Select(m => new HybridChunkMatch(
                m.Source.ChunkId,
                m.Source.DocumentId,
                m.Source.DocumentTitle,
                m.Source.PageNumber,
                m.Source.SectionHeading,
                m.Source.Content,
                Math.Round(m.VectorScore, 4),
                Math.Round(m.KeywordScore, 4),
                Math.Round(m.RrfScore, 6)))
            .ToList();
    }

    private sealed class MutableMatch(
        RankedChunkCandidate source,
        double VectorScore,
        double KeywordScore,
        double RrfScore)
    {
        public RankedChunkCandidate Source { get; } = source;
        public double VectorScore { get; set; } = VectorScore;
        public double KeywordScore { get; set; } = KeywordScore;
        public double RrfScore { get; set; } = RrfScore;
    }
}
