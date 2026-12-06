using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using TorootoAPI.Domain.Enums;
using TorootoAPI.Domain.Models;
using TorootoAPI.IntegrationTests.Infrastructure;
using Xunit;

namespace TorootoAPI.IntegrationTests;

public sealed class RagConsultationEndpointTests(TorootoWebApplicationFactory factory)
    : IClassFixture<TorootoWebApplicationFactory>
{
    private static async Task<(User SeekerA, User SeekerB, Deck Deck, Card FoolCard, Pile SeekerAPile)> SeedRagScenarioAsync(
        TorootoWebApplicationFactory factory)
    {
        User? seekerA = null;
        User? seekerB = null;
        Deck? deck = null;
        Card? foolCard = null;
        Pile? seekerAPile = null;

        await factory.WithDbContextAsync(async (db, hasher) =>
        {
            var now = DateTime.UtcNow;
            seekerA = User.Create($"seeker_a_{Guid.NewGuid():N}@example.com", hasher.Hash("User123!"), "Seeker A", null, null);
            seekerB = User.Create($"seeker_b_{Guid.NewGuid():N}@example.com", hasher.Hash("User123!"), "Seeker B", null, null);
            deck = Deck.Create("Rider Waite", "Tarot", "Classic Tarot Deck", now);
            foolCard = Card.Create(
                deck.DeckId,
                "0 - The Fool",
                "Major Arcana",
                0,
                new Dictionary<string, object>
                {
                    ["upright_meaning"] = "Spontaneous beginnings, trust, and an open horizon.",
                    ["reversed_meaning"] = "Reckless leaps or hesitation at the threshold."
                });

            seekerAPile = Pile.Create(seekerA.Id, now, [(foolCard.CardId, 0, false)]);

            var unitEmbedding = new float[768];
            unitEmbedding[0] = 1.0f;

            var tarotDoc = KnowledgeDocument.Create(
                "Rider Waite Compendium",
                KnowledgeCategory.TarotInterpretation,
                $"sha_tarot_{Guid.NewGuid():N}",
                2048,
                now,
                deck.DeckId);
            tarotDoc.MarkIndexed(pageCount: 14, chunkCount: 1, now);
            var tarotChunk = KnowledgeChunk.Create(
                tarotDoc.DocumentId,
                0,
                7,
                "The Fool walks toward the cliff edge with unburdened curiosity and quiet faith in the journey.",
                24,
                "0 - The Fool",
                unitEmbedding);

            var guideDoc = KnowledgeDocument.Create(
                "Torooto Sanctuary Guide",
                KnowledgeCategory.UserGuidance,
                $"sha_guide_{Guid.NewGuid():N}",
                1024,
                now);
            guideDoc.MarkIndexed(pageCount: 6, chunkCount: 1, now);
            var guideChunk = KnowledgeChunk.Create(
                guideDoc.DocumentId,
                0,
                3,
                "Use the Save Reading button in your Pile Sanctuary to archive drawn Tarot spreads for later reflection.",
                20,
                "Saving Spreads",
                unitEmbedding);

            db.Users.AddRange(seekerA, seekerB);
            db.Decks.Add(deck);
            db.Cards.Add(foolCard);
            db.Piles.Add(seekerAPile);
            db.KnowledgeDocuments.AddRange(tarotDoc, guideDoc);
            db.KnowledgeChunks.AddRange(tarotChunk, guideChunk);
            await db.SaveChangesAsync();
        });

        return (seekerA!, seekerB!, deck!, foolCard!, seekerAPile!);
    }

    [Fact]
    public async Task Quota_Returns_SnakeCase_Defaults_And_Interpret_Blocks_Guest_When_Disabled()
    {
        await SeedRagScenarioAsync(factory);
        var publicClient = factory.CreateClient();

        var quotaResp = await publicClient.GetAsync("/rag/quota");
        Assert.Equal(HttpStatusCode.OK, quotaResp.StatusCode);

        using var quotaJson = JsonDocument.Parse(await quotaResp.Content.ReadAsStringAsync());
        var data = quotaJson.RootElement.GetProperty("data");
        Assert.True(data.GetProperty("is_enabled").GetBoolean());
        Assert.False(data.GetProperty("allow_guest_access").GetBoolean());
        Assert.Equal(0, data.GetProperty("daily_limit").GetInt32());

        var guestInterpret = await publicClient.PostAsJsonAsync("/rag/interpret", new
        {
            cards = new[] { new { card_id = Guid.NewGuid(), reversed_card = false, position = 0 } },
            question = "Should I jump?"
        });
        Assert.Equal(HttpStatusCode.Forbidden, guestInterpret.StatusCode);
    }

    [Fact]
    public async Task Interpret_Streams_Sse_Uses_Cache_On_Repeat_And_Protects_Prompt_From_Pii()
    {
        var (seekerA, seekerB, _, foolCard, seekerAPile) = await SeedRagScenarioAsync(factory);
        factory.TestLlmRouter.Reset();

        using var clientA = factory.CreateAuthenticatedClient(seekerA);

        // 1. Live SSE spread consultation using Seeker A's PileId
        var streamReq = new HttpRequestMessage(HttpMethod.Post, "/rag/interpret")
        {
            Content = JsonContent.Create(new
            {
                pile_id = seekerAPile.PileId,
                question = "What awaits this new chapter?"
            })
        };

        using var liveResp = await clientA.SendAsync(streamReq, HttpCompletionOption.ResponseHeadersRead);
        Assert.Equal(HttpStatusCode.OK, liveResp.StatusCode);
        Assert.Equal("text/event-stream", liveResp.Content.Headers.ContentType?.MediaType);
        Assert.True(liveResp.Headers.Contains("X-Rag-Remaining"));

        var sseBody = await liveResp.Content.ReadAsStringAsync();
        var events = ParseSseEvents(sseBody);

        Assert.Contains(events, e => e.Event == "meta");
        Assert.Contains(events, e => e.Event == "citations");
        Assert.Contains(events, e => e.Event == "delta");
        Assert.Contains(events, e => e.Event == "done");

        using var metaDoc = JsonDocument.Parse(events.Single(e => e.Event == "meta").Data);
        Assert.False(metaDoc.RootElement.GetProperty("cache_hit").GetBoolean());
        Assert.False(metaDoc.RootElement.GetProperty("degraded_retrieval_only").GetBoolean());
        Assert.True(metaDoc.RootElement.GetProperty("retrieved_chunk_count").GetInt32() >= 1);

        using var citationsDoc = JsonDocument.Parse(events.Single(e => e.Event == "citations").Data);
        Assert.Contains(
            citationsDoc.RootElement.EnumerateArray(),
            c => c.GetProperty("title").GetString() == "Rider Waite Compendium");

        var fullStreamText = string.Concat(events
            .Where(e => e.Event == "delta")
            .Select(e => JsonDocument.Parse(e.Data).RootElement.GetProperty("text").GetString()));
        Assert.Equal("The Fool announces a grounded beginning.", fullStreamText);

        Assert.Equal(1, factory.TestLlmRouter.CallCount);
        Assert.Contains("<sql_spread_cards>", factory.TestLlmRouter.LastUserPrompt);
        Assert.Contains("0 - The Fool", factory.TestLlmRouter.LastUserPrompt);
        Assert.DoesNotContain(seekerA.Email, factory.TestLlmRouter.LastUserPrompt);
        Assert.DoesNotContain(seekerA.Id.ToString(), factory.TestLlmRouter.LastUserPrompt);

        // Quota reflects 1 used credit
        using var afterFirstQuota = JsonDocument.Parse(await (await clientA.GetAsync("/rag/quota")).Content.ReadAsStringAsync());
        Assert.Equal(1, afterFirstQuota.RootElement.GetProperty("data").GetProperty("used_today").GetInt32());

        // 2. Identical spread + question hits 24h response cache: 0 LLM calls, 0 quota deducted, no cooldown block
        using var cachedResp = await clientA.PostAsJsonAsync("/rag/interpret", new
        {
            cards = new[] { new { card_id = foolCard.CardId, reversed_card = false, position = 0 } },
            question = "What awaits this new chapter?"
        });
        Assert.Equal(HttpStatusCode.OK, cachedResp.StatusCode);

        var cachedEvents = ParseSseEvents(await cachedResp.Content.ReadAsStringAsync());
        using var cachedMeta = JsonDocument.Parse(cachedEvents.Single(e => e.Event == "meta").Data);
        Assert.True(cachedMeta.RootElement.GetProperty("cache_hit").GetBoolean());
        Assert.Equal("Cache", cachedMeta.RootElement.GetProperty("provider").GetString());
        Assert.Equal(1, factory.TestLlmRouter.CallCount);

        using var afterCacheQuota = JsonDocument.Parse(await (await clientA.GetAsync("/rag/quota")).Content.ReadAsStringAsync());
        Assert.Equal(1, afterCacheQuota.RootElement.GetProperty("data").GetProperty("used_today").GetInt32());

        // 3. Cross-user PileId access returns 404 NotFound
        using var clientB = factory.CreateAuthenticatedClient(seekerB);
        var stolenPileResp = await clientB.PostAsJsonAsync("/rag/interpret", new
        {
            pile_id = seekerAPile.PileId,
            question = "Read someone else's reading"
        });
        Assert.Equal(HttpStatusCode.NotFound, stolenPileResp.StatusCode);
    }

    [Fact]
    public async Task Interpret_Degrades_To_RetrievalOnly_On_LlmOutage_And_Guide_Scopes_To_UserGuidance()
    {
        var (_, seekerB, _, foolCard, _) = await SeedRagScenarioAsync(factory);
        using var clientB = factory.CreateAuthenticatedClient(seekerB);

        // 1. Force LLM router failure -> RetrievalOnly degraded SSE stream with 0 quota consumed
        factory.TestLlmRouter.Reset();
        factory.TestLlmRouter.ForceFail = true;

        using var degradedResp = await clientB.PostAsJsonAsync("/rag/interpret", new
        {
            cards = new[] { new { card_id = foolCard.CardId, reversed_card = true, position = 0 } },
            question = "Why am I hesitant today?"
        });
        Assert.Equal(HttpStatusCode.OK, degradedResp.StatusCode);

        var degradedEvents = ParseSseEvents(await degradedResp.Content.ReadAsStringAsync());
        using var degradedMeta = JsonDocument.Parse(degradedEvents.Single(e => e.Event == "meta").Data);
        Assert.True(degradedMeta.RootElement.GetProperty("degraded_retrieval_only").GetBoolean());
        Assert.Equal("RetrievalOnly", degradedMeta.RootElement.GetProperty("provider").GetString());

        var degradedText = string.Concat(degradedEvents
            .Where(e => e.Event == "delta")
            .Select(e => JsonDocument.Parse(e.Data).RootElement.GetProperty("text").GetString()));
        Assert.Contains("0 - The Fool", degradedText);
        Assert.Contains("Reversed", degradedText);

        using var quotaAfterDegraded = JsonDocument.Parse(await (await clientB.GetAsync("/rag/quota")).Content.ReadAsStringAsync());
        Assert.Equal(0, quotaAfterDegraded.RootElement.GetProperty("data").GetProperty("used_today").GetInt32());

        // 2. Restore LLM -> Ask /rag/guide -> Only UserGuidance archive chunks are retrieved
        factory.TestLlmRouter.ForceFail = false;

        using var guideResp = await clientB.PostAsJsonAsync("/rag/guide", new
        {
            question = "How do I save a reading in my pile sanctuary?"
        });
        Assert.Equal(HttpStatusCode.OK, guideResp.StatusCode);

        var guideEvents = ParseSseEvents(await guideResp.Content.ReadAsStringAsync());
        using var guideCitations = JsonDocument.Parse(guideEvents.Single(e => e.Event == "citations").Data);
        var titles = guideCitations.RootElement.EnumerateArray()
            .Select(c => c.GetProperty("title").GetString())
            .ToList();

        Assert.Contains("Torooto Sanctuary Guide", titles);
        Assert.DoesNotContain("Rider Waite Compendium", titles);
    }

    private static List<(string Event, string Data)> ParseSseEvents(string sseBody)
    {
        var results = new List<(string Event, string Data)>();
        var currentEvent = "message";
        var dataLines = new List<string>();

        foreach (var rawLine in sseBody.Split('\n'))
        {
            var line = rawLine.TrimEnd('\r');
            if (string.IsNullOrEmpty(line))
            {
                if (dataLines.Count > 0)
                {
                    results.Add((currentEvent, string.Join('\n', dataLines)));
                    currentEvent = "message";
                    dataLines.Clear();
                }
                continue;
            }

            if (line.StartsWith("event:", StringComparison.Ordinal))
            {
                currentEvent = line["event:".Length..].Trim();
            }
            else if (line.StartsWith("data:", StringComparison.Ordinal))
            {
                dataLines.Add(line["data:".Length..].TrimStart());
            }
        }

        if (dataLines.Count > 0)
        {
            results.Add((currentEvent, string.Join('\n', dataLines)));
        }

        return results;
    }
}
