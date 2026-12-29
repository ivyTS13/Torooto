using System.Text;
using System.Text.RegularExpressions;

namespace TorootoAPI.Application.UseCases;

public enum TarotElement
{
    Unknown = 0,
    Fire = 1,
    Water = 2,
    Air = 3,
    Earth = 4
}

public enum SufficiencyGapKind
{
    None = 0,
    AgentEvaluatedInquiry = 1,
    UnresolvedCliffhanger = 3,
    AllReversedBlockage = 5
}

public enum SpreadWordBudgetTier
{
    Compact = 0,
    StandardSpread = 1,
    DeltaFollowUp = 2
}

public sealed record ElementalDistribution(
    int Fire,
    int Water,
    int Air,
    int Earth,
    int Unknown)
{
    public bool HasGroundedOrActiveElement => Fire > 0 || Earth > 0;
}

public sealed record SpreadCardSignalInput(
    string CardName,
    string CardSuit,
    bool IsReversed,
    int Position,
    bool IsClarifier = false,
    string? SlotLabel = null,
    IReadOnlyDictionary<string, object>? CardMetadata = null
);

public sealed record SpreadSufficiencyAnalysis(
    bool IsSufficient,
    bool CanProposeClarifier,
    SufficiencyGapKind PrimaryGap,
    bool HasCustomQuestion,
    SpreadWordBudgetTier WordBudgetTier,
    int TargetMinWords,
    int TargetMaxWords,
    int MaxClarifyingQuestions,
    int RecommendedClarifierCount,
    IReadOnlyList<string> SuggestedSlotLabels,
    string? GapRationale,
    ElementalDistribution Elements,
    int ReversedCount,
    int ClarifierCount,
    int MajorCount,
    bool EndsOnCliffhanger,
    bool AllReversed,
    string? FinalCardName
);

/// <summary>
/// Deterministic, language-agnostic card diagnostics and hard anti-loop guardrails.
/// Zero hardcoded English, Vietnamese, or Chinese keyword marker lists:
/// semantic Yes/No clarifier decisions belong to the LLM Agent via propose_next_step.
/// </summary>
public static partial class SpreadSufficiencyAnalyzer
{
    public const int MaxCardsForClarifierProposal = 5;
    public const int MaxClarifierRounds = 2;
    public const int MaxAdvisorTurnNumber = 3;
    public const int MaxDeckCards = 78;

