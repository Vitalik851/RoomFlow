using MeetingRoomBooking.Application.Abstractions;
using MeetingRoomBooking.Domain.Common;
using MeetingRoomBooking.Domain.Entities;
using MeetingRoomBooking.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.Infrastructure.Persistence.Repositories;

/// <inheritdoc />
public sealed class BookingRepository : IBookingRepository
{
    private readonly ApplicationDbContext _db;

    public BookingRepository(ApplicationDbContext db) => _db = db;

    /// <inheritdoc />
    public Task<Booking?> GetByIdAsync(Guid bookingId, CancellationToken cancellationToken = default) =>
        _db.Bookings
            .Include(b => b.Room)
            .FirstOrDefaultAsync(b => b.Id == bookingId, cancellationToken);

    /// <inheritdoc />
    /// <remarks>
    /// The half-open overlap predicate, and the mirror of <see cref="TimeSlot.Overlaps"/>. Changing
    /// either comparison to <c>&lt;=</c> / <c>&gt;=</c> would make touching bookings conflict.
    /// <para>
    /// Runs without tracking and without <c>AsNoTracking</c> caching concerns because it only needs
    /// existence. It must execute inside the room scope to be meaningful.
    /// </para>
    /// </remarks>
    public Task<bool> HasConflictAsync(
        Guid roomId,
        TimeSlot slot,
        Guid? excludeBookingId = null,
        CancellationToken cancellationToken = default)
    {
        // Hoisted out of the expression tree so EF translates them as parameters.
        var startUtc = slot.StartUtc;
        var endUtc = slot.EndUtc;

        var query = _db.Bookings
            .AsNoTracking()
            .Where(b => b.RoomId == roomId
                        && b.Status == BookingStatus.Confirmed
                        && b.StartUtc < endUtc
                        && b.EndUtc > startUtc);

        if (excludeBookingId is { } excludedId)
        {
            query = query.Where(b => b.Id != excludedId);
        }

        return query.AnyAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<Booking>> GetForRoomAsync(
        Guid roomId,
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        CancellationToken cancellationToken = default)
    {
        var from = fromUtc.ToUniversalTime();
        var to = toUtc.ToUniversalTime();

        return await _db.Bookings
            .AsNoTracking()
            .Where(b => b.RoomId == roomId
                        && b.Status == BookingStatus.Confirmed
                        && b.StartUtc < to
                        && b.EndUtc > from)
            .OrderBy(b => b.StartUtc)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<Booking>> GetForUserAsync(
        string userId,
        bool includeCancelled = false,
        CancellationToken cancellationToken = default)
    {
        var query = _db.Bookings
            .AsNoTracking()
            .Include(b => b.Room)
            .Where(b => b.UserId == userId);

        if (!includeCancelled)
        {
            query = query.Where(b => b.Status == BookingStatus.Confirmed);
        }

        return await query
            .OrderByDescending(b => b.StartUtc)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<Booking>> GetAllAsync(
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        bool includeCancelled = false,
        CancellationToken cancellationToken = default)
    {
        var from = fromUtc.ToUniversalTime();
        var to = toUtc.ToUniversalTime();

        var query = _db.Bookings
            .AsNoTracking()
            .Include(b => b.Room)
            .Where(b => b.StartUtc < to && b.EndUtc > from);

        if (!includeCancelled)
        {
            query = query.Where(b => b.Status == BookingStatus.Confirmed);
        }

        return await query
            .OrderBy(b => b.StartUtc)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
    }

    /// <inheritdoc />
    public void Add(Booking booking) => _db.Bookings.Add(booking);
}
