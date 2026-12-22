using MeetingRoomBooking.Application.Abstractions;
using MeetingRoomBooking.Application.Common;
using MeetingRoomBooking.Application.Identity;
using MeetingRoomBooking.Application.Identity.Commands;
using MeetingRoomBooking.Domain.Exceptions;
using MeetingRoomBooking.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.Infrastructure.Identity;

/// <inheritdoc />
internal sealed class IdentityService : IIdentityService
{
    private readonly UserManager<ApplicationUser> _users;
    private readonly JwtTokenGenerator _tokens;
    private readonly ApplicationDbContext _db;

    public IdentityService(
        UserManager<ApplicationUser> users,
        JwtTokenGenerator tokens,
        ApplicationDbContext db)
    {
        _users = users;
        _tokens = tokens;
        _db = db;
    }

    /// <inheritdoc />
    /// <remarks>
    /// Self-registration always produces a regular user. Granting <c>Admin</c> is a deliberate
    /// out-of-band act — seeding at startup, or an existing administrator — so that the public
    /// endpoint can never mint one.
    /// </remarks>
    public async Task<AuthenticationResult> RegisterAsync(
        RegisterUserCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        var email = command.Email?.Trim() ?? string.Empty;
        var firstName = NormalizeName(command.FirstName);
        var lastName = NormalizeName(command.LastName);
        var displayName = BuildDisplayName(firstName, lastName, command.DisplayName);

        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            FirstName = firstName,
            LastName = lastName,
            DisplayName = displayName,
        };

        var created = await _users.CreateAsync(user, command.Password).ConfigureAwait(false);

        if (!created.Succeeded)
        {
            throw new RegistrationFailedException(created.Errors.Select(e => e.Description).ToList());
        }

        var assigned = await _users.AddToRoleAsync(user, ApplicationRoles.User).ConfigureAwait(false);

        if (!assigned.Succeeded)
        {
            // A user with no role could authenticate but fail every authorization check, which is a
            // confusing half-created account. Roll it back instead.
            await _users.DeleteAsync(user).ConfigureAwait(false);

            throw new RegistrationFailedException(assigned.Errors.Select(e => e.Description).ToList());
        }

        return await IssueTokenAsync(user).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<AuthenticationResult> LoginAsync(
        LoginCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        var user = await _users.FindByEmailAsync(command.Email?.Trim() ?? string.Empty).ConfigureAwait(false);

        // One exception for both "no such account" and "wrong password": the caller must not be able
        // to tell which addresses are registered.
        if (user is null)
        {
            throw new AuthenticationFailedException();
        }

        if (!await _users.CheckPasswordAsync(user, command.Password).ConfigureAwait(false))
        {
            throw new AuthenticationFailedException();
        }

        return await IssueTokenAsync(user).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<UserProfile?> GetProfileAsync(
        string userId,
        CancellationToken cancellationToken = default)
    {
        var user = await _users.FindByIdAsync(userId).ConfigureAwait(false);

        return user is null ? null : await BuildProfileAsync(user).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<UserProfile>> GetAllUsersAsync(CancellationToken cancellationToken = default)
    {
        var users = await _users.Users
            .OrderBy(u => u.UserNumber)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var profiles = new List<UserProfile>(users.Count);

        foreach (var user in users)
        {
            profiles.Add(await BuildProfileAsync(user).ConfigureAwait(false));
        }

        return profiles;
    }

    /// <inheritdoc />
    public async Task<UserProfile> UpdateUserAsync(
        UpdateUserCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        var user = await _users.FindByIdAsync(command.UserId).ConfigureAwait(false)
                   ?? throw new NotFoundException("Користувача", command.UserId);

        var firstName = NormalizeName(command.FirstName);
        var lastName = NormalizeName(command.LastName);
        var email = command.Email?.Trim() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(firstName) || string.IsNullOrWhiteSpace(lastName))
        {
            throw new DomainValidationException("Імʼя та прізвище є обовʼязковими.");
        }

        if (string.IsNullOrWhiteSpace(email))
        {
            throw new DomainValidationException("Email є обовʼязковим.");
        }

        user.FirstName = firstName;
        user.LastName = lastName;
        user.DisplayName = BuildDisplayName(firstName, lastName, null);

        if (!string.Equals(user.Email, email, StringComparison.OrdinalIgnoreCase))
        {
            var emailResult = await _users.SetEmailAsync(user, email).ConfigureAwait(false);
            if (!emailResult.Succeeded)
            {
                throw new DomainValidationException(string.Join("; ", emailResult.Errors.Select(e => e.Description)));
            }

            var userNameResult = await _users.SetUserNameAsync(user, email).ConfigureAwait(false);
            if (!userNameResult.Succeeded)
            {
                throw new DomainValidationException(string.Join("; ", userNameResult.Errors.Select(e => e.Description)));
            }
        }

        var updated = await _users.UpdateAsync(user).ConfigureAwait(false);
        if (!updated.Succeeded)
        {
            throw new DomainValidationException(string.Join("; ", updated.Errors.Select(e => e.Description)));
        }

        var isCurrentlyAdmin = await _users.IsInRoleAsync(user, ApplicationRoles.Admin).ConfigureAwait(false);

        if (command.IsAdmin && !isCurrentlyAdmin)
        {
            await _users.AddToRoleAsync(user, ApplicationRoles.Admin).ConfigureAwait(false);
        }
        else if (!command.IsAdmin && isCurrentlyAdmin)
        {
            await _users.RemoveFromRoleAsync(user, ApplicationRoles.Admin).ConfigureAwait(false);
        }

        return await BuildProfileAsync(user).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task DeleteUserAsync(
        string userId,
        string currentAdminId,
        CancellationToken cancellationToken = default)
    {
        if (string.Equals(userId, currentAdminId, StringComparison.Ordinal))
        {
            throw new DomainValidationException("Неможливо видалити власний обліковий запис адміністратора.");
        }

        var user = await _users.FindByIdAsync(userId).ConfigureAwait(false)
                   ?? throw new NotFoundException("Користувача", userId);

        await _db.Bookings
            .Where(b => b.UserId == user.Id)
            .ExecuteDeleteAsync(cancellationToken)
            .ConfigureAwait(false);

        var deleted = await _users.DeleteAsync(user).ConfigureAwait(false);
        if (!deleted.Succeeded)
        {
            throw new DomainValidationException(string.Join("; ", deleted.Errors.Select(e => e.Description)));
        }
    }

    private async Task<AuthenticationResult> IssueTokenAsync(ApplicationUser user)
    {
        var profile = await BuildProfileAsync(user).ConfigureAwait(false);

        var (token, expiresAtUtc) = _tokens.Create(
            profile.UserId,
            profile.UserName,
            profile.Email,
            profile.DisplayName,
            profile.Roles);

        return new AuthenticationResult(token, expiresAtUtc, profile);
    }

    private async Task<UserProfile> BuildProfileAsync(ApplicationUser user)
    {
        var roles = await _users.GetRolesAsync(user).ConfigureAwait(false);

        return new UserProfile(
            user.Id,
            user.UserNumber,
            user.UserName ?? user.Email ?? user.Id,
            user.Email,
            user.FirstName,
            user.LastName,
            user.DisplayName,
            roles.ToList());
    }

    private static string? NormalizeName(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string? BuildDisplayName(string? firstName, string? lastName, string? fallback)
    {
        var combined = string.Join(" ", new[] { firstName, lastName }.Where(s => !string.IsNullOrWhiteSpace(s)));
        if (!string.IsNullOrWhiteSpace(combined))
        {
            return combined;
        }

        return NormalizeName(fallback);
    }
}
