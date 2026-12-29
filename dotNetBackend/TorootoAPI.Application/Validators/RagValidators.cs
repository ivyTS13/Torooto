using FluentValidation;
using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Domain.Enums;

namespace TorootoAPI.Application.Validators;

public sealed class UpdateRagPolicyRequestDtoValidator : AbstractValidator<UpdateRagPolicyRequestDto>
{
    public UpdateRagPolicyRequestDtoValidator()
    {
        RuleFor(x => x.DailyLimitPerUser)
            .InclusiveBetween(0, 100)
            .WithMessage("Daily limit per user must be between 0 and 100.");

        RuleFor(x => x.GlobalDailyLimit)
            .InclusiveBetween(0, 5000)
            .WithMessage("Global daily limit must be between 0 and 5000.");

        RuleFor(x => x.CooldownSeconds)
            .InclusiveBetween(0, 3600)
            .WithMessage("Cooldown seconds must be between 0 and 3600.");

        RuleFor(x => x.GuestDailyLimitPerIp)
            .InclusiveBetween(0, 20)
            .WithMessage("Guest daily limit per IP must be between 0 and 20.");

        RuleFor(x => x.MaxQuestionLength)
            .InclusiveBetween(50, 1000)
            .WithMessage("Max question length must be between 50 and 1000 characters.");

        RuleFor(x => x.TopK)
            .InclusiveBetween(1, 12)
            .WithMessage("Top-K chunk retrieval must be between 1 and 12.");

        RuleFor(x => x.MinSimilarityThreshold)
            .InclusiveBetween(0.10, 0.95)
            .WithMessage("Minimum similarity threshold must be between 0.10 and 0.95.");

        RuleFor(x => x.MaxOutputTokens)
            .InclusiveBetween(100, 4096)
            .WithMessage("Max output tokens must be between 100 and 4096.");

        RuleFor(x => x.MaxPdfSizeMb)
            .InclusiveBetween(1, 25)
            .WithMessage("Max PDF upload size must be between 1 and 25 MB.");

        RuleFor(x => x.MaxPdfPages)
            .InclusiveBetween(1, 300)
            .WithMessage("Max PDF page count must be between 1 and 300 pages.");

        RuleFor(x => x.PrimaryProvider)
            .NotEmpty()
            .Must(p => Enum.TryParse<RagProviderPreference>(p, ignoreCase: true, out _))
            .WithMessage("Primary provider must be 'Gemini' or 'Groq'.");
    }
}

public sealed class InterpretSpreadRequestDtoValidator : AbstractValidator<InterpretSpreadRequestDto>
{
    public InterpretSpreadRequestDtoValidator()
    {
        RuleFor(x => x)
            .Must(x => (x.PileId.HasValue && x.PileId.Value != Guid.Empty) || (x.Cards is { Count: > 0 }))
            .WithMessage("Provide either an existing PileId or at least one drawn card.");

        RuleFor(x => x.ClarifierRound)
            .InclusiveBetween(0, 10)
            .WithMessage("Clarifier round must be between 0 and 10.");

        RuleFor(x => x.TurnNumber)
            .InclusiveBetween(1, 50)
            .WithMessage("Turn number must be between 1 and 50.");

        RuleFor(x => x.Locale)
            .MaximumLength(16)
            .When(x => x.Locale is not null);

        When(x => x.Cards is { Count: > 0 }, () =>
        {
            RuleFor(x => x.Cards!)
                .Must(c => c.Count <= 78)
                .WithMessage("A spread consultation may contain at most 78 cards.")
                .Must(c => c.Select(i => i.CardId).Distinct().Count() == c.Count)
                .WithMessage("Spread cards cannot contain duplicate CardIds.");

            RuleForEach(x => x.Cards!).ChildRules(card =>
            {
                card.RuleFor(c => c.CardId).NotEmpty();
                card.RuleFor(c => c.Position).GreaterThanOrEqualTo(0);
                card.RuleFor(c => c.SlotLabel).MaximumLength(120).When(c => c.SlotLabel is not null);
            });
        });

        When(x => x.History is { Count: > 0 }, () =>
        {
            RuleFor(x => x.History!)
                .Must(h => h.Count <= 12)
                .WithMessage("Conversation history may contain at most 12 turns.");

            RuleForEach(x => x.History!).ChildRules(turn =>
            {
                turn.RuleFor(t => t.Role)
                    .NotEmpty()
                    .Must(r => string.Equals(r, "user", StringComparison.OrdinalIgnoreCase) ||
                               string.Equals(r, "assistant", StringComparison.OrdinalIgnoreCase))
                    .WithMessage("History turn role must be 'user' or 'assistant'.");

                turn.RuleFor(t => t.Content)
                    .NotEmpty()
                    .MaximumLength(4000);
            });
        });
    }
}

public sealed class GuideQuestionRequestDtoValidator : AbstractValidator<GuideQuestionRequestDto>
{
    public GuideQuestionRequestDtoValidator()
    {
        RuleFor(x => x.Question)
            .NotEmpty()
            .WithMessage("A guidance question is required.")
            .MinimumLength(3)
            .WithMessage("Question must be at least 3 characters.");

        RuleFor(x => x.Locale)
            .MaximumLength(16)
            .When(x => x.Locale is not null);
    }
}
