using MeetingRoomBooking.Application.Bookings;
using MeetingRoomBooking.Application.Bookings.Commands;
using MeetingRoomBooking.Domain.Entities;
using MeetingRoomBooking.Domain.Enums;
using MeetingRoomBooking.Domain.Exceptions;
using MeetingRoomBooking.Infrastructure.Persistence;
using MeetingRoomBooking.Infrastructure.Persistence.Repositories;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.Tests.Concurrency;

/// <summary>
/// Exercises the no-double-booking invariant against a real SQL Server, where the room lock actually
/// has teeth.
/// </summary>
[Collection(nameof(SqlServerCollection))]
public class DoubleBookingTests
{
    private const int Contenders = 12;

    private readonly SqlServerFixture _sql;
    private readonly DateTimeOffset _now = DateTimeOffset.UtcNow;

    public DoubleBookingTests(SqlServerFixture sql) => _sql = sql;

    [SkippableFact]
    public async Task ParallelRequestsForTheSameSlot_ExactlyOneSucceeds()
    {
        Skip.IfNot(_sql.IsAvailable, _sql.SkipReason);

        var roomId = await SeedRoomAsync("Boardroom");
        var start = _now.AddHours(2);
        var end = start.AddHours(1);
        var notifier = new RecordingNotifier();

        // Every task asks for the identical slot. All are released at once so they collide inside
        // the room scope rather than politely queueing at the application layer.
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        var attempts = Enumerable.Range(0, Contenders).Select(async i =>
        {
            await gate.Task;

            await using var db = _sql.CreateContext();
            var service = CreateService(db, notifier, $"user-{i}");

            try
            {
                await service.CreateAsync(new CreateBookingCommand(roomId, $"Attempt {i}", start, end));
                return (Success: true, Conflict: false);
            }
            catch (SlotUnavailableException)
            {
                return (Success: false, Conflict: true);
            }
        }).ToList();

        gate.SetResult();
        var results = await Task.WhenAll(attempts);

        var winners = results.Count(r => r.Success);
        var losers = results.Count(r => r.Conflict);

        Assert.Equal(1, winners);
        Assert.Equal(Contenders - 1, losers);

        // The database is the real authority: exactly one row, whatever the callers observed.
        await using var verify = _sql.CreateContext();
        var confirmed = await verify.Bookings
            .Where(b => b.RoomId == roomId && b.Status == BookingStatus.Confirmed)
            .CountAsync();

        Assert.Equal(1, confirmed);

        // And the loser's failure must not have produced a phantom notification.
        Assert.Single(notifier.Created);
    }

    [SkippableFact]
    public async Task ParallelRequestsForDifferentRooms_AllSucceed()
    {
        Skip.IfNot(_sql.IsAvailable, _sql.SkipReason);

        // The lock is scoped to one room row, so contention must not spill across rooms.
        var roomIds = new List<Guid>();
        for (var i = 0; i < 4; i++)
        {
            roomIds.Add(await SeedRoomAsync($"Room {Guid.NewGuid():N}"));
        }

        var start = _now.AddHours(3);
        var end = start.AddHours(1);
        var notifier = new RecordingNotifier();

        var attempts = roomIds.Select(async roomId =>
        {
            await using var db = _sql.CreateContext();
            var service = CreateService(db, notifier, "user-1");

            await service.CreateAsync(new CreateBookingCommand(roomId, "Standup", start, end));
        });

        await Task.WhenAll(attempts);

        await using var verify = _sql.CreateContext();
        var count = await verify.Bookings.CountAsync(b => roomIds.Contains(b.RoomId));

        Assert.Equal(roomIds.Count, count);
    }

    [SkippableFact]
    public async Task AdjacentSlots_DoNotConflict()
    {
        Skip.IfNot(_sql.IsAvailable, _sql.SkipReason);

        var roomId = await SeedRoomAsync($"Adjacent {Guid.NewGuid():N}");
        var start = _now.AddHours(4);

        await using var db = _sql.CreateContext();
        var service = CreateService(db, new RecordingNotifier(), "user-1");

        await service.CreateAsync(new CreateBookingCommand(roomId, "First", start, start.AddHours(1)));

        // Ends exactly where the first one ended: half-open intervals must allow this.
        await service.CreateAsync(
            new CreateBookingCommand(roomId, "Second", start.AddHours(1), start.AddHours(2)));

        await using var verify = _sql.CreateContext();
        Assert.Equal(2, await verify.Bookings.CountAsync(b => b.RoomId == roomId));
    }

