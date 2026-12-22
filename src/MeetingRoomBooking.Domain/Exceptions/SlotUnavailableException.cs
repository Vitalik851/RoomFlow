using MeetingRoomBooking.Domain.Common;

namespace MeetingRoomBooking.Domain.Exceptions;

/// <summary>
/// The requested slot overlaps an existing confirmed booking for the same room.
/// Surfaces as <c>409 Conflict</c>.
/// </summary>
/// <remarks>
/// This is the expected outcome for the loser of a race, not an error condition. It is thrown from
/// inside the serializable transaction that holds the room lock, after the overlap re-check.
/// </remarks>
public sealed class SlotUnavailableException : DomainException
{
    public SlotUnavailableException(Guid roomId, TimeSlot requested)
        : base($"Room {roomId} is already booked during {requested}.")
    {
        RoomId = roomId;
        RequestedSlot = requested;
    }

    public Guid RoomId { get; }

    public TimeSlot RequestedSlot { get; }
}
