namespace MeetingRoomBooking.Application.Identity;

/// <summary>
/// The two roles the system recognises.
/// </summary>
/// <remarks>
/// Declared in the Application layer because role names are a contract shared by three places that
/// must agree: the identity store that assigns them, the token that carries them, and the
/// authorization attributes that check them. A literal in any one of those is a silent
/// authorization bug waiting to happen.
/// </remarks>
public static class ApplicationRoles
{
    /// <summary>Full access: manage rooms, see and modify every booking.</summary>
    public const string Admin = "Admin";

    /// <summary>Ordinary user: book rooms and manage their own bookings.</summary>
    public const string User = "User";

    public static IReadOnlyList<string> All { get; } = new[] { Admin, User };
}
