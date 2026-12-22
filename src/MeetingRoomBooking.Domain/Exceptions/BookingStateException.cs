namespace MeetingRoomBooking.Domain.Exceptions;

/// <summary>
/// The operation is not legal for the booking's current lifecycle state — for example cancelling or
/// rescheduling a booking that is already cancelled. Surfaces as <c>409 Conflict</c>.
/// </summary>
public sealed class BookingStateException : DomainException
{
    public BookingStateException(string message)
        : base(message)
    {
    }
}