    [SkippableFact]
    public async Task OverlappingSlot_IsRejectedSequentially()
    {
        Skip.IfNot(_sql.IsAvailable, _sql.SkipReason);

        var roomId = await SeedRoomAsync($"Overlap {Guid.NewGuid():N}");
        var start = _now.AddHours(5);

        await using var db = _sql.CreateContext();
        var service = CreateService(db, new RecordingNotifier(), "user-1");

        await service.CreateAsync(new CreateBookingCommand(roomId, "First", start, start.AddHours(2)));

        await Assert.ThrowsAsync<SlotUnavailableException>(() =>
            service.CreateAsync(
                new CreateBookingCommand(roomId, "Overlapping", start.AddHours(1), start.AddHours(3))));
    }

    [SkippableFact]
    public async Task CancelledBooking_FreesItsSlot()
    {
        Skip.IfNot(_sql.IsAvailable, _sql.SkipReason);

        var roomId = await SeedRoomAsync($"Freed {Guid.NewGuid():N}");
        var start = _now.AddHours(6);
        var end = start.AddHours(1);

        await using var db = _sql.CreateContext();
        var service = CreateService(db, new RecordingNotifier(), "user-1");

        var booking = await service.CreateAsync(new CreateBookingCommand(roomId, "First", start, end));
        await service.CancelAsync(new CancelBookingCommand(booking.Id));

        // A cancelled booking must not keep blocking the slot it used to hold.
        await using var freshDb = _sql.CreateContext();
        var freshService = CreateService(freshDb, new RecordingNotifier(), "user-2");

        var replacement = await freshService.CreateAsync(
            new CreateBookingCommand(roomId, "Replacement", start, end));

        Assert.NotEqual(booking.Id, replacement.Id);
    }

    [SkippableFact]
    public async Task Reschedule_IntoAnOccupiedSlot_IsRejected()
    {
        Skip.IfNot(_sql.IsAvailable, _sql.SkipReason);

        var roomId = await SeedRoomAsync($"Reschedule {Guid.NewGuid():N}");
        var start = _now.AddHours(7);

        await using var db = _sql.CreateContext();
        var service = CreateService(db, new RecordingNotifier(), "user-1");

        var first = await service.CreateAsync(
            new CreateBookingCommand(roomId, "First", start, start.AddHours(1)));

        var second = await service.CreateAsync(
            new CreateBookingCommand(roomId, "Second", start.AddHours(2), start.AddHours(3)));

        await Assert.ThrowsAsync<SlotUnavailableException>(() =>
            service.RescheduleAsync(
                new RescheduleBookingCommand(second.Id, start, start.AddHours(1))));

        _ = first;
    }

    [SkippableFact]
    public async Task Reschedule_ToItsOwnSlot_IsAllowed()
    {
        Skip.IfNot(_sql.IsAvailable, _sql.SkipReason);

        var roomId = await SeedRoomAsync($"Self {Guid.NewGuid():N}");
        var start = _now.AddHours(8);

        await using var db = _sql.CreateContext();
        var service = CreateService(db, new RecordingNotifier(), "user-1");

        var booking = await service.CreateAsync(
            new CreateBookingCommand(roomId, "Planning", start, start.AddHours(2)));

        // Overlaps its own current window; excluding itself from the conflict check must permit it.
        var updated = await service.RescheduleAsync(
            new RescheduleBookingCommand(booking.Id, start.AddHours(1), start.AddHours(3)));

        Assert.Equal(start.AddHours(1), updated.StartUtc);
    }

    private async Task<Guid> SeedRoomAsync(string name)
    {
        await using var db = _sql.CreateContext();

        var room = Room.Create(name, 10);
        db.Rooms.Add(room);
        await db.SaveChangesAsync();

        return room.Id;
    }

    private BookingService CreateService(
        ApplicationDbContext db,
        RecordingNotifier notifier,
        string userId,
        bool isAdmin = false) =>
        new(
            new BookingRepository(db),
            new RoomRepository(db),
            new UnitOfWork(db),
            notifier,
            new FakeCurrentUser(userId, isAdmin),
            new FixedClock(_now));
}

[CollectionDefinition(nameof(SqlServerCollection))]
public sealed class SqlServerCollection : ICollectionFixture<SqlServerFixture>;
