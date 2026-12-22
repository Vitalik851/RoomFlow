using MeetingRoomBooking.Application.Bookings;
using MeetingRoomBooking.Application.Bookings.Commands;
using MeetingRoomBooking.Application.Bookings.Dtos;
using MeetingRoomBooking.WebAPI.Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MeetingRoomBooking.WebAPI.Controllers;

/// <summary>Creating, moving and cancelling bookings.</summary>
/// <remarks>
/// There is no ownership checking in this class: <see cref="IBookingService"/> decides what the
/// caller may see and change, so the same rules hold for any other caller of the use case.
/// </remarks>
[ApiController]
[Route("api/bookings")]
[Authorize]
[Produces("application/json")]
public sealed class BookingsController : ControllerBase
{
    private static readonly TimeSpan DefaultWindow = TimeSpan.FromDays(30);

    private readonly IBookingService _bookings;

    public BookingsController(IBookingService bookings) => _bookings = bookings;

    /// <summary>The caller's own bookings, or every booking when the caller is an administrator.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<BookingDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<BookingDto>>> GetVisible(
        [FromQuery] DateTimeOffset? from,
        [FromQuery] DateTimeOffset? to,
        [FromQuery] bool includeCancelled = false,
        CancellationToken cancellationToken = default)
    {
        var fromUtc = (from ?? DateTimeOffset.UtcNow.AddDays(-1)).ToUniversalTime();
        var toUtc = (to ?? fromUtc + DefaultWindow).ToUniversalTime();

        return Ok(await _bookings.GetVisibleAsync(fromUtc, toUtc, includeCancelled, cancellationToken));
    }

    [HttpGet("{bookingId:guid}")]
    [ProducesResponseType<BookingDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<BookingDto>> GetById(Guid bookingId, CancellationToken cancellationToken) =>
        Ok(await _bookings.GetByIdAsync(bookingId, cancellationToken));

    /// <summary>Reserves a slot.</summary>
    /// <remarks>
    /// Returns <c>409 Conflict</c> when another request took the slot first. That is the expected
    /// answer for the loser of a race, not a server fault — the response carries the room and window
    /// so the client can refresh just that part of the grid.
    /// </remarks>
    [HttpPost]
    [ProducesResponseType<BookingDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<BookingDto>> Create(
        CreateBookingRequest request,
        CancellationToken cancellationToken)
    {
        var booking = await _bookings.CreateAsync(
            new CreateBookingCommand(request.RoomId, request.Title, request.StartUtc, request.EndUtc)
            {
                OnBehalfOfUserId = request.OnBehalfOfUserId,
            },
            cancellationToken);

        return CreatedAtAction(nameof(GetById), new { bookingId = booking.Id }, booking);
    }

    /// <summary>Moves a booking to a different window, and optionally retitles it.</summary>
    [HttpPut("{bookingId:guid}")]
    [ProducesResponseType<BookingDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<BookingDto>> Reschedule(
        Guid bookingId,
        RescheduleBookingRequest request,
        CancellationToken cancellationToken) =>
        Ok(await _bookings.RescheduleAsync(
            new RescheduleBookingCommand(bookingId, request.StartUtc, request.EndUtc)
            {
                Title = request.Title,
            },
            cancellationToken));

    /// <summary>Cancels a booking, freeing its slot for someone else.</summary>
    [HttpDelete("{bookingId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Cancel(Guid bookingId, CancellationToken cancellationToken)
    {
        await _bookings.CancelAsync(new CancelBookingCommand(bookingId), cancellationToken);

        return NoContent();
    }
}
