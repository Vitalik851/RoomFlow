using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace MeetingRoomBooking.Infrastructure.Realtime;

/// <summary>
/// Hub clients connect to for live booking updates. Mapped by the WebAPI at <c>/hubs/bookings</c>.
/// </summary>
/// <remarks>
/// The hub lives in Infrastructure so that <see cref="SignalRBookingNotifier"/> can take an
/// <see cref="IHubContext{THub}"/> dependency without Infrastructure having to reference WebAPI,
/// which would invert the layering.
/// <para>
/// Clients subscribe per room rather than receiving every event, so a user watching one room is not
/// woken by traffic for the rest of the building.
/// </para>
/// </remarks>
[Authorize]
public sealed class BookingHub : Hub
{
    /// <summary>SignalR group name carrying events for a single room.</summary>
    public static string RoomGroup(Guid roomId) => $"room:{roomId}";

    public Task SubscribeToRoom(Guid roomId) =>
        Groups.AddToGroupAsync(Context.ConnectionId, RoomGroup(roomId));

    public Task UnsubscribeFromRoom(Guid roomId) =>
        Groups.RemoveFromGroupAsync(Context.ConnectionId, RoomGroup(roomId));
}