    private static readonly Dictionary<string, TarotElement> MajorArcanaElements =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["The Fool"] = TarotElement.Air,
            ["The Magician"] = TarotElement.Air,
            ["The High Priestess"] = TarotElement.Water,
            ["The Empress"] = TarotElement.Earth,
            ["The Emperor"] = TarotElement.Fire,
            ["The Hierophant"] = TarotElement.Earth,
            ["The Lovers"] = TarotElement.Air,
            ["The Chariot"] = TarotElement.Water,
            ["Strength"] = TarotElement.Fire,
            ["The Hermit"] = TarotElement.Earth,
            ["Wheel of Fortune"] = TarotElement.Fire,
            ["Justice"] = TarotElement.Air,
            ["The Hanged Man"] = TarotElement.Water,
            ["Death"] = TarotElement.Water,
            ["Temperance"] = TarotElement.Fire,
            ["The Devil"] = TarotElement.Earth,
            ["The Tower"] = TarotElement.Fire,
            ["The Star"] = TarotElement.Air,
            ["The Moon"] = TarotElement.Water,
            ["The Sun"] = TarotElement.Fire,
            ["Judgement"] = TarotElement.Fire,
            ["Judgment"] = TarotElement.Fire,
            ["The World"] = TarotElement.Earth
        };

    private static readonly HashSet<string> AmbiguityCliffhangers =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "The Moon",
            "Two of Swords",
            "Eight of Swords",
            "The Hanged Man",
            "Seven of Cups",
            "Four of Swords"
        };

    private static readonly HashSet<string> AcuteDisruptionCards =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "The Tower",
            "Three of Swords",
            "Ten of Swords",
            "Five of Pentacles"
        };

    private static readonly string[] FireMetadataTokens = ["fire", "aries", "leo", "sagittarius"];
    private static readonly string[] WaterMetadataTokens = ["water", "cancer", "scorpio", "pisces"];
    private static readonly string[] AirMetadataTokens = ["air", "gemini", "libra", "aquarius"];
    private static readonly string[] EarthMetadataTokens = ["earth", "taurus", "virgo", "capricorn"];

    public static SpreadSufficiencyAnalysis Analyze(
        IReadOnlyList<SpreadCardSignalInput> cards,
        string? question,
        int turnNumber = 1,
        int clarifierRoundsUsed = 0)
    {
        ArgumentNullException.ThrowIfNull(cards);

        var ordered = cards.OrderBy(c => c.Position).ToList();
        var clarifierCount = ordered.Count(c => c.IsClarifier);
        var reversedCount = ordered.Count(c => c.IsReversed);
        var majorCount = ordered.Count(c =>
            (c.CardSuit ?? string.Empty).Contains("major", StringComparison.OrdinalIgnoreCase));
        var elements = ComputeElements(ordered);
        var hasCustomQuestion = !string.IsNullOrWhiteSpace(question);

        var safeTurn = Math.Max(1, turnNumber);
        var effectiveClarifierRounds = Math.Max(Math.Max(0, clarifierRoundsUsed), clarifierCount > 0 ? 1 : 0);
        var (wordTier, minWords, maxWords) = ResolveWordBudget(ordered.Count, clarifierCount, effectiveClarifierRounds, safeTurn);

        var withinCaps = ordered.Count is > 0 and <= MaxCardsForClarifierProposal
                         && effectiveClarifierRounds < MaxClarifierRounds
                         && safeTurn <= MaxAdvisorTurnNumber
                         && ordered.Count < MaxDeckCards;

        var finalCard = ordered.Count > 0 ? ordered[^1] : null;
        var canonicalLast = finalCard is null ? null : NormalizeCanonicalCardTitle(finalCard.CardName);
        var allReversed = ordered.Count >= 2 && reversedCount == ordered.Count;
        var endsOnCliffhanger = finalCard is not null
                                && !finalCard.IsReversed
                                && ordered.Count is >= 1 and <= 4
                                && (hasCustomQuestion || ordered.Count >= 2)
                                && (AmbiguityCliffhangers.Contains(canonicalLast!) ||
                                    (ordered.Count <= 3 && AcuteDisruptionCards.Contains(canonicalLast!)));

        if (!withinCaps)
        {
            var cappedGap = endsOnCliffhanger
                ? SufficiencyGapKind.UnresolvedCliffhanger
                : allReversed
                    ? SufficiencyGapKind.AllReversedBlockage
                    : SufficiencyGapKind.None;

            return new SpreadSufficiencyAnalysis(
                IsSufficient: cappedGap == SufficiencyGapKind.None,
                CanProposeClarifier: false,
                PrimaryGap: cappedGap,
                HasCustomQuestion: hasCustomQuestion,
                WordBudgetTier: wordTier,
                TargetMinWords: minWords,
                TargetMaxWords: maxWords,
                MaxClarifyingQuestions: 0,
                RecommendedClarifierCount: 0,
                SuggestedSlotLabels: [],
                GapRationale: null,
                Elements: elements,
                ReversedCount: reversedCount,
                ClarifierCount: clarifierCount,
                MajorCount: majorCount,
                EndsOnCliffhanger: endsOnCliffhanger,
                AllReversed: allReversed,
                FinalCardName: canonicalLast);
        }

        if (endsOnCliffhanger)
        {
            return new SpreadSufficiencyAnalysis(
                IsSufficient: false,
                CanProposeClarifier: true,
                PrimaryGap: SufficiencyGapKind.UnresolvedCliffhanger,
                HasCustomQuestion: hasCustomQuestion,
                WordBudgetTier: wordTier,
                TargetMinWords: minWords,
                TargetMaxWords: maxWords,
                MaxClarifyingQuestions: 1,
                RecommendedClarifierCount: 1,
                SuggestedSlotLabels: ["Constructive Exit"],
                GapRationale: $"the spread ends on {canonicalLast} without a dedicated resolution slot",
                Elements: elements,
                ReversedCount: reversedCount,
                ClarifierCount: clarifierCount,
                MajorCount: majorCount,
                EndsOnCliffhanger: true,
                AllReversed: allReversed,
                FinalCardName: canonicalLast);
        }

        if (allReversed)
        {
            return new SpreadSufficiencyAnalysis(
                IsSufficient: false,
                CanProposeClarifier: true,
                PrimaryGap: SufficiencyGapKind.AllReversedBlockage,
                HasCustomQuestion: hasCustomQuestion,
                WordBudgetTier: wordTier,
                TargetMinWords: minWords,
                TargetMaxWords: maxWords,
                MaxClarifyingQuestions: 1,
                RecommendedClarifierCount: 1,
                SuggestedSlotLabels: ["Constructive Outlet"],
                GapRationale: "every drawn card is reversed, signaling internal friction that may benefit from one constructive outlet card",
                Elements: elements,
                ReversedCount: reversedCount,
                ClarifierCount: clarifierCount,
                MajorCount: majorCount,
                EndsOnCliffhanger: false,
                AllReversed: true,
                FinalCardName: canonicalLast);
        }

        if (hasCustomQuestion)
        {
            // Semantic Yes/No decision delegated to the LLM Agent via propose_next_step
            return new SpreadSufficiencyAnalysis(
                IsSufficient: true,
                CanProposeClarifier: true,
                PrimaryGap: SufficiencyGapKind.AgentEvaluatedInquiry,
                HasCustomQuestion: true,
                WordBudgetTier: wordTier,
                TargetMinWords: minWords,
                TargetMaxWords: maxWords,
                MaxClarifyingQuestions: 1,
                RecommendedClarifierCount: 0,
                SuggestedSlotLabels: [],
                GapRationale: null,
                Elements: elements,
                ReversedCount: reversedCount,
                ClarifierCount: clarifierCount,
                MajorCount: majorCount,
                EndsOnCliffhanger: false,
                AllReversed: false,
                FinalCardName: canonicalLast);
        }

        return new SpreadSufficiencyAnalysis(
            IsSufficient: true,
            CanProposeClarifier: false,
            PrimaryGap: SufficiencyGapKind.None,
            HasCustomQuestion: false,
            WordBudgetTier: wordTier,
            TargetMinWords: minWords,
            TargetMaxWords: maxWords,
            MaxClarifyingQuestions: 0,
            RecommendedClarifierCount: 0,
            SuggestedSlotLabels: [],
            GapRationale: null,
            Elements: elements,
            ReversedCount: reversedCount,
            ClarifierCount: clarifierCount,
            MajorCount: majorCount,
            EndsOnCliffhanger: false,
            AllReversed: false,
            FinalCardName: canonicalLast);
    }

    public static string NormalizeCanonicalCardTitle(string? rawName)
    {
        if (string.IsNullOrWhiteSpace(rawName))
            return string.Empty;

        var trimmed = rawName.Trim();
        var stripped = LeadingIndexPattern().Replace(trimmed, string.Empty);
        return WhitespacePattern().Replace(stripped, " ").Trim();
    }

    public static TarotElement ResolveCardElement(
        string cardName,
        string cardSuit,
        IReadOnlyDictionary<string, object>? metadata = null)
    {
        var suit = (cardSuit ?? string.Empty).Trim().ToLowerInvariant();
        if (suit.Contains("wand", StringComparison.Ordinal))
            return TarotElement.Fire;
        if (suit.Contains("cup", StringComparison.Ordinal))
            return TarotElement.Water;
        if (suit.Contains("sword", StringComparison.Ordinal))
            return TarotElement.Air;
        if (suit.Contains("pentacle", StringComparison.Ordinal) ||
            suit.Contains("coin", StringComparison.Ordinal) ||
            suit.Contains("disk", StringComparison.Ordinal))
        {
            return TarotElement.Earth;
        }

        // Canonical RWS Major Arcana table takes precedence over legacy metadata
        var canonical = NormalizeCanonicalCardTitle(cardName);
        if (MajorArcanaElements.TryGetValue(canonical, out var majorElement))
            return majorElement;

        if (metadata is not null &&
            metadata.TryGetValue("element_zodiac", out var rawElementObj) &&
            rawElementObj is not null)
        {
            var elementText = NormalizeForTokenMatch(rawElementObj.ToString());
            if (!string.IsNullOrEmpty(elementText))
            {
                var padded = $" {elementText} ";
                if (ContainsAnyMarker(padded, FireMetadataTokens)) return TarotElement.Fire;
                if (ContainsAnyMarker(padded, WaterMetadataTokens)) return TarotElement.Water;
                if (ContainsAnyMarker(padded, AirMetadataTokens)) return TarotElement.Air;
                if (ContainsAnyMarker(padded, EarthMetadataTokens)) return TarotElement.Earth;
            }
        }

        return TarotElement.Unknown;
    }

    private static (SpreadWordBudgetTier Tier, int MinWords, int MaxWords) ResolveWordBudget(
        int cardCount,
        int clarifierCount,
        int effectiveClarifierRounds,
        int safeTurn)
    {
        if (clarifierCount > 0 || effectiveClarifierRounds > 0 || safeTurn >= 2)
            return (SpreadWordBudgetTier.DeltaFollowUp, 110, 190);

        if (cardCount <= 2)
            return (SpreadWordBudgetTier.Compact, 120, 220);

        return (SpreadWordBudgetTier.StandardSpread, 240, 400);
    }

    private static ElementalDistribution ComputeElements(IReadOnlyList<SpreadCardSignalInput> cards)
    {
        int fire = 0, water = 0, air = 0, earth = 0, unknown = 0;
        foreach (var card in cards)
        {
            switch (ResolveCardElement(card.CardName, card.CardSuit, card.CardMetadata))
            {
                case TarotElement.Fire: fire++; break;
                case TarotElement.Water: water++; break;
                case TarotElement.Air: air++; break;
                case TarotElement.Earth: earth++; break;
                default: unknown++; break;
            }
        }
        return new ElementalDistribution(fire, water, air, earth, unknown);
    }

    private static string NormalizeForTokenMatch(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return string.Empty;

        var lower = raw.ToLowerInvariant();
        var sb = new StringBuilder(lower.Length);
        var prevSpace = true;

        foreach (var ch in lower)
        {
            if (char.IsLetterOrDigit(ch))
            {
                sb.Append(ch);
                prevSpace = false;
            }
            else if (!prevSpace)
            {
                sb.Append(' ');
                prevSpace = true;
            }
        }

        return sb.ToString().Trim();
    }

    private static bool ContainsAnyMarker(string paddedText, IReadOnlyList<string> markers)
    {
        foreach (var marker in markers)
        {
            if (paddedText.Contains($" {marker} ", StringComparison.Ordinal))
                return true;
        }
        return false;
    }

    [GeneratedRegex(@"^(?:[IVXLCDM]+|\d+)\s*(?:[-–—.:]\s*|\s+)", RegexOptions.IgnoreCase)]
    private static partial Regex LeadingIndexPattern();

    [GeneratedRegex(@"\s+")]
    private static partial Regex WhitespacePattern();
}
