using TorootoAPI.Application.UseCases;
using Xunit;

namespace TorootoAPI.UnitTests.UseCases;

public sealed class SpreadSufficiencyAnalyzerTests
{
    [Theory]
    [InlineData("Should I take the new job or stay?")]
    [InlineData("Tôi nên nhận việc mới hay là ở lại?")]
    [InlineData("我應該接受新工作還是留在原職？")]
    public void Analyze_CustomQuestion_OneCard_Delegates_Evaluation_To_Agent_Without_Keyword_Markers(string question)
    {
        var cards = new List<SpreadCardSignalInput>
        {
            new("Ace of Pentacles", "Pentacles", false, 0)
        };

        var result = SpreadSufficiencyAnalyzer.Analyze(cards, question);

        Assert.True(result.HasCustomQuestion);
        Assert.True(result.CanProposeClarifier);
        Assert.Equal(SufficiencyGapKind.AgentEvaluatedInquiry, result.PrimaryGap);
        Assert.Equal(SpreadWordBudgetTier.Compact, result.WordBudgetTier);
        Assert.Equal(120, result.TargetMinWords);
        Assert.Equal(220, result.TargetMaxWords);
        Assert.Equal(1, result.MaxClarifyingQuestions);
        Assert.Equal(0, result.RecommendedClarifierCount);
        Assert.Empty(result.SuggestedSlotLabels);
    }

    [Theory]
    [InlineData("XVIII - The Moon")]
    [InlineData("II - Two of Swords")]
    [InlineData("XII - The Hanged Man")]
    [InlineData("XVI - The Tower")]
    public void Analyze_UnresolvedCliffhanger_Recommends_ConstructiveExit(string lastCard)
    {
        var cards = new List<SpreadCardSignalInput>
        {
            new("Ace of Cups", "Cups", false, 0),
            new(lastCard, lastCard.Contains("Swords") ? "Swords" : "Major Arcana", false, 1)
        };

        var result = SpreadSufficiencyAnalyzer.Analyze(cards, "What unfolds this week?");

        Assert.False(result.IsSufficient);
        Assert.True(result.CanProposeClarifier);
        Assert.True(result.EndsOnCliffhanger);
        Assert.Equal(SufficiencyGapKind.UnresolvedCliffhanger, result.PrimaryGap);
        Assert.Equal(1, result.RecommendedClarifierCount);
        Assert.Equal(["Constructive Exit"], result.SuggestedSlotLabels);
    }

    [Fact]
    public void Analyze_SingleCard_GeneralSynthesis_Stays_Quiet()
    {
        var cards = new List<SpreadCardSignalInput>
        {
            new("XVIII - The Moon", "Major Arcana", false, 0)
        };

        var result = SpreadSufficiencyAnalyzer.Analyze(cards, null);

        Assert.False(result.HasCustomQuestion);
        Assert.True(result.IsSufficient);
        Assert.False(result.CanProposeClarifier);
        Assert.Equal(SufficiencyGapKind.None, result.PrimaryGap);
        Assert.Equal(0, result.MaxClarifyingQuestions);
        Assert.Equal(0, result.RecommendedClarifierCount);
        Assert.Empty(result.SuggestedSlotLabels);
        Assert.Equal(SpreadWordBudgetTier.Compact, result.WordBudgetTier);
        Assert.Equal(120, result.TargetMinWords);
        Assert.Equal(220, result.TargetMaxWords);
    }

    [Fact]
    public void ResolveCardElement_Handles_MinorSuits_CanonicalMajors_Over_LegacyMetadata()
    {
        Assert.Equal(TarotElement.Fire, SpreadSufficiencyAnalyzer.ResolveCardElement("Ace of Wands", "Wands"));
        Assert.Equal(TarotElement.Water, SpreadSufficiencyAnalyzer.ResolveCardElement("Two of Cups", "Cups"));
        Assert.Equal(TarotElement.Air, SpreadSufficiencyAnalyzer.ResolveCardElement("Three of Swords", "Swords"));
        Assert.Equal(TarotElement.Earth, SpreadSufficiencyAnalyzer.ResolveCardElement("Four of Pentacles", "Pentacles"));
        Assert.Equal(TarotElement.Earth, SpreadSufficiencyAnalyzer.ResolveCardElement("Five of Coins", "Coins"));

        var staleJudgementMeta = new Dictionary<string, object> { ["element_zodiac"] = "Water / Pluto" };
        Assert.Equal(TarotElement.Fire, SpreadSufficiencyAnalyzer.ResolveCardElement("XX - Judgement", "Major Arcana", staleJudgementMeta));
        Assert.Equal(TarotElement.Fire, SpreadSufficiencyAnalyzer.ResolveCardElement("XX - Judgment", "Major Arcana", staleJudgementMeta));

        var customMeta = new Dictionary<string, object> { ["element_zodiac"] = "Scorpio / Water" };
        Assert.Equal(TarotElement.Water, SpreadSufficiencyAnalyzer.ResolveCardElement("Custom Arcana", "Major Arcana", customMeta));

        Assert.Equal(TarotElement.Water, SpreadSufficiencyAnalyzer.ResolveCardElement("XVIII - The Moon", "Major Arcana"));
        Assert.Equal(TarotElement.Fire, SpreadSufficiencyAnalyzer.ResolveCardElement("XIX - The Sun", "Major Arcana"));
        Assert.Equal(TarotElement.Air, SpreadSufficiencyAnalyzer.ResolveCardElement("0 The Fool", "Major Arcana"));
        Assert.Equal(TarotElement.Earth, SpreadSufficiencyAnalyzer.ResolveCardElement("XXI - The World", "Major Arcana"));
    }

