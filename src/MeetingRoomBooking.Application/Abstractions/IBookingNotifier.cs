using MeetingRoomBooking.Application.Bookings.Dtos;

namespace MeetingRoomBooking.Application.Abstractions;

/// <summary>
/// Publishes booking changes to connected clients.
/// </summary>
/// <remarks>
/// Implemented over SignalR in the Infrastructure layer. Application code depends on this interface
/// rather than <c>IHubContext</c> so use cases stay transport-agnostic.
/// <para>
/// <strong>Always publish after the transaction commits.</strong> Notifying from inside the room
/// scope means a client can be told about a booking that is then rolled back.
/// </para>
/// </remarks>
public interface IBookingNotifier
{
    Task BookingCreatedAsync(BookingDto booking, CancellationToken cancellationToken = default);

    Task BookingUpdatedAsync(BookingDto booking, CancellationToken cancellationToken = default);

    Task BookingCancelledAsync(Guid bookingId, Guid roomId, CancellationToken cancellationToken = default);
}
