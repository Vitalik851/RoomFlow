using MeetingRoomBooking.Application.Abstractions;

namespace MeetingRoomBooking.Infrastructure.Common;

/// <inheritdoc />
public sealed class SystemDateTimeProvider : IDateTimeProvider
{
    public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;
}
