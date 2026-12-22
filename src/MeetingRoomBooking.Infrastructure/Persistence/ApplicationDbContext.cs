using MeetingRoomBooking.Domain.Entities;
using MeetingRoomBooking.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.Infrastructure.Persistence;

/// <summary>
/// EF Core context for the booking domain and ASP.NET Core Identity.
/// </summary>
public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
{
    /// <summary>
    /// Table name for rooms, referenced by the raw SQL that takes the room lock in
    /// <see cref="UnitOfWork"/>. Keep the two in step.
    /// </summary>
    public const string RoomsTable = "Rooms";

    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<Room> Rooms => Set<Room>();

    public DbSet<Booking> Bookings => Set<Booking>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<ApplicationUser>(user =>
        {
            user.Property(u => u.FirstName).HasMaxLength(100);
            user.Property(u => u.LastName).HasMaxLength(100);
            user.Property(u => u.UserNumber)
                .ValueGeneratedOnAdd()
                .UseIdentityByDefaultColumn();
            user.HasIndex(u => u.UserNumber)
                .IsUnique();
        });

        builder.ApplyConfigurationsFromAssembly(typeof(ApplicationDbContext).Assembly);
    }
}
