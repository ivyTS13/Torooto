using TorootoAPI.Application.Interfaces;
using TorootoAPI.Infrastucture.Services;
using Xunit;

namespace TorootoAPI.UnitTests.UseCases;

public sealed class ContextualTextChunkerTests
{
    [Fact]
    public void ChunkPages_Extracts_SingleLine_CardHeadings_Without_Overlap_Bleed()
    {
        var chunker = new ContextualTextChunker();
        var foolBody = string.Join(' ', Enumerable.Repeat("leap", 60));
        var magicianBody = string.Join(' ', Enumerable.Repeat("focus", 55));

        var pages = new List<PdfPageContent>
        {
            new(1, $"""
                Page 1 of 4
                0 - The Fool
                {foolBody}
                I - The Magician
                {magicianBody}
                """)
        };

        var chunks = chunker.ChunkPages("Tarot_Book", pages);

        Assert.Equal(2, chunks.Count);

        Assert.Equal("0 - The Fool", chunks[0].SectionHeading);
        Assert.Equal(1, chunks[0].PageNumber);
        Assert.Contains("leap", chunks[0].Content);
        Assert.DoesNotContain("focus", chunks[0].Content);
        Assert.DoesNotContain("Page 1 of 4", chunks[0].Content);

        Assert.Equal("I - The Magician", chunks[1].SectionHeading);
        Assert.Equal(1, chunks[1].PageNumber);
        Assert.Contains("focus", chunks[1].Content);
        Assert.DoesNotContain("leap", chunks[1].Content);
    }

    [Fact]
    public void ChunkPages_Recognizes_MinorArcana_Headings_And_Tracks_PageNumbers()
    {
        var chunker = new ContextualTextChunker();
        var pages = new List<PdfPageContent>
        {
            new(2, "Ace of Wands\nRaw spark and new initiative begin here.\nTwo of Wands\nPlanning across wider horizons takes discipline."),
            new(3, "Page of Cups\nCuriosity softens rigid expectations.")
        };

        var chunks = chunker.ChunkPages("Tarot_Book", pages);

        Assert.Equal(3, chunks.Count);
        Assert.Equal("Ace of Wands", chunks[0].SectionHeading);
        Assert.Equal(2, chunks[0].PageNumber);
        Assert.Equal("Two of Wands", chunks[1].SectionHeading);
        Assert.Equal(2, chunks[1].PageNumber);
        Assert.Equal("Page of Cups", chunks[2].SectionHeading);
        Assert.Equal(3, chunks[2].PageNumber);
    }
}
