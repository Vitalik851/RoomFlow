using MeetingRoomBooking.Domain.Common;
using MeetingRoomBooking.Domain.Exceptions;

namespace MeetingRoomBooking.Tests.Domain;

public class TimeSlotTests
{
    private static readonly DateTimeOffset Base =
        new(2026, 10, 1, 9, 0, 0, TimeSpan.Zero);

    private static TimeSlot Slot(double startHour, double endHour) =>
        TimeSlot.Create(Base.AddHours(startHour), Base.AddHours(endHour));

    [Fact]
    public void Create_NormalisesToUtc()
    {
        // 11:00 at +02:00 is 09:00 UTC.
        var slot = TimeSlot.Create(
            new DateTimeOffset(2026, 10, 1, 11, 0, 0, TimeSpan.FromHours(2)),
            new DateTimeOffset(2026, 10, 1, 12, 0, 0, TimeSpan.FromHours(2)));

        Assert.Equal(TimeSpan.Zero, slot.StartUtc.Offset);
        Assert.Equal(9, slot.StartUtc.Hour);
        Assert.Equal(10, slot.EndUtc.Hour);
    }

    [Fact]
    public void Create_RejectsEndBeforeStart()
    {
        Assert.Throws<InvalidBookingWindowException>(() =>
            TimeSlot.Create(Base.AddHours(2), Base.AddHours(1)));
    }

    [Fact]
    public void Create_RejectsZeroLengthSlot()
    {
        Assert.Throws<InvalidBookingWindowException>(() => TimeSlot.Create(Base, Base));
    }

    [Fact]
    public void Create_RejectsSlotShorterThanMinimum()
    {
        Assert.Throws<InvalidBookingWindowException>(() =>
            TimeSlot.Create(Base, Base.Add(BookingPolicy.MinimumDuration - TimeSpan.FromMinutes(1))));
    }

    [Fact]
    public void Create_RejectsSlotLongerThanMaximum()
    {
        Assert.Throws<InvalidBookingWindowException>(() =>
            TimeSlot.Create(Base, Base.Add(BookingPolicy.MaximumDuration + TimeSpan.FromMinutes(1))));
    }

    [Fact]
    public void Create_AcceptsExactlyMinimumDuration()
    {
        var slot = TimeSlot.Create(Base, Base.Add(BookingPolicy.MinimumDuration));

        Assert.Equal(BookingPolicy.MinimumDuration, slot.Duration);
    }

    // 09:00-10:00 vs …
    [Theory]
    [InlineData(0, 1, 0, 1, true)]      // identical
    [InlineData(0, 2, 1, 3, true)]      // partial, later start
    [InlineData(1, 3, 0, 2, true)]      // partial, earlier start
    [InlineData(0, 4, 1, 2, true)]      // fully contained
    [InlineData(1, 2, 0, 4, true)]      // fully containing
    [InlineData(0, 1, 1, 2, false)]     // touching: end == start
    [InlineData(1, 2, 0, 1, false)]     // touching: start == end
    [InlineData(0, 1, 2, 3, false)]     // disjoint
    public void Overlaps_FollowsHalfOpenRule(
        double aStart, double aEnd, double bStart, double bEnd, bool expected)
    {
        var a = Slot(aStart, aEnd);
        var b = Slot(bStart, bEnd);

        Assert.Equal(expected, a.Overlaps(b));
    }

    [Theory]
    [InlineData(0, 2, 1, 3)]
    [InlineData(0, 1, 1, 2)]
    [InlineData(0, 1, 2, 3)]
    public void Overlaps_IsSymmetric(double aStart, double aEnd, double bStart, double bEnd)
    {
        var a = Slot(aStart, aEnd);
        var b = Slot(bStart, bEnd);

        Assert.Equal(a.Overlaps(b), b.Overlaps(a));
    }

    [Fact]
    public void Overlaps_IgnoresTheOffsetTheCallerUsed()
    {
        // Same instants, expressed in different offsets, must still overlap.
        var utc = TimeSlot.Create(
            new DateTimeOffset(2026, 10, 1, 9, 0, 0, TimeSpan.Zero),
            new DateTimeOffset(2026, 10, 1, 10, 0, 0, TimeSpan.Zero));

        var plusTwo = TimeSlot.Create(
            new DateTimeOffset(2026, 10, 1, 11, 30, 0, TimeSpan.FromHours(2)),
            new DateTimeOffset(2026, 10, 1, 12, 30, 0, TimeSpan.FromHours(2)));

        Assert.True(utc.Overlaps(plusTwo));
    }

    [Fact]
    public void Duration_IsEndMinusStart()
    {
        Assert.Equal(TimeSpan.FromHours(2), Slot(0, 2).Duration);
    }
}
