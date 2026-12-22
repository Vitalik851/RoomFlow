using MeetingRoomBooking.Domain.Common;
using MeetingRoomBooking.Domain.Enums;
using MeetingRoomBooking.Domain.Exceptions;

namespace MeetingRoomBooking.Domain.Entities;

/// <summary>
/// A bookable coworking resource: either a meeting room or an individual desk.
/// </summary>
/// <remarks>
/// The room row doubles as the serialization point for booking writes: the create and reschedule
/// paths take a row-level update lock on it (<c>FOR UPDATE</c>) before checking for overlaps,
/// so concurrent requests for the same space queue while requests for different spaces run in
/// parallel. See <c>IBookingRepository</c> in the Application layer.
/// </remarks>
public class Room : BaseEntity
{
    private readonly List<Booking> _bookings = new();

    // EF Core materialisation.
    private Room()
    {
        Name = null!;
    }

    private Room(
        string name,
        int capacity,
        string? location,
        SpaceType type,
        string? zone,
        int? mapX,
        int? mapY)
    {
        Name = name;
        Capacity = capacity;
        Location = location;
        Type = type;
        Zone = zone;
        MapX = mapX;
        MapY = mapY;
        IsActive = true;
    }

    public string Name { get; private set; }

    public string? Location { get; private set; }

    public int Capacity { get; private set; }

    public SpaceType Type { get; private set; }

    public string? Zone { get; private set; }

    /// <summary>Horizontal position on the coworking floor map (0–1000).</summary>
    public int? MapX { get; private set; }

    /// <summary>Vertical position on the coworking floor map (0–600).</summary>
    public int? MapY { get; private set; }

    /// <summary>
    /// Deactivated spaces keep their history but accept no new bookings.
    /// </summary>
    public bool IsActive { get; private set; }

    /// <summary>Concurrency token, mapped to PostgreSQL's <c>xmin</c> system column.</summary>
    public uint RowVersion { get; private set; }

    public IReadOnlyCollection<Booking> Bookings => _bookings.AsReadOnly();

    public static Room Create(
        string name,
        int capacity,
        string? location = null,
        SpaceType type = SpaceType.MeetingRoom,
        string? zone = null,
        int? mapX = null,
        int? mapY = null)
    {
        ValidateName(name);
        ValidateCapacity(capacity);

        return new Room(
            name.Trim(),
            type == SpaceType.Desk ? 1 : capacity,
            NormaliseOptional(location),
            type,
            NormaliseOptional(zone),
            mapX,
            mapY);
    }

    public void Update(
        string name,
        int capacity,
        string? location,
        SpaceType type = SpaceType.MeetingRoom,
        string? zone = null,
        int? mapX = null,
        int? mapY = null)
    {
        ValidateName(name);
        ValidateCapacity(capacity);

        Name = name.Trim();
        Capacity = type == SpaceType.Desk ? 1 : capacity;
        Location = NormaliseOptional(location);
        Type = type;
        Zone = NormaliseOptional(zone);
        MapX = mapX;
        MapY = mapY;
    }

    public void SetMapCoordinates(string? zone, int mapX, int mapY)
    {
        Zone = NormaliseOptional(zone);
        MapX = mapX;
        MapY = mapY;
    }

    public void Deactivate() => IsActive = false;

    public void Reactivate() => IsActive = true;

    /// <summary>
    /// Guards that the room can accept a new booking at all, independently of slot availability.
    /// </summary>
    /// <exception cref="BookingStateException">The room is deactivated.</exception>
    public void EnsureBookable()
    {
        if (!IsActive)
        {
            throw new BookingStateException($"Room '{Name}' is not currently available for booking.");
        }
    }

    private static void ValidateName(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new DomainValidationException("A room must have a name.");
        }

        if (name.Trim().Length > 200)
        {
            throw new DomainValidationException("A room name may not exceed 200 characters.");
        }
    }

    private static void ValidateCapacity(int capacity)
    {
        if (capacity <= 0)
        {
            throw new DomainValidationException("Room capacity must be greater than zero.");
        }
    }

    private static string? NormaliseOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
