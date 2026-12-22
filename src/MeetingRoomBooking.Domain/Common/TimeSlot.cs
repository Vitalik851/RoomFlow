using MeetingRoomBooking.Domain.Exceptions;

namespace MeetingRoomBooking.Domain.Common;

/// <summary>
/// A half-open UTC time interval <c>[Start, End)</c>.
/// </summary>
/// <remarks>
/// The interval is deliberately half-open: a slot ending at 10:00 and one starting at 10:00 are
/// adjacent, not overlapping. Both bounds are normalised to UTC on construction, so two slots are
/// always comparable regardless of the offset the caller supplied.
/// </remarks>
public readonly record struct TimeSlot
{
    private TimeSlot(DateTimeOffset startUtc, DateTimeOffset endUtc)
    {
        StartUtc = startUtc;
        EndUtc = endUtc;
    }

    public DateTimeOffset StartUtc { get; }

    public DateTimeOffset EndUtc { get; }

    public TimeSpan Duration => EndUtc - StartUtc;

    /// <summary>
    /// Creates a slot, enforcing ordering and the duration limits in <see cref="BookingPolicy"/>.
    /// </summary>
    /// <exception cref="InvalidBookingWindowException">The interval is empty, inverted, or outside the allowed duration.</exception>
    public static TimeSlot Create(DateTimeOffset start, DateTimeOffset end)
    {
        var startUtc = start.ToUniversalTime();
        var endUtc = end.ToUniversalTime();

        if (endUtc <= startUtc)
        {
            throw new InvalidBookingWindowException(
                $"A booking must end after it starts (start {startUtc:o}, end {endUtc:o}).");
        }

        var duration = endUtc - startUtc;

        if (duration < BookingPolicy.MinimumDuration)
        {
            throw new InvalidBookingWindowException(
                $"A booking must last at least {BookingPolicy.MinimumDuration.TotalMinutes:0} minutes.");
        }

        if (duration > BookingPolicy.MaximumDuration)
        {
            throw new InvalidBookingWindowException(
                $"A booking may not exceed {BookingPolicy.MaximumDuration.TotalHours:0} hours.");
        }

        return new TimeSlot(startUtc, endUtc);
    }

    /// <summary>
    /// True when this slot and <paramref name="other"/> share at least one instant.
    /// </summary>
    /// <remarks>
    /// This is the single source of truth for the overlap rule. The equivalent SQL predicate used by
    /// the persistence layer (<c>StartUtc &lt; @end AND EndUtc &gt; @start</c>) must stay in step
    /// with it.
    /// </remarks>
    public bool Overlaps(TimeSlot other) => StartUtc < other.EndUtc && EndUtc > other.StartUtc;

    /// <summary>
    /// True when the slot begins at or after <paramref name="nowUtc"/>.
    /// </summary>
    public bool StartsInTheFuture(DateTimeOffset nowUtc) => StartUtc >= nowUtc.ToUniversalTime();

    public override string ToString() => $"[{StartUtc:o}, {EndUtc:o})";
}
