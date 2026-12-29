using System.Text;
using System.Text.RegularExpressions;
using TorootoAPI.Application.Interfaces;

namespace TorootoAPI.Infrastucture.Services;

/// <summary>
/// Splits extracted PDF pages into atomic, heading-scoped chunks (~220 words) while
/// preserving page numbers and preventing overlap bleed across different card entries or sections.
/// </summary>
public sealed partial class ContextualTextChunker : ITextChunker
{
    private const int TargetWordsPerChunk = 220;
    private const int OverlapWords = 35;

    [GeneratedRegex(@"^(?:Part\s+[IVXLCDM0-9]+\b|Section\s+\d+\b|\d+\s*[.)]\s+[A-Z]|(?:0|[IVXLCDM]+)\s*[-–—]\s+[A-Z]|(?:Ace|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Page|Knight|Queen|King)\s+of\s+(?:Wands|Cups|Swords|Pentacles)\b|Suit\s+of\s+(?:Wands|Cups|Swords|Pentacles)\b)", RegexOptions.IgnoreCase)]
    private static partial Regex ExplicitHeadingRegex();

    [GeneratedRegex(@"^Page\s+\d+\s+of\s+\d+\b", RegexOptions.IgnoreCase)]
    private static partial Regex PageFooterRegex();

    public IReadOnlyList<ChunkCandidate> ChunkPages(string documentTitle, IReadOnlyList<PdfPageContent> pages)
    {
        if (pages is null || pages.Count == 0)
            return [];

        var results = new List<ChunkCandidate>();
        string? activeHeading = null;
        int activePage = pages[0].PageNumber;
        var currentWords = new List<string>();
        var chunkIndex = 0;

        foreach (var page in pages)
        {
            if (string.IsNullOrWhiteSpace(page.Text))
                continue;

            var lines = page.Text
                .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

            foreach (var rawLine in lines)
            {
                var line = rawLine.TrimStart('#', ' ').Trim();
                if (string.IsNullOrWhiteSpace(line) || PageFooterRegex().IsMatch(line))
                    continue;

                if (LooksLikeHeading(line))
                {
                    if (currentWords.Count > 0)
                    {
                        EmitChunk(documentTitle, activePage, activeHeading, currentWords, results, ref chunkIndex);
                        currentWords = []; // Never bleed overlap across distinct cards or sections
                    }

                    activeHeading = line.Length > 255 ? line[..255] : line;
                    activePage = page.PageNumber;
                    continue;
                }

                if (currentWords.Count == 0)
                {
                    activePage = page.PageNumber;
                }

                var words = line.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
                foreach (var word in words)
                {
                    currentWords.Add(word);
                    if (currentWords.Count >= TargetWordsPerChunk)
                    {
                        EmitChunk(documentTitle, activePage, activeHeading, currentWords, results, ref chunkIndex);
                        currentWords = TakeTailOverlap(currentWords);
                        activePage = page.PageNumber;
                    }
                }
            }
        }

        if (currentWords.Count > 0)
        {
            EmitChunk(documentTitle, activePage, activeHeading, currentWords, results, ref chunkIndex);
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

    private static bool LooksLikeHeading(string line)
    {
        if (line.Length is < 4 or > 80)
            return false;

        // Exclude list bullets and inline label-value lines
        if (line.StartsWith('-') || line.StartsWith('•') || line.StartsWith('*'))
            return false;

        if (line.Contains(": ", StringComparison.Ordinal))
            return false;

        if (line.EndsWith('.') || line.EndsWith(',') || line.EndsWith(';') || line.EndsWith('?') || line.EndsWith('!'))
            return false;

        var wordCount = line.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length;
        if (wordCount is < 1 or > 10)
            return false;

        if (ExplicitHeadingRegex().IsMatch(line))
            return true;

        // Reject table-like pipe rows or long numeric fragments
        if (line.Contains('|', StringComparison.Ordinal) || line.All(ch => char.IsDigit(ch) || char.IsWhiteSpace(ch)))
            return false;

        // Conservative Title Case heuristic for clean PDF subheadings
        var words = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var capitalized = words.Count(w => char.IsUpper(w[0]) || char.IsDigit(w[0]));
        return wordCount is >= 2 and <= 7 && capitalized >= Math.Ceiling(wordCount * 0.7);
    }
}
