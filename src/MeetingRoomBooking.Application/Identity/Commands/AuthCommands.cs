namespace MeetingRoomBooking.Application.Identity.Commands;

/// <summary>Request to create an account. New accounts always get the regular <c>User</c> role.</summary>
public sealed record RegisterUserCommand(
    string Email,
    string Password,
    string? FirstName = null,
    string? LastName = null,
    string? DisplayName = null);

/// <summary>Request to exchange credentials for an access token.</summary>
public sealed record LoginCommand(string Email, string Password);

/// <summary>Administrator request to update a user's profile and role.</summary>
public sealed record UpdateUserCommand(
    string UserId,
    string Email,
    string FirstName,
    string LastName,
    bool IsAdmin);
