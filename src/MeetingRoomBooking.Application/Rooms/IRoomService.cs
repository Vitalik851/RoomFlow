using MeetingRoomBooking.Application.Rooms.Commands;
using MeetingRoomBooking.Application.Rooms.Dtos;

namespace MeetingRoomBooking.Application.Rooms;

/// <summary>
/// Room use cases. Administrative restrictions are enforced here rather than only by controller
/// attributes, so they hold for every caller of the use case.
/// </summary>
public interface IRoomService
{
    /// <summary>
    /// Rooms the caller may see. Only an administrator may ask for deactivated rooms; for anyone
    /// else <paramref name="includeInactive"/> is ignored.
    /// </summary>
    Task<IReadOnlyList<RoomDto>> GetAllAsync(
        bool includeInactive = false,
        CancellationToken cancellationToken = default);

    Task<RoomDto> GetByIdAsync(Guid roomId, CancellationToken cancellationToken = default);

    Task<RoomDto> CreateAsync(CreateRoomCommand command, CancellationToken cancellationToken = default);

    Task<RoomDto> UpdateAsync(UpdateRoomCommand command, CancellationToken cancellationToken = default);

    /// <summary>Deactivates or reactivates a room. Existing bookings are left untouched.</summary>
    Task<RoomDto> SetActiveAsync(Guid roomId, bool isActive, CancellationToken cancellationToken = default);
}
