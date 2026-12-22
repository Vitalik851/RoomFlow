FROM node:22-alpine AS frontend
WORKDIR /client
COPY ["client/package.json", "client/package-lock.json*", "./"]
RUN npm install
COPY client/ .
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["MeetingRoomBooking.Domain/MeetingRoomBooking.Domain.csproj", "MeetingRoomBooking.Domain/"]
COPY ["MeetingRoomBooking.Application/MeetingRoomBooking.Application.csproj", "MeetingRoomBooking.Application/"]
COPY ["MeetingRoomBooking.Infrastructure/MeetingRoomBooking.Infrastructure.csproj", "MeetingRoomBooking.Infrastructure/"]
COPY ["MeetingRoomBooking.WebAPI/MeetingRoomBooking.WebAPI.csproj", "MeetingRoomBooking.WebAPI/"]

RUN dotnet restore "MeetingRoomBooking.WebAPI/MeetingRoomBooking.WebAPI.csproj"

COPY . .
WORKDIR /src/MeetingRoomBooking.WebAPI
RUN dotnet publish -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app/publish .
RUN rm -rf /app/wwwroot
COPY --from=frontend /client/dist /app/wwwroot
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080
ENTRYPOINT ["dotnet", "MeetingRoomBooking.WebAPI.dll"]
