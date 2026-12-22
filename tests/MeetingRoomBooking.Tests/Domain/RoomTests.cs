using MeetingRoomBooking.Domain.Entities;
using MeetingRoomBooking.Domain.Exceptions;

namespace MeetingRoomBooking.Tests.Domain;

public class RoomTests
{
    [Fact]
    public void Create_StartsActiveAndTrimsText()
    {
        var room = Room.Create("  Boardroom  ", 12, "  Floor 3  ");

        Assert.Equal("Boardroom", room.Name);
        Assert.Equal("Floor 3", room.Location);
        Assert.Equal(12, room.Capacity);
        Assert.True(room.IsActive);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_RejectsBlankName(string name)
    {
        Assert.Throws<DomainValidationException>(() => Room.Create(name, 4));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Create_RejectsNonPositiveCapacity(int capacity)
    {
        Assert.Throws<DomainValidationException>(() => Room.Create("Boardroom", capacity));
    }

    [Fact]
    public void Create_NormalisesBlankLocationToNull()
    {
        Assert.Null(Room.Create("Boardroom", 4, "   ").Location);
    }

    [Fact]
    public void EnsureBookable_ThrowsOnceDeactivated()
    {
        var room = Room.Create("Boardroom", 4);
        room.Deactivate();

        Assert.False(room.IsActive);
        Assert.Throws<BookingStateException>(room.EnsureBookable);
    }

    [Fact]
    public void EnsureBookable_PassesAfterReactivation()
    {
        var room = Room.Create("Boardroom", 4);
        room.Deactivate();
        room.Reactivate();

        room.EnsureBookable();
    }
}
