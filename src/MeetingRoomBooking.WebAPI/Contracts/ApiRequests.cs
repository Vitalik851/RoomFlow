using System.ComponentModel.DataAnnotations;
using MeetingRoomBooking.Domain.Enums;

namespace MeetingRoomBooking.WebAPI.Contracts;

/// <summary>
/// Request bodies accepted by the API.
/// </summary>
/// <remarks>
/// Separate from the Application layer's commands so the wire shape can change independently, and so
/// model-binding concerns such as <see cref="RequiredAttribute"/> stay out of the use cases. The
/// annotations here only catch the cheap, structural mistakes; the real rules live in the domain.
/// </remarks>
public sealed record RegisterRequest(
    [Required, EmailAddress] string Email,
    [Required, MinLength(8)] string Password,
    string? FirstName,
    string? LastName,
    string? DisplayName);

/// <inheritdoc cref="RegisterRequest"/>
public sealed record AdminUpdateUserRequest(
    [Required, EmailAddress] string Email,
    [Required] string FirstName,
    [Required] string LastName,
    bool IsAdmin);

/// <inheritdoc cref="RegisterRequest"/>
public sealed record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required] string Password);

/// <inheritdoc cref="RegisterRequest"/>
public sealed record CreateRoomRequest(
    [Required] string Name,
    [Range(1, 10_000)] int Capacity,
    string? Location,
    SpaceType Type = SpaceType.MeetingRoom,
    string? Zone = null,
    int? MapX = null,
    int? MapY = null);

/// <inheritdoc cref="RegisterRequest"/>
public sealed record UpdateRoomRequest(
    [Required] string Name,
    [Range(1, 10_000)] int Capacity,
    string? Location,
    SpaceType Type = SpaceType.MeetingRoom,
    string? Zone = null,
    int? MapX = null,
    int? MapY = null);

/// <inheritdoc cref="RegisterRequest"/>
public sealed record CreateBookingRequest(
    Guid RoomId,
    [Required] string Title,
    DateTimeOffset StartUtc,
    DateTimeOffset EndUtc,
    // Administrators only: book for someone else. Ignored for anyone else by the use case.
    string? OnBehalfOfUserId);

/// <inheritdoc cref="RegisterRequest"/>
public sealed record RescheduleBookingRequest(
    DateTimeOffset StartUtc,
    DateTimeOffset EndUtc,
    string? Title);
