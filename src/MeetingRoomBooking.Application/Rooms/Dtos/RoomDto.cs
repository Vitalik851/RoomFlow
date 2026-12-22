using MeetingRoomBooking.Domain.Entities;
using MeetingRoomBooking.Domain.Enums;

namespace MeetingRoomBooking.Application.Rooms.Dtos;

/// <summary>Wire representation of a coworking space (meeting room or individual desk).</summary>
public sealed record RoomDto(
    Guid Id,
    string Name,
    string? Location,
    int Capacity,
    bool IsActive,
    SpaceType Type,
    string? Zone,
    int? MapX,
    int? MapY)
{
    public static RoomDto FromEntity(Room room)
    {
        ArgumentNullException.ThrowIfNull(room);

        return new RoomDto(
            room.Id,
            room.Name,
            room.Location,
            room.Capacity,
            room.IsActive,
            room.Type,
            room.Zone,
            room.MapX,
            room.MapY);
    }
}
