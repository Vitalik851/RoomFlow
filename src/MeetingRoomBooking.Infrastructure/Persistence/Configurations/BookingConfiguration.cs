using MeetingRoomBooking.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace MeetingRoomBooking.Infrastructure.Persistence.Configurations;

public sealed class BookingConfiguration : IEntityTypeConfiguration<Booking>
{
    public void Configure(EntityTypeBuilder<Booking> builder)
    {
        builder.ToTable("Bookings");

        builder.HasKey(b => b.Id);

        builder.Property(b => b.UserId)
            .IsRequired()
            .HasMaxLength(450); // matches the Identity key column width

        builder.Property(b => b.Title)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(b => b.StartUtc)
            .IsRequired();

        builder.Property(b => b.EndUtc)
            .IsRequired();

        builder.Property(b => b.Status)
            .IsRequired()
            .HasConversion<int>();

        builder.Property(b => b.CreatedUtc)
            .IsRequired();

        // Guards the edit path: two callers rescheduling the same booking concurrently. Mapped to
        // PostgreSQL's xmin system column. The insert path is guarded by the room lock instead.
        builder.Property(b => b.RowVersion)
            .IsRowVersion();

        // Slot is a computed view over StartUtc/EndUtc, not a column.
        builder.Ignore(b => b.Slot);
        builder.Ignore(b => b.IsConfirmed);

        // Covers the overlap predicate (RoomId = @id AND StartUtc < @end AND EndUtc > @start).
        // Status is included so the confirmed-only filter is satisfied from the index.
        builder.HasIndex(b => new { b.RoomId, b.StartUtc, b.EndUtc })
            .HasDatabaseName("IX_Bookings_RoomId_StartUtc_EndUtc")
            .IncludeProperties(b => b.Status);

        // Supports "my bookings".
        builder.HasIndex(b => new { b.UserId, b.StartUtc })
            .HasDatabaseName("IX_Bookings_UserId_StartUtc");
    }
}
