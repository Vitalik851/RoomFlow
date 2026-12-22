using MeetingRoomBooking.Domain.Common;
using MeetingRoomBooking.Domain.Entities;
using MeetingRoomBooking.Domain.Enums;
using MeetingRoomBooking.Domain.Exceptions;

namespace MeetingRoomBooking.Tests.Domain;

public class BookingTests
{
    private static readonly DateTimeOffset Now = new(2026, 10, 1, 8, 0, 0, TimeSpan.Zero);
    private static readonly Guid RoomId = Guid.NewGuid();
    private const string OwnerId = "user-1";

    private static TimeSlot Slot(double startHour = 1, double endHour = 2) =>
        TimeSlot.Create(Now.AddHours(startHour), Now.AddHours(endHour));

    private static Booking Create(
        Guid? roomId = null, string userId = OwnerId, double start = 1, double end = 2) =>
        Booking.Create(roomId ?? RoomId, userId, "Sprint planning", Slot(start, end), Now);

    [Fact]
    public void Create_StartsConfirmed()
    {
        var booking = Create();

        Assert.Equal(BookingStatus.Confirmed, booking.Status);
        Assert.True(booking.IsConfirmed);
        Assert.Null(booking.CancelledUtc);
        Assert.Equal(Now, booking.CreatedUtc);
    }

    [Fact]
    public void Create_TrimsTitleAndOwner()
    {
        var booking = Booking.Create(RoomId, "  user-1  ", "  Retro  ", Slot(), Now);

        Assert.Equal("Retro", booking.Title);
        Assert.Equal("user-1", booking.UserId);
    }

    [Fact]
    public void Create_RejectsMissingRoom()
    {
        Assert.Throws<DomainValidationException>(() =>
            Booking.Create(Guid.Empty, OwnerId, "Retro", Slot(), Now));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_RejectsBlankOwner(string userId)
    {
        Assert.Throws<DomainValidationException>(() =>
            Booking.Create(RoomId, userId, "Retro", Slot(), Now));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_RejectsBlankTitle(string title)
    {
        Assert.Throws<DomainValidationException>(() =>
            Booking.Create(RoomId, OwnerId, title, Slot(), Now));
    }

    [Fact]
    public void Create_RejectsStartInThePast()
    {
        var slot = TimeSlot.Create(Now.AddHours(-3), Now.AddHours(-2));

        Assert.Throws<InvalidBookingWindowException>(() =>
            Booking.Create(RoomId, OwnerId, "Retro", slot, Now));
    }

    [Fact]
    public void Create_AllowsSmallClockSkew()
    {
        // Just inside the tolerance window: a client whose clock is a few seconds behind must not be
        // rejected outright.
        var start = Now - BookingPolicy.StartTimeTolerance + TimeSpan.FromSeconds(10);
        var slot = TimeSlot.Create(start, start.AddHours(1));

        var booking = Booking.Create(RoomId, OwnerId, "Retro", slot, Now);

        Assert.True(booking.IsConfirmed);
    }

    [Fact]
    public void Create_RejectsBookingBeyondMaximumLeadTime()
    {
        var start = Now + BookingPolicy.MaximumLeadTime + TimeSpan.FromDays(1);
        var slot = TimeSlot.Create(start, start.AddHours(1));

        Assert.Throws<InvalidBookingWindowException>(() =>
            Booking.Create(RoomId, OwnerId, "Retro", slot, Now));
    }

    [Fact]
    public void Cancel_MarksCancelledAndStampsTime()
    {
        var booking = Create();
        var cancelledAt = Now.AddMinutes(5);

        booking.Cancel(cancelledAt);

        Assert.Equal(BookingStatus.Cancelled, booking.Status);
        Assert.False(booking.IsConfirmed);
        Assert.Equal(cancelledAt, booking.CancelledUtc);
    }

    [Fact]
    public void Cancel_Twice_Throws()
    {
        var booking = Create();
        booking.Cancel(Now);

        Assert.Throws<BookingStateException>(() => booking.Cancel(Now));
    }

    [Fact]
    public void Reschedule_MovesTheWindow()
    {
        var booking = Create();
        var newSlot = Slot(5, 6);

        booking.Reschedule(newSlot, Now);

        Assert.Equal(newSlot.StartUtc, booking.StartUtc);
        Assert.Equal(newSlot.EndUtc, booking.EndUtc);
    }

    [Fact]
    public void Reschedule_CancelledBooking_Throws()
    {
        var booking = Create();
        booking.Cancel(Now);

        Assert.Throws<BookingStateException>(() => booking.Reschedule(Slot(5, 6), Now));
    }

    [Fact]
    public void ConflictsWith_OverlappingConfirmedBookingsInSameRoom()
    {
        var a = Create(start: 1, end: 3);
        var b = Create(start: 2, end: 4);

        Assert.True(a.ConflictsWith(b));
        Assert.True(b.ConflictsWith(a));
    }

    [Fact]
    public void ConflictsWith_IsFalseForDifferentRooms()
    {
        var a = Create(roomId: Guid.NewGuid(), start: 1, end: 3);
        var b = Create(roomId: Guid.NewGuid(), start: 1, end: 3);

        Assert.False(a.ConflictsWith(b));
    }

    [Fact]
    public void ConflictsWith_IsFalseForTouchingBookings()
    {
        var a = Create(start: 1, end: 2);
        var b = Create(start: 2, end: 3);

        Assert.False(a.ConflictsWith(b));
    }

    [Fact]
    public void ConflictsWith_IsFalseOnceCancelled()
    {
        var a = Create(start: 1, end: 3);
        var b = Create(start: 2, end: 4);
        b.Cancel(Now);

        Assert.False(a.ConflictsWith(b));
        Assert.False(b.ConflictsWith(a));
    }

    [Fact]
    public void ConflictsWith_IsFalseAgainstItself()
    {
        var booking = Create();

        Assert.False(booking.ConflictsWith(booking));
    }

    [Fact]
    public void IsOwnedBy_MatchesOwnerExactly()
    {
        var booking = Create();

        Assert.True(booking.IsOwnedBy(OwnerId));
        Assert.True(booking.IsOwnedBy("  user-1  "));
        Assert.False(booking.IsOwnedBy("user-2"));
        Assert.False(booking.IsOwnedBy("USER-1"));
        Assert.False(booking.IsOwnedBy(""));
    }
}
