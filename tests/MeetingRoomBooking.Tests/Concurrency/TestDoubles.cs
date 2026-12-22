using MeetingRoomBooking.Application.Abstractions;
using MeetingRoomBooking.Application.Bookings.Dtos;

namespace MeetingRoomBooking.Tests.Concurrency;

internal sealed class FakeCurrentUser : ICurrentUser
{
    public FakeCurrentUser(string userId, bool isAdmin = false)
    {
        UserId = userId;
        IsAdmin = isAdmin;
    }

    public string? UserId { get; }

    public string? UserName => UserId;

    public bool IsAuthenticated => !string.IsNullOrWhiteSpace(UserId);

    public bool IsAdmin { get; }
}

internal sealed class FixedClock : IDateTimeProvider
{
    public FixedClock(DateTimeOffset utcNow) => UtcNow = utcNow;

    public DateTimeOffset UtcNow { get; }
}

/// <summary>
/// Records notifications instead of broadcasting, so a test can assert that exactly one
/// <c>BookingCreated</c> was published for a contested slot.
/// </summary>
internal sealed class RecordingNotifier : IBookingNotifier
{
    private readonly List<BookingDto> _created = new();
    private readonly object _gate = new();

    public IReadOnlyList<BookingDto> Created
    {
        get
        {
            lock (_gate)
            {
                return _created.ToList();
            }
        }
    }

    public Task BookingCreatedAsync(BookingDto booking, CancellationToken cancellationToken = default)
    {
        lock (_gate)
        {
            _created.Add(booking);
        }

        return Task.CompletedTask;
    }

    public Task BookingUpdatedAsync(BookingDto booking, CancellationToken cancellationToken = default) =>
        Task.CompletedTask;

    public Task BookingCancelledAsync(
        Guid bookingId,
        Guid roomId,
        CancellationToken cancellationToken = default) => Task.CompletedTask;
}
