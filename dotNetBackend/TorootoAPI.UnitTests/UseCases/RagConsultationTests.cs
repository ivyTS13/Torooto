using System.Net;
using System.Runtime.CompilerServices;
using System.Text;
using FluentValidation;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using StackExchange.Redis;
using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Application.UseCases;
using TorootoAPI.Application.Validators;
using TorootoAPI.Domain.Common;
using TorootoAPI.Domain.Enums;
using TorootoAPI.Domain.Models;
using TorootoAPI.Infrastucture.Services;
using Xunit;

namespace TorootoAPI.UnitTests.UseCases;

public sealed class RagConsultationTests
{
    private static readonly IValidator<InterpretSpreadRequestDto> SpreadValidator =
        new InterpretSpreadRequestDtoValidator();

    private static readonly IValidator<GuideQuestionRequestDto> GuideValidator =
        new GuideQuestionRequestDtoValidator();

    [Fact]
    public void RrfFusion_Fuses_Vector_And_Keyword_Ranks_Deduplicates_And_Caps_TopK()
    {
        var chunkA = Guid.NewGuid();
        var chunkB = Guid.NewGuid();
        var chunkC = Guid.NewGuid();
        var docId = Guid.NewGuid();

        var vectorMatches = new List<RankedChunkCandidate>
        {
            new(chunkB, docId, "Tarot Compendium", 12, "Arcana", "Chunk B vector top", 0.91),
            new(chunkA, docId, "Tarot Compendium", 5, "The Fool", "Chunk A both signals", 0.84)
        };

        var keywordMatches = new List<RankedChunkCandidate>
        {
            new(chunkA, docId, "Tarot Compendium", 5, "The Fool", "Chunk A both signals", 0.72),
            new(chunkC, docId, "Tarot Compendium", 20, "Spread", "Chunk C keyword second", 0.45)
        };

        var fused = RrfFusion.Fuse(vectorMatches, keywordMatches, topK: 2, rrfK: 60);

        Assert.Equal(2, fused.Count);
        Assert.Equal(chunkA, fused[0].ChunkId);
        Assert.Equal(0.84, fused[0].VectorScore, precision: 6);
        Assert.Equal(0.72, fused[0].KeywordScore, precision: 6);
        Assert.Equal(Math.Round((1.0 / 62) + (1.0 / 61), 6), fused[0].RrfScore, precision: 6);

        Assert.Equal(chunkB, fused[1].ChunkId);
        Assert.Equal(0.91, fused[1].VectorScore, precision: 4);
        Assert.Equal(0, fused[1].KeywordScore, precision: 4);
        Assert.Equal(Math.Round(1.0 / 61, 6), fused[1].RrfScore, precision: 6);
    }

    [Fact]
    public async Task Validators_Reject_Invalid_Spread_And_Guidance_Inputs()
    {
        var emptySpread = await SpreadValidator.ValidateAsync(new InterpretSpreadRequestDto(null, null, "Love?"));
        Assert.False(emptySpread.IsValid);

        var cardId = Guid.NewGuid();
        var duplicateCardSpread = await SpreadValidator.ValidateAsync(new InterpretSpreadRequestDto(
            null,
            [new SpreadCardInputDto(cardId, false, 0), new SpreadCardInputDto(cardId, true, 1)],
            "Career?"));
        Assert.False(duplicateCardSpread.IsValid);

        var fifteenCards = Enumerable.Range(0, 15)
            .Select(i => new SpreadCardInputDto(Guid.NewGuid(), false, i))
            .ToList();
        var allowedLargeSpread = await SpreadValidator.ValidateAsync(new InterpretSpreadRequestDto(null, fifteenCards, null));
        Assert.True(allowedLargeSpread.IsValid);

        var seventyNineCards = Enumerable.Range(0, 79)
            .Select(i => new SpreadCardInputDto(Guid.NewGuid(), false, i))
            .ToList();
        var overFullDeck = await SpreadValidator.ValidateAsync(new InterpretSpreadRequestDto(null, seventyNineCards, null));
        Assert.False(overFullDeck.IsValid);

        var validSpread = await SpreadValidator.ValidateAsync(new InterpretSpreadRequestDto(
            null,
            [new SpreadCardInputDto(cardId, false, 0)],
            "What energy guides today?"));
        Assert.True(validSpread.IsValid);

        var shortGuide = await GuideValidator.ValidateAsync(new GuideQuestionRequestDto("hi"));
        Assert.False(shortGuide.IsValid);

        var validGuide = await GuideValidator.ValidateAsync(new GuideQuestionRequestDto("How do I save a reading?"));
        Assert.True(validGuide.IsValid);
    }

