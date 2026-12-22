using MeetingRoomBooking.Application.Abstractions;
using MeetingRoomBooking.Application.Common;
using MeetingRoomBooking.Application.Identity;
using MeetingRoomBooking.Application.Identity.Commands;
using MeetingRoomBooking.WebAPI.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MeetingRoomBooking.WebAPI.Controllers;

/// <summary>Registration and sign-in.</summary>
[ApiController]
[Route("api/auth")]
[Produces("application/json")]
public sealed class AuthController : ControllerBase
{
    private readonly IIdentityService _identity;
    private readonly ICurrentUser _currentUser;

    public AuthController(IIdentityService identity, ICurrentUser currentUser)
    {
        _identity = identity;
        _currentUser = currentUser;
    }

    /// <summary>Creates an account with the regular <c>User</c> role and returns a token for it.</summary>
    [HttpPost("register")]
    [AllowAnonymous]
    [ProducesResponseType<AuthenticationResult>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<AuthenticationResult>> Register(
        RegisterRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _identity.RegisterAsync(
            new RegisterUserCommand(
                request.Email,
                request.Password,
                request.FirstName,
                request.LastName,
                request.DisplayName),
            cancellationToken);

        return Ok(result);
    }

    /// <summary>Exchanges credentials for a bearer token.</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [ProducesResponseType<AuthenticationResult>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<AuthenticationResult>> Login(
        LoginRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _identity.LoginAsync(
            new LoginCommand(request.Email, request.Password),
            cancellationToken);

        return Ok(result);
    }

    /// <summary>The caller's own profile, including their roles.</summary>
    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType<UserProfile>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<UserProfile>> Me(CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId ?? throw new UnauthenticatedException();

        var profile = await _identity.GetProfileAsync(userId, cancellationToken);

        // The token validated but the account behind it is gone — treat it as unauthenticated
        // rather than 404, so the client clears the token and signs in again.
        return profile is null ? throw new UnauthenticatedException() : Ok(profile);
    }
}
