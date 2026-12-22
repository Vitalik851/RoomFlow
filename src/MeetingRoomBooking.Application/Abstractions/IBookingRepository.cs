using MeetingRoomBooking.Domain.Common;
using MeetingRoomBooking.Domain.Entities;

namespace MeetingRoomBooking.Application.Abstractions;

/// <summary>
/// Persistence port for <see cref="Booking"/>.
/// </summary>
public interface IBookingRepository
{
    Task<Booking?> GetByIdAsync(Guid bookingId, CancellationToken cancellationToken = default);

    /// <summary>
    /// True when a confirmed booking for <paramref name="roomId"/> overlaps <paramref name="slot"/>.
    /// </summary>
    /// <remarks>
    /// Only meaningful when called inside <see cref="IUnitOfWork.ExecuteInRoomScopeAsync{TResult}"/>
    /// for the same room — outside the lock the answer is stale the instant it is returned.
    /// Implementations must filter to confirmed bookings and use the half-open overlap predicate
    /// <c>StartUtc &lt; slot.EndUtc AND EndUtc &gt; slot.StartUtc</c>.
    /// </remarks>
    /// <param name="excludeBookingId">
    /// Booking to ignore, so that rescheduling a booking does not conflict with its own current slot.
    /// </param>
    Task<bool> HasConflictAsync(
        Guid roomId,
        TimeSlot slot,
        Guid? excludeBookingId = null,
        CancellationToken cancellationToken = default);

    /// <summary>Confirmed bookings for a room that intersect the given window, ordered by start.</summary>
    Task<IReadOnlyList<Booking>> GetForRoomAsync(
        Guid roomId,
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        CancellationToken cancellationToken = default);

    /// <summary>Bookings owned by a user, most recent first.</summary>
    Task<IReadOnlyList<Booking>> GetForUserAsync(
        string userId,
        bool includeCancelled = false,
        CancellationToken cancellationToken = default);

    /// <summary>Every booking in a window, across all rooms and users. Admin-facing.</summary>
    Task<IReadOnlyList<Booking>> GetAllAsync(
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        bool includeCancelled = false,
        CancellationToken cancellationToken = default);

    void Add(Booking booking);
}
