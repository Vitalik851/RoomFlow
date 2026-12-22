using System.Security.Cryptography;
using System.Text;
using MeetingRoomBooking.Application;
using MeetingRoomBooking.Application.Abstractions;
using MeetingRoomBooking.Infrastructure;
using MeetingRoomBooking.Infrastructure.Identity;
using MeetingRoomBooking.Infrastructure.Persistence;
using MeetingRoomBooking.Infrastructure.Realtime;
using MeetingRoomBooking.WebAPI.Auth;
using MeetingRoomBooking.WebAPI.Errors;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

ApplyLocalDevelopmentDefaults(builder);

builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddHttpContextAccessor();

// RFC 7807 for everything, including the statuses the framework produces on its own.
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

// The HTTP-specific half of the identity story: who the caller is, as the use cases see them.
builder.Services.AddScoped<ICurrentUser, CurrentUser>();

var jwt = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        // Off, so the short claim names the token generator writes ("sub", "role") are the names the
        // API reads back. With mapping on they would silently become long ClaimTypes URIs and
        // [Authorize(Roles = ...)] would stop matching.
        options.MapInboundClaims = false;

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwt.Issuer,
            ValidateAudience = true,
            ValidAudience = jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.SigningKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30),
            NameClaimType = JwtClaimNames.Name,
            RoleClaimType = JwtClaimNames.Role,
        };

        options.Events = new JwtBearerEvents
        {
            // Browsers cannot set an Authorization header on a WebSocket handshake, so the SignalR
            // JS client puts the token in the query string instead. Accept it for hub paths only.
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];

                if (!string.IsNullOrEmpty(accessToken)
                    && context.HttpContext.Request.Path.StartsWithSegments("/hubs"))
                {
                    context.Token = accessToken;
                }

                return Task.CompletedTask;
            },
        };
    });

builder.Services.AddAuthorization();

var signalR = builder.Services.AddSignalR();
var azureSignalR = builder.Configuration["Azure:SignalR:ConnectionString"];

if (!string.IsNullOrWhiteSpace(azureSignalR))
{
    // Azure SignalR Service takes over connection management in production. Without it the app
    // self-hosts the hub, so a local run needs no Azure resources.
    signalR.AddAzureSignalR(azureSignalR);
}

var app = builder.Build();

app.UseExceptionHandler();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

// The UI is plain static files served by this same host, so there is no CORS story to get wrong.
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<BookingHub>("/hubs/bookings");
app.MapFallbackToFile("index.html");

await InitialiseDatabaseAsync(app);

app.Run();

/// <summary>
/// Fills in settings that a developer should not have to configure to run the app locally.
/// </summary>
/// <remarks>
/// Neither value is a secret: the connection string targets a local PostgreSQL instance, and the
/// signing key is generated fresh in memory on each start, which invalidates outstanding tokens on
/// restart. Outside Development both must be supplied properly, and start-up fails loudly if they
/// are not.
/// </remarks>
static void ApplyLocalDevelopmentDefaults(WebApplicationBuilder builder)
{
    const string localPostgres =
        "Host=localhost;Port=5432;Database=meetingrooms;Username=mrb;Password=mrb_password";

    var defaults = new Dictionary<string, string?>();

    if (string.IsNullOrWhiteSpace(builder.Configuration.GetConnectionString("Default")))
    {
        if (!builder.Environment.IsDevelopment())
        {
            throw new InvalidOperationException(
                "ConnectionStrings:Default must be configured outside Development. Set it as an "
                + "application setting or a Key Vault reference.");
        }

        defaults["ConnectionStrings:Default"] = localPostgres;
        defaults[$"{SeedOptions.SectionName}:{nameof(SeedOptions.ApplyMigrations)}"] = "true";
        defaults[$"{SeedOptions.SectionName}:{nameof(SeedOptions.SampleRooms)}"] = "true";
    }

    if (string.IsNullOrWhiteSpace(builder.Configuration[$"{JwtOptions.SectionName}:{nameof(JwtOptions.SigningKey)}"]))
    {
        if (!builder.Environment.IsDevelopment())
        {
            throw new InvalidOperationException(
                "Jwt:SigningKey must be configured outside Development. Never commit it — use an "
                + "application setting or a Key Vault reference.");
        }

        defaults[$"{JwtOptions.SectionName}:{nameof(JwtOptions.SigningKey)}"] =
            Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
    }

    if (defaults.Count > 0)
    {
        builder.Configuration.AddInMemoryCollection(defaults);
    }
}

/// <summary>Applies migrations and seeds roles, an optional administrator and example rooms.</summary>
static async Task InitialiseDatabaseAsync(WebApplication app)
{
    using var scope = app.Services.CreateScope();

    var initializer = scope.ServiceProvider.GetRequiredService<DatabaseInitializer>();

    try
    {
        await initializer.InitialiseAsync();
    }
    catch (Exception ex)
    {
        // Failing fast is right: without a reachable database every request would fail anyway, and
        // the message here says exactly what to fix.
        app.Logger.LogCritical(ex, "Database initialisation failed. Check ConnectionStrings:Default.");
        throw;
    }
}
