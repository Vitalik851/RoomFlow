using MeetingRoomBooking.Application.Abstractions;
using MeetingRoomBooking.Application.Bookings.Commands;
using MeetingRoomBooking.Application.Bookings.Dtos;
using MeetingRoomBooking.Application.Common;
using MeetingRoomBooking.Domain.Common;
using MeetingRoomBooking.Domain.Entities;
using MeetingRoomBooking.Domain.Exceptions;

namespace MeetingRoomBooking.Application.Bookings;

/// <inheritdoc />
public sealed class BookingService : IBookingService
{
    private readonly IBookingRepository _bookings;
    private readonly IRoomRepository _rooms;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IBookingNotifier _notifier;
    private readonly ICurrentUser _currentUser;
    private readonly IDateTimeProvider _clock;

    public BookingService(
        IBookingRepository bookings,
        IRoomRepository rooms,
        IUnitOfWork unitOfWork,
        IBookingNotifier notifier,
        ICurrentUser currentUser,
        IDateTimeProvider clock)
    {
        _bookings = bookings;
        _rooms = rooms;
        _unitOfWork = unitOfWork;
        _notifier = notifier;
        _currentUser = currentUser;
        _clock = clock;
    }

    /// <inheritdoc />
    /// <remarks>
    /// The critical path. Everything that can fail cheaply is checked before the lock is taken; the
    /// authoritative overlap check happens inside the room scope, where it cannot be invalidated by
    /// a concurrent writer. The notification is deliberately sent after the scope commits.
    /// </remarks>
    public async Task<BookingDto> CreateAsync(
        CreateBookingCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        var callerId = RequireAuthenticatedUser();
        var ownerId = ResolveOwner(command.OnBehalfOfUserId, callerId);

        // Throws InvalidBookingWindowException for an inverted or out-of-bounds window.
        var slot = TimeSlot.Create(command.StartUtc, command.EndUtc);

        var room = await _rooms.GetByIdAsync(command.RoomId, cancellationToken).ConfigureAwait(false)
                   ?? throw new NotFoundException(nameof(Room), command.RoomId);

        room.EnsureBookable();

        var booking = Booking.Create(room.Id, ownerId, command.Title, slot, _clock.UtcNow);

        var created = await _unitOfWork.ExecuteInRoomScopeAsync(
            room.Id,
            async ct =>
            {
                // Re-checked under the room lock: between the caller's availability query and this
                // line, another request may have taken the slot.
                if (await _bookings.HasConflictAsync(room.Id, slot, null, ct).ConfigureAwait(false))
                {
                    throw new SlotUnavailableException(room.Id, slot);
                }

                _bookings.Add(booking);
                await _unitOfWork.SaveChangesAsync(ct).ConfigureAwait(false);

                return booking;
            },
            cancellationToken).ConfigureAwait(false);

        var dto = BookingDto.FromEntity(created) with { RoomName = room.Name };
        await _notifier.BookingCreatedAsync(dto, cancellationToken).ConfigureAwait(false);

        return dto;
    }

    /// <inheritdoc />
    public async Task<BookingDto> RescheduleAsync(
        RescheduleBookingCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        RequireAuthenticatedUser();

        var slot = TimeSlot.Create(command.StartUtc, command.EndUtc);

        var booking = await _bookings.GetByIdAsync(command.BookingId, cancellationToken).ConfigureAwait(false)
                      ?? throw new NotFoundException(nameof(Booking), command.BookingId);

        EnsureCallerMayModify(booking);

        var updated = await _unitOfWork.ExecuteInRoomScopeAsync(
            booking.RoomId,
            async ct =>
            {
                // The booking's own current slot must not count as a conflict with itself.
                if (await _bookings.HasConflictAsync(booking.RoomId, slot, booking.Id, ct).ConfigureAwait(false))
                {
                    throw new SlotUnavailableException(booking.RoomId, slot);
                }

                booking.Reschedule(slot, _clock.UtcNow);

                if (!string.IsNullOrWhiteSpace(command.Title))
                {
                    booking.Rename(command.Title);
                }

                // Concurrent edits to the same booking are caught here by its rowversion token.
                await _unitOfWork.SaveChangesAsync(ct).ConfigureAwait(false);

                return booking;
            },
            cancellationToken).ConfigureAwait(false);

        var dto = BookingDto.FromEntity(updated);
        await _notifier.BookingUpdatedAsync(dto, cancellationToken).ConfigureAwait(false);

        return dto;
    }

