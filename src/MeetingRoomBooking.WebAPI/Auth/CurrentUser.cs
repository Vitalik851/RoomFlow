using System.Security.Claims;
using MeetingRoomBooking.Application.Abstractions;
using MeetingRoomBooking.Application.Identity;

namespace MeetingRoomBooking.WebAPI.Auth;

/// <summary>
/// Adapts the authenticated <see cref="ClaimsPrincipal"/> to the Application layer's
/// <see cref="ICurrentUser"/> port.
/// </summary>
/// <remarks>
/// This is the only place the HTTP identity is translated. Use cases authorize against
/// <see cref="ICurrentUser"/>, so the same rules apply whether a request arrives over REST, over the
/// hub, or from a test harness supplying its own implementation.
/// </remarks>
public sealed class CurrentUser : ICurrentUser
{
    private readonly IHttpContextAccessor _accessor;

    public CurrentUser(IHttpContextAccessor accessor) => _accessor = accessor;

    private ClaimsPrincipal? Principal => _accessor.HttpContext?.User;

    /// <inheritdoc />
    /// <remarks>
    /// Tokens issued here carry the user id in <c>sub</c> and inbound claim mapping is off, so
    /// <c>sub</c> is what arrives. The <see cref="ClaimTypes.NameIdentifier"/> fallback keeps this
    /// working if a host ever re-enables mapping.
    /// </remarks>
    public string? UserId =>
        Principal?.FindFirst("sub")?.Value
        ?? Principal?.FindFirst(ClaimTypes.NameIdentifier)?.Value;

    /// <inheritdoc />
    public string? UserName => Principal?.Identity?.Name;

    /// <inheritdoc />
    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    /// <inheritdoc />
    public bool IsAdmin => Principal?.IsInRole(ApplicationRoles.Admin) == true;
}
