using MeetingRoomBooking.Domain.Entities;
using MeetingRoomBooking.Domain.Enums;
using MeetingRoomBooking.Application.Identity;
using MeetingRoomBooking.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace MeetingRoomBooking.Infrastructure.Persistence;

/// <summary>
/// Brings a fresh database up to a usable state: schema, the two roles, an optional administrator
/// and optional example rooms.
/// </summary>
/// <remarks>
/// Every step is idempotent, so running it on each start is safe.
/// </remarks>
public sealed class DatabaseInitializer
{
    private readonly ApplicationDbContext _db;
    private readonly RoleManager<IdentityRole> _roles;
    private readonly UserManager<ApplicationUser> _users;
    private readonly SeedOptions _options;
    private readonly ILogger<DatabaseInitializer> _logger;

    public DatabaseInitializer(
        ApplicationDbContext db,
        RoleManager<IdentityRole> roles,
        UserManager<ApplicationUser> users,
        IOptions<SeedOptions> options,
        ILogger<DatabaseInitializer> logger)
    {
        _db = db;
        _roles = roles;
        _users = users;
        _options = options.Value;
        _logger = logger;
    }

    public async Task InitialiseAsync(CancellationToken cancellationToken = default)
    {
        if (_options.ApplyMigrations)
        {
            _logger.LogInformation("Applying pending migrations.");
            await _db.Database.MigrateAsync(cancellationToken).ConfigureAwait(false);
        }

        await EnsureRolesAsync().ConfigureAwait(false);
        await EnsureAdministratorAsync().ConfigureAwait(false);
        await EnsureSampleRoomsAsync(cancellationToken).ConfigureAwait(false);
    }

    private async Task EnsureRolesAsync()
    {
        foreach (var role in ApplicationRoles.All)
        {
            if (!await _roles.RoleExistsAsync(role).ConfigureAwait(false))
            {
                await _roles.CreateAsync(new IdentityRole(role)).ConfigureAwait(false);
                _logger.LogInformation("Created role {Role}.", role);
            }
        }
    }

    private async Task EnsureAdministratorAsync()
    {
        if (string.IsNullOrWhiteSpace(_options.AdminEmail) || string.IsNullOrWhiteSpace(_options.AdminPassword))
        {
            _logger.LogInformation(
                "No administrator seeded. Set {Section}:AdminEmail and {Section}:AdminPassword "
                + "(user-secrets locally) to create one at start-up.",
                SeedOptions.SectionName,
                SeedOptions.SectionName);

            return;
        }

        var email = _options.AdminEmail.Trim();
        var existing = await _users.FindByEmailAsync(email).ConfigureAwait(false);

        if (existing is not null)
        {
            // The account may predate the role, or have been created through self-registration.
            if (!await _users.IsInRoleAsync(existing, ApplicationRoles.Admin).ConfigureAwait(false))
            {
                await _users.AddToRoleAsync(existing, ApplicationRoles.Admin).ConfigureAwait(false);
                _logger.LogInformation("Granted {Role} to the existing seed account.", ApplicationRoles.Admin);
            }

            return;
        }

        var admin = new ApplicationUser
        {
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FirstName = "System",
            LastName = "Administrator",
            DisplayName = "System Administrator",
        };

        var created = await _users.CreateAsync(admin, _options.AdminPassword).ConfigureAwait(false);

        if (!created.Succeeded)
        {
            // Do not fail start-up over seeding: the API is still usable, and the reasons (usually a
            // password that does not meet policy) are actionable from the log.
            _logger.LogWarning(
                "Could not seed the administrator account: {Errors}",
                string.Join("; ", created.Errors.Select(e => e.Description)));

            return;
        }

        await _users.AddToRolesAsync(admin, new[] { ApplicationRoles.Admin, ApplicationRoles.User })
            .ConfigureAwait(false);

        _logger.LogInformation("Seeded administrator account {Email}.", email);
    }

    private async Task EnsureSampleRoomsAsync(CancellationToken cancellationToken)
    {
        if (!_options.SampleRooms)
        {
            return;
        }

        if (!await _db.Rooms.AnyAsync(cancellationToken).ConfigureAwait(false))
        {
            _db.Rooms.AddRange(
                Room.Create("Aurora", 12, "Поверх 1", SpaceType.MeetingRoom, "Переговорні", 170, 150),
                Room.Create("Borealis", 6, "Поверх 1", SpaceType.MeetingRoom, "Переговорні", 445, 150),
                Room.Create("Cascade", 20, "Поверх 1", SpaceType.MeetingRoom, "Переговорні", 755, 150));

            await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
            _logger.LogInformation("Seeded example rooms.");
        }
        else
        {
            // Backfill floor map coordinates for existing seeded rooms if missing.
            var existingRooms = await _db.Rooms
                .Where(r => r.Type == SpaceType.MeetingRoom && r.MapX == null)
                .ToListAsync(cancellationToken)
                .ConfigureAwait(false);

            if (existingRooms.Count > 0)
            {
                foreach (var room in existingRooms)
                {
                    switch (room.Name)
                    {
                        case "Aurora":
                            room.SetMapCoordinates("Переговорні", 170, 150);
                            break;
                        case "Borealis":
                            room.SetMapCoordinates("Переговорні", 445, 150);
                            break;
                        case "Cascade":
                            room.SetMapCoordinates("Переговорні", 755, 150);
                            break;
                    }
                }

                await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
            }
        }

        if (!await _db.Rooms.AnyAsync(r => r.Type == SpaceType.Desk, cancellationToken).ConfigureAwait(false))
        {
            _db.Rooms.AddRange(
                Room.Create("Місце A-01", 1, "Біля вікна · Монітор 27\"", SpaceType.Desk, "Тиха зона", 115, 365),
                Room.Create("Місце A-02", 1, "Монітор 27\" · USB-C", SpaceType.Desk, "Тиха зона", 240, 365),
                Room.Create("Місце A-03", 1, "Біля вікна · Тиша", SpaceType.Desk, "Тиха зона", 115, 480),
                Room.Create("Місце A-04", 1, "Акустична перегородка", SpaceType.Desk, "Тиха зона", 240, 480),
                Room.Create("Місце B-01", 1, "Стіл із регулюванням", SpaceType.Desk, "Open Space", 610, 365),
                Room.Create("Місце B-02", 1, "Монітор 27\" · Розетка", SpaceType.Desk, "Open Space", 735, 365),
                Room.Create("Місце B-03", 1, "Біля кава-зони", SpaceType.Desk, "Open Space", 610, 480),
                Room.Create("Місце B-04", 1, "Біля панорамного вікна", SpaceType.Desk, "Open Space", 735, 480));

            await _db.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
            _logger.LogInformation("Seeded example coworking desks.");
        }
    }
}
