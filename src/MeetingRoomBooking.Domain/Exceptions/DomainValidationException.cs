namespace MeetingRoomBooking.Domain.Exceptions;

/// <summary>
/// An entity was asked to enter an invalid state — a blank room name, a non-positive capacity, and
/// similar. Surfaces as <c>400 Bad Request</c>.
/// </summary>
public sealed class DomainValidationException : DomainException
{
    public DomainValidationException(string message)
        : base(message)
    {
    }
}
