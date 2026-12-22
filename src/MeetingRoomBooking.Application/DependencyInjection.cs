using Microsoft.Extensions.DependencyInjection;
using MeetingRoomBooking.Application.Bookings;
using MeetingRoomBooking.Application.Rooms;

namespace MeetingRoomBooking.Application;

/// <summary>
/// Registers the Application layer's use cases. Ports declared in <c>Abstractions</c> are supplied
/// by the Infrastructure layer.
/// </summary>
public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IBookingService, BookingService>();
        services.AddScoped<IRoomService, RoomService>();

        return services;
    }
}