    [Fact]
    public async Task PrepareSpreadInterpretationAsync_Blocks_Disabled_KillSwitch_And_Unauthenticated_Guest()
    {
        var now = DateTime.UtcNow;
        var cardId = Guid.NewGuid();
        var policyRepo = new Mock<IRagPolicyRepository>();
        var disabledPolicy = RagPolicySetting.CreateDefault(now);
        disabledPolicy.UpdatePolicy(
            isEnabled: false,
            dailyLimitPerUser: 3,
            globalDailyLimit: 300,
            cooldownSeconds: 15,
            allowGuestAccess: false,
            guestDailyLimitPerIp: 1,
            maxQuestionLength: 300,
            topK: 5,
            minSimilarityThreshold: 0.55,
            maxOutputTokens: 700,
            maxPdfSizeMb: 5,
            maxPdfPages: 80,
            primaryProvider: RagProviderPreference.Gemini,
            enableFallback: true,
            utcNow: now);

        policyRepo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>())).ReturnsAsync(disabledPolicy);

        var sut = BuildService(policyRepo: policyRepo);
        var request = new InterpretSpreadRequestDto(null, [new SpreadCardInputDto(cardId, false, 0)], "Guidance?");

        var disabledResult = await sut.PrepareSpreadInterpretationAsync(Guid.NewGuid(), "iphash", request);
        Assert.True(disabledResult.IsFailure);
        Assert.Equal(ErrorType.ServiceUnavailable, disabledResult.Error.Type);

        var enabledNoGuest = RagPolicySetting.CreateDefault(now);
        policyRepo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>())).ReturnsAsync(enabledNoGuest);

        var guestResult = await sut.PrepareSpreadInterpretationAsync(null, "iphash", request);
        Assert.True(guestResult.IsFailure);
        Assert.Equal(ErrorType.Forbidden, guestResult.Error.Type);
    }

    [Fact]
    public async Task PrepareSpreadInterpretationAsync_Returns_0Token_CacheHit_Without_Quota_Reservation_Or_Llm_Call()
    {
        var now = DateTime.UtcNow;
        var userId = Guid.NewGuid();
        var deckId = Guid.NewGuid();
        var card = Card.Create(deckId, "0 - The Fool", "Major Arcana", 0);

        var policyRepo = new Mock<IRagPolicyRepository>();
        policyRepo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(RagPolicySetting.CreateDefault(now));

        var cardRepo = new Mock<ICardRepository>();
        cardRepo.Setup(r => r.GetCardsByIdsAsync(It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([card]);

        var quotaGuard = new Mock<IRagQuotaGuard>();
        quotaGuard.Setup(q => q.GetQuotaStatusAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new RagQuotaStatusDto(true, 3, 1, 2, 30, 0, now.Date.AddDays(1), false, 300));

        var cached = new CachedRagResponseDto(
            "Interpretation",
            "Cached interpretation grounded in Rider Waite [Tarot Guide, p. 4].",
            [new RagCitationDto(Guid.NewGuid(), "Tarot Guide", 4, "The Fool", 0.032, "Leap of faith excerpt")],
            "Gemini",
            false);

        var cache = new Mock<ICacheService>();
        cache.Setup(c => c.GetAsync<CachedRagResponseDto>(It.Is<string>(k => k.StartsWith("rag:response:v1:interpret:")), It.IsAny<CancellationToken>()))
            .ReturnsAsync(cached);

        var llmRouter = new Mock<ILlmStreamingRouter>();
        var usageRepo = new Mock<IRagUsageRepository>();

        var sut = BuildService(
            policyRepo: policyRepo,
            cardRepo: cardRepo,
            quotaGuard: quotaGuard,
            llmRouter: llmRouter,
            usageRepo: usageRepo,
            cache: cache);

        var res = await sut.PrepareSpreadInterpretationAsync(
            userId,
            "iphash",
            new InterpretSpreadRequestDto(null, [new SpreadCardInputDto(card.CardId, false, 0)], "New venture?"));

        Assert.True(res.IsSuccess);
        var events = await CollectEventsAsync(res.Value);

        var meta = Assert.IsType<RagMetaEventDto>(events.Single(e => e.EventType == "meta").Payload);
        Assert.True(meta.CacheHit);
        Assert.Equal("Cache", meta.Provider);

        var delta = Assert.IsType<RagDeltaEventDto>(events.Single(e => e.EventType == "delta").Payload);
        Assert.Equal(cached.FullText, delta.Text);

        var done = Assert.IsType<RagDoneEventDto>(events.Single(e => e.EventType == "done").Payload);
        Assert.True(done.FromCache);
        Assert.Equal(2, done.RemainingToday);

        quotaGuard.Verify(q => q.TryReserveAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()), Times.Never);
        llmRouter.Verify(r => r.OpenStreamAsync(It.IsAny<LlmGenerationRequest>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()), Times.Never);
        usageRepo.Verify(u => u.AddUsageLogAsync(It.Is<RagUsageLog>(l => l.ProviderUsed == "Cache" && l.WasSuccess), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task PrepareSpreadInterpretationAsync_Streams_ZeroPii_Prompt_Caches_Result_And_Releases_Lock()
    {
        var now = DateTime.UtcNow;
        var userId = Guid.NewGuid();
        var deckId = Guid.NewGuid();
        var card = Card.Create(
            deckId,
            "I - The Magician",
            "Major Arcana",
            1,
            new Dictionary<string, object> { ["upright_meaning"] = "Manifestation and focused willpower." });

        var policyRepo = new Mock<IRagPolicyRepository>();
        policyRepo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(RagPolicySetting.CreateDefault(now));

        var cardRepo = new Mock<ICardRepository>();
        cardRepo.Setup(r => r.GetCardsByIdsAsync(It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([card]);

        var embedClient = new Mock<IEmbeddingClient>();
        embedClient.Setup(e => e.EmbedBatchAsync(It.IsAny<IReadOnlyList<string>>(), "RETRIEVAL_QUERY", It.IsAny<CancellationToken>()))
            .ReturnsAsync([new float[768]]);

        var chunkMatch = new HybridChunkMatch(
            Guid.NewGuid(),
            Guid.NewGuid(),
            "Hermetic Archive",
            17,
            "The Magician",
            "Tool mastery bridges intention and form.",
            0.89,
            0.70,
            0.031);

        var searchService = new Mock<IKnowledgeSearchService>();
        searchService.Setup(s => s.SearchAsync(
                It.IsAny<string>(),
                It.IsAny<float[]?>(),
                KnowledgeCategory.TarotInterpretation,
                deckId,
                5,
                0.55,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync([chunkMatch]);

        var quotaGuard = new Mock<IRagQuotaGuard>();
        quotaGuard.Setup(q => q.TryReserveAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new QuotaReservationResult(true, null, null, RemainingToday: 2, 0, now.Date.AddDays(1), "lock-abc"));
        quotaGuard.Setup(q => q.GetQuotaStatusAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new RagQuotaStatusDto(true, 3, 1, 2, 30, 30, now.Date.AddDays(1), false, 300));

        LlmGenerationRequest? capturedPrompt = null;
        var llmRouter = new Mock<ILlmStreamingRouter>();
        llmRouter.Setup(r => r.OpenStreamAsync(It.IsAny<LlmGenerationRequest>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .Callback<LlmGenerationRequest, RagPolicySetting, CancellationToken>((req, _, _) => capturedPrompt = req)
            .ReturnsAsync(new LlmStreamAttempt(true, "Gemini", StreamTokens(["Channel focus ", "with discipline."]), null));

        var cache = new Mock<ICacheService>();
        var usageRepo = new Mock<IRagUsageRepository>();

        var sut = BuildService(
            policyRepo: policyRepo,
            cardRepo: cardRepo,
            searchService: searchService,
            embedClient: embedClient,
            quotaGuard: quotaGuard,
            llmRouter: llmRouter,
            usageRepo: usageRepo,
            cache: cache);

        var res = await sut.PrepareSpreadInterpretationAsync(
            userId,
            "hashed-ip",
            new InterpretSpreadRequestDto(null, [new SpreadCardInputDto(card.CardId, false, 0)], "How should I launch?"));

        Assert.True(res.IsSuccess);
        var events = await CollectEventsAsync(res.Value);

        Assert.NotNull(capturedPrompt);
        Assert.Contains("<sql_spread_cards>", capturedPrompt!.UserPrompt);
        Assert.Contains("<retrieved_pdf_excerpts>", capturedPrompt.UserPrompt);
        Assert.Contains("<user_question>", capturedPrompt.UserPrompt);
        Assert.Contains("I - The Magician", capturedPrompt.UserPrompt);
        Assert.Contains("Manifestation and focused willpower.", capturedPrompt.UserPrompt);
        Assert.Contains("Hermetic Archive", capturedPrompt.UserPrompt);
        Assert.DoesNotContain(userId.ToString(), capturedPrompt.UserPrompt);
        Assert.DoesNotContain(userId.ToString("N"), capturedPrompt.UserPrompt);
        Assert.DoesNotContain("hashed-ip", capturedPrompt.UserPrompt);

        var deltas = events.Where(e => e.EventType == "delta")
            .Select(e => ((RagDeltaEventDto)e.Payload).Text)
            .ToList();
        Assert.Equal(["Channel focus ", "with discipline."], deltas);

        var done = Assert.IsType<RagDoneEventDto>(events.Single(e => e.EventType == "done").Payload);
        Assert.Equal("Gemini", done.Provider);
        Assert.Equal(2, done.RemainingToday);

        cache.Verify(c => c.SetAsync(
            It.Is<string>(k => k.StartsWith("rag:response:v1:interpret:")),
            It.Is<CachedRagResponseDto>(v => v.FullText == "Channel focus with discipline." && v.Citations.Count == 1),
            TimeSpan.FromHours(24),
            null,
            It.IsAny<CancellationToken>()), Times.Once);

        quotaGuard.Verify(q => q.ReleaseLockAsync(
            It.Is<RagQuotaActor>(a => a.UserId == userId),
            "lock-abc",
            It.IsAny<CancellationToken>()), Times.Once);

        usageRepo.Verify(u => u.AddUsageLogAsync(
            It.Is<RagUsageLog>(l => l.ProviderUsed == "Gemini" && l.WasSuccess && l.RetrievedChunkCount == 1),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task PrepareSpreadInterpretationAsync_Degrades_To_RetrievalOnly_On_LlmFailure_And_Refunds_Credit()
    {
        var now = DateTime.UtcNow;
        var userId = Guid.NewGuid();
        var card = Card.Create(
            Guid.NewGuid(),
            "IX - The Hermit",
            "Major Arcana",
            9,
            new Dictionary<string, object> { ["upright_meaning"] = "Inner contemplation and quiet discernment." });

        var policyRepo = new Mock<IRagPolicyRepository>();
        policyRepo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(RagPolicySetting.CreateDefault(now));

        var cardRepo = new Mock<ICardRepository>();
        cardRepo.Setup(r => r.GetCardsByIdsAsync(It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([card]);

        var quotaGuard = new Mock<IRagQuotaGuard>();
        quotaGuard.Setup(q => q.TryReserveAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new QuotaReservationResult(true, null, null, RemainingToday: 2, 0, now.Date.AddDays(1), "lock-xyz"));
        quotaGuard.Setup(q => q.GetQuotaStatusAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new RagQuotaStatusDto(true, 3, 1, 2, 30, 30, now.Date.AddDays(1), false, 300));

        var llmRouter = new Mock<ILlmStreamingRouter>();
        llmRouter.Setup(r => r.OpenStreamAsync(It.IsAny<LlmGenerationRequest>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new LlmStreamAttempt(false, "None", StreamTokens([]), "Upstream rate limited"));

        var cache = new Mock<ICacheService>();

        var sut = BuildService(
            policyRepo: policyRepo,
            cardRepo: cardRepo,
            quotaGuard: quotaGuard,
            llmRouter: llmRouter,
            cache: cache);

        var res = await sut.PrepareSpreadInterpretationAsync(
            userId,
            "ip",
            new InterpretSpreadRequestDto(null, [new SpreadCardInputDto(card.CardId, false, 0)], "Solitude?"));

        Assert.True(res.IsSuccess);
        var events = await CollectEventsAsync(res.Value);

        var meta = Assert.IsType<RagMetaEventDto>(events.Single(e => e.EventType == "meta").Payload);
        Assert.True(meta.DegradedRetrievalOnly);
        Assert.Equal("RetrievalOnly", meta.Provider);

        var delta = Assert.IsType<RagDeltaEventDto>(events.Single(e => e.EventType == "delta").Payload);
        Assert.Contains("IX - The Hermit", delta.Text);
        Assert.Contains("Inner contemplation", delta.Text);

        var done = Assert.IsType<RagDoneEventDto>(events.Single(e => e.EventType == "done").Payload);
        Assert.Equal("RetrievalOnly", done.Provider);
        Assert.Equal(3, done.RemainingToday);

        quotaGuard.Verify(q => q.RefundCreditAsync(It.Is<RagQuotaActor>(a => a.UserId == userId), It.IsAny<CancellationToken>()), Times.Once);
        quotaGuard.Verify(q => q.ReleaseLockAsync(It.Is<RagQuotaActor>(a => a.UserId == userId), "lock-xyz", It.IsAny<CancellationToken>()), Times.Once);
        cache.Verify(c => c.SetAsync(It.IsAny<string>(), It.IsAny<CachedRagResponseDto>(), It.IsAny<TimeSpan?>(), It.IsAny<TimeSpan?>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task ResilientLlmRouter_FailsOver_From_Gemini_429_To_Groq_And_Opens_CircuitBreaker()
    {
        var geminiCalls = 0;
        var groqCalls = 0;
        string? groqRequestBody = null;

        var geminiClient = new HttpClient(new StubHttpHandler(_ =>
        {
            geminiCalls++;
            return new HttpResponseMessage(HttpStatusCode.TooManyRequests)
            {
                Content = new StringContent("{\"error\":\"rate limited\"}")
            };
        }));

        var groqClient = new HttpClient(new StubHttpHandler(req =>
        {
            groqCalls++;
            groqRequestBody = req.Content?.ReadAsStringAsync().GetAwaiter().GetResult();
            const string ssePayload =
                "data: {\"choices\":[{\"delta\":{\"content\":\"Groq \"}}]}\n\n" +
                "data: {\"choices\":[{\"delta\":{\"content\":\"stream.\"}}]}\n\n" +
                "data: [DONE]\n\n";
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(ssePayload, Encoding.UTF8, "text/event-stream")
            };
        }));

        var factory = new Mock<IHttpClientFactory>();
        factory.Setup(f => f.CreateClient("GeminiChat")).Returns(geminiClient);
        factory.Setup(f => f.CreateClient("GroqChat")).Returns(groqClient);

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Gemini:ApiKey"] = "gem-key",
                ["Groq:ApiKey"] = "groq-key"
            })
            .Build();

        var router = new ResilientLlmRouter(factory.Object, config, NullLogger<ResilientLlmRouter>.Instance);
        var policy = RagPolicySetting.CreateDefault(DateTime.UtcNow);
        var req = new LlmGenerationRequest("system", "user", 400);

        // First call: Gemini returns 429, opens Gemini circuit, fails over to Groq SSE stream
        var attempt1 = await router.OpenStreamAsync(req, policy);
        Assert.True(attempt1.Success);
        Assert.Equal("Groq", attempt1.ProviderUsed);
        var tokens1 = new List<string>();
        await foreach (var t in attempt1.Tokens)
        {
            tokens1.Add(t);
        }
        Assert.Equal(["Groq ", "stream."], tokens1);
        Assert.Equal(1, geminiCalls);
        Assert.Equal(1, groqCalls);

        // Second call within 60s circuit window: skips Gemini immediately and calls Groq directly
        var attempt2 = await router.OpenStreamAsync(req, policy);
        Assert.True(attempt2.Success);
        Assert.Equal("Groq", attempt2.ProviderUsed);
        Assert.Equal(1, geminiCalls);
        Assert.Equal(2, groqCalls);
        Assert.NotNull(groqRequestBody);
        Assert.Contains("\"max_completion_tokens\":2400", groqRequestBody);
        Assert.Contains("\"reasoning_effort\":\"low\"", groqRequestBody);
        Assert.DoesNotContain("\"max_tokens\"", groqRequestBody);
    }

    [Fact]
    public async Task ResilientLlmRouter_Captures_Gemini_And_Groq_Token_Usage_From_Sse()
    {
        var geminiClient = new HttpClient(new StubHttpHandler(_ =>
        {
            const string ssePayload =
                "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"Starlight.\"}]}}],\"usageMetadata\":{\"promptTokenCount\":320,\"candidatesTokenCount\":140,\"thoughtsTokenCount\":60}}\n\n";
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(ssePayload, Encoding.UTF8, "text/event-stream")
            };
        }));

        var groqClient = new HttpClient(new StubHttpHandler(_ =>
        {
            const string ssePayload =
                "data: {\"choices\":[{\"delta\":{\"content\":\"Moonlight.\"}}]}\n\n" +
                "data: {\"choices\":[],\"x_groq\":{\"usage\":{\"prompt_tokens\":410,\"completion_tokens\":95}}}\n\n" +
                "data: [DONE]\n\n";
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(ssePayload, Encoding.UTF8, "text/event-stream")
            };
        }));

        var factory = new Mock<IHttpClientFactory>();
        factory.Setup(f => f.CreateClient("GeminiChat")).Returns(geminiClient);
        factory.Setup(f => f.CreateClient("GroqChat")).Returns(groqClient);

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Gemini:ApiKey"] = "gem-key",
                ["Groq:ApiKey"] = "groq-key"
            })
            .Build();

        var router = new ResilientLlmRouter(factory.Object, config, NullLogger<ResilientLlmRouter>.Instance);
        var geminiPolicy = RagPolicySetting.CreateDefault(DateTime.UtcNow);
        var req = new LlmGenerationRequest("system", "user", 1500);

        var gemAttempt = await router.OpenStreamAsync(req, geminiPolicy);
        await foreach (var _ in gemAttempt.Tokens) { }
        Assert.NotNull(gemAttempt.Usage);
        Assert.Equal(320, gemAttempt.Usage!.InputTokens);
        Assert.Equal(200, gemAttempt.Usage.OutputTokens);

        var groqPolicy = RagPolicySetting.CreateDefault(DateTime.UtcNow);
        groqPolicy.UpdatePolicy(true, 3, 300, 30, false, 1, 300, 5, 0.55, 1500, 5, 80, RagProviderPreference.Groq, false, DateTime.UtcNow);
        var groqAttempt = await router.OpenStreamAsync(req, groqPolicy);
        await foreach (var _ in groqAttempt.Tokens) { }
        Assert.NotNull(groqAttempt.Usage);
        Assert.Equal(410, groqAttempt.Usage!.InputTokens);
        Assert.Equal(95, groqAttempt.Usage.OutputTokens);
    }

    [Fact]
    public async Task AdminSecurityReportService_Ranks_TopSpenders_Flags_MultiAccount_Ip_And_Enforces_Moderation()
    {
        var now = DateTime.UtcNow;
        var adminUser = User.Create("admin@torooto.test", "hash", "Admin", null, null);
        typeof(User).GetProperty(nameof(User.IsSuperuser))!.SetValue(adminUser, true);

        var highSpender = User.Create("whale@torooto.test", "hash", "Whale", null, null);
        var account2 = User.Create("alt2@torooto.test", "hash", "Alt2", null, null);
        var account3 = User.Create("alt3@torooto.test", "hash", "Alt3", null, null);

        var sharedIpHash = new string('a', 64);
        var logs = new List<RagUsageLog>
        {
            RagUsageLog.Create(RagConsultationMode.Interpretation, "Gemini", 420, 4, true, now.AddHours(-2), highSpender.Id, sharedIpHash, null, "203.113.45.x", 18_000, 25_000, 0.0679m),
            RagUsageLog.Create(RagConsultationMode.Guidance, "Groq", 280, 2, true, now.AddHours(-1), account2.Id, sharedIpHash, null, "203.113.45.x", 1_000, 500, 0.000225m),
            RagUsageLog.Create(RagConsultationMode.Guidance, "Groq", 250, 2, true, now.AddMinutes(-30), account3.Id, sharedIpHash, null, "203.113.45.x", 900, 400, 0.000188m)
        };

        var userRepo = new Mock<IUserRepository>();
        userRepo.Setup(r => r.ListAllUsersAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync([adminUser, highSpender, account2, account3]);
        userRepo.Setup(r => r.GetTrackedUserByIdAsync(adminUser.Id, It.IsAny<CancellationToken>())).ReturnsAsync(adminUser);
        userRepo.Setup(r => r.GetTrackedUserByIdAsync(highSpender.Id, It.IsAny<CancellationToken>())).ReturnsAsync(highSpender);

        var usageRepo = new Mock<IRagUsageRepository>();
        usageRepo.Setup(r => r.ListLogsSinceAsync(It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(logs);

        var policyRepo = new Mock<IRagPolicyRepository>();
        policyRepo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(RagPolicySetting.CreateDefault(now));

        var blockedRepo = new Mock<IBlockedIpRepository>();
        blockedRepo.Setup(r => r.ListActiveAsync(It.IsAny<CancellationToken>())).ReturnsAsync([]);

        var secGuard = new Mock<ISecurityModerationGuard>();

        var sut = new AdminSecurityReportService(
            userRepo.Object,
            usageRepo.Object,
            policyRepo.Object,
            blockedRepo.Object,
            secGuard.Object);

        var reportRes = await sut.GetUsageAndSecurityReportAsync(7);
        Assert.True(reportRes.IsSuccess);
        var report = reportRes.Value;
        Assert.Equal(45_800, report.Summary.TotalTokens);
        Assert.Equal(highSpender.Id, report.Users[0].UserId);
        Assert.Contains("HIGH_TOKEN_SPEND", report.Users[0].RiskFlags);

        var suspiciousIp = Assert.Single(report.Ips);
        Assert.Equal(3, suspiciousIp.DistinctUserCount);
        Assert.Contains("MULTI_ACCOUNT", suspiciousIp.RiskFlags);

        // Cannot ban self or superuser
        var selfBan = await sut.BanUserAsync(adminUser.Id, adminUser.Id, "self");
        Assert.True(selfBan.IsFailure);
        Assert.Equal(ErrorType.Validation, selfBan.Error.Type);

        var superBan = await sut.BanUserAsync(Guid.NewGuid(), adminUser.Id, "admin");
        Assert.True(superBan.IsFailure);
        Assert.Equal(ErrorType.Forbidden, superBan.Error.Type);

        // Raise limit + ban + unban invalidates cache
        var limitRes = await sut.UpdateUserDailyLimitAsync(highSpender.Id, 25);
        Assert.True(limitRes.IsSuccess);
        Assert.Equal(25, limitRes.Value.CustomDailyRagLimit);

        var banRes = await sut.BanUserAsync(adminUser.Id, highSpender.Id, "Abuse");
        Assert.True(banRes.IsSuccess);
        Assert.False(banRes.Value.IsActive);

        var unbanRes = await sut.UnbanUserAsync(highSpender.Id);
        Assert.True(unbanRes.IsSuccess);
        Assert.True(unbanRes.Value.IsActive);

        secGuard.Verify(g => g.InvalidateUserCacheAsync(highSpender.Id, It.IsAny<CancellationToken>()), Times.Exactly(3));
    }

    [Fact]
    public async Task PrepareSpreadInterpretationAsync_Refunds_Credit_And_Uses_Fallback_When_Stream_Yields_Empty_Visible_Text()
    {
        var now = DateTime.UtcNow;
        var userId = Guid.NewGuid();
        var card = Card.Create(
            Guid.NewGuid(),
            "XVI - The Tower",
            "Major Arcana",
            16,
            new Dictionary<string, object> { ["upright_meaning"] = "Sudden clarity breaking rigid illusions." });

        var policyRepo = new Mock<IRagPolicyRepository>();
        policyRepo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(RagPolicySetting.CreateDefault(now));

        var cardRepo = new Mock<ICardRepository>();
        cardRepo.Setup(r => r.GetCardsByIdsAsync(It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([card]);

        var quotaGuard = new Mock<IRagQuotaGuard>();
        quotaGuard.Setup(q => q.TryReserveAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new QuotaReservationResult(true, null, null, RemainingToday: 2, 0, now.Date.AddDays(1), "lock-empty"));
        quotaGuard.Setup(q => q.GetQuotaStatusAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new RagQuotaStatusDto(true, 3, 1, 2, 30, 30, now.Date.AddDays(1), false, 300));

        var llmRouter = new Mock<ILlmStreamingRouter>();
        llmRouter.Setup(r => r.OpenStreamAsync(It.IsAny<LlmGenerationRequest>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new LlmStreamAttempt(true, "Groq", StreamTokens([]), null));

        var cache = new Mock<ICacheService>();
        var usageRepo = new Mock<IRagUsageRepository>();

        var sut = BuildService(
            policyRepo: policyRepo,
            cardRepo: cardRepo,
            quotaGuard: quotaGuard,
            llmRouter: llmRouter,
            usageRepo: usageRepo,
            cache: cache);

        var res = await sut.PrepareSpreadInterpretationAsync(
            userId,
            "ip",
            new InterpretSpreadRequestDto(null, [new SpreadCardInputDto(card.CardId, false, 0)], "What breaks?"));

        Assert.True(res.IsSuccess);
        var events = await CollectEventsAsync(res.Value);

        var delta = Assert.IsType<RagDeltaEventDto>(events.Single(e => e.EventType == "delta").Payload);
        Assert.Contains("XVI - The Tower", delta.Text);
        Assert.Contains("Sudden clarity breaking rigid illusions.", delta.Text);

        var done = Assert.IsType<RagDoneEventDto>(events.Single(e => e.EventType == "done").Payload);
        Assert.Equal("RetrievalOnly", done.Provider);
        Assert.Equal(3, done.RemainingToday);

        quotaGuard.Verify(q => q.RefundCreditAsync(It.Is<RagQuotaActor>(a => a.UserId == userId), It.IsAny<CancellationToken>()), Times.Once);
        quotaGuard.Verify(q => q.ReleaseLockAsync(It.Is<RagQuotaActor>(a => a.UserId == userId), "lock-empty", It.IsAny<CancellationToken>()), Times.Once);
        cache.Verify(c => c.SetAsync(It.IsAny<string>(), It.IsAny<CachedRagResponseDto>(), It.IsAny<TimeSpan?>(), It.IsAny<TimeSpan?>(), It.IsAny<CancellationToken>()), Times.Never);
        usageRepo.Verify(u => u.AddUsageLogAsync(It.Is<RagUsageLog>(l => l.ProviderUsed == "RetrievalOnly" && !l.WasSuccess), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task ConsultationPrompts_Enforce_UserInquiryLanguage_And_Keep_UserQuestion_Clean()
    {
        var now = DateTime.UtcNow;
        var userId = Guid.NewGuid();
        var deckId = Guid.NewGuid();
        var card = Card.Create(
            deckId,
            "XVIII - The Moon",
            "Major Arcana",
            18,
            new Dictionary<string, object> { ["upright_meaning"] = "Intuition, dreams, and unseen currents." });

        var policyRepo = new Mock<IRagPolicyRepository>();
        policyRepo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(RagPolicySetting.CreateDefault(now));

        var cardRepo = new Mock<ICardRepository>();
        cardRepo.Setup(r => r.GetCardsByIdsAsync(It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([card]);

        var quotaGuard = new Mock<IRagQuotaGuard>();
        quotaGuard.Setup(q => q.TryReserveAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new QuotaReservationResult(true, null, null, RemainingToday: 2, 0, now.Date.AddDays(1), "lock-lang"));
        quotaGuard.Setup(q => q.GetQuotaStatusAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new RagQuotaStatusDto(true, 3, 1, 2, 30, 30, now.Date.AddDays(1), false, 300));

        LlmGenerationRequest? capturedSpreadPrompt = null;
        LlmGenerationRequest? capturedGuidePrompt = null;

        var llmRouter = new Mock<ILlmStreamingRouter>();
        llmRouter.Setup(r => r.OpenStreamAsync(It.IsAny<LlmGenerationRequest>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .Callback<LlmGenerationRequest, RagPolicySetting, CancellationToken>((req, _, _) =>
            {
                if (req.UserPrompt.Contains("<sql_spread_cards>", StringComparison.Ordinal))
                    capturedSpreadPrompt = req;
                else
                    capturedGuidePrompt = req;
            })
            .ReturnsAsync(new LlmStreamAttempt(true, "Gemini", StreamTokens(["Phản hồi tiếng Việt."]), null));

        var sut = BuildService(
            policyRepo: policyRepo,
            cardRepo: cardRepo,
            quotaGuard: quotaGuard,
            llmRouter: llmRouter);

        const string vietSpreadQuestion = "Trải bài này nói gì về công việc của tôi?";
        var spreadRes = await sut.PrepareSpreadInterpretationAsync(
            userId,
            "hashed-ip",
            new InterpretSpreadRequestDto(null, [new SpreadCardInputDto(card.CardId, false, 0)], vietSpreadQuestion));
        Assert.True(spreadRes.IsSuccess);
        await CollectEventsAsync(spreadRes.Value);

        Assert.NotNull(capturedSpreadPrompt);
        Assert.Contains("Follow <output_language> strictly", capturedSpreadPrompt!.SystemPrompt);
        Assert.DoesNotContain("Vietnamese", capturedSpreadPrompt.SystemPrompt);
        Assert.DoesNotContain("Chinese", capturedSpreadPrompt.SystemPrompt);
        Assert.Contains("<response_format>", capturedSpreadPrompt.UserPrompt);
        Assert.Contains("<output_language>Vietnamese</output_language>", capturedSpreadPrompt.UserPrompt);

        var spreadStart = capturedSpreadPrompt.UserPrompt.IndexOf("<user_question>", StringComparison.Ordinal);
        var spreadEnd = capturedSpreadPrompt.UserPrompt.IndexOf("</user_question>", StringComparison.Ordinal);
        Assert.True(spreadStart >= 0 && spreadEnd > spreadStart);
        var spreadQuestionBlock = capturedSpreadPrompt.UserPrompt[spreadStart..spreadEnd];
        Assert.Contains(vietSpreadQuestion, spreadQuestionBlock);
        Assert.DoesNotContain("Structure your response cleanly", spreadQuestionBlock);

        // Unaccented Vietnamese spreads should also trigger <output_language>Vietnamese</output_language>
        capturedSpreadPrompt = null;
        var unaccentedSpreadRes = await sut.PrepareSpreadInterpretationAsync(
            userId,
            "hashed-ip",
            new InterpretSpreadRequestDto(null, [new SpreadCardInputDto(card.CardId, false, 0)], "cong viec sap toi the nao?"));
        Assert.True(unaccentedSpreadRes.IsSuccess);
        await CollectEventsAsync(unaccentedSpreadRes.Value);
        Assert.Contains("<output_language>Vietnamese</output_language>", capturedSpreadPrompt!.UserPrompt);

        // Traditional Chinese (zh-TW) via CJK query and via explicit Locale on empty question
        capturedSpreadPrompt = null;
        var zhSpreadRes = await sut.PrepareSpreadInterpretationAsync(
            userId,
            "hashed-ip",
            new InterpretSpreadRequestDto(null, [new SpreadCardInputDto(card.CardId, false, 0)], "這張牌對我的工作有什麼啟示？"));
        Assert.True(zhSpreadRes.IsSuccess);
        await CollectEventsAsync(zhSpreadRes.Value);
        Assert.Contains("<output_language>Traditional Chinese (繁體中文, zh-TW)</output_language>", capturedSpreadPrompt!.UserPrompt);

        capturedSpreadPrompt = null;
        var zhLocaleEmptyRes = await sut.PrepareSpreadInterpretationAsync(
            userId,
            "hashed-ip",
            new InterpretSpreadRequestDto(null, [new SpreadCardInputDto(card.CardId, false, 0)], null, Locale: "zh-TW"));
        Assert.True(zhLocaleEmptyRes.IsSuccess);
        await CollectEventsAsync(zhLocaleEmptyRes.Value);
        Assert.Contains("<output_language>Traditional Chinese (繁體中文, zh-TW)</output_language>", capturedSpreadPrompt!.UserPrompt);

        // English inquiries must NEVER contain "Vietnamese" or "Chinese" anywhere in SystemPrompt or UserPrompt
        capturedSpreadPrompt = null;
        var engSpreadRes = await sut.PrepareSpreadInterpretationAsync(
            userId,
            "hashed-ip",
            new InterpretSpreadRequestDto(null, [new SpreadCardInputDto(card.CardId, false, 0)], "What central tension connects these cards?"));
        Assert.True(engSpreadRes.IsSuccess);
        await CollectEventsAsync(engSpreadRes.Value);
        Assert.DoesNotContain("Vietnamese", capturedSpreadPrompt!.SystemPrompt);
        Assert.DoesNotContain("Vietnamese", capturedSpreadPrompt.UserPrompt);
        Assert.DoesNotContain("Chinese", capturedSpreadPrompt.SystemPrompt);
        Assert.DoesNotContain("Chinese", capturedSpreadPrompt.UserPrompt);

        const string vietGuideQuestion = "Làm sao để lưu trải bài trong Torooto?";
        var guideRes = await sut.PrepareUserGuidanceAsync(
            userId,
            "hashed-ip",
            new GuideQuestionRequestDto(vietGuideQuestion));
        Assert.True(guideRes.IsSuccess);
        await CollectEventsAsync(guideRes.Value);

        Assert.NotNull(capturedGuidePrompt);
        Assert.Contains("Follow <output_language> strictly", capturedGuidePrompt!.SystemPrompt);
        Assert.DoesNotContain("Vietnamese", capturedGuidePrompt.SystemPrompt);
        Assert.DoesNotContain("Chinese", capturedGuidePrompt.SystemPrompt);
        Assert.Contains("<output_language>Vietnamese</output_language>", capturedGuidePrompt.UserPrompt);

        var guideStart = capturedGuidePrompt.UserPrompt.IndexOf("<user_question>", StringComparison.Ordinal);
        var guideEnd = capturedGuidePrompt.UserPrompt.IndexOf("</user_question>", StringComparison.Ordinal);
        Assert.True(guideStart >= 0 && guideEnd > guideStart);
        var guideQuestionBlock = capturedGuidePrompt.UserPrompt[guideStart..guideEnd];
        Assert.Contains(vietGuideQuestion, guideQuestionBlock);

        capturedGuidePrompt = null;
        var engGuideRes = await sut.PrepareUserGuidanceAsync(
            userId,
            "hashed-ip",
            new GuideQuestionRequestDto("How does spread saving work?"));
        Assert.True(engGuideRes.IsSuccess);
        await CollectEventsAsync(engGuideRes.Value);
        Assert.DoesNotContain("Vietnamese", capturedGuidePrompt!.SystemPrompt);
        Assert.DoesNotContain("Vietnamese", capturedGuidePrompt.UserPrompt);
        Assert.DoesNotContain("Chinese", capturedGuidePrompt.SystemPrompt);
        Assert.DoesNotContain("Chinese", capturedGuidePrompt.UserPrompt);
    }

    [Fact]
    public async Task PrepareSpreadInterpretationAsync_Injects_Sufficiency_Rules_And_DeltaFollowUp_Without_Language_Leak()
    {
        var now = DateTime.UtcNow;
        var userId = Guid.NewGuid();
        var deckId = Guid.NewGuid();
        var moon = Card.Create(deckId, "XVIII - The Moon", "Major Arcana", 18);
        var acePentacles = Card.Create(deckId, "Ace of Pentacles", "Pentacles", 1);

        var policyRepo = new Mock<IRagPolicyRepository>();
        policyRepo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(RagPolicySetting.CreateDefault(now));

        var cardRepo = new Mock<ICardRepository>();
        cardRepo.Setup(r => r.GetCardsByIdsAsync(It.IsAny<IReadOnlyCollection<Guid>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((IReadOnlyCollection<Guid> ids, CancellationToken _) =>
                new[] { moon, acePentacles }.Where(c => ids.Contains(c.CardId)).ToList());

        var quotaGuard = new Mock<IRagQuotaGuard>();
        quotaGuard.Setup(q => q.TryReserveAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new QuotaReservationResult(true, null, null, RemainingToday: 2, 0, now.Date.AddDays(1), "lock-ms2"));
        quotaGuard.Setup(q => q.GetQuotaStatusAsync(It.IsAny<RagQuotaActor>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new RagQuotaStatusDto(true, 3, 1, 2, 30, 0, now.Date.AddDays(1), false, 300));

        LlmGenerationRequest? capturedPrompt = null;
        var llmRouter = new Mock<ILlmStreamingRouter>();
        llmRouter.Setup(r => r.OpenStreamAsync(It.IsAny<LlmGenerationRequest>(), It.IsAny<RagPolicySetting>(), It.IsAny<CancellationToken>()))
            .Callback<LlmGenerationRequest, RagPolicySetting, CancellationToken>((req, _, _) => capturedPrompt = req)
            .ReturnsAsync(new LlmStreamAttempt(true, "Gemini", StreamTokens(["Grounded response."]), null));

        var sut = BuildService(
            policyRepo: policyRepo,
            cardRepo: cardRepo,
            quotaGuard: quotaGuard,
            llmRouter: llmRouter);

        // 1-card binary English choice -> 150-250 words + Path A / Path B advisor note
        var binaryRes = await sut.PrepareSpreadInterpretationAsync(
            userId,
            "hashed-ip",
            new InterpretSpreadRequestDto(
                null,
                [new SpreadCardInputDto(moon.CardId, false, 0)],
                "Should I take the new job offer or stay?"));
        Assert.True(binaryRes.IsSuccess);
        await CollectEventsAsync(binaryRes.Value);

        Assert.NotNull(capturedPrompt);
        Assert.Contains("Answer First, Advise Second", capturedPrompt!.SystemPrompt);
        Assert.Contains("<spread_diagnostics>", capturedPrompt.UserPrompt);
        Assert.Contains("<agent_reading_rules>", capturedPrompt.UserPrompt);
        Assert.Contains("<word_budget>120-220 words</word_budget>", capturedPrompt.UserPrompt);
        Assert.Contains("<advisor_policy>AdvisorEvaluation:", capturedPrompt.UserPrompt);
        Assert.Contains("Do NOT write an inline 'Advisor Note' or '+ Clarifier' line", capturedPrompt.UserPrompt);
        Assert.DoesNotContain("Vietnamese", capturedPrompt.SystemPrompt);
        Assert.DoesNotContain("Vietnamese", capturedPrompt.UserPrompt);
        Assert.DoesNotContain("Chinese", capturedPrompt.SystemPrompt);
        Assert.DoesNotContain("Chinese", capturedPrompt.UserPrompt);

        // Post-clarifier round 2 -> DeltaFollowUp, [CLARIFIER: Path A], suppresses extra proposals
        capturedPrompt = null;
        var deltaRes = await sut.PrepareSpreadInterpretationAsync(
            userId,
            "hashed-ip",
            new InterpretSpreadRequestDto(
                null,
                [
                    new SpreadCardInputDto(moon.CardId, false, 0),
                    new SpreadCardInputDto(acePentacles.CardId, false, 1, IsClarifier: true, SlotLabel: "Path A")
                ],
                "Should I take the new job offer or stay?",
                ClarifierRound: 2,
                TurnNumber: 2));
        Assert.True(deltaRes.IsSuccess);
        await CollectEventsAsync(deltaRes.Value);

        Assert.NotNull(capturedPrompt);
        Assert.Contains("[CLARIFIER: Path A]", capturedPrompt!.UserPrompt);
        Assert.Contains("DeltaFollowUp:", capturedPrompt.UserPrompt);
        Assert.Contains("<word_budget>110-190 words</word_budget>", capturedPrompt.UserPrompt);
        Assert.Contains("Do NOT suggest drawing extra clarifier cards.", capturedPrompt.UserPrompt);
        Assert.DoesNotContain("Vietnamese", capturedPrompt.SystemPrompt);
        Assert.DoesNotContain("Vietnamese", capturedPrompt.UserPrompt);
        Assert.DoesNotContain("Chinese", capturedPrompt.SystemPrompt);
        Assert.DoesNotContain("Chinese", capturedPrompt.UserPrompt);
    }

    private static RagConsultationService BuildService(
        Mock<IRagPolicyRepository>? policyRepo = null,
        Mock<IPileRepository>? pileRepo = null,
        Mock<ICardRepository>? cardRepo = null,
        Mock<IKnowledgeSearchService>? searchService = null,
        Mock<IEmbeddingClient>? embedClient = null,
        Mock<IRagQuotaGuard>? quotaGuard = null,
        Mock<ILlmStreamingRouter>? llmRouter = null,
        Mock<IRagUsageRepository>? usageRepo = null,
        Mock<ICacheService>? cache = null)
    {
        if (searchService is null)
        {
            searchService = new Mock<IKnowledgeSearchService>();
            searchService.Setup(s => s.SearchAsync(
                    It.IsAny<string>(),
                    It.IsAny<float[]?>(),
                    It.IsAny<KnowledgeCategory>(),
                    It.IsAny<Guid?>(),
                    It.IsAny<int>(),
                    It.IsAny<double>(),
                    It.IsAny<CancellationToken>()))
                .ReturnsAsync([]);
        }

        if (embedClient is null)
        {
            embedClient = new Mock<IEmbeddingClient>();
            embedClient.Setup(e => e.EmbedBatchAsync(
                    It.IsAny<IReadOnlyList<string>>(),
                    It.IsAny<string>(),
                    It.IsAny<CancellationToken>()))
                .ReturnsAsync([]);
        }

        quotaGuard ??= new Mock<IRagQuotaGuard>();
        llmRouter ??= new Mock<ILlmStreamingRouter>();
        usageRepo ??= new Mock<IRagUsageRepository>();
        cache ??= new Mock<ICacheService>();

        return new RagConsultationService(
            (policyRepo ?? new Mock<IRagPolicyRepository>()).Object,
            (pileRepo ?? new Mock<IPileRepository>()).Object,
            (cardRepo ?? new Mock<ICardRepository>()).Object,
            searchService.Object,
            embedClient.Object,
            quotaGuard.Object,
            llmRouter.Object,
            usageRepo.Object,
            cache.Object,
            SpreadValidator,
            GuideValidator);
    }

    private static async Task<List<RagStreamEvent>> CollectEventsAsync(RagConsultationStreamSession session)
    {
        var list = new List<RagStreamEvent>();
        await foreach (var evt in session.StreamEventsAsync())
        {
            list.Add(evt);
        }
        return list;
    }

    private static async IAsyncEnumerable<string> StreamTokens(
        IEnumerable<string> tokens,
        [EnumeratorCancellation] CancellationToken ct = default)
    {
        foreach (var token in tokens)
        {
            ct.ThrowIfCancellationRequested();
            await Task.Yield();
            yield return token;
        }
    }

    private sealed class StubHttpHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            return Task.FromResult(responder(request));
        }
    }
}
