namespace MeetingRoomBooking.Domain.Exceptions;

/// <summary>
/// Base type for violations of a domain invariant.
/// </summary>
/// <remarks>
/// These represent a caller asking for something the business rules forbid, not a defect. The API
/// layer translates them into RFC 7807 responses rather than letting them surface as 500s.
/// </remarks>
public abstract class DomainException : Exception
{
    protected DomainException(string message)
        : base(message)
    {
    }

    protected DomainException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
}
