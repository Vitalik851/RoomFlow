using MeetingRoomBooking.Domain.Entities;
using MeetingRoomBooking.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace MeetingRoomBooking.Infrastructure.Persistence.Configurations;

public sealed class RoomConfiguration : IEntityTypeConfiguration<Room>
{
    public void Configure(EntityTypeBuilder<Room> builder)
    {
        builder.ToTable(ApplicationDbContext.RoomsTable);

        builder.HasKey(r => r.Id);

        builder.Property(r => r.Name)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(r => r.Location)
            .HasMaxLength(200);

        builder.Property(r => r.Capacity)
            .IsRequired();

        builder.Property(r => r.Type)
            .IsRequired()
            .HasConversion<int>()
            .HasDefaultValue(SpaceType.MeetingRoom);

        builder.Property(r => r.Zone)
            .HasMaxLength(100);

        builder.Property(r => r.IsActive)
            .IsRequired();

        builder.Property(r => r.RowVersion)
            .IsRowVersion();

        builder.HasIndex(r => r.Name)
            .IsUnique();

        builder.HasMany(r => r.Bookings)
            .WithOne(b => b.Room!)
            .HasForeignKey(b => b.RoomId)
            // Rooms are deactivated, never hard-deleted: keeping the history intact matters more
            // than the convenience of a cascade.
            .OnDelete(DeleteBehavior.Restrict);

        // Room exposes its bookings as a read-only view over the _bookings field.
        builder.Navigation(r => r.Bookings)
            .UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}
