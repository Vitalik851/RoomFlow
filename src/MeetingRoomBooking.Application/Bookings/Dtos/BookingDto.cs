using MeetingRoomBooking.Domain.Entities;
using MeetingRoomBooking.Domain.Enums;

namespace MeetingRoomBooking.Application.Bookings.Dtos;

/// <summary>
/// Wire representation of a booking. All instants are UTC.
/// </summary>
public sealed record BookingDto(
    Guid Id,
    Guid RoomId,
    string? RoomName,
    string UserId,
    string Title,
    DateTimeOffset StartUtc,
    DateTimeOffset EndUtc,
    BookingStatus Status,
    DateTimeOffset CreatedUtc,
    DateTimeOffset? CancelledUtc)
{
    public static BookingDto FromEntity(Booking booking)
    {
        ArgumentNullException.ThrowIfNull(booking);

        return new BookingDto(
            booking.Id,
            booking.RoomId,
            booking.Room?.Name,
            booking.UserId,
            booking.Title,
            booking.StartUtc,
            booking.EndUtc,
            booking.Status,
            booking.CreatedUtc,
            booking.CancelledUtc);
    }
}
