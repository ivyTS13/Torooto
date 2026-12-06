using Moq;
using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Application.UseCases;
using TorootoAPI.Application.Validators;
using TorootoAPI.Domain.Enums;
using TorootoAPI.Domain.Models;
using Xunit;

namespace TorootoAPI.UnitTests.UseCases;

public sealed class RagPolicyTests
{
    [Fact]
    public void RagPolicySetting_CreateDefault_And_UpdatePolicy_Enforce_Invariants()
    {
        var now = new DateTime(2026, 12, 5, 10, 0, 0, DateTimeKind.Utc);
        var policy = RagPolicySetting.CreateDefault(now);

        Assert.True(policy.IsEnabled);
        Assert.Equal(3, policy.DailyLimitPerUser);
        Assert.Equal(300, policy.GlobalDailyLimit);
        Assert.Equal(30, policy.CooldownSeconds);
        Assert.Equal(RagProviderPreference.Gemini, policy.PrimaryProvider);
        Assert.Equal(1, policy.KnowledgeVersion);

        policy.UpdatePolicy(
            isEnabled: false,
            dailyLimitPerUser: 5,
            globalDailyLimit: 500,
            cooldownSeconds: 60,
            allowGuestAccess: true,
            guestDailyLimitPerIp: 2,
            maxQuestionLength: 400,
            topK: 6,
            minSimilarityThreshold: 0.654,
            maxOutputTokens: 900,
            maxPdfSizeMb: 8,
            maxPdfPages: 120,
            primaryProvider: RagProviderPreference.Groq,
            enableFallback: false,
            utcNow: now.AddMinutes(5));

        Assert.False(policy.IsEnabled);
        Assert.Equal(0.65, policy.MinSimilarityThreshold);
        Assert.Equal(RagProviderPreference.Groq, policy.PrimaryProvider);
        Assert.Equal(2, policy.IncrementKnowledgeVersion(now.AddMinutes(6)));

        Assert.Throws<ArgumentOutOfRangeException>(() =>
            policy.UpdatePolicy(true, -1, 300, 30, false, 1, 300, 5, 0.55, 700, 5, 80, RagProviderPreference.Gemini, true, now));
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            policy.UpdatePolicy(true, 3, 300, 30, false, 1, 300, 15, 0.55, 700, 5, 80, RagProviderPreference.Gemini, true, now));
    }

    [Fact]
    public void KnowledgeDocument_And_Chunk_State_Transitions_Validate_Inputs()
    {
        var now = new DateTime(2026, 12, 5, 10, 0, 0, DateTimeKind.Utc);
        var doc = KnowledgeDocument.Create("Rider-Waite Guide", KnowledgeCategory.TarotInterpretation, "ABCDEF01", 2048, now);

        Assert.Equal(KnowledgeDocumentStatus.Pending, doc.Status);
        Assert.Equal("abcdef01", doc.Sha256Hash);

        doc.MarkProcessing(now.AddSeconds(5));
        doc.UpdateProgress(4, 12, now.AddSeconds(10));
        Assert.Equal(4, doc.LastProcessedPage);
        Assert.Equal(12, doc.ChunkCount);

        doc.MarkIndexed(24, 60, now.AddSeconds(30));
        Assert.Equal(KnowledgeDocumentStatus.Indexed, doc.Status);
        Assert.Equal(24, doc.LastProcessedPage);

        doc.MarkFailed("No text layer", now.AddSeconds(40));
        Assert.Equal(KnowledgeDocumentStatus.Failed, doc.Status);
        Assert.Equal("No text layer", doc.FailureReason);

        var sourceVec = new[] { 0.1f, 0.2f };
        var chunk = KnowledgeChunk.Create(doc.DocumentId, 0, 1, "The Fool signifies new beginnings.", 12, "Major Arcana", sourceVec);
        sourceVec[0] = 99f;

        Assert.Equal(0.1f, chunk.Embedding![0]);
        Assert.Throws<ArgumentException>(() => KnowledgeDocument.Create(" ", KnowledgeCategory.UserGuidance, "abc", 100, now));
        Assert.Throws<ArgumentOutOfRangeException>(() => KnowledgeChunk.Create(doc.DocumentId, 0, 0, "text", 10));
    }

    [Theory]
    [InlineData(-1, 300, 0.55, "Gemini", false)]
    [InlineData(101, 300, 0.55, "Gemini", false)]
    [InlineData(3, 5001, 0.55, "Gemini", false)]
    [InlineData(3, 300, 0.05, "Gemini", false)]
    [InlineData(3, 300, 0.99, "Gemini", false)]
    [InlineData(3, 300, 0.55, "OpenAI", false)]
    [InlineData(5, 300, 0.55, "groq", true)]
    public void UpdateRagPolicyRequestDtoValidator_Enforces_Bounds(
        int dailyUser,
        int globalDaily,
        double similarity,
        string provider,
        bool expectedValid)
    {
        var validator = new UpdateRagPolicyRequestDtoValidator();
        var dto = new UpdateRagPolicyRequestDto(
            IsEnabled: true,
            DailyLimitPerUser: dailyUser,
            GlobalDailyLimit: globalDaily,
            CooldownSeconds: 30,
            AllowGuestAccess: false,
            GuestDailyLimitPerIp: 1,
            MaxQuestionLength: 300,
            TopK: 5,
            MinSimilarityThreshold: similarity,
            MaxOutputTokens: 700,
            MaxPdfSizeMb: 5,
            MaxPdfPages: 80,
            PrimaryProvider: provider,
            EnableFallback: true);

        var result = validator.Validate(dto);
        Assert.Equal(expectedValid, result.IsValid);
    }

    [Fact]
    public async Task RagPolicyService_Uses_Cache_On_Read_And_Invalidates_On_Update()
    {
        var repo = new Mock<IRagPolicyRepository>();
        var cache = new Mock<ICacheService>();
        var sut = new RagPolicyService(repo.Object, cache.Object, new UpdateRagPolicyRequestDtoValidator());

        // Cache miss -> reads repo (null -> creates default DTO) and sets cache
        cache.Setup(c => c.GetAsync<RagPolicyDto>(RagPolicyService.ActivePolicyCacheKey, It.IsAny<CancellationToken>()))
            .ReturnsAsync((RagPolicyDto?)null);
        repo.Setup(r => r.GetActivePolicyAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync((RagPolicySetting?)null);

        var firstRead = await sut.GetPolicyAsync();
        Assert.True(firstRead.IsSuccess);
        Assert.Equal(3, firstRead.Value.DailyLimitPerUser);
        cache.Verify(c => c.SetAsync(
            RagPolicyService.ActivePolicyCacheKey,
            It.IsAny<RagPolicyDto>(),
            TimeSpan.FromSeconds(60),
            null,
            It.IsAny<CancellationToken>()), Times.Once);

        // Update -> persists new policy and invalidates + refreshes cache
        var existing = RagPolicySetting.CreateDefault(DateTime.UtcNow);
        repo.Setup(r => r.GetTrackedPolicyAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);

        var updateDto = new UpdateRagPolicyRequestDto(
            false, 7, 450, 45, true, 2, 500, 4, 0.6, 800, 10, 100, "Groq", true);

        var updated = await sut.UpdatePolicyAsync(updateDto);
        Assert.True(updated.IsSuccess);
        Assert.False(updated.Value.IsEnabled);
        Assert.Equal(7, updated.Value.DailyLimitPerUser);
        Assert.Equal("Groq", updated.Value.PrimaryProvider);

        repo.Verify(r => r.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
        cache.Verify(c => c.RemoveAsync(RagPolicyService.ActivePolicyCacheKey, It.IsAny<CancellationToken>()), Times.Once);
        cache.Verify(c => c.SetAsync(
            RagPolicyService.ActivePolicyCacheKey,
            It.Is<RagPolicyDto>(p => p.DailyLimitPerUser == 7 && p.PrimaryProvider == "Groq"),
            TimeSpan.FromSeconds(60),
            null,
            It.IsAny<CancellationToken>()), Times.Once);
    }
}
