using MeetingRoomBooking.Application.Abstractions;
using MeetingRoomBooking.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.Infrastructure.Persistence.Repositories;

/// <inheritdoc />
public sealed class RoomRepository : IRoomRepository
{
    private readonly ApplicationDbContext _db;

    public RoomRepository(ApplicationDbContext db) => _db = db;

    /// <inheritdoc />
    public Task<Room?> GetByIdAsync(Guid roomId, CancellationToken cancellationToken = default) =>
        _db.Rooms.FirstOrDefaultAsync(r => r.Id == roomId, cancellationToken);

    /// <inheritdoc />
    public async Task<IReadOnlyList<Room>> GetAllAsync(
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        var query = _db.Rooms.AsNoTracking();

        if (!includeInactive)
        {
            query = query.Where(r => r.IsActive);
        }

        return await query
            .OrderBy(r => r.Name)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
    }

    /// <inheritdoc />
    public Task<bool> ExistsAsync(Guid roomId, CancellationToken cancellationToken = default) =>
        _db.Rooms.AsNoTracking().AnyAsync(r => r.Id == roomId, cancellationToken);

    /// <inheritdoc />
    public Task<bool> NameIsTakenAsync(
        string name,
        Guid? excludeRoomId = null,
        CancellationToken cancellationToken = default)
    {
        var normalised = name.Trim();

        var query = _db.Rooms.AsNoTracking().Where(r => r.Name == normalised);

        if (excludeRoomId is { } excludedId)
        {
            query = query.Where(r => r.Id != excludedId);
        }

        return query.AnyAsync(cancellationToken);
    }

    /// <inheritdoc />
    public void Add(Room room) => _db.Rooms.Add(room);
}
