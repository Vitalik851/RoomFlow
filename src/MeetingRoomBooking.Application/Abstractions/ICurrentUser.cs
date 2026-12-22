namespace MeetingRoomBooking.Application.Abstractions;

/// <summary>
/// The caller on whose behalf a use case runs.
/// </summary>
/// <remarks>
/// Application code authorizes against this rather than against <c>HttpContext</c>, so ownership
/// rules hold no matter which entry point invokes the use case.
/// </remarks>
public interface ICurrentUser
{
    /// <summary>Identity user id, or <c>null</c> when the request is anonymous.</summary>
    string? UserId { get; }

    string? UserName { get; }

    bool IsAuthenticated { get; }

    bool IsAdmin { get; }
}
