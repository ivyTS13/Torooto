using FluentValidation;
using TorootoAPI.Application.DTOs.Piles;

namespace TorootoAPI.Application.Validators;

public sealed class CreatePileRequestDtoValidator : AbstractValidator<CreatePileRequestDto>
{
    public CreatePileRequestDtoValidator()
    {
        RuleFor(x => x.NumberOfCards).InclusiveBetween(1, 78);
    }
}

public sealed class SavePileRequestDtoValidator : AbstractValidator<SavePileRequestDto>
{
    public SavePileRequestDtoValidator()
    {
        RuleFor(x => x.Cards)
            .NotEmpty().WithMessage("At least one card must be provided.");

        RuleFor(x => x.Cards)
            .Must(cards => cards.Select(c => c.CardId).Distinct().Count() == cards.Count)
            .When(x => x.Cards is { Count: > 0 })
            .WithMessage("Duplicate cards are not allowed in a single pile.");

        RuleForEach(x => x.Cards).ChildRules(card =>
        {
            card.RuleFor(c => c.CardId).NotEmpty();
            card.RuleFor(c => c.Position).GreaterThanOrEqualTo(0);
            card.RuleFor(c => c.SlotLabel).MaximumLength(120).When(c => c.SlotLabel is not null);
        });

        When(x => x.ConsultationMessages is { Count: > 0 }, () =>
        {
            RuleFor(x => x.ConsultationMessages!)
                .Must(m => m.Count <= 40)
                .WithMessage("Consultation history may contain at most 40 messages.");

            RuleForEach(x => x.ConsultationMessages!).ChildRules(msg =>
            {
                msg.RuleFor(m => m.Role)
                    .NotEmpty()
                    .Must(r => string.Equals(r, "user", StringComparison.OrdinalIgnoreCase) ||
                               string.Equals(r, "assistant", StringComparison.OrdinalIgnoreCase))
                    .WithMessage("Message role must be 'user' or 'assistant'.");

                msg.RuleFor(m => m.Content)
                    .NotEmpty()
                    .MaximumLength(12000);
            });
        });
    }
}

public sealed class UpdatePileConsultationRequestDtoValidator : AbstractValidator<UpdatePileConsultationRequestDto>
{
    public UpdatePileConsultationRequestDtoValidator()
    {
        RuleFor(x => x.ConsultationMessages)
            .NotNull()
            .Must(m => m.Count <= 40)
            .WithMessage("Consultation history may contain at most 40 messages.");

        RuleForEach(x => x.ConsultationMessages).ChildRules(msg =>
        {
            msg.RuleFor(m => m.Role)
                .NotEmpty()
                .Must(r => string.Equals(r, "user", StringComparison.OrdinalIgnoreCase) ||
                           string.Equals(r, "assistant", StringComparison.OrdinalIgnoreCase))
                .WithMessage("Message role must be 'user' or 'assistant'.");

            msg.RuleFor(m => m.Content)
                .NotEmpty()
                .MaximumLength(12000);
        });
    }
}
