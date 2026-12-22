using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace MeetingRoomBooking.Infrastructure.Persistence;

/// <summary>
/// Builds a context for <c>dotnet ef</c> at design time.
/// </summary>
/// <remarks>
/// Without this, the tooling would have to boot the WebAPI host and therefore need a real
/// connection string just to scaffold a migration. Generating migrations touches no database, so the
/// connection string here only has to be well-formed; override it with the
/// <c>MRB_DESIGNTIME_CONNECTION</c> environment variable when running <c>database update</c>
/// against something other than the default local PostgreSQL instance.
/// </remarks>
public sealed class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<ApplicationDbContext>
{
    private const string DefaultConnection =
        "Host=localhost;Port=5432;Database=meetingrooms;Username=mrb;Password=mrb_password";

    public ApplicationDbContext CreateDbContext(string[] args)
    {
        var connectionString =
            Environment.GetEnvironmentVariable("MRB_DESIGNTIME_CONNECTION") ?? DefaultConnection;

        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseNpgsql(connectionString)
            .Options;

        return new ApplicationDbContext(options);
    }
}
