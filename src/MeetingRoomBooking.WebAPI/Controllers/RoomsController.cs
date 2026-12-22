using MeetingRoomBooking.Application.Bookings;
using MeetingRoomBooking.Application.Bookings.Dtos;
using MeetingRoomBooking.Application.Identity;
using MeetingRoomBooking.Application.Rooms;
using MeetingRoomBooking.Application.Rooms.Commands;
using MeetingRoomBooking.Application.Rooms.Dtos;
using MeetingRoomBooking.WebAPI.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MeetingRoomBooking.WebAPI.Controllers;

/// <summary>Rooms and their availability.</summary>
/// <remarks>
/// The <c>Admin</c> attributes below are a first line of defence only — <see cref="IRoomService"/>
/// re-checks the same rule, so a caller reaching the use case by another route is still stopped.
/// </remarks>
[ApiController]
[Route("api/rooms")]
[Authorize]
[Produces("application/json")]
public sealed class RoomsController : ControllerBase
{
    /// <summary>Width of the availability window when the caller does not specify one.</summary>
    private static readonly TimeSpan DefaultWindow = TimeSpan.FromDays(7);

    private readonly IRoomService _rooms;
    private readonly IBookingService _bookings;

    public RoomsController(IRoomService rooms, IBookingService bookings)
    {
        _rooms = rooms;
        _bookings = bookings;
    }

    /// <summary>Lists bookable rooms. Administrators may also ask for deactivated ones.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<RoomDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<RoomDto>>> GetAll(
        [FromQuery] bool includeInactive = false,
        CancellationToken cancellationToken = default) =>
        Ok(await _rooms.GetAllAsync(includeInactive, cancellationToken));

    [HttpGet("{roomId:guid}")]
    [ProducesResponseType<RoomDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<RoomDto>> GetById(Guid roomId, CancellationToken cancellationToken) =>
        Ok(await _rooms.GetByIdAsync(roomId, cancellationToken));

    /// <summary>
    /// Occupied slots for a room, which is what the grid shades in. Titles are masked for bookings
    /// the caller does not own.
    /// </summary>
    [HttpGet("{roomId:guid}/availability")]
    [ProducesResponseType<IReadOnlyList<RoomSlotDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<RoomSlotDto>>> GetAvailability(
        Guid roomId,
        [FromQuery] DateTimeOffset? from,
        [FromQuery] DateTimeOffset? to,
        CancellationToken cancellationToken)
    {
        var fromUtc = (from ?? DateTimeOffset.UtcNow).ToUniversalTime();
        var toUtc = (to ?? fromUtc + DefaultWindow).ToUniversalTime();

        return Ok(await _bookings.GetRoomAvailabilityAsync(roomId, fromUtc, toUtc, cancellationToken));
    }

    [HttpPost]
    [Authorize(Roles = ApplicationRoles.Admin)]
    [ProducesResponseType<RoomDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<RoomDto>> Create(
        CreateRoomRequest request,
        CancellationToken cancellationToken)
    {
        var room = await _rooms.CreateAsync(
            new CreateRoomCommand(
                request.Name,
                request.Capacity,
                request.Location,
                request.Type,
                request.Zone,
                request.MapX,
                request.MapY),
            cancellationToken);

        return CreatedAtAction(nameof(GetById), new { roomId = room.Id }, room);
    }

    [HttpPut("{roomId:guid}")]
    [Authorize(Roles = ApplicationRoles.Admin)]
    [ProducesResponseType<RoomDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<RoomDto>> Update(
        Guid roomId,
        UpdateRoomRequest request,
        CancellationToken cancellationToken) =>
        Ok(await _rooms.UpdateAsync(
            new UpdateRoomCommand(
                roomId,
                request.Name,
                request.Capacity,
                request.Location,
                request.Type,
                request.Zone,
                request.MapX,
                request.MapY),
            cancellationToken));

    /// <summary>Stops a room accepting new bookings. Existing bookings are left alone.</summary>
    [HttpPost("{roomId:guid}/deactivate")]
    [Authorize(Roles = ApplicationRoles.Admin)]
    [ProducesResponseType<RoomDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<RoomDto>> Deactivate(Guid roomId, CancellationToken cancellationToken) =>
        Ok(await _rooms.SetActiveAsync(roomId, isActive: false, cancellationToken));

    [HttpPost("{roomId:guid}/activate")]
    [Authorize(Roles = ApplicationRoles.Admin)]
    [ProducesResponseType<RoomDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<RoomDto>> Activate(Guid roomId, CancellationToken cancellationToken) =>
        Ok(await _rooms.SetActiveAsync(roomId, isActive: true, cancellationToken));
}
