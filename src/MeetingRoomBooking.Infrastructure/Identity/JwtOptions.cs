using System.ComponentModel.DataAnnotations;

namespace MeetingRoomBooking.Infrastructure.Identity;

/// <summary>
/// Bearer token settings, bound from the <c>Jwt</c> configuration section.
/// </summary>
/// <remarks>
/// <see cref="SigningKey"/> is a secret and must never appear in <c>appsettings*.json</c>. Supply it
/// with <c>dotnet user-secrets</c> locally and as an application setting or Key Vault reference in
/// Azure. Everything else is safe to commit.
/// </remarks>
public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    /// <summary>Minimum key length accepted for HMAC-SHA256, in bytes.</summary>
    public const int MinimumSigningKeyBytes = 32;

    [Required]
    public string Issuer { get; set; } = "MeetingRoomBooking";

    [Required]
    public string Audience { get; set; } = "MeetingRoomBooking";

    [Required]
    public string SigningKey { get; set; } = string.Empty;

    [Range(1, 24 * 60)]
    public int TokenLifetimeMinutes { get; set; } = 60;
}

/// <summary>
/// Claim types used in issued tokens.
/// </summary>
/// <remarks>
/// Short JWT-native names rather than the long <c>ClaimTypes.*</c> URIs. Inbound claim mapping is
/// switched off in the API host, so what is written here is exactly what the API reads back —
/// notably <see cref="Role"/>, which <c>[Authorize(Roles = ...)]</c> is configured to use.
/// </remarks>
public static class JwtClaimNames
{
    public const string Subject = "sub";
    public const string Name = "name";
    public const string Email = "email";
    public const string Role = "role";
    public const string DisplayName = "display_name";
    public const string TokenId = "jti";
}
