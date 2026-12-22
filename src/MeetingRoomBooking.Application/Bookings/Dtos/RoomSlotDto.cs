namespace MeetingRoomBooking.Application.Bookings.Dtos;

/// <summary>
/// A single occupied slot in a room's availability grid.
/// </summary>
/// <remarks>
/// Deliberately narrower than <see cref="BookingDto"/>. The grid is shared by everyone looking at a
/// room, so it must not carry one user's meeting title to another user. <see cref="Title"/> is
/// populated only when the caller owns the booking or is an administrator, and is always
/// <c>null</c> on the SignalR broadcast, which goes to the whole room group.
/// </remarks>
public sealed record RoomSlotDto(
    Guid BookingId,
    Guid RoomId,
    string UserId,
    DateTimeOffset StartUtc,
    DateTimeOffset EndUtc,
    string? Title)
{
    /// <summary>Projects a booking, masking the title unless <paramref name="revealTitle"/>.</summary>
    public static RoomSlotDto FromBooking(BookingDto booking, bool revealTitle)
    {
        ArgumentNullException.ThrowIfNull(booking);

        return new RoomSlotDto(
            booking.Id,
            booking.RoomId,
            booking.UserId,
            booking.StartUtc,
            booking.EndUtc,
            revealTitle ? booking.Title : null);
    }
}
