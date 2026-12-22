namespace MeetingRoomBooking.Domain.Exceptions;

/// <summary>
/// The requested time window is not a valid booking period — inverted, too short, too long, in the
/// past, or too far ahead. Surfaces as <c>400 Bad Request</c>.
/// </summary>
public sealed class InvalidBookingWindowException : DomainException
{
    public InvalidBookingWindowException(string message)
        : base(message)
    {
    }
}
