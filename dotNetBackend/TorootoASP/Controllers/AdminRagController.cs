using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using TorootoAPI.Application.DTOs.Piles;
using TorootoAPI.Application.DTOs.Rag;
using TorootoAPI.Application.UseCases;
using TorootoASP.Extensions;

namespace TorootoASP.Controllers;

[EnableRateLimiting("StandardLimit")]
[ApiController]
[Route("admin/rag")]
[Authorize(Roles = "SuperUser")]
public sealed class AdminRagController(
    IRagPolicyService ragPolicyService,
    IKnowledgeManagementService knowledgeManagementService,
    IAdminSecurityReportService securityReportService,
    ILogger<AdminRagController> logger) : ControllerBase
{
    [HttpGet("settings")]
    public async Task<IActionResult> GetPolicySettings(CancellationToken ct)
    {
        try
        {
            var result = await ragPolicyService.GetPolicyAsync(ct);
            return this.ToActionResult(result, "RAG policy settings retrieved.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error retrieving RAG policy settings");
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while retrieving RAG policy settings."));
        }
    }

    [HttpPut("settings")]
    public async Task<IActionResult> UpdatePolicySettings(
        [FromBody] UpdateRagPolicyRequestDto request,
        CancellationToken ct)
    {
        try
        {
            var result = await ragPolicyService.UpdatePolicyAsync(request, ct);
            return this.ToActionResult(result, "RAG policy settings updated.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error updating RAG policy settings");
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while updating RAG policy settings."));
        }
    }

    [HttpGet("documents")]
    public async Task<IActionResult> ListDocuments(
        [FromQuery] string? category = null,
        CancellationToken ct = default)
    {
        try
        {
            var result = await knowledgeManagementService.ListDocumentsAsync(category, ct);
            return this.ToActionResult(result, "Knowledge documents retrieved.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error listing knowledge documents");
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while listing knowledge documents."));
        }
    }

    [HttpGet("documents/{document_id:guid}")]
    public async Task<IActionResult> GetDocumentDetail(Guid document_id, CancellationToken ct)
    {
        try
        {
            var result = await knowledgeManagementService.GetDocumentDetailAsync(document_id, ct);
            return this.ToActionResult(result, "Knowledge document details retrieved.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error retrieving knowledge document {DocumentId}", document_id);
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while retrieving knowledge document details."));
        }
    }

    [HttpPost("documents")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(26 * 1024 * 1024)]
    public async Task<IActionResult> UploadDocument(
        [FromForm] IFormFile? file,
        [FromForm] string? title,
        [FromForm] string category = "TarotInterpretation",
        [FromForm] Guid? deck_id = null,
        CancellationToken ct = default)
    {
        if (file is null || file.Length == 0)
            return BadRequest(new ApiResponse<object>(false, null, "A non-empty PDF file is required."));

        try
        {
            await using var stream = file.OpenReadStream();
            var command = new KnowledgeUploadCommand(
                title ?? string.Empty,
                category,
                deck_id,
                stream,
                Path.GetFileName(file.FileName),
                file.Length);

            var result = await knowledgeManagementService.UploadPdfAsync(command, ct);
            if (result.IsFailure)
                return this.ToActionResult(result, string.Empty);

            return StatusCode(
                StatusCodes.Status202Accepted,
                new ApiResponse<KnowledgeDocumentDto>(true, result.Value, "PDF queued for background indexing."));
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error uploading knowledge PDF document");
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while uploading the PDF."));
        }
    }

    [HttpDelete("documents/{document_id:guid}")]
    public async Task<IActionResult> DeleteDocument(Guid document_id, CancellationToken ct)
    {
        try
        {
            var result = await knowledgeManagementService.DeleteDocumentAsync(document_id, ct);
            return this.ToActionResult(result, "Knowledge document removed.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error deleting knowledge document {DocumentId}", document_id);
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while deleting the knowledge document."));
        }
    }

    [HttpGet("reports")]
    public async Task<IActionResult> GetUsageAndSecurityReport(
        [FromQuery] int days = 7,
        CancellationToken ct = default)
    {
        try
        {
            var result = await securityReportService.GetUsageAndSecurityReportAsync(days, ct);
            return this.ToActionResult(result, "Usage and security report retrieved.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error generating RAG usage and security report");
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while generating the report."));
        }
    }

    [HttpPut("users/{user_id:guid}/limit")]
    public async Task<IActionResult> UpdateUserDailyLimit(
        Guid user_id,
        [FromBody] UpdateUserRagLimitRequestDto request,
        CancellationToken ct = default)
    {
        try
        {
            var result = await securityReportService.UpdateUserDailyLimitAsync(user_id, request.CustomDailyLimit, ct);
            return this.ToActionResult(result, "User daily AI consultation limit updated.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error updating custom RAG limit for user {UserId}", user_id);
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while updating the user's limit."));
        }
    }

    [HttpPost("users/{user_id:guid}/ban")]
    public async Task<IActionResult> BanUser(
        Guid user_id,
        [FromBody] BanUserRequestDto? request,
        CancellationToken ct = default)
    {
        if (!User.TryGetUserId(out var actingAdminId))
            return Unauthorized(new ApiResponse<object>(false, null, "Invalid administrator token."));

        try
        {
            var result = await securityReportService.BanUserAsync(actingAdminId, user_id, request?.Reason, ct);
            return this.ToActionResult(result, "User account suspended.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error banning user {UserId}", user_id);
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while banning the user."));
        }
    }

    [HttpPost("users/{user_id:guid}/unban")]
    public async Task<IActionResult> UnbanUser(Guid user_id, CancellationToken ct = default)
    {
        try
        {
            var result = await securityReportService.UnbanUserAsync(user_id, ct);
            return this.ToActionResult(result, "User account reinstated.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error unbanning user {UserId}", user_id);
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while reinstating the user."));
        }
    }

    [HttpPost("blocked-ips")]
    public async Task<IActionResult> BlockIp(
        [FromBody] BlockIpRequestDto request,
        CancellationToken ct = default)
    {
        if (!User.TryGetUserId(out var actingAdminId))
            return Unauthorized(new ApiResponse<object>(false, null, "Invalid administrator token."));

        try
        {
            var result = await securityReportService.BlockIpAsync(actingAdminId, request, ct);
            return this.ToActionResult(result, "Network address blocked.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error blocking IP hash");
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while blocking the network address."));
        }
    }

    [HttpDelete("blocked-ips/{ip_hash}")]
    public async Task<IActionResult> UnblockIp(string ip_hash, CancellationToken ct = default)
    {
        try
        {
            var result = await securityReportService.UnblockIpAsync(ip_hash, ct);
            return this.ToActionResult(result, "Network address unblocked.");
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            return new EmptyResult();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error unblocking IP hash {IpHash}", ip_hash);
            return StatusCode(500, new ApiResponse<object>(false, null, "An unexpected error occurred while unblocking the network address."));
        }
    }
}
