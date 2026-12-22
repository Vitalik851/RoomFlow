namespace MeetingRoomBooking.Infrastructure.Persistence;

/// <summary>
/// Start-up database preparation, bound from the <c>Seed</c> configuration section.
/// </summary>
/// <remarks>
/// <see cref="AdminPassword"/> is a secret: set it with <c>dotnet user-secrets</c> or an application
/// setting, never in <c>appsettings*.json</c>. When it is absent no administrator is created and the
/// application logs how to create one.
/// </remarks>
public sealed class SeedOptions
{
    public const string SectionName = "Seed";

    /// <summary>
    /// Apply pending migrations at start-up. Convenient for local runs and demos; for a real
    /// deployment prefer running <c>dotnet ef database update</c> from the release pipeline, so that
    /// schema changes are not raced by several starting instances.
    /// </summary>
    public bool ApplyMigrations { get; set; }

    /// <summary>Email of the administrator account to create if it does not exist.</summary>
    public string? AdminEmail { get; set; }

    /// <summary>Password for <see cref="AdminEmail"/>. Secret — supply out of band.</summary>
    public string? AdminPassword { get; set; }

    /// <summary>Insert a handful of example rooms when the room table is empty.</summary>
    public bool SampleRooms { get; set; }
}
