using FluentValidation;
using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Application.Interfaces;
using TorootoAPI.Domain.Common;
using TorootoAPI.Domain.Enums;
using TorootoAPI.Domain.Models;

namespace TorootoAPI.Application.UseCases;

public interface IRagPolicyService
{
    Task<Result<RagPolicyDto>> GetPolicyAsync(CancellationToken ct = default);
    Task<Result<RagPolicyDto>> UpdatePolicyAsync(UpdateRagPolicyRequestDto request, CancellationToken ct = default);
}

public sealed class RagPolicyService(
    IRagPolicyRepository policyRepository,
    ICacheService cacheService,
    IValidator<UpdateRagPolicyRequestDto> validator) : IRagPolicyService
{
    public const string ActivePolicyCacheKey = "rag:policy:active";
    private static readonly TimeSpan PolicyCacheTtl = TimeSpan.FromSeconds(60);

    public async Task<Result<RagPolicyDto>> GetPolicyAsync(CancellationToken ct = default)
    {
        var cached = await cacheService.GetAsync<RagPolicyDto>(ActivePolicyCacheKey, ct);
        if (cached is not null)
            return Result.Success(cached);

        var entity = await policyRepository.GetActivePolicyAsync(ct);
        var dto = MapToDto(entity ?? RagPolicySetting.CreateDefault(DateTime.UtcNow));

        await cacheService.SetAsync(ActivePolicyCacheKey, dto, PolicyCacheTtl, null, ct);
        return Result.Success(dto);
    }

    public async Task<Result<RagPolicyDto>> UpdatePolicyAsync(
        UpdateRagPolicyRequestDto request,
        CancellationToken ct = default)
    {
        var validationError = await validator.ValidateToErrorAsync(request, ct);
        if (validationError is not null)
            return Result.Failure<RagPolicyDto>(validationError);

        if (!Enum.TryParse<RagProviderPreference>(request.PrimaryProvider, ignoreCase: true, out var provider))
            return Result.Failure<RagPolicyDto>(DomainError.Validation("Primary provider must be 'Gemini' or 'Groq'."));

        var utcNow = DateTime.UtcNow;
        var entity = await policyRepository.GetTrackedPolicyAsync(ct);
        var isNew = entity is null;

        if (entity is null)
        {
            entity = RagPolicySetting.CreateDefault(utcNow);
        }

        entity.UpdatePolicy(
            request.IsEnabled,
            request.DailyLimitPerUser,
            request.GlobalDailyLimit,
            request.CooldownSeconds,
            request.AllowGuestAccess,
            request.GuestDailyLimitPerIp,
            request.MaxQuestionLength,
            request.TopK,
            request.MinSimilarityThreshold,
            request.MaxOutputTokens,
            request.MaxPdfSizeMb,
            request.MaxPdfPages,
            provider,
            request.EnableFallback,
            utcNow);

        if (isNew)
        {
            await policyRepository.AddAsync(entity, ct);
        }

        await policyRepository.SaveChangesAsync(ct);

        var updatedDto = MapToDto(entity);
        await cacheService.RemoveAsync(ActivePolicyCacheKey, ct);
        await cacheService.SetAsync(ActivePolicyCacheKey, updatedDto, PolicyCacheTtl, null, ct);

        return Result.Success(updatedDto);
    }

    private static RagPolicyDto MapToDto(RagPolicySetting entity) =>
        new(
            entity.SettingId,
            entity.IsEnabled,
            entity.DailyLimitPerUser,
            entity.GlobalDailyLimit,
            entity.CooldownSeconds,
            entity.AllowGuestAccess,
            entity.GuestDailyLimitPerIp,
            entity.MaxQuestionLength,
            entity.TopK,
            entity.MinSimilarityThreshold,
            entity.MaxOutputTokens,
            entity.MaxPdfSizeMb,
            entity.MaxPdfPages,
            entity.PrimaryProvider.ToString(),
            entity.EnableFallback,
            entity.KnowledgeVersion,
            entity.UpdatedAt);
}
