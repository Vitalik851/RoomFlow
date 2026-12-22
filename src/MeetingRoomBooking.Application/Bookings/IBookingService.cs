using MeetingRoomBooking.Application.Bookings.Commands;
using MeetingRoomBooking.Application.Bookings.Dtos;

namespace MeetingRoomBooking.Application.Bookings;

/// <summary>
/// Booking use cases. Authorization and the no-double-booking invariant are enforced here, not in
/// the controllers.
/// </summary>
public interface IBookingService
{
    /// <exception cref="Domain.Exceptions.SlotUnavailableException">The slot is already taken.</exception>
    Task<BookingDto> CreateAsync(CreateBookingCommand command, CancellationToken cancellationToken = default);

    /// <exception cref="Domain.Exceptions.SlotUnavailableException">The new slot is already taken.</exception>
    Task<BookingDto> RescheduleAsync(RescheduleBookingCommand command, CancellationToken cancellationToken = default);

    Task CancelAsync(CancelBookingCommand command, CancellationToken cancellationToken = default);

    Task<BookingDto> GetByIdAsync(Guid bookingId, CancellationToken cancellationToken = default);

    /// <summary>Bookings visible to the caller: their own, or all of them for an admin.</summary>
    Task<IReadOnlyList<BookingDto>> GetVisibleAsync(
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        bool includeCancelled = false,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Occupied slots for a room in a window — the data behind the availability grid.
    /// </summary>
    /// <remarks>
    /// Returns <see cref="RoomSlotDto"/> rather than <see cref="BookingDto"/>: the grid is visible
    /// to every user of the room, so meeting titles are masked for bookings the caller does not own.
    /// </remarks>
    Task<IReadOnlyList<RoomSlotDto>> GetRoomAvailabilityAsync(
        Guid roomId,
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        CancellationToken cancellationToken = default);
}
