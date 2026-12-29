using System.Text.RegularExpressions;
using TorootoAPI.Application.Interfaces;
using UglyToad.PdfPig;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;

namespace TorootoAPI.Infrastucture.Services;

public sealed partial class PdfPigTextExtractor : IPdfTextExtractor
{
    [GeneratedRegex(@"[ \t]+")]
    private static partial Regex MultiSpaceRegex();

    [GeneratedRegex(@"\n{3,}")]
    private static partial Regex MultiNewlineRegex();

    [GeneratedRegex(@"(?im)^(?:Page\s+\d+\s+of\s+\d+\s*|T\s+O\s+R\s+O\s+O\s+T\s+O[^\n]*|TOROOTO\s+(?:TAROT\s+INTERPRETATION|SEEKER['’]?S\s+MANUAL)[^\n]*)$")]
    private static partial Regex RunningHeaderRegex();

    [GeneratedRegex(@"(?im)^Page\s+\d+\s+of\s+\d+\s*(?:TOROOTO[^\n]*)?$")]
    private static partial Regex ConcatenatedHeaderRegex();

    public Task<PdfExtractionResult> ExtractPagesAsync(
        Stream pdfStream,
        int maxPages,
        CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();

        if (pdfStream.CanSeek)
        {
            pdfStream.Position = 0;
        }

        using var document = PdfDocument.Open(pdfStream);
        var totalPages = document.NumberOfPages;
        if (totalPages == 0)
            return Task.FromResult(new PdfExtractionResult(0, []));

        // Enforce page cap before looping page extraction to protect 512 MB container memory
        if (totalPages > maxPages)
        {
            return Task.FromResult(new PdfExtractionResult(
                totalPages,
                [new PdfPageContent(1, " ")]));
        }

        var pages = new List<PdfPageContent>(totalPages);
        foreach (var page in document.GetPages())
        {
            ct.ThrowIfCancellationRequested();
            var raw = ContentOrderTextExtractor.GetText(page) ?? string.Empty;
            var normalized = NormalizePageText(raw);
            pages.Add(new PdfPageContent(page.Number, normalized));
        }

        return Task.FromResult(new PdfExtractionResult(totalPages, pages));
    }

    private static string NormalizePageText(string raw)
    {
        var unified = raw.Replace("\r\n", "\n").Replace('\r', '\n');
        var withoutConcat = ConcatenatedHeaderRegex().Replace(unified, string.Empty);
        var withoutHeaders = RunningHeaderRegex().Replace(withoutConcat, string.Empty);
        var spacesCollapsed = MultiSpaceRegex().Replace(withoutHeaders, " ");
        var trimmedLines = string.Join(
            '\n',
            spacesCollapsed.Split('\n').Select(l => l.Trim()));
        return MultiNewlineRegex().Replace(trimmedLines, "\n\n").Trim();
    }
}
