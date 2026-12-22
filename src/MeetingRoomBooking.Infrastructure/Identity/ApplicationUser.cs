using Microsoft.AspNetCore.Identity;

namespace MeetingRoomBooking.Infrastructure.Identity;

/// <summary>
/// Application user backed by ASP.NET Core Identity.
/// </summary>
/// <remarks>
/// Deliberately an Infrastructure type. The Domain refers to the owner of a booking by its string
/// id only, so it never takes a dependency on Identity. Role names live in the Application layer as
/// <see cref="Application.Identity.ApplicationRoles"/>.
/// </remarks>
public class ApplicationUser : IdentityUser
{
    public int UserNumber { get; set; }

    public string? FirstName { get; set; }

    public string? LastName { get; set; }

    public string? DisplayName { get; set; }
}
