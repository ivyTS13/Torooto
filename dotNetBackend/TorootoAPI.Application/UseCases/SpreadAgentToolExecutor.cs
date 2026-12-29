using System.Text.Json;
using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Application.UseCases;

/// <summary>
/// Safe, JWT-scoped executor for the four bounded Tarot reading agent tools.
/// </summary>
public sealed class SpreadAgentToolExecutor
{
    public const int MaxToolRounds = 2;
    public const int MaxCallsPerRound = 3;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        WriteIndented = false
    };

    private static readonly JsonElement SearchArchiveSchema = ParseSchema("""
        {
          "type": "object",
          "properties": {
            "query": {
              "type": "string",
              "description": "Focused Tarot symbolism, card combination, or spread query."
            }
          },
          "required": ["query"]
        }
        """);

    private static readonly JsonElement LookupCardSchema = ParseSchema("""
        {
          "type": "object",
          "properties": {
            "card_name": {
              "type": "string",
              "description": "Canonical Tarot card name (for example 'The Moon' or 'Two of Swords')."
            }
          },
          "required": ["card_name"]
        }
        """);

    private static readonly JsonElement SeekerHistorySchema = ParseSchema("""
        {
          "type": "object",
          "properties": {
            "limit": {
              "type": "integer",
              "description": "Number of recent saved readings to inspect (1 to 5)."
            }
          }
        }
        """);

    private static readonly JsonElement ProposeNextStepSchema = ParseSchema("""
        {
          "type": "object",
          "properties": {
            "needs_more_cards": {
              "type": "boolean",
              "description": "Set true ONLY if the current spread lacks dedicated slots or elemental grounding to answer the inquiry cleanly; set false when the drawn cards are already sufficient."
            },
            "reason": {
              "type": "string",
              "description": "When needs_more_cards is true (or a follow-up question helps), one concise sentence in the user's output language explaining why."
            },
            "follow_up_questions": {
              "type": "array",
              "items": { "type": "string" },
              "description": "0 to 2 short clickable follow-up prompts in the user's output language (Traditional Chinese 繁體中文 if zh-TW)."
            },
            "recommended_card_count": {
              "type": "integer",
              "description": "0 when needs_more_cards is false; 1 or 2 when needs_more_cards is true."
            },
            "slot_labels": {
              "type": "array",
              "items": { "type": "string" },
              "description": "Tailored role labels matching the user's specific options or missing lens (e.g. 'Offer A' / 'Offer B', '留任現職' / '新工作', 'Ở lại' / 'Chuyển việc')."
            }
          },
          "required": ["needs_more_cards"]
        }
        """);

    private readonly RagQuotaActor _actor;
    private readonly ICardRepository _cardRepository;
    private readonly IPileRepository _pileRepository;
    private readonly SpreadSufficiencyAnalysis _sufficiency;
    private readonly int _spreadCardCount;
    private readonly HashSet<string> _canonicalSpreadCards;
    private readonly Func<string, CancellationToken, Task<IReadOnlyList<HybridChunkMatch>>> _searchArchiveAsync;

    private List<Card>? _cachedCatalog;
    private bool _nextStepEvaluated;

    public SpreadAgentToolExecutor(
        RagQuotaActor actor,
        ICardRepository cardRepository,
        IPileRepository pileRepository,
        SpreadSufficiencyAnalysis sufficiency,
        IReadOnlyCollection<string> spreadCardNames,
        Func<string, CancellationToken, Task<IReadOnlyList<HybridChunkMatch>>> searchArchiveAsync)
    {
        _actor = actor;
        _cardRepository = cardRepository;
        _pileRepository = pileRepository;
        _sufficiency = sufficiency;
        _spreadCardCount = spreadCardNames.Count;
        _canonicalSpreadCards = spreadCardNames
            .Select(SpreadSufficiencyAnalyzer.NormalizeCanonicalCardTitle)
            .Where(n => !string.IsNullOrEmpty(n))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        _searchArchiveAsync = searchArchiveAsync;
    }

    public List<HybridChunkMatch> ExtraChunks { get; } = [];
    public List<string> CatalogNotes { get; } = [];
    public string? HistorySummary { get; private set; }
    public RagAdvisorActionDto? ProposedAction { get; private set; }
    public bool NextStepEvaluated => _nextStepEvaluated;

    public static IReadOnlyList<AgentToolDefinition> BuildTools(
        SpreadSufficiencyAnalysis sufficiency,
        bool isAuthenticated)
    {
        var tools = new List<AgentToolDefinition>(4)
        {
            new(
                "search_tarot_archive",
                "Search indexed Tarot interpretation books for deeper symbolism, elemental interplay, or card pairings.",
                SearchArchiveSchema),
            new(
                "lookup_card_catalog",
                "Look up authoritative Tarot card metadata, keywords, element, and upright/reversed meanings by canonical card name.",
                LookupCardSchema)
        };

        if (isAuthenticated)
        {
            tools.Add(new AgentToolDefinition(
                "get_seeker_history",
                "Inspect the signed-in seeker's recent saved readings (no user ID needed) to notice recurring stalker cards.",
                SeekerHistorySchema));
        }

        if (sufficiency.CanProposeClarifier || sufficiency.MaxClarifyingQuestions > 0)
        {
            tools.Add(new AgentToolDefinition(
                "propose_next_step",
                "Propose an optional concise follow-up question and/or clarifier card draw when the spread has a genuine gap.",
                ProposeNextStepSchema));
        }

        return tools;
    }

    public async Task<(RagAgentStepEventDto RunningStep, RagAgentStepEventDto CompletedStep, AgentToolResult Result)>
        ExecuteAsync(AgentToolCall call, CancellationToken ct = default)
    {
        var toolName = (call.Name ?? string.Empty).Trim();

        return toolName switch
        {
            "search_tarot_archive" => await ExecuteSearchArchiveAsync(call, ct),
            "lookup_card_catalog" => await ExecuteLookupCardAsync(call, ct),
            "get_seeker_history" => await ExecuteSeekerHistoryAsync(call, ct),
            "propose_next_step" => ExecuteProposeNextStep(call),
            _ => (
                new RagAgentStepEventDto(toolName, "running", "Running requested lookup…"),
                new RagAgentStepEventDto(toolName, "skipped", "Unsupported tool skipped."),
                new AgentToolResult(
                    call.CallId,
                    toolName,
                    JsonSerializer.Serialize(new { error = "Unsupported tool." }, JsonOptions)))
        };
    }

    public RagAdvisorActionDto? BuildFallbackAdvisorAction(
        SpreadSufficiencyAnalysis sufficiency,
        string languageCode)
    {
        // Only fall back for objective card-math signals when the LLM skipped propose_next_step
        if (ProposedAction is not null || _nextStepEvaluated || !sufficiency.CanProposeClarifier)
            return null;

        if (sufficiency.PrimaryGap is not (SufficiencyGapKind.UnresolvedCliffhanger or SufficiencyGapKind.AllReversedBlockage))
            return null;

        var count = Math.Max(1, sufficiency.RecommendedClarifierCount);

        if (string.Equals(languageCode, "zh-TW", StringComparison.OrdinalIgnoreCase))
        {
            var isCliffhanger = sufficiency.PrimaryGap == SufficiencyGapKind.UnresolvedCliffhanger;
            var reason = isCliffhanger
                ? "牌陣最後一張停在懸念或變動能量上，補抽一張補充牌有助於看見具體出口。"
                : "目前牌面全為逆位，補抽一張正位或行動指引牌能幫助釐清突破口。";
            var labels = isCliffhanger ? new[] { "突破出口" } : new[] { "建設性出路" };
            var questions = new[] { "這段情境中，你最想先釐清哪一個實際面向？" };
            return new RagAdvisorActionDto(reason, questions, count, labels);
        }

        if (string.Equals(languageCode, "vi", StringComparison.OrdinalIgnoreCase))
        {
            var isCliffhanger = sufficiency.PrimaryGap == SufficiencyGapKind.UnresolvedCliffhanger;
            var reason = isCliffhanger
                ? "Trải bài đang khép lại ở một lá nhiều ẩn số hoặc căng thẳng, cần thêm một lá hướng đi."
                : "Toàn bộ các lá đều ngược, rút thêm một lá gợi mở sẽ giúp thấy lối thoát tích cực.";
            var labels = isCliffhanger ? new[] { "Lối thoát" } : new[] { "Hướng mở" };
            var questions = new[] { "Khía cạnh nào trong câu chuyện này cần được làm rõ thêm?" };
            return new RagAdvisorActionDto(reason, questions, count, labels);
        }

        var engLabels = sufficiency.SuggestedSlotLabels.Count > 0
            ? sufficiency.SuggestedSlotLabels
            : new[] { "Constructive Exit" };
        var engReason = string.IsNullOrWhiteSpace(sufficiency.GapRationale)
            ? "Drawing one clarifier can bring sharper closure to this spread."
            : char.ToUpperInvariant(sufficiency.GapRationale[0]) + sufficiency.GapRationale[1..] + ".";
        var engQuestions = new[] { "Which part of this situation feels most uncertain right now?" };

        return new RagAdvisorActionDto(engReason, engQuestions, count, engLabels);
    }

    private async Task<(RagAgentStepEventDto Running, RagAgentStepEventDto Completed, AgentToolResult Result)>
        ExecuteSearchArchiveAsync(AgentToolCall call, CancellationToken ct)
    {
        var query = Truncate(ReadStringArg(call.ArgumentsJson, "query"), 240);
        var running = new RagAgentStepEventDto("search_tarot_archive", "running", "Searching Tarot archive passages…");

        if (string.IsNullOrWhiteSpace(query))
        {
            return (
                running,
                new RagAgentStepEventDto("search_tarot_archive", "completed", "No archive search query provided."),
                new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(new { matches = Array.Empty<object>() }, JsonOptions)));
        }

        var matches = await _searchArchiveAsync(query, ct);
        foreach (var match in matches)
        {
            if (!ExtraChunks.Any(existing => existing.ChunkId == match.ChunkId))
            {
                ExtraChunks.Add(match);
            }
        }

        var payload = new
        {
            query,
            matches = matches.Take(4).Select(m => new
            {
                title = m.DocumentTitle,
                page = m.PageNumber,
                heading = m.SectionHeading,
                excerpt = Truncate(m.Content, 300)
            }).ToList()
        };

        var completedLabel = matches.Count == 0
            ? "No extra archive passages matched."
            : $"Found {matches.Count} matching archive passage{(matches.Count == 1 ? "" : "s")}.";

        return (
            running,
            new RagAgentStepEventDto("search_tarot_archive", "completed", completedLabel),
            new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(payload, JsonOptions)));
    }

    private async Task<(RagAgentStepEventDto Running, RagAgentStepEventDto Completed, AgentToolResult Result)>
        ExecuteLookupCardAsync(AgentToolCall call, CancellationToken ct)
    {
        var rawName = ReadStringArg(call.ArgumentsJson, "card_name");
        var running = new RagAgentStepEventDto("lookup_card_catalog", "running", "Checking Tarot card catalog…");
        var targetCanonical = SpreadSufficiencyAnalyzer.NormalizeCanonicalCardTitle(rawName);

        if (string.IsNullOrWhiteSpace(targetCanonical))
        {
            return (
                running,
                new RagAgentStepEventDto("lookup_card_catalog", "completed", "Card name was empty."),
                new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(new { found = false }, JsonOptions)));
        }

        _cachedCatalog ??= (await _cardRepository.GetAllTarotCardsAsync(ct)).ToList();
        var match = _cachedCatalog.FirstOrDefault(c =>
            string.Equals(
                SpreadSufficiencyAnalyzer.NormalizeCanonicalCardTitle(c.CardName),
                targetCanonical,
                StringComparison.OrdinalIgnoreCase));

        if (match is null)
        {
            return (
                running,
                new RagAgentStepEventDto("lookup_card_catalog", "completed", $"No catalog entry matched '{targetCanonical}'."),
                new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(new { found = false, card_name = targetCanonical }, JsonOptions)));
        }

        var element = SpreadSufficiencyAnalyzer.ResolveCardElement(match.CardName, match.CardSuit, match.CardMetadata);
        var meta = match.CardMetadata;
        var upKw = ReadMeta(meta, "upright_keywords");
        var upMean = ReadMeta(meta, "upright_meaning");
        var revKw = ReadMeta(meta, "reversed_keywords");
        var revMean = ReadMeta(meta, "reversed_meaning");

        CatalogNotes.Add($"{match.CardName} ({match.CardSuit}, {element}) | Upright: {Truncate(upMean, 180)} | Reversed: {Truncate(revMean, 180)}");

        var payload = new
        {
            found = true,
            card_name = match.CardName,
            suit = match.CardSuit,
            element = element.ToString(),
            upright_keywords = upKw,
            upright_meaning = Truncate(upMean, 280),
            reversed_keywords = revKw,
            reversed_meaning = Truncate(revMean, 280)
        };

        return (
            running,
            new RagAgentStepEventDto("lookup_card_catalog", "completed", $"Verified catalog entry for {match.CardName}."),
            new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(payload, JsonOptions)));
    }

    private async Task<(RagAgentStepEventDto Running, RagAgentStepEventDto Completed, AgentToolResult Result)>
        ExecuteSeekerHistoryAsync(AgentToolCall call, CancellationToken ct)
    {
        var running = new RagAgentStepEventDto("get_seeker_history", "running", "Checking your recent saved readings…");
        var requestedLimit = ReadIntArg(call.ArgumentsJson, "limit", defaultValue: 5);
        var clampedLimit = Math.Clamp(requestedLimit, 1, 5);

        if (!_actor.IsAuthenticated)
        {
            var anonPayload = new
            {
                authenticated = false,
                checked_count = 0,
                recurring_cards = Array.Empty<object>(),
                recent_readings = Array.Empty<object>()
            };
            return (
                running,
                new RagAgentStepEventDto("get_seeker_history", "completed", "Sign in to check recurring cards in history."),
                new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(anonPayload, JsonOptions)));
        }

        var (piles, _) = await _pileRepository.GetUserPilesPagedAsync(_actor.UserId!.Value, page: 1, pageSize: clampedLimit, ct);
        var pileList = piles.ToList();

        var appearances = new Dictionary<string, (string DisplayName, int Count, DateTime LastDrawnUtc)>(StringComparer.OrdinalIgnoreCase);
        var recentSummaries = new List<object>();

        foreach (var pile in pileList)
        {
            var cardNamesInPile = pile.PileContents
                .OrderBy(pc => pc.Position)
                .Select(pc => pc.Card?.CardName)
                .Where(n => !string.IsNullOrWhiteSpace(n))
                .Cast<string>()
                .ToList();

            var drawnAtUtc = pile.DrawnAt?.ToUniversalTime() ?? DateTime.MinValue;
            recentSummaries.Add(new
            {
                drawn_at_utc = drawnAtUtc == DateTime.MinValue ? null : drawnAtUtc.ToString("yyyy-MM-ddTHH:mm:ssZ"),
                cards = cardNamesInPile
            });

            foreach (var rawCardName in cardNamesInPile
                .Select(SpreadSufficiencyAnalyzer.NormalizeCanonicalCardTitle)
                .Distinct(StringComparer.OrdinalIgnoreCase))
            {
                if (!_canonicalSpreadCards.Contains(rawCardName))
                    continue;

                if (appearances.TryGetValue(rawCardName, out var existing))
                {
                    var latest = drawnAtUtc > existing.LastDrawnUtc ? drawnAtUtc : existing.LastDrawnUtc;
                    appearances[rawCardName] = (existing.DisplayName, existing.Count + 1, latest);
                }
                else
                {
                    appearances[rawCardName] = (rawCardName, 1, drawnAtUtc);
                }
            }
        }

        var recurring = appearances.Values
            .OrderByDescending(v => v.Count)
            .ThenByDescending(v => v.LastDrawnUtc)
            .Select(v => new
            {
                card_name = v.DisplayName,
                appearances_in_recent_piles = v.Count,
                last_drawn_utc = v.LastDrawnUtc.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
            })
            .ToList();

        if (recurring.Count > 0)
        {
            var joined = string.Join(", ", recurring.Select(r => $"{r.card_name} ({r.appearances_in_recent_piles}x)"));
            HistorySummary = $"Checked {pileList.Count} recent saved reading(s). Recurring cards from current spread: {joined}.";
        }
        else
        {
            HistorySummary = $"Checked {pileList.Count} recent saved reading(s). No cards from the current spread recurred recently.";
        }

        // Strict PII boundary: zero UserId, Email, or PileId in tool output
        var payload = new
        {
            authenticated = true,
            checked_count = pileList.Count,
            recurring_cards = recurring,
            recent_readings = recentSummaries
        };

        var label = recurring.Count > 0
            ? $"Found {recurring.Count} recurring card{(recurring.Count == 1 ? "" : "s")} across {pileList.Count} recent reading{(pileList.Count == 1 ? "" : "s")}."
            : $"Checked {pileList.Count} recent saved reading{(pileList.Count == 1 ? "" : "s")}.";

        return (
            running,
            new RagAgentStepEventDto("get_seeker_history", "completed", label),
            new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(payload, JsonOptions)));
    }

    private (RagAgentStepEventDto Running, RagAgentStepEventDto Completed, AgentToolResult Result)
        ExecuteProposeNextStep(AgentToolCall call)
    {
        var running = new RagAgentStepEventDto("propose_next_step", "running", "Evaluating whether a clarifier adds value…");

        if (_nextStepEvaluated)
        {
            var duplicate = new
            {
                accepted = false,
                message = "Sufficiency decision already recorded for this turn; proceed to final synthesis."
            };
            return (
                running,
                new RagAgentStepEventDto("propose_next_step", "skipped", "Advisor check already completed for this turn."),
                new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(duplicate, JsonOptions)));
        }

        _nextStepEvaluated = true;

        if (!_sufficiency.CanProposeClarifier)
        {
            var rejected = new
            {
                accepted = false,
                needs_more_cards = false,
                message = "Clarifier and question cap reached; synthesize existing cards directly."
            };
            return (
                running,
                new RagAgentStepEventDto("propose_next_step", "completed", "Existing spread is sufficient; synthesizing directly."),
                new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(rejected, JsonOptions)));
        }

        var rawCount = ReadIntArg(call.ArgumentsJson, "recommended_card_count", defaultValue: 0);
        var needsMore = ReadBoolArg(call.ArgumentsJson, "needs_more_cards", defaultValue: rawCount > 0);
        var reason = ReadStringArg(call.ArgumentsJson, "reason");
        var rawQuestions = ReadStringArrayArg(call.ArgumentsJson, "follow_up_questions");
        var rawLabels = ReadStringArrayArg(call.ArgumentsJson, "slot_labels");

        var maxAllowedCards = needsMore
            ? Math.Min(2, Math.Max(0, SpreadSufficiencyAnalyzer.MaxDeckCards - _spreadCardCount))
            : 0;
        var clampedCount = needsMore ? Math.Clamp(rawCount > 0 ? rawCount : 1, 0, maxAllowedCards) : 0;

        var cleanQuestions = rawQuestions
            .Select(q => Truncate(q.Trim(), 160))
            .Where(q => !string.IsNullOrWhiteSpace(q))
            .Take(2)
            .ToList();

        var finalLabels = new List<string>();
        if (clampedCount > 0)
        {
            foreach (var label in rawLabels)
            {
                var clean = Truncate(label.Trim(), 80);
                if (!string.IsNullOrWhiteSpace(clean))
                    finalLabels.Add(clean);
                if (finalLabels.Count == clampedCount)
                    break;
            }

            var fallbackIndex = 0;
            while (finalLabels.Count < clampedCount)
            {
                var fallback = fallbackIndex < _sufficiency.SuggestedSlotLabels.Count
                    ? _sufficiency.SuggestedSlotLabels[fallbackIndex]
                    : (clampedCount == 1 ? "Clarifier" : $"Clarifier {finalLabels.Count + 1}");
                fallbackIndex++;
                finalLabels.Add(fallback);
            }
        }

        if (!needsMore && cleanQuestions.Count == 0)
        {
            var sufficientPayload = new
            {
                accepted = true,
                needs_more_cards = false,
                recommended_card_count = 0
            };
            return (
                running,
                new RagAgentStepEventDto("propose_next_step", "completed", "Spread is sufficient; synthesizing directly."),
                new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(sufficientPayload, JsonOptions)));
        }

        var finalReason = !string.IsNullOrWhiteSpace(reason)
            ? Truncate(reason.Trim(), 240)
            : (clampedCount > 0 ? "Drawing an extra clarifier can sharpen this reading." : string.Empty);

        if (clampedCount > 0 || cleanQuestions.Count > 0)
        {
            ProposedAction = new RagAdvisorActionDto(
                finalReason,
                cleanQuestions,
                clampedCount,
                finalLabels);

            var acceptedPayload = new
            {
                accepted = true,
                needs_more_cards = clampedCount > 0,
                recommended_card_count = clampedCount,
                slot_labels = finalLabels
            };

            return (
                running,
                new RagAgentStepEventDto("propose_next_step", "completed", clampedCount > 0 ? $"Prepared {clampedCount} optional clarifier suggestion{(clampedCount == 1 ? "" : "s")}." : "Prepared optional follow-up question."),
                new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(acceptedPayload, JsonOptions)));
        }

        var noopPayload = new { accepted = false, needs_more_cards = false, message = "No actionable follow-up provided." };
        return (
            running,
            new RagAgentStepEventDto("propose_next_step", "completed", "Proceeding directly with spread synthesis."),
            new AgentToolResult(call.CallId, call.Name, JsonSerializer.Serialize(noopPayload, JsonOptions)));
    }

    private static string ReadMeta(Dictionary<string, object>? metadata, string key) =>
        metadata is not null && metadata.TryGetValue(key, out var val) && val is not null
            ? val.ToString() ?? string.Empty
            : string.Empty;

    private static string ReadStringArg(string json, string propertyName)
    {
        try
        {
            using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(json) ? "{}" : json);
            if (doc.RootElement.ValueKind == JsonValueKind.Object &&
                doc.RootElement.TryGetProperty(propertyName, out var prop) &&
                prop.ValueKind == JsonValueKind.String)
            {
                return prop.GetString() ?? string.Empty;
            }
        }
        catch
        {
            // Ignore malformed tool args safely
        }
        return string.Empty;
    }

    private static bool ReadBoolArg(string json, string propertyName, bool defaultValue)
    {
        try
        {
            using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(json) ? "{}" : json);
            if (doc.RootElement.ValueKind == JsonValueKind.Object &&
                doc.RootElement.TryGetProperty(propertyName, out var prop))
            {
                if (prop.ValueKind == JsonValueKind.True) return true;
                if (prop.ValueKind == JsonValueKind.False) return false;
                if (prop.ValueKind == JsonValueKind.String && bool.TryParse(prop.GetString(), out var parsed))
                    return parsed;
            }
        }
        catch
        {
            // Ignore malformed tool args safely
        }
        return defaultValue;
    }

    private static int ReadIntArg(string json, string propertyName, int defaultValue)
    {
        try
        {
            using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(json) ? "{}" : json);
            if (doc.RootElement.ValueKind == JsonValueKind.Object &&
                doc.RootElement.TryGetProperty(propertyName, out var prop))
            {
                if (prop.ValueKind == JsonValueKind.Number && prop.TryGetInt32(out var val))
                    return val;
                if (prop.ValueKind == JsonValueKind.String && int.TryParse(prop.GetString(), out var parsed))
                    return parsed;
            }
        }
        catch
        {
            // Ignore malformed tool args safely
        }
        return defaultValue;
    }

    private static List<string> ReadStringArrayArg(string json, string propertyName)
    {
        var results = new List<string>();
        try
        {
            using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(json) ? "{}" : json);
            if (doc.RootElement.ValueKind == JsonValueKind.Object &&
                doc.RootElement.TryGetProperty(propertyName, out var prop) &&
                prop.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in prop.EnumerateArray())
                {
                    if (item.ValueKind == JsonValueKind.String && item.GetString() is { } str)
                        results.Add(str);
                }
            }
        }
        catch
        {
            // Ignore malformed tool args safely
        }
        return results;
    }

    private static JsonElement ParseSchema(string rawJson)
    {
        using var doc = JsonDocument.Parse(rawJson);
        return doc.RootElement.Clone();
    }

    private static string Truncate(string? value, int maxLen)
    {
        if (string.IsNullOrEmpty(value)) return string.Empty;
        return value.Length <= maxLen ? value : $"{value[..maxLen]}…";
    }
}
