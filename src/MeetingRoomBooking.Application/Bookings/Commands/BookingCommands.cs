namespace MeetingRoomBooking.Application.Bookings.Commands;

/// <summary>Request to reserve a room. Instants are interpreted as UTC.</summary>
public sealed record CreateBookingCommand(
    Guid RoomId,
    string Title,
    DateTimeOffset StartUtc,
    DateTimeOffset EndUtc)
{
    /// <summary>
    /// Admin-only: book on behalf of another user. When <c>null</c> the booking is owned by the
    /// caller.
    /// </summary>
    public string? OnBehalfOfUserId { get; init; }
}

/// <summary>Request to move an existing booking to a new window and/or retitle it.</summary>
public sealed record RescheduleBookingCommand(
    Guid BookingId,
    DateTimeOffset StartUtc,
    DateTimeOffset EndUtc)
{
    public string? Title { get; init; }
}

/// <summary>Request to cancel a booking.</summary>
public sealed record CancelBookingCommand(Guid BookingId);