    /// <inheritdoc />
    public async Task CancelAsync(CancelBookingCommand command, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        RequireAuthenticatedUser();

        var booking = await _bookings.GetByIdAsync(command.BookingId, cancellationToken).ConfigureAwait(false)
                      ?? throw new NotFoundException(nameof(Booking), command.BookingId);

        EnsureCallerMayModify(booking);

        // Cancelling frees a slot rather than claiming one, so it needs no room lock. The booking's
        // rowversion still guards against two callers cancelling and rescheduling concurrently.
        booking.Cancel(_clock.UtcNow);
        await _unitOfWork.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        await _notifier.BookingCancelledAsync(booking.Id, booking.RoomId, cancellationToken).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public async Task<BookingDto> GetByIdAsync(Guid bookingId, CancellationToken cancellationToken = default)
    {
        RequireAuthenticatedUser();

        var booking = await _bookings.GetByIdAsync(bookingId, cancellationToken).ConfigureAwait(false)
                      ?? throw new NotFoundException(nameof(Booking), bookingId);

        EnsureCallerMayView(booking);

        return BookingDto.FromEntity(booking);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<BookingDto>> GetVisibleAsync(
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        bool includeCancelled = false,
        CancellationToken cancellationToken = default)
    {
        var callerId = RequireAuthenticatedUser();

        var bookings = _currentUser.IsAdmin
            ? await _bookings.GetAllAsync(fromUtc, toUtc, includeCancelled, cancellationToken).ConfigureAwait(false)
            : await _bookings.GetForUserAsync(callerId, includeCancelled, cancellationToken).ConfigureAwait(false);

        return bookings.Select(BookingDto.FromEntity).ToList();
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<RoomSlotDto>> GetRoomAvailabilityAsync(
        Guid roomId,
        DateTimeOffset fromUtc,
        DateTimeOffset toUtc,
        CancellationToken cancellationToken = default)
    {
        var callerId = RequireAuthenticatedUser();

        if (!await _rooms.ExistsAsync(roomId, cancellationToken).ConfigureAwait(false))
        {
            throw new NotFoundException(nameof(Room), roomId);
        }

        var bookings = await _bookings
            .GetForRoomAsync(roomId, fromUtc, toUtc, cancellationToken)
            .ConfigureAwait(false);

        return bookings
            .Select(booking => RoomSlotDto.FromBooking(
                BookingDto.FromEntity(booking),
                revealTitle: _currentUser.IsAdmin || booking.IsOwnedBy(callerId)))
            .ToList();
    }

    private string RequireAuthenticatedUser()
    {
        if (!_currentUser.IsAuthenticated || string.IsNullOrWhiteSpace(_currentUser.UserId))
        {
            throw new UnauthenticatedException();
        }

        return _currentUser.UserId;
    }

    /// <summary>Only an admin may book on another user's behalf.</summary>
    private string ResolveOwner(string? onBehalfOfUserId, string callerId)
    {
        if (string.IsNullOrWhiteSpace(onBehalfOfUserId))
        {
            return callerId;
        }

        if (!_currentUser.IsAdmin && !string.Equals(onBehalfOfUserId, callerId, StringComparison.Ordinal))
        {
            throw new ForbiddenAccessException("Only an administrator may book on behalf of another user.");
        }

        return onBehalfOfUserId;
    }

    private void EnsureCallerMayModify(Booking booking)
    {
        if (_currentUser.IsAdmin || booking.IsOwnedBy(_currentUser.UserId!))
        {
            return;
        }

        throw new ForbiddenAccessException("You may only modify your own bookings.");
    }

    private void EnsureCallerMayView(Booking booking)
    {
        if (_currentUser.IsAdmin || booking.IsOwnedBy(_currentUser.UserId!))
        {
            return;
        }

        // Deliberately "not found" rather than "forbidden": a non-owner should not be able to probe
        // which booking ids exist.
        throw new NotFoundException(nameof(Booking), booking.Id);
    }
}
