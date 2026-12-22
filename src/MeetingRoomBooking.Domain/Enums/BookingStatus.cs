namespace MeetingRoomBooking.Domain.Enums;

/// <summary>
/// Lifecycle state of a booking.
/// </summary>
/// <remarks>
/// Only <see cref="Confirmed"/> bookings occupy a slot. Every availability and overlap query must
/// filter on this, or cancelled bookings will block their old slot forever.
/// </remarks>
public enum BookingStatus
{
    Confirmed = 1,
    Cancelled = 2,
}
