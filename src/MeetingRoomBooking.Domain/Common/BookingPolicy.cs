namespace MeetingRoomBooking.Domain.Common;

/// <summary>
/// Business rules governing when and for how long a room may be booked.
/// </summary>
public static class BookingPolicy
{
    /// <summary>Shortest bookable period.</summary>
    public static readonly TimeSpan MinimumDuration = TimeSpan.FromMinutes(15);

    /// <summary>Longest bookable period for a single booking.</summary>
    public static readonly TimeSpan MaximumDuration = TimeSpan.FromHours(8);

    /// <summary>How far ahead a booking may be made.</summary>
    public static readonly TimeSpan MaximumLeadTime = TimeSpan.FromDays(365);

    /// <summary>
    /// Grace period allowed when validating that a booking does not start in the past, absorbing
    /// clock skew between the client, the API and the database.
    /// </summary>
    public static readonly TimeSpan StartTimeTolerance = TimeSpan.FromMinutes(1);
}
