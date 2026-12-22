using MeetingRoomBooking.Application.Abstractions;
using MeetingRoomBooking.Application.Common;
using MeetingRoomBooking.Application.Identity;
using MeetingRoomBooking.Application.Identity.Commands;
using MeetingRoomBooking.WebAPI.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MeetingRoomBooking.WebAPI.Controllers;

/// <summary>Administrator endpoints for managing user accounts.</summary>
[ApiController]
[Route("api/users")]
[Authorize(Roles = ApplicationRoles.Admin)]
[Produces("application/json")]
public sealed class UsersController : ControllerBase
{
    private readonly IIdentityService _identity;
    private readonly ICurrentUser _currentUser;

    public UsersController(IIdentityService identity, ICurrentUser currentUser)
    {
        _identity = identity;
        _currentUser = currentUser;
    }

    [HttpGet]
    [ProducesResponseType<IReadOnlyList<UserProfile>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<UserProfile>>> GetAll(CancellationToken cancellationToken) =>
        Ok(await _identity.GetAllUsersAsync(cancellationToken));

    [HttpPut("{userId}")]
    [ProducesResponseType<UserProfile>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserProfile>> Update(
        string userId,
        AdminUpdateUserRequest request,
        CancellationToken cancellationToken) =>
        Ok(await _identity.UpdateUserAsync(
            new UpdateUserCommand(userId, request.Email, request.FirstName, request.LastName, request.IsAdmin),
            cancellationToken));

    [HttpDelete("{userId}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(string userId, CancellationToken cancellationToken)
    {
        var adminId = _currentUser.UserId ?? throw new UnauthenticatedException();
        await _identity.DeleteUserAsync(userId, adminId, cancellationToken);
        return NoContent();
    }
}
