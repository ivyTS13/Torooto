using System.Text;
using TorootoAPI.Application.Interfaces;

namespace TorootoAPI.Infrastucture.Services;

/// <summary>
/// Splits extracted PDF pages into overlapping ~400-token chunks while preserving page
/// numbers, inferred section headings, and source prefixes for hybrid retrieval.
/// </summary>
public sealed class ContextualTextChunker : ITextChunker
{
    private const int TargetWordsPerChunk = 300;
    private const int OverlapWords = 50;

    public IReadOnlyList<ChunkCandidate> ChunkPages(string documentTitle, IReadOnlyList<PdfPageContent> pages)
    {
        if (pages is null || pages.Count == 0)
            return [];

        var results = new List<ChunkCandidate>();
        string? activeHeading = null;
        var chunkIndex = 0;

        foreach (var page in pages)
        {
            if (string.IsNullOrWhiteSpace(page.Text))
                continue;

            var paragraphs = page.Text
                .Split("\n\n", StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

            var currentWords = new List<string>();

            foreach (var paragraph in paragraphs)
            {
                if (LooksLikeHeading(paragraph))
                {
                    if (currentWords.Count > 0)
                    {
                        EmitChunk(documentTitle, page.PageNumber, activeHeading, currentWords, results, ref chunkIndex);
                        currentWords = TakeTailOverlap(currentWords);
                    }

                    activeHeading = paragraph.Length > 255 ? paragraph[..255] : paragraph;
                    continue;
                }

                var words = paragraph.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
                foreach (var word in words)
                {
                    currentWords.Add(word);
                    if (currentWords.Count >= TargetWordsPerChunk)
                    {
                        EmitChunk(documentTitle, page.PageNumber, activeHeading, currentWords, results, ref chunkIndex);
                        currentWords = TakeTailOverlap(currentWords);
                    }
                }
            }

            if (currentWords.Count > 0 && !(results.Count > 0 && currentWords.Count <= OverlapWords))
            {
                EmitChunk(documentTitle, page.PageNumber, activeHeading, currentWords, results, ref chunkIndex);
            }
        }

        return results;
    }

    private static void EmitChunk(
        string documentTitle,
        int pageNumber,
        string? heading,
        List<string> words,
        List<ChunkCandidate> results,
        ref int chunkIndex)
    {
        if (words.Count == 0)
            return;

        var body = string.Join(' ', words);
        if (string.IsNullOrWhiteSpace(body))
            return;

        var header = new StringBuilder()
            .Append("[Source: ").Append(documentTitle)
            .Append(" | Page ").Append(pageNumber);

        if (!string.IsNullOrWhiteSpace(heading))
        {
            header.Append(" | ").Append(heading);
        }

        header.Append(']').Append('\n').Append(body);

        var formattedContent = header.ToString();
        var wordCount = formattedContent.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
        var tokenEstimate = Math.Max(1, (int)Math.Ceiling(wordCount * 1.33));

        results.Add(new ChunkCandidate(
            chunkIndex++,
            pageNumber,
            heading,
            formattedContent,
            tokenEstimate));
    }

    private static List<string> TakeTailOverlap(List<string> words)
    {
        if (words.Count <= OverlapWords)
            return [.. words];

        return words.GetRange(words.Count - OverlapWords, OverlapWords);
    }

    private static bool LooksLikeHeading(string paragraph)
    {
        if (paragraph.Contains('\n') || paragraph.Length < 4 || paragraph.Length > 72)
            return false;

        if (paragraph.EndsWith('.') || paragraph.EndsWith(',') || paragraph.EndsWith(';'))
            return false;

        var wordCount = paragraph.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length;
        return wordCount is >= 1 and <= 9;
    }
}
