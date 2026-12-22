import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Clock,
  DoorOpen,
  Loader2,
  MapPin,
  Users,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../lib/api';
import { formatDayNumber, formatDuration, formatTime } from '../lib/dates';
import { BookingStatus, type BookingDto, type RoomDto, type RoomSlotDto } from '../types';

export function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [busyNowMap, setBusyNowMap] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const now = new Date();
        const soon = new Date(now.getTime() + 60 * 60 * 1000);
        const [roomsData, bookingsData] = await Promise.all([
          apiRequest<RoomDto[]>('/api/rooms'),
          apiRequest<BookingDto[]>('/api/bookings'),
        ]);

        if (!active) return;
        setRooms(roomsData);
        setBookings(bookingsData);

        const statuses = await Promise.all(
          roomsData.map(async (room) => {
            try {
              const slots = await apiRequest<RoomSlotDto[]>(
                `/api/rooms/${room.id}/availability?from=${encodeURIComponent(now.toISOString())}&to=${encodeURIComponent(soon.toISOString())}`,
              );
              const isBusy = slots.some(
                (s) =>
                  new Date(s.startUtc).getTime() <= now.getTime() &&
                  new Date(s.endUtc).getTime() > now.getTime(),
              );
              return [room.id, isBusy] as const;
            } catch {
              return [room.id, false] as const;
            }
          }),
        );

        if (active) {
          setBusyNowMap(Object.fromEntries(statuses));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, []);

  const upcomingBookings = useMemo(() => {
    const now = Date.now();
    return bookings
      .filter((b) => b.status === BookingStatus.Confirmed && new Date(b.endUtc).getTime() > now)
      .sort((a, b) => new Date(a.startUtc).getTime() - new Date(b.startUtc).getTime());
  }, [bookings]);

  const freeNowCount = rooms.filter((r) => !busyNowMap[r.id]).length;
  const nextMeeting = upcomingBookings[0] ?? null;

  const greetingName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Колего';

  return (
    <Layout
      title={`Вітаємо, ${greetingName}`}
      subtitle="Огляд переговорних кімнат і ваших найближчих зустрічей"
      actions={
        <Link
          to="/rooms"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700"
        >
          Забронювати
          <ArrowRight className="h-4 w-4" />
        </Link>
      }
    >
      {loading ? (
        <div className="flex min-h-[300px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Активні кімнати
                </span>
                <span className="rounded-lg bg-indigo-50 p-2 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                  <DoorOpen className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {rooms.length}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Доступні для бронювання
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Вільні прямо зараз
                </span>
                <span className="rounded-lg bg-emerald-50 p-2 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <Clock className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
                {freeNowCount}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Готові прийняти зустріч
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {isAdmin ? 'Майбутніх зустрічей (усі)' : 'Мої майбутні зустрічі'}
                </span>
                <span className="rounded-lg bg-sky-50 p-2 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
                  <CalendarDays className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {upcomingBookings.length}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Підтверджених бронювань
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Найближча зустріч
                </span>
                <span className="rounded-lg bg-amber-50 p-2 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                  <CalendarClock className="h-4 w-4" />
                </span>
              </div>
              {nextMeeting ? (
                <>
                  <p className="mt-3 truncate text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                    {formatTime(nextMeeting.startUtc)}
                  </p>
                  <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                    {nextMeeting.title}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-3 text-lg font-bold text-slate-400">—</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Немає запланованих зустрічей
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Rooms quick status */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Статус кімнат зараз
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Оберіть кімнату, щоб відкрити інтерактивний календар
                  </p>
                </div>
                <Link
                  to="/rooms"
                  className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  Усі кімнати →
                </Link>
              </div>

              {rooms.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  Поки немає активних кімнат.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {rooms.slice(0, 6).map((room) => {
                    const isBusy = busyNowMap[room.id];
                    return (
                      <Link
                        key={room.id}
                        to={`/rooms/${room.id}`}
                        className="group rounded-xl border border-slate-200/80 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/30 dark:border-slate-800 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-semibold text-slate-900 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-indigo-300">
                            {room.name}
                          </h3>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              isBusy
                                ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isBusy ? 'bg-slate-400' : 'bg-emerald-500'
                              }`}
                            />
                            {isBusy ? 'Зайнята' : 'Вільна'}
                          </span>
                        </div>
                        <div className="mt-3 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {room.capacity} осіб
                          </span>
                          {room.location && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="h-3.5 w-3.5 shrink-0" />
                              {room.location}
                            </span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Upcoming bookings */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Найближчі зустрічі
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Заплановані події найближчим часом
                  </p>
                </div>
                <Link
                  to="/bookings"
                  className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  Усі →
                </Link>
              </div>

              {upcomingBookings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center dark:border-slate-700">
                  <CalendarDays className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
                  <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-400">
                    Немає запланованих зустрічей
                  </p>
                  <Link
                    to="/rooms"
                    className="mt-3 inline-flex text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                  >
                    Обрати кімнату →
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingBookings.slice(0, 5).map((booking) => {
                    const { day, month } = formatDayNumber(booking.startUtc);
                    return (
                      <div
                        key={booking.id}
                        className="flex items-center gap-3.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-indigo-100 bg-white text-indigo-700 dark:border-indigo-500/20 dark:bg-slate-900 dark:text-indigo-300">
                          <span className="text-sm font-bold leading-none tabular-nums">
                            {day}
                          </span>
                          <span className="mt-0.5 text-[10px] font-semibold uppercase">
                            {month}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {booking.title}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            <span>
                              {formatTime(booking.startUtc)} – {formatTime(booking.endUtc)}
                            </span>
                            <span>·</span>
                            <span>{formatDuration(booking.startUtc, booking.endUtc)}</span>
                            {booking.roomName && (
                              <>
                                <span>·</span>
                                <span className="font-medium text-slate-700 dark:text-slate-300">
                                  {booking.roomName}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </Layout>
  );
}
