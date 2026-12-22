using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace MeetingRoomBooking.Infrastructure.Identity;

/// <summary>
/// Signs access tokens for authenticated users.
/// </summary>
internal sealed class JwtTokenGenerator
{
    private readonly JwtOptions _options;
    private readonly SigningCredentials _credentials;

    public JwtTokenGenerator(IOptions<JwtOptions> options)
    {
        _options = options.Value;

        var keyBytes = Encoding.UTF8.GetBytes(_options.SigningKey);

        if (keyBytes.Length < JwtOptions.MinimumSigningKeyBytes)
        {
            throw new InvalidOperationException(
                $"'{JwtOptions.SectionName}:{nameof(JwtOptions.SigningKey)}' must be at least "
                + $"{JwtOptions.MinimumSigningKeyBytes} bytes for HMAC-SHA256.");
        }

        _credentials = new SigningCredentials(
            new SymmetricSecurityKey(keyBytes),
            SecurityAlgorithms.HmacSha256);
    }

    public (string Token, DateTimeOffset ExpiresAtUtc) Create(
        string userId,
        string userName,
        string? email,
        string? displayName,
        IEnumerable<string> roles)
    {
        var expiresUtc = DateTime.UtcNow.AddMinutes(_options.TokenLifetimeMinutes);

        var claims = new List<Claim>
        {
            new(JwtClaimNames.Subject, userId),
            new(JwtClaimNames.Name, userName),
            new(JwtClaimNames.TokenId, Guid.NewGuid().ToString("N")),
        };

        if (!string.IsNullOrWhiteSpace(email))
        {
            claims.Add(new Claim(JwtClaimNames.Email, email));
        }

        if (!string.IsNullOrWhiteSpace(displayName))
        {
            claims.Add(new Claim(JwtClaimNames.DisplayName, displayName));
        }

        claims.AddRange(roles.Select(role => new Claim(JwtClaimNames.Role, role)));

        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Issuer = _options.Issuer,
            Audience = _options.Audience,
            Expires = expiresUtc,
            SigningCredentials = _credentials,
        };

        var token = new JsonWebTokenHandler().CreateToken(descriptor);

        return (token, new DateTimeOffset(expiresUtc, TimeSpan.Zero));
    }
}
