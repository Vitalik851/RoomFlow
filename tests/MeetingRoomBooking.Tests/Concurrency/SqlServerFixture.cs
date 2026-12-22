using MeetingRoomBooking.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace MeetingRoomBooking.Tests.Concurrency;

/// <summary>
/// Creates a throwaway PostgreSQL database for the concurrency suite and drops it afterwards.
/// </summary>
/// <remarks>
/// These tests need a real PostgreSQL instance: <c>FOR UPDATE</c> row locking does not exist in
/// the EF Core in-memory or SQLite providers, so running them there would produce green tests that
/// prove nothing.
/// <para>
/// Set <c>MRB_TEST_CONNECTION</c> to point at another instance (for example, PostgreSQL in Docker).
/// When no server can be reached, <see cref="IsAvailable"/> is false and the tests skip rather than
/// fail, so <c>dotnet test</c> still works on a machine without PostgreSQL.
/// </para>
/// </remarks>
public sealed class SqlServerFixture : IAsyncLifetime
{
    private const string DefaultAdmin =
        "Host=localhost;Port=5432;Database=postgres;Username=mrb;Password=mrb_password";

    private readonly string _databaseName = $"mrb_tests_{Guid.NewGuid():N}";

    public string ConnectionString { get; private set; } = string.Empty;

    public bool IsAvailable { get; private set; }

    public string? SkipReason { get; private set; }

    public async Task InitializeAsync()
    {
        var admin = Environment.GetEnvironmentVariable("MRB_TEST_CONNECTION") ?? DefaultAdmin;

        var builder = new NpgsqlConnectionStringBuilder(admin);
        if (string.IsNullOrWhiteSpace(builder.Database))
        {
            builder.Database = "postgres";
        }

        try
        {
            await using (var connection = new NpgsqlConnection(builder.ConnectionString))
            {
                await connection.OpenAsync();

                await using var create = connection.CreateCommand();
                create.CommandText = $"CREATE DATABASE \"{_databaseName}\"";
                await create.ExecuteNonQueryAsync();
            }

            builder.Database = _databaseName;
            ConnectionString = builder.ConnectionString;

            await using var db = CreateContext();
            await db.Database.MigrateAsync();

            IsAvailable = true;
        }
        catch (Exception ex)
        {
            SkipReason = $"PostgreSQL is not reachable ({ex.GetType().Name}: {ex.Message}).";
            IsAvailable = false;
        }
    }

    public ApplicationDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseNpgsql(ConnectionString)
            .Options;

        return new ApplicationDbContext(options);
    }

    public async Task DisposeAsync()
    {
        if (!IsAvailable)
        {
            return;
        }

        var admin = Environment.GetEnvironmentVariable("MRB_TEST_CONNECTION") ?? DefaultAdmin;
        var builder = new NpgsqlConnectionStringBuilder(admin);
        if (string.IsNullOrWhiteSpace(builder.Database))
        {
            builder.Database = "postgres";
        }

        await using var connection = new NpgsqlConnection(builder.ConnectionString);
        await connection.OpenAsync();

        await using var drop = connection.CreateCommand();
        // Open connections from the parallel tasks would otherwise block the drop.
        drop.CommandText = $"DROP DATABASE IF EXISTS \"{_databaseName}\" WITH (FORCE);";
        await drop.ExecuteNonQueryAsync();
    }
}
