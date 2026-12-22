namespace MeetingRoomBooking.Application.Identity;

/// <summary>
/// A signed access token and the identity it represents.
/// </summary>
/// <remarks>
/// The token format is an Infrastructure concern; the Application layer only knows it is an opaque
/// bearer string with an expiry.
/// </remarks>
public sealed record AuthenticationResult(
    string AccessToken,
    DateTimeOffset ExpiresAtUtc,
    UserProfile User);

/// <summary>The subset of a user's identity that is safe to return to that user.</summary>
public sealed record UserProfile(
    string UserId,
    int UserNumber,
    string UserName,
    string? Email,
    string? FirstName,
    string? LastName,
    string? DisplayName,
    IReadOnlyList<string> Roles)
{
    public bool IsAdmin => Roles.Contains(ApplicationRoles.Admin, StringComparer.Ordinal);
}