    [Fact]
    public void Analyze_StandardSpread_Diagnostics_And_WordBudget_Match_Concise_Contract()
    {
        var ungrounded = new List<SpreadCardSignalInput>
        {
            new("Two of Cups", "Cups", false, 0),
            new("Five of Cups", "Cups", false, 1),
            new("Page of Swords", "Swords", false, 2)
        };

        var result = SpreadSufficiencyAnalyzer.Analyze(ungrounded, "What should I do next?");
        Assert.False(result.Elements.HasGroundedOrActiveElement);
        Assert.Equal(SufficiencyGapKind.AgentEvaluatedInquiry, result.PrimaryGap);
        Assert.True(result.CanProposeClarifier);
        Assert.Equal(SpreadWordBudgetTier.StandardSpread, result.WordBudgetTier);
        Assert.Equal(240, result.TargetMinWords);
        Assert.Equal(400, result.TargetMaxWords);

        var grounded = new List<SpreadCardSignalInput>
        {
            new("Two of Cups", "Cups", false, 0),
            new("Knight of Wands", "Wands", false, 1),
            new("Ace of Pentacles", "Pentacles", false, 2)
        };

        var groundedResult = SpreadSufficiencyAnalyzer.Analyze(grounded, "What should I do next?");
        Assert.True(groundedResult.Elements.HasGroundedOrActiveElement);
        Assert.True(groundedResult.IsSufficient);
        Assert.True(groundedResult.CanProposeClarifier);
        Assert.Equal(240, groundedResult.TargetMinWords);
        Assert.Equal(400, groundedResult.TargetMaxWords);
    }

    [Fact]
    public void Analyze_AllReversed_Draw_Flags_AllReversedBlockage()
    {
        var cards = new List<SpreadCardSignalInput>
        {
            new("Knight of Wands", "Wands", true, 0),
            new("Ace of Pentacles", "Pentacles", true, 1),
            new("The Sun", "Major Arcana", true, 2)
        };

        var result = SpreadSufficiencyAnalyzer.Analyze(cards, "How do I move past feeling stuck?");
        Assert.Equal(3, result.ReversedCount);
        Assert.True(result.AllReversed);
        Assert.Equal(SufficiencyGapKind.AllReversedBlockage, result.PrimaryGap);
        Assert.True(result.CanProposeClarifier);
        Assert.Equal(["Constructive Outlet"], result.SuggestedSlotLabels);
    }

    [Fact]
    public void Analyze_HardAntiLoopCaps_Suppress_Clarifiers_At_SixCards_TwoRounds_Or_TurnFour()
    {
        var sixCards = new List<SpreadCardSignalInput>
        {
            new("Two of Cups", "Cups", true, 0),
            new("Five of Cups", "Cups", true, 1),
            new("Page of Swords", "Swords", true, 2),
            new("Six of Cups", "Cups", true, 3),
            new("Seven of Swords", "Swords", true, 4),
            new("XVIII - The Moon", "Major Arcana", false, 5)
        };

        var cappedByCount = SpreadSufficiencyAnalyzer.Analyze(sixCards, "Should I stay or leave?");
        Assert.False(cappedByCount.CanProposeClarifier);
        Assert.Equal(0, cappedByCount.RecommendedClarifierCount);
        Assert.Equal(0, cappedByCount.MaxClarifyingQuestions);

        var twoRoundsCards = new List<SpreadCardSignalInput>
        {
            new("Ace of Wands", "Wands", false, 0),
            new("Ace of Pentacles", "Pentacles", false, 1, IsClarifier: true, SlotLabel: "Path A")
        };

        var cappedByRounds = SpreadSufficiencyAnalyzer.Analyze(
            twoRoundsCards,
            "Should I take the job or stay?",
            turnNumber: 2,
            clarifierRoundsUsed: 2);

        Assert.False(cappedByRounds.CanProposeClarifier);
        Assert.Equal(0, cappedByRounds.RecommendedClarifierCount);
        Assert.Equal(0, cappedByRounds.MaxClarifyingQuestions);
        Assert.Empty(cappedByRounds.SuggestedSlotLabels);
        Assert.Equal(SpreadWordBudgetTier.DeltaFollowUp, cappedByRounds.WordBudgetTier);
        Assert.Equal(110, cappedByRounds.TargetMinWords);
        Assert.Equal(190, cappedByRounds.TargetMaxWords);

        var cappedByTurn = SpreadSufficiencyAnalyzer.Analyze(
            [new("Ace of Pentacles", "Pentacles", false, 0)],
            "Tell me more.",
            turnNumber: 4,
            clarifierRoundsUsed: 0);

        Assert.False(cappedByTurn.CanProposeClarifier);
        Assert.Equal(SpreadWordBudgetTier.DeltaFollowUp, cappedByTurn.WordBudgetTier);
        Assert.Equal(110, cappedByTurn.TargetMinWords);
        Assert.Equal(190, cappedByTurn.TargetMaxWords);
    }
}
