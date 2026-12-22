using MeetingRoomBooking.Application.Identity;
using MeetingRoomBooking.Application.Identity.Commands;

namespace MeetingRoomBooking.Application.Abstractions;

/// <summary>
/// Account management and token issuing.
/// </summary>
/// <remarks>
/// The port exists so the Application layer never sees <c>UserManager</c>, Identity's
/// <c>IdentityResult</c>, or any JWT type. The implementation lives in
/// <c>Infrastructure/Identity/</c>.
/// </remarks>
public interface IIdentityService
{
    /// <exception cref="Common.RegistrationFailedException">
    /// The email is taken or the password does not meet policy.
    /// </exception>
    Task<AuthenticationResult> RegisterAsync(
        RegisterUserCommand command,
        CancellationToken cancellationToken = default);

    /// <exception cref="Common.AuthenticationFailedException">The credentials are not valid.</exception>
    Task<AuthenticationResult> LoginAsync(
        LoginCommand command,
        CancellationToken cancellationToken = default);

    /// <summary>The profile of the given user, or <c>null</c> when no such user exists.</summary>
    Task<UserProfile?> GetProfileAsync(string userId, CancellationToken cancellationToken = default);

    /// <summary>Returns all registered users ordered by their numeric ID.</summary>
    Task<IReadOnlyList<UserProfile>> GetAllUsersAsync(CancellationToken cancellationToken = default);

    /// <summary>Updates a user's name, email, and administrator role.</summary>
    Task<UserProfile> UpdateUserAsync(UpdateUserCommand command, CancellationToken cancellationToken = default);

    /// <summary>Deletes a user and their bookings.</summary>
    Task DeleteUserAsync(string userId, string currentAdminId, CancellationToken cancellationToken = default);
}
