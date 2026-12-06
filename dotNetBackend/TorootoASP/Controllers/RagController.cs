using System.Net.ServerSentEvents;
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using TorootoAPI.Application.DTOs.Piles;
using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Application.UseCases;
using TorootoASP.Extensions;

namespace TorootoASP.Controllers;

[ApiController]
[Route("rag")]
public sealed class RagController(
    IRagConsultationService consultationService,
    ILogger<RagController> logger) : ControllerBase
{
    private static readonly JsonSerializerOptions SnakeCaseJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        WriteIndented = false
    };

    [HttpGet("quota")]
    [AllowAnonymous]
    [EnableRateLimiting("StandardLimit")]
    public async Task<IActionResult> GetQuotaStatus(CancellationToken ct)
    {
        try
        {
            var (userId, ipHash, _) = ResolveActorIdentity();
            var result = await consultationService.GetQuotaStatusAsync(userId, ipHash, ct);
            return this.ToActionResult(result, "RAG quota status retrieved.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error retrieving RAG quota status");
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while checking quota status."));
        }
    }

    [HttpPost("interpret")]
    [AllowAnonymous]
    [EnableRateLimiting("RagBurstLimit")]
    [Produces("text/event-stream")]
    public async Task<IResult> InterpretSpread(
        [FromBody] InterpretSpreadRequestDto request,
        CancellationToken ct)
    {
        try
        {
            var (userId, ipHash, ipPreview) = ResolveActorIdentity();
            var result = await consultationService.PrepareSpreadInterpretationAsync(userId, ipHash, request, ct, ipPreview);
            if (result.IsFailure)
                return result.Error.ToErrorIResult();

            var session = result.Value;
            Response.Headers["X-Rag-Remaining"] = session.QuotaSnapshot.RemainingToday.ToString();
            return TypedResults.ServerSentEvents(StreamSseItemsAsync(session, ct));
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return Results.Empty;
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error initiating Tarot spread consultation stream");
            return TypedResults.Json(
                new ApiResponse<object>(false, null, "An unexpected error occurred while starting AI interpretation."),
                statusCode: StatusCodes.Status500InternalServerError);
        }
    }

    [HttpPost("guide")]
    [AllowAnonymous]
    [EnableRateLimiting("RagBurstLimit")]
    [Produces("text/event-stream")]
    public async Task<IResult> AskUserGuide(
        [FromBody] GuideQuestionRequestDto request,
        CancellationToken ct)
    {
        try
        {
            var (userId, ipHash, ipPreview) = ResolveActorIdentity();
            var result = await consultationService.PrepareUserGuidanceAsync(userId, ipHash, request, ct, ipPreview);
            if (result.IsFailure)
                return result.Error.ToErrorIResult();

            var session = result.Value;
            Response.Headers["X-Rag-Remaining"] = session.QuotaSnapshot.RemainingToday.ToString();
            return TypedResults.ServerSentEvents(StreamSseItemsAsync(session, ct));
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return Results.Empty;
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error initiating User Guidance consultation stream");
            return TypedResults.Json(
                new ApiResponse<object>(false, null, "An unexpected error occurred while starting guidance stream."),
                statusCode: StatusCodes.Status500InternalServerError);
        }
    }

    private (Guid? UserId, string IpHash, string IpPreview) ResolveActorIdentity()
    {
        Guid? userId = User.TryGetUserId(out var parsed) ? parsed : null;
        var (ipHash, ipPreview) = IpPrivacyHelper.ExtractIpIdentity(HttpContext);
        return (userId, ipHash, ipPreview);
    }

    private static async IAsyncEnumerable<SseItem<string>> StreamSseItemsAsync(
        RagConsultationStreamSession session,
        [EnumeratorCancellation] CancellationToken ct)
    {
        await using var enumerator = session.StreamEventsAsync(ct).GetAsyncEnumerator(ct);
        while (true)
        {
            bool hasMore;
            try
            {
                hasMore = await enumerator.MoveNextAsync();
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                yield break;
            }

            if (!hasMore)
                yield break;

            var evt = enumerator.Current;
            var json = JsonSerializer.Serialize(evt.Payload, SnakeCaseJson);
            yield return new SseItem<string>(json, eventType: evt.EventType);
        }
    }
}
