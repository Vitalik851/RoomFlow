namespace MeetingRoomBooking.Application.Abstractions;

/// <summary>
/// Supplies the current instant, so time-dependent rules ("a booking may not start in the past")
/// can be exercised deterministically in tests.
/// </summary>
public interface IDateTimeProvider
{
    DateTimeOffset UtcNow { get; }
}
