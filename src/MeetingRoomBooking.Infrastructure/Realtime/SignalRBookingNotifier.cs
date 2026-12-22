using MeetingRoomBooking.Application.Abstractions;
using MeetingRoomBooking.Application.Bookings.Dtos;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;

namespace MeetingRoomBooking.Infrastructure.Realtime;

/// <inheritdoc />
/// <remarks>
/// <para>
/// Broadcast failures are logged and swallowed. A booking that is committed but whose notification
/// did not go out is a stale UI — recoverable by a refresh. Rethrowing would turn it into a failed
/// request for a booking that actually succeeded, which is worse.
/// </para>
/// <para>
/// Events carry <see cref="RoomSlotDto"/> with the title masked, never the full
/// <see cref="BookingDto"/>. A room group contains everyone currently viewing that room, so anything
/// sent to it is effectively public to the building; the grid only needs to know that an interval is
/// taken and by whom.
/// </para>
/// </remarks>
public sealed class SignalRBookingNotifier : IBookingNotifier
{
    private readonly IHubContext<BookingHub> _hub;
    private readonly ILogger<SignalRBookingNotifier> _logger;

    public SignalRBookingNotifier(IHubContext<BookingHub> hub, ILogger<SignalRBookingNotifier> logger)
    {
        _hub = hub;
        _logger = logger;
    }

    public Task BookingCreatedAsync(BookingDto booking, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(booking);

        return SendAsync(
            booking.RoomId,
            "BookingCreated",
            RoomSlotDto.FromBooking(booking, revealTitle: false),
            cancellationToken);
    }

    public Task BookingUpdatedAsync(BookingDto booking, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(booking);

        return SendAsync(
            booking.RoomId,
            "BookingUpdated",
            RoomSlotDto.FromBooking(booking, revealTitle: false),
            cancellationToken);
    }

    public Task BookingCancelledAsync(
        Guid bookingId,
        Guid roomId,
        CancellationToken cancellationToken = default) =>
        SendAsync(roomId, "BookingCancelled", new { BookingId = bookingId, RoomId = roomId }, cancellationToken);

    private async Task SendAsync(
        Guid roomId,
        string eventName,
        object payload,
        CancellationToken cancellationToken)
    {
        try
        {
            await _hub.Clients
                .Group(BookingHub.RoomGroup(roomId))
                .SendAsync(eventName, payload, cancellationToken)
                .ConfigureAwait(false);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(
                ex,
                "Failed to broadcast {EventName} for room {RoomId}; the booking itself was committed.",
                eventName,
                roomId);
        }
    }
}
