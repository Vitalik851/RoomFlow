using MeetingRoomBooking.Application.Abstractions;
using MeetingRoomBooking.Application.Common;
using MeetingRoomBooking.Application.Rooms.Commands;
using MeetingRoomBooking.Application.Rooms.Dtos;
using MeetingRoomBooking.Domain.Entities;
using MeetingRoomBooking.Domain.Exceptions;

namespace MeetingRoomBooking.Application.Rooms;

/// <inheritdoc />
public sealed class RoomService : IRoomService
{
    private readonly IRoomRepository _rooms;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ICurrentUser _currentUser;

    public RoomService(IRoomRepository rooms, IUnitOfWork unitOfWork, ICurrentUser currentUser)
    {
        _rooms = rooms;
        _unitOfWork = unitOfWork;
        _currentUser = currentUser;
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<RoomDto>> GetAllAsync(
        bool includeInactive = false,
        CancellationToken cancellationToken = default)
    {
        RequireAuthenticatedUser();

        // A regular user has no use for rooms they cannot book, and listing them would leak the
        // estate's shape without adding anything to the grid.
        var rooms = await _rooms
            .GetAllAsync(includeInactive && _currentUser.IsAdmin, cancellationToken)
            .ConfigureAwait(false);

        return rooms.Select(RoomDto.FromEntity).ToList();
    }

    /// <inheritdoc />
    public async Task<RoomDto> GetByIdAsync(Guid roomId, CancellationToken cancellationToken = default)
    {
        RequireAuthenticatedUser();

        var room = await _rooms.GetByIdAsync(roomId, cancellationToken).ConfigureAwait(false)
                   ?? throw new NotFoundException(nameof(Room), roomId);

        return RoomDto.FromEntity(room);
    }

    /// <inheritdoc />
    public async Task<RoomDto> CreateAsync(
        CreateRoomCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        RequireAdministrator();

        await EnsureNameIsFreeAsync(command.Name, null, cancellationToken).ConfigureAwait(false);

        var room = Room.Create(
            command.Name,
            command.Capacity,
            command.Location,
            command.Type,
            command.Zone,
            command.MapX,
            command.MapY);

        _rooms.Add(room);
        await _unitOfWork.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return RoomDto.FromEntity(room);
    }

    /// <inheritdoc />
    public async Task<RoomDto> UpdateAsync(
        UpdateRoomCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        RequireAdministrator();

        var room = await _rooms.GetByIdAsync(command.RoomId, cancellationToken).ConfigureAwait(false)
                   ?? throw new NotFoundException(nameof(Room), command.RoomId);

        await EnsureNameIsFreeAsync(command.Name, room.Id, cancellationToken).ConfigureAwait(false);

        room.Update(
            command.Name,
            command.Capacity,
            command.Location,
            command.Type,
            command.Zone,
            command.MapX,
            command.MapY);
        await _unitOfWork.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return RoomDto.FromEntity(room);
    }

    /// <inheritdoc />
    public async Task<RoomDto> SetActiveAsync(
        Guid roomId,
        bool isActive,
        CancellationToken cancellationToken = default)
    {
        RequireAdministrator();

        var room = await _rooms.GetByIdAsync(roomId, cancellationToken).ConfigureAwait(false)
                   ?? throw new NotFoundException(nameof(Room), roomId);

        if (isActive)
        {
            room.Reactivate();
        }
        else
        {
            room.Deactivate();
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken).ConfigureAwait(false);

        return RoomDto.FromEntity(room);
    }

    /// <remarks>
    /// A best-effort check for a friendlier error than the unique index violation. The index on
    /// <c>Rooms.Name</c> remains the authority if two administrators race.
    /// </remarks>
    private async Task EnsureNameIsFreeAsync(
        string name,
        Guid? excludeRoomId,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return; // Room.Create/Update produces the proper domain message.
        }

        if (await _rooms.NameIsTakenAsync(name, excludeRoomId, cancellationToken).ConfigureAwait(false))
        {
            throw new DomainValidationException($"A room named '{name.Trim()}' already exists.");
        }
    }

    private void RequireAuthenticatedUser()
    {
        if (!_currentUser.IsAuthenticated || string.IsNullOrWhiteSpace(_currentUser.UserId))
        {
            throw new UnauthenticatedException();
        }
    }

    private void RequireAdministrator()
    {
        RequireAuthenticatedUser();

        if (!_currentUser.IsAdmin)
        {
            throw new ForbiddenAccessException("Only an administrator may manage rooms.");
        }
    }
}
