using MeetingRoomBooking.Domain.Enums;

namespace MeetingRoomBooking.Application.Rooms.Commands;

/// <summary>Request to add a bookable room or desk. Administrators only.</summary>
public sealed record CreateRoomCommand(
    string Name,
    int Capacity,
    string? Location = null,
    SpaceType Type = SpaceType.MeetingRoom,
    string? Zone = null,
    int? MapX = null,
    int? MapY = null);

/// <summary>Request to change a room or desk's details. Administrators only.</summary>
public sealed record UpdateRoomCommand(
    Guid RoomId,
    string Name,
    int Capacity,
    string? Location = null,
    SpaceType Type = SpaceType.MeetingRoom,
    string? Zone = null,
    int? MapX = null,
    int? MapY = null);
