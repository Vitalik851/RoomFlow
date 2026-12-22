using MeetingRoomBooking.Domain.Entities;

namespace MeetingRoomBooking.Application.Abstractions;

/// <summary>
/// Persistence port for <see cref="Room"/>.
/// </summary>
public interface IRoomRepository
{
    Task<Room?> GetByIdAsync(Guid roomId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Room>> GetAllAsync(
        bool includeInactive = false,
        CancellationToken cancellationToken = default);

    Task<bool> ExistsAsync(Guid roomId, CancellationToken cancellationToken = default);

    /// <summary>True when another room already uses this name (case-insensitive).</summary>
    Task<bool> NameIsTakenAsync(
        string name,
        Guid? excludeRoomId = null,
        CancellationToken cancellationToken = default);

    void Add(Room room);
}
