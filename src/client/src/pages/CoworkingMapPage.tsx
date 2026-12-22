import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Clock,
  Coffee,
  DoorOpen,
  ExternalLink,
  Loader2,
  MapPin,
  Monitor,
  Sparkles,
  Users,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { CancelBookingModal, CreateBookingModal } from '../components/BookingModals';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { ApiError, apiRequest } from '../lib/api';
import {
  DURATION_OPTIONS,
  buildLocalSlotDate,
  formatMinutesLabel,
  formatTime,
  generateDaySlotTimes,
  intervalsOverlap,
  toLocalDateInputValue,
} from '../lib/dates';
import { SpaceType, type BookingDto, type RoomDto, type RoomSlotDto } from '../types';

const TIME_OPTIONS = generateDaySlotTimes();

export function CoworkingMapPage() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();

  const [spaces, setSpaces] = useState<RoomDto[]>([]);
  const [availability, setAvailability] = useState<Record<string, RoomSlotDto[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedDay, setSelectedDay] = useState<string>(() => toLocalDateInputValue());
  const [startMinutes, setStartMinutes] = useState<number>(() => {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    const rounded = Math.ceil(mins / 30) * 30;
    return Math.min(Math.max(rounded, 8 * 60), 19 * 60);
  });
  const [duration, setDuration] = useState<number>(60);
  const [selectedSpace, setSelectedSpace] = useState<RoomDto | null>(null);

  const [bookingModalSpace, setBookingModalSpace] = useState<RoomDto | null>(null);
  const [cancelTarget, setCancelTarget] = useState<RoomSlotDto | null>(null);

  const windowRange = useMemo(() => {
    const start = buildLocalSlotDate(selectedDay, startMinutes);
    const end = new Date(start.getTime() + duration * 60000);
    return {
      startMs: start.getTime(),
      endMs: end.getTime(),
      startUtc: start.toISOString(),
      endUtc: end.toISOString(),
    };
  }, [selectedDay, startMinutes, duration]);

  const loadMapData = useCallback(
    async (isInitial = false) => {
      if (isInitial) setLoading(true);
      else setRefreshing(true);

      try {
        const roomsData = await apiRequest<RoomDto[]>('/api/rooms');
        setSpaces(roomsData);
        setSelectedSpace((prev) => prev ?? roomsData[0] ?? null);

        const slotsEntries = await Promise.all(
          roomsData.map(async (space) => {
            try {
              const slots = await apiRequest<RoomSlotDto[]>(
                `/api/rooms/${space.id}/availability?from=${encodeURIComponent(windowRange.startUtc)}&to=${encodeURIComponent(windowRange.endUtc)}`,
              );
              return [space.id, slots] as const;
            } catch {
              return [space.id, [] as RoomSlotDto[]] as const;
            }
          }),
        );
        setAvailability(Object.fromEntries(slotsEntries));
      } catch (err) {
        toast.error(
          'Не вдалося завантажити карту коворкінгу',
          err instanceof Error ? err.message : undefined,
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [windowRange.startUtc, windowRange.endUtc, toast],
  );

  useEffect(() => {
    void loadMapData(true);
  }, [loadMapData]);

  const getSpaceStatus = useCallback(
    (space: RoomDto) => {
      const slots = availability[space.id] ?? [];
      const conflict = slots.find((s) =>
        intervalsOverlap(
          windowRange.startMs,
          windowRange.endMs,
          new Date(s.startUtc).getTime(),
          new Date(s.endUtc).getTime(),
        ),
      );

      if (!conflict) return { state: 'free' as const, conflict: null };
      const isMine = Boolean(user && conflict.userId === user.userId);
      return { state: isMine ? ('mine' as const) : ('taken' as const), conflict };
    },
    [availability, windowRange.startMs, windowRange.endMs, user],
  );

  const stats = useMemo(() => {
    let freeRooms = 0;
    let totalRooms = 0;
    let freeDesks = 0;
    let totalDesks = 0;

    for (const s of spaces) {
      const { state } = getSpaceStatus(s);
      if (s.type === SpaceType.Desk) {
        totalDesks++;
        if (state === 'free') freeDesks++;
      } else {
        totalRooms++;
        if (state === 'free') freeRooms++;
      }
    }
    return { freeRooms, totalRooms, freeDesks, totalDesks };
  }, [spaces, getSpaceStatus]);

  const meetingRooms = useMemo(
    () => spaces.filter((s) => s.type !== SpaceType.Desk),
    [spaces],
  );

  const quietDesks = useMemo(
    () =>
      spaces.filter(
        (s) => s.type === SpaceType.Desk && (s.zone ?? '').toLowerCase().includes('тих'),
      ),
    [spaces],
  );

  const openSpaceDesks = useMemo(
    () =>
      spaces.filter(
        (s) => s.type === SpaceType.Desk && !(s.zone ?? '').toLowerCase().includes('тих'),
      ),
    [spaces],
  );

  const handleConfirmBooking = async (title: string) => {
    if (!bookingModalSpace) return;
    try {
      await apiRequest<BookingDto>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          roomId: bookingModalSpace.id,
          title,
          startUtc: windowRange.startUtc,
          endUtc: windowRange.endUtc,
        }),
      });
      toast.success(
        bookingModalSpace.type === SpaceType.Desk
          ? 'Робоче місце заброньовано!'
          : 'Кімнату заброньовано!',
        `${bookingModalSpace.name} · ${formatTime(windowRange.startUtc)} – ${formatTime(windowRange.endUtc)}`,
      );
      await loadMapData(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await loadMapData(false);
      }
      throw err;
    }
  };

  const handleCancelBooking = async () => {
    if (!cancelTarget) return;
    await apiRequest<void>(`/api/bookings/${cancelTarget.bookingId}`, { method: 'DELETE' });
    toast.success('Бронювання скасовано', 'Місце знову вільне на карті.');
    await loadMapData(false);
  };

  const renderSpaceCard = (space: RoomDto) => {
    const { state } = getSpaceStatus(space);
    const isDesk = space.type === SpaceType.Desk;
    const isSelected = selectedSpace?.id === space.id;

    const statusClasses =
      state === 'mine'
        ? 'border-indigo-500 bg-indigo-50 text-indigo-900 ring-indigo-500/25 dark:border-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-100'
        : state === 'taken'
          ? 'border-slate-300 bg-slate-200/80 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
          : 'border-emerald-400 bg-white text-slate-900 hover:border-indigo-500 hover:shadow-md dark:border-emerald-500/50 dark:bg-slate-900 dark:text-white';

    return (
      <button
        key={space.id}
        type="button"
        onClick={() => setSelectedSpace(space)}
        onDoubleClick={() => {
          if (state === 'free') setBookingModalSpace(space);
        }}
        className={`flex flex-col justify-between rounded-xl border-2 p-3 text-left shadow-xs transition-all ${statusClasses} ${
          isSelected ? 'ring-4 scale-[1.02]' : ''
        } ${isDesk ? 'min-h-[88px]' : 'min-h-[112px]'}`}
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5 text-sm font-bold truncate">
            {isDesk ? (
              <Monitor className="h-4 w-4 shrink-0" />
            ) : (
              <DoorOpen className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">{space.name}</span>
          </span>
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              state === 'mine'
                ? 'bg-indigo-600'
                : state === 'taken'
                  ? 'bg-slate-400'
                  : 'bg-emerald-500'
            }`}
          />
        </div>

        <div className="mt-2 w-full">
          <p className="truncate text-[11px] opacity-80">
            {isDesk ? '1 особа' : `До ${space.capacity} осіб`}
          </p>
          <p
            className={`mt-0.5 text-xs font-bold ${
              state === 'mine'
                ? 'text-indigo-700 dark:text-indigo-300'
                : state === 'taken'
                  ? 'text-slate-500'
                  : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {state === 'mine' ? 'Ваше місце' : state === 'taken' ? 'Зайнято' : 'Вільно'}
          </p>
        </div>
      </button>
    );
  };

  const selectedStatus = selectedSpace ? getSpaceStatus(selectedSpace) : null;

  return (
    <Layout
      title="Інтерактивна карта коворкінгу"
      subtitle="Оберіть дату й час та натисніть на вільне робоче місце або кімнату на плані поверху"
    >
      <div className="space-y-6">
        {/* Top Time & Availability Controls */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-indigo-500" />
              <input
                type="date"
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-500" />
              <select
                value={startMinutes}
                onChange={(e) => setStartMinutes(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {TIME_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    З {formatMinutesLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDuration(opt.value)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    duration === opt.value
                      ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Вільно місць: {stats.freeDesks}/{stats.totalDesks}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300">
              <span className="h-2 w-2 rounded-full bg-sky-500" />
              Вільно кімнат: {stats.freeRooms}/{stats.totalRooms}
            </span>
            {refreshing && <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />}
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-[380px] items-center justify-center rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Visual Floor Map */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs xl:col-span-8 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  План 1-го поверху · {formatTime(windowRange.startUtc)} –{' '}
                  {formatTime(windowRange.endUtc)}
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Вільно
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" /> Ваше
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" /> Зайнято
                  </span>
                </div>
              </div>

              <div
                className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-700 dark:bg-slate-950"
                style={{
                  backgroundImage: 'radial-gradient(rgba(148,163,184,0.28) 1px, transparent 1px)',
                  backgroundSize: '22px 22px',
                }}
              >
                {/* Top Zone: Meeting Rooms */}
                <section className="rounded-2xl border-2 border-dashed border-indigo-200/90 bg-indigo-50/35 p-4 dark:border-indigo-500/25 dark:bg-indigo-500/5">
                  <div className="mb-3">
                    <span className="inline-block rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700 shadow-2xs dark:bg-slate-900 dark:text-indigo-300">
                      Зона переговорних кімнат
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {meetingRooms.map(renderSpaceCard)}
                  </div>
                </section>

                {/* Bottom Zones: Quiet Desks + Coffee Lounge + Open Space Desks */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-11">
                  {/* Quiet Zone */}
                  <section className="rounded-2xl border-2 border-dashed border-emerald-200/90 bg-emerald-50/35 p-4 lg:col-span-5 dark:border-emerald-500/25 dark:bg-emerald-500/5">
                    <div className="mb-3">
                      <span className="inline-block rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 shadow-2xs dark:bg-slate-900 dark:text-emerald-300">
                        Тиха зона · Індивідуальні місця
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {quietDesks.map(renderSpaceCard)}
                    </div>
                  </section>

                  {/* Coffee & Lounge */}
                  <div className="flex flex-row items-center justify-center gap-2 rounded-2xl border border-amber-200/90 bg-amber-50/60 p-3 text-center lg:col-span-1 lg:flex-col dark:border-amber-500/25 dark:bg-amber-500/5">
                    <Coffee className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    <span className="text-[10px] font-bold uppercase leading-tight tracking-wide text-amber-700 dark:text-amber-300">
                      Кава &amp; Lounge
                    </span>
                  </div>

                  {/* Open Space */}
                  <section className="rounded-2xl border-2 border-dashed border-sky-200/90 bg-sky-50/35 p-4 lg:col-span-5 dark:border-sky-500/25 dark:bg-sky-500/5">
                    <div className="mb-3">
                      <span className="inline-block rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-sky-700 shadow-2xs dark:bg-slate-900 dark:text-sky-300">
                        Open Space · Місця біля вікна
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {openSpaceDesks.map(renderSpaceCard)}
                    </div>
                  </section>
                </div>
              </div>
            </div>

            {/* Right Inspector Panel */}
            <aside className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs xl:col-span-4 dark:border-slate-800 dark:bg-slate-900">
              {selectedSpace && selectedStatus ? (
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                          selectedSpace.type === SpaceType.Desk
                            ? 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400'
                            : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400'
                        }`}
                      >
                        {selectedSpace.type === SpaceType.Desk ? (
                          <Monitor className="h-6 w-6" />
                        ) : (
                          <DoorOpen className="h-6 w-6" />
                        )}
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          {selectedSpace.type === SpaceType.Desk
                            ? 'Індивідуальне місце'
                            : 'Переговорна кімната'}
                        </span>
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                          {selectedSpace.name}
                        </h2>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-sm dark:border-slate-800 dark:bg-slate-800/40">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Статус у вікні:</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          selectedStatus.state === 'mine'
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                            : selectedStatus.state === 'taken'
                              ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                        }`}
                      >
                        {selectedStatus.state === 'mine'
                          ? 'Заброньовано вами'
                          : selectedStatus.state === 'taken'
                            ? 'Зайнято'
                            : 'Вільно для броні'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Обраний час:</span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatTime(windowRange.startUtc)} – {formatTime(windowRange.endUtc)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Місткість:</span>
                      <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                        <Users className="h-4 w-4 text-slate-400" />
                        {selectedSpace.type === SpaceType.Desk
                          ? '1 особа'
                          : `До ${selectedSpace.capacity} осіб`}
                      </span>
                    </div>
                    {selectedSpace.zone && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Зона:</span>
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {selectedSpace.zone}
                        </span>
                      </div>
                    )}
                    {selectedSpace.location && (
                      <div className="flex items-start justify-between gap-3">
                        <span className="shrink-0 text-slate-500 dark:text-slate-400">Опис:</span>
                        <span className="inline-flex items-center gap-1 text-right font-medium text-slate-800 dark:text-slate-200">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          {selectedSpace.location}
                        </span>
                      </div>
                    )}
                  </div>

                  {selectedStatus.conflict && (
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-xs dark:border-indigo-500/20 dark:bg-indigo-500/10">
                      <p className="font-semibold text-indigo-900 dark:text-indigo-200">
                        {selectedStatus.conflict.title || 'Зайнято іншим користувачем'}
                      </p>
                      <p className="mt-1 tabular-nums text-indigo-700/80 dark:text-indigo-300/80">
                        Слот: {formatTime(selectedStatus.conflict.startUtc)} –{' '}
                        {formatTime(selectedStatus.conflict.endUtc)}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2.5 pt-2">
                    {selectedStatus.state === 'free' && (
                      <button
                        type="button"
                        onClick={() => setBookingModalSpace(selectedSpace)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/25 transition hover:bg-indigo-700"
                      >
                        {selectedSpace.type === SpaceType.Desk
                          ? 'Забронювати це місце'
                          : 'Забронювати цю кімнату'}
                      </button>
                    )}

                    {selectedStatus.conflict && (selectedStatus.state === 'mine' || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(selectedStatus.conflict!)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                      >
                        Скасувати бронювання
                      </button>
                    )}

                    <Link
                      to={`/rooms/${selectedSpace.id}`}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      Повний розклад на день
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-sm text-slate-500">
                  Оберіть місце або кімнату на карті, щоб побачити деталі.
                </div>
              )}

              <p className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-400 dark:border-slate-800">
                Порада: подвійний клік по вільному місцю на карті одразу відкриває форму бронювання.
              </p>
            </aside>
          </div>
        )}
      </div>

      <CreateBookingModal
        open={Boolean(bookingModalSpace)}
        roomName={bookingModalSpace?.name ?? ''}
        startUtc={windowRange.startUtc}
        endUtc={windowRange.endUtc}
        onClose={() => setBookingModalSpace(null)}
        onConfirm={handleConfirmBooking}
      />

      <CancelBookingModal
        open={Boolean(cancelTarget)}
        label={
          cancelTarget
            ? `${cancelTarget.title || 'бронювання'} (${formatTime(cancelTarget.startUtc)} – ${formatTime(cancelTarget.endUtc)})`
            : 'це бронювання'
        }
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelBooking}
      />
    </Layout>
  );
}
