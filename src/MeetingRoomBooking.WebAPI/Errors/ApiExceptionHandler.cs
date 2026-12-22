using MeetingRoomBooking.Application.Common;
using MeetingRoomBooking.Domain.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.WebAPI.Errors;

/// <summary>
/// Translates the exceptions the inner layers throw into RFC 7807 <c>ProblemDetails</c> responses.
/// </summary>
/// <remarks>
/// <para>
/// Keeping the mapping here means the use cases can signal outcomes with exceptions that mean
/// something in the domain — "this slot is taken" — without knowing what an HTTP status code is,
/// and controllers need no <c>try</c>/<c>catch</c>.
/// </para>
/// <para>
/// Anything not listed is left unhandled on purpose: an unmapped exception is a defect, and it
/// should surface as a 500 with the normal logging rather than be dressed up as a client error.
/// </para>
/// </remarks>
internal sealed class ApiExceptionHandler : IExceptionHandler
{
    private readonly IProblemDetailsService _problemDetails;
    private readonly ILogger<ApiExceptionHandler> _logger;

    public ApiExceptionHandler(IProblemDetailsService problemDetails, ILogger<ApiExceptionHandler> logger)
    {
        _problemDetails = problemDetails;
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var (status, title, extensions) = Map(exception);

        // Unmapped: hand it back to the pipeline so it is logged and returned as a 500.
        if (status >= StatusCodes.Status500InternalServerError)
        {
            return false;
        }

        _logger.LogInformation(
            "{ExceptionType} mapped to {StatusCode}: {Message}",
            exception.GetType().Name,
            status,
            exception.Message);

        httpContext.Response.StatusCode = status;

        var problemDetails = new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = exception.Message,
            Type = $"https://httpstatuses.io/{status}",
            Instance = $"{httpContext.Request.Method} {httpContext.Request.Path}",
        };

        foreach (var (key, value) in extensions)
        {
            problemDetails.Extensions[key] = value;
        }

        return await _problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails = problemDetails,
        });
    }

    private static (int Status, string Title, IReadOnlyDictionary<string, object?> Extensions) Map(
        Exception exception)
    {
        var none = (IReadOnlyDictionary<string, object?>)new Dictionary<string, object?>();

        return exception switch
        {
            // The expected outcome for the loser of a booking race, not a fault. The extensions let a
            // client refresh exactly the affected window instead of reloading everything.
            SlotUnavailableException slot => (
                StatusCodes.Status409Conflict,
                "The slot is no longer available",
                new Dictionary<string, object?>
                {
                    ["roomId"] = slot.RoomId,
                    ["startUtc"] = slot.RequestedSlot.StartUtc,
                    ["endUtc"] = slot.RequestedSlot.EndUtc,
                }),

            BookingStateException => (StatusCodes.Status409Conflict, "The booking is in the wrong state", none),

            // Two callers edited the same booking; the rowversion token caught the second one.
            DbUpdateConcurrencyException => (
                StatusCodes.Status409Conflict,
                "The booking was modified by someone else",
                none),

            InvalidBookingWindowException => (StatusCodes.Status400BadRequest, "Invalid booking window", none),
            DomainValidationException => (StatusCodes.Status400BadRequest, "Invalid request", none),

            RegistrationFailedException registration => (
                StatusCodes.Status400BadRequest,
                "The account could not be created",
                new Dictionary<string, object?> { ["errors"] = registration.Errors }),

            AuthenticationFailedException => (StatusCodes.Status401Unauthorized, "Sign-in failed", none),
            UnauthenticatedException => (StatusCodes.Status401Unauthorized, "Authentication required", none),
            ForbiddenAccessException => (StatusCodes.Status403Forbidden, "Not permitted", none),
            NotFoundException => (StatusCodes.Status404NotFound, "Not found", none),

            _ => (StatusCodes.Status500InternalServerError, "Unexpected error", none),
        };
    }
}
