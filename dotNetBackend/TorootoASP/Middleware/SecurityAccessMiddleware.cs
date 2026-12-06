using System.Text.Json;
using TorootoAPI.Application.DTOs.Piles;
using TorootoAPI.Application.Interfaces;
using TorootoASP.Extensions;

namespace TorootoASP.Middleware;

public sealed class SecurityAccessMiddleware(RequestDelegate next)
{
    private static readonly JsonSerializerOptions SnakeCaseJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower
    };

    public async Task InvokeAsync(
        HttpContext context,
        ISecurityModerationGuard securityGuard)
    {
        var ct = context.RequestAborted;
        var isActiveAdmin = false;

        if (context.User.Identity?.IsAuthenticated == true &&
            context.User.TryGetUserId(out var userId))
        {
            var access = await securityGuard.GetUserAccessStateAsync(userId, ct);
            if (access.Exists && !access.IsActive)
            {
                var message = string.IsNullOrWhiteSpace(access.BanReason)
                    ? "This account has been suspended by an administrator."
                    : $"This account has been suspended: {access.BanReason}";

                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/json";
                await context.Response.WriteAsJsonAsync(
                    new ApiResponse<object>(false, null, message),
                    SnakeCaseJson,
                    ct);
                return;
            }

            isActiveAdmin = access.Exists && access.IsActive && access.IsSuperuser;
        }

        var isAdminRoute = context.Request.Path.StartsWithSegments("/admin", StringComparison.OrdinalIgnoreCase);
        if (!(isActiveAdmin && isAdminRoute))
        {
            var (ipHash, _) = IpPrivacyHelper.ExtractIpIdentity(context);
            if (await securityGuard.IsIpBlockedAsync(ipHash, ct))
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/json";
                await context.Response.WriteAsJsonAsync(
                    new ApiResponse<object>(false, null, "Access from this network has been restricted by an administrator."),
                    SnakeCaseJson,
                    ct);
                return;
            }
        }

        await next(context);
    }
}
