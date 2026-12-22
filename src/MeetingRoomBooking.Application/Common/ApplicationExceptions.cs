namespace MeetingRoomBooking.Application.Common;

/// <summary>The requested entity does not exist. Surfaces as <c>404 Not Found</c>.</summary>
public sealed class NotFoundException : Exception
{
    public NotFoundException(string entity, object key)
        : base($"{entity} '{key}' was not found.")
    {
    }
}

/// <summary>
/// The caller is authenticated but not permitted to perform this operation — for example a regular
/// user acting on someone else's booking. Surfaces as <c>403 Forbidden</c>.
/// </summary>
public sealed class ForbiddenAccessException : Exception
{
    public ForbiddenAccessException(string message)
        : base(message)
    {
    }
}

/// <summary>The operation requires an authenticated caller. Surfaces as <c>401 Unauthorized</c>.</summary>
public sealed class UnauthenticatedException : Exception
{
    public UnauthenticatedException()
        : base("This operation requires an authenticated user.")
    {
    }
}

/// <summary>
/// The supplied credentials did not match an account. Surfaces as <c>401 Unauthorized</c>.
/// </summary>
/// <remarks>
/// Carries a single deliberately vague message for both "no such user" and "wrong password", so the
/// endpoint cannot be used to enumerate registered addresses.
/// </remarks>
public sealed class AuthenticationFailedException : Exception
{
    public AuthenticationFailedException()
        : base("The email address or password is incorrect.")
    {
    }
}

/// <summary>
/// Account creation was rejected by the identity store — a duplicate email, or a password that does
/// not meet policy. Surfaces as <c>400 Bad Request</c> with the individual reasons attached.
/// </summary>
public sealed class RegistrationFailedException : Exception
{
    public RegistrationFailedException(IReadOnlyList<string> errors)
        : base("The account could not be created.")
    {
        Errors = errors;
    }

    public IReadOnlyList<string> Errors { get; }
}
