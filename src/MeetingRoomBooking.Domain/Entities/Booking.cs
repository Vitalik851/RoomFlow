using MeetingRoomBooking.Domain.Common;
using MeetingRoomBooking.Domain.Enums;
using MeetingRoomBooking.Domain.Exceptions;

namespace MeetingRoomBooking.Domain.Entities;

/// <summary>
/// A reservation of a <see cref="Entities.Room"/> for a half-open UTC interval.
/// </summary>
/// <remarks>
/// <para>
/// The entity guards everything that can be decided from a single booking in isolation: valid
/// window, lifecycle transitions, ownership. It cannot guard the central invariant — that no two
/// confirmed bookings for a room overlap — because that requires seeing the other bookings under a
/// lock. That check belongs to the persistence layer's serializable transaction.
/// </para>
/// <para>
/// <see cref="StartUtc"/> and <see cref="EndUtc"/> are stored as plain columns rather than as a
/// mapped value object so the overlap predicate translates to clean, indexable SQL. Use
/// <see cref="Slot"/> for the domain view of the same two values.
/// </para>
/// </remarks>
public class Booking : BaseEntity
{
    // EF Core materialisation.
    private Booking()
    {
        Title = null!;
        UserId = null!;
    }

    private Booking(Guid roomId, string userId, string title, TimeSlot slot, DateTimeOffset nowUtc)
    {
        RoomId = roomId;
        UserId = userId;
        Title = title;
        StartUtc = slot.StartUtc;
        EndUtc = slot.EndUtc;
        Status = BookingStatus.Confirmed;
        CreatedUtc = nowUtc.ToUniversalTime();
    }

    public Guid RoomId { get; private set; }

    public Room? Room { get; private set; }

    /// <summary>Identity user id of the person the room is booked for.</summary>
    public string UserId { get; private set; }

    public string Title { get; private set; }

    public DateTimeOffset StartUtc { get; private set; }

    public DateTimeOffset EndUtc { get; private set; }

    public BookingStatus Status { get; private set; }

    public DateTimeOffset CreatedUtc { get; private set; }

    public DateTimeOffset? CancelledUtc { get; private set; }

    /// <summary>
    /// Concurrency token guarding the edit path, where two callers rescheduling the same booking
    /// would otherwise silently overwrite each other. Mapped to PostgreSQL's <c>xmin</c> system
    /// column. The insert path is protected by the room lock instead; the two mechanisms cover
    /// different races and both are required.
    /// </summary>
    public uint RowVersion { get; private set; }

    /// <summary>Domain view of <see cref="StartUtc"/> / <see cref="EndUtc"/>.</summary>
    public TimeSlot Slot => TimeSlot.Create(StartUtc, EndUtc);

    public bool IsConfirmed => Status == BookingStatus.Confirmed;

    public static Booking Create(
        Guid roomId,
        string userId,
        string title,
        TimeSlot slot,
        DateTimeOffset nowUtc)
    {
        if (roomId == Guid.Empty)
        {
            throw new DomainValidationException("A booking must reference a room.");
        }

        if (string.IsNullOrWhiteSpace(userId))
        {
            throw new DomainValidationException("A booking must have an owner.");
        }

        ValidateTitle(title);
        ValidateBookableWindow(slot, nowUtc);

        return new Booking(roomId, userId.Trim(), title.Trim(), slot, nowUtc);
    }

    /// <summary>
    /// Moves the booking to a new window. The caller must still re-check availability under the room
    /// lock before committing.
    /// </summary>
    public void Reschedule(TimeSlot slot, DateTimeOffset nowUtc)
    {
        EnsureConfirmed("reschedule");
        ValidateBookableWindow(slot, nowUtc);

        StartUtc = slot.StartUtc;
        EndUtc = slot.EndUtc;
    }

    public void Rename(string title)
    {
        EnsureConfirmed("rename");
        ValidateTitle(title);

        Title = title.Trim();
    }

    public void Cancel(DateTimeOffset nowUtc)
    {
        EnsureConfirmed("cancel");

        Status = BookingStatus.Cancelled;
        CancelledUtc = nowUtc.ToUniversalTime();
    }

    /// <summary>
    /// True when both bookings are confirmed, target the same room, and share an instant.
    /// Cancelled bookings never conflict.
    /// </summary>
    public bool ConflictsWith(Booking other)
    {
        ArgumentNullException.ThrowIfNull(other);

        if (other.Id == Id || RoomId != other.RoomId)
        {
            return false;
        }

        return IsConfirmed && other.IsConfirmed && Slot.Overlaps(other.Slot);
    }

    public bool IsOwnedBy(string userId) =>
        !string.IsNullOrWhiteSpace(userId)
        && string.Equals(UserId, userId.Trim(), StringComparison.Ordinal);

    private void EnsureConfirmed(string operation)
    {
        if (Status != BookingStatus.Confirmed)
        {
            throw new BookingStateException(
                $"Cannot {operation} a booking that is already {Status.ToString().ToLowerInvariant()}.");
        }
    }

    private static void ValidateTitle(string title)
    {
        if (string.IsNullOrWhiteSpace(title))
        {
            throw new DomainValidationException("A booking must have a title.");
        }

        if (title.Trim().Length > 200)
        {
            throw new DomainValidationException("A booking title may not exceed 200 characters.");
        }
    }

    private static void ValidateBookableWindow(TimeSlot slot, DateTimeOffset nowUtc)
    {
        var now = nowUtc.ToUniversalTime();

        if (slot.StartUtc < now - BookingPolicy.StartTimeTolerance)
        {
            throw new InvalidBookingWindowException("A booking may not start in the past.");
        }

        if (slot.StartUtc > now + BookingPolicy.MaximumLeadTime)
        {
            throw new InvalidBookingWindowException(
                $"A booking may not be made more than {BookingPolicy.MaximumLeadTime.TotalDays:0} days ahead.");
        }
    }
}
