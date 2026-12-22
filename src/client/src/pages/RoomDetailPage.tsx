import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Trash2,
  Users,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { CancelBookingModal, CreateBookingModal } from '../components/BookingModals';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useBookingHub } from '../hooks/useBookingHub';
import { ApiError, apiRequest } from '../lib/api';
import {
  DURATION_OPTIONS,
  addDays,
  buildLocalSlotDate,
  formatDateLong,
  formatMinutesLabel,
  formatTime,
  generateDaySlotTimes,
  getDayBoundsUtc,
  intervalsOverlap,
  toLocalDateInputValue,
} from '../lib/dates';
import type { BookingDto, RoomDto, RoomSlotDto } from '../types';

const DAY_SLOTS = generateDaySlotTimes();

export function RoomDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, isAdmin } = useAuth();
  const toast = useToast();

  const [room, setRoom] = useState<RoomDto | null>(null);
  const [slots, setSlots] = useState<RoomSlotDto[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>(() => toLocalDateInputValue());
  const [duration, setDuration] = useState<number>(60);
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [draftRange, setDraftRange] = useState<{ startUtc: string; endUtc: string } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<RoomSlotDto | null>(null);

  const loadAvailability = useCallback(async () => {
    if (!id) return;
    setSlotsLoading(true);
    try {
      const { fromUtc, toUtc } = getDayBoundsUtc(selectedDay);
      const data = await apiRequest<RoomSlotDto[]>(
        `/api/rooms/${id}/availability?from=${encodeURIComponent(fromUtc)}&to=${encodeURIComponent(toUtc)}`,
      );
      setSlots(data);
    } catch (err) {
      toast.error(
        'Помилка завантаження розкладу',
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setSlotsLoading(false);
    }
  }, [id, selectedDay, toast]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    apiRequest<RoomDto>(`/api/rooms/${id}`)
      .then((data) => {
        if (active) setRoom(data);
      })
      .catch(() => {
        if (active) setRoom(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    void loadAvailability();
  }, [loadAvailability]);

  const hubStatus = useBookingHub({
    roomId: id,
    enabled: Boolean(id),
    onBookingCreated: () => {
      void loadAvailability();
    },
    onBookingUpdated: () => {
      void loadAvailability();
    },
    onBookingCancelled: () => {
      void loadAvailability();
    },
  });

  const handleConfirmBooking = async (title: string) => {
    if (!id || !draftRange) return;
    try {
      await apiRequest<BookingDto>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          roomId: id,
          title,
          startUtc: draftRange.startUtc,
          endUtc: draftRange.endUtc,
        }),
      });
      toast.success(
        'Зустріч заброньовано!',
        `${formatTime(draftRange.startUtc)} – ${formatTime(draftRange.endUtc)}`,
      );
      await loadAvailability();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await loadAvailability();
      }
      throw err;
    }
  };

  const handleCancelBooking = async () => {
    if (!cancelTarget) return;
    try {
      await apiRequest<void>(`/api/bookings/${cancelTarget.bookingId}`, { method: 'DELETE' });
      toast.success('Бронювання скасовано', 'Слот знову доступний для бронювання.');
      await loadAvailability();
    } catch (err) {
      toast.error(
        'Не вдалося скасувати',
        err instanceof Error ? err.message : undefined,
      );
    }
  };

  const slotCards = useMemo(() => {
    const nowMs = Date.now();
    return DAY_SLOTS.map((startMin) => {
      const startDate = buildLocalSlotDate(selectedDay, startMin);
      const endDate = new Date(startDate.getTime() + 30 * 60000);
      const durationEndDate = new Date(startDate.getTime() + duration * 60000);

      const occupying = slots.find((s) =>
        intervalsOverlap(
          startDate.getTime(),
          endDate.getTime(),
          new Date(s.startUtc).getTime(),
          new Date(s.endUtc).getTime(),
        ),
      );

      const wouldConflict =
        !occupying &&
        slots.some((s) =>
          intervalsOverlap(
            startDate.getTime(),
            durationEndDate.getTime(),
            new Date(s.startUtc).getTime(),
            new Date(s.endUtc).getTime(),
          ),
        );

      const isPast = startDate.getTime() < nowMs - 60000;
      const isMine = Boolean(occupying && user && occupying.userId === user.userId);
      const canCancel = Boolean(occupying && (isMine || isAdmin));

      return {
        startMin,
        startDate,
        durationEndDate,
        occupying,
        wouldConflict,
        isPast,
        isMine,
        canCancel,
      };
    });
  }, [selectedDay, duration, slots, user, isAdmin]);

  if (loading) {
    return (
      <Layout title="Календар кімнати">
        <div className="flex min-h-[300px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      </Layout>
    );
  }

  if (!room) {
    return (
      <Layout title="Кімнату не знайдено">
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-slate-600 dark:text-slate-400">
            Такої кімнати не існує або вона була видалена.
          </p>
          <Link
            to="/rooms"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" /> До каталогу кімнат
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout
      title={room.name}
      subtitle="Інтерактивний розклад із живим оновленням через SignalR"
      hubStatus={hubStatus}
    >
      <div className="space-y-6">
        {/* Room summary bar */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              to="/rooms"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Назад
            </Link>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{room.name}</h2>
                {!room.isActive && (
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                    Деактивована
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4" /> До {room.capacity} осіб
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" /> {room.location || 'Локацію не вказано'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Вільно
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
              <span className="h-2 w-2 rounded-full bg-indigo-500" /> Ваше
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <span className="h-2 w-2 rounded-full bg-slate-400" /> Зайнято
            </span>
          </div>
        </div>

        {/* Date & Duration controls */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDay((d) => addDays(d, -1))}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Попередній день"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              onClick={() => setSelectedDay((d) => addDays(d, 1))}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Наступний день"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDay(toLocalDateInputValue())}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Сьогодні
            </button>
            <span className="ml-2 hidden items-center gap-1.5 text-sm font-medium capitalize text-slate-600 sm:inline-flex dark:text-slate-300">
              <CalendarDays className="h-4 w-4 text-indigo-500" />
              {formatDateLong(selectedDay)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5" /> Тривалість:
            </span>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDuration(opt.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    duration === opt.value
                      ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Slot Grid */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          {slotsLoading ? (
            <div className="flex min-h-[260px] items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {slotCards.map((slot) => {
                const timeLabel = formatMinutesLabel(slot.startMin);
                const endLabel = formatMinutesLabel(slot.startMin + 30);

                if (slot.occupying) {
                  return (
                    <div
                      key={slot.startMin}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                        slot.isMine
                          ? 'border-indigo-200 bg-indigo-50/70 dark:border-indigo-500/30 dark:bg-indigo-500/10'
                          : 'border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                          {timeLabel} – {endLabel}
                        </span>
                        {slot.canCancel && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(slot.occupying!)}
                            title="Скасувати бронювання"
                            className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-500/20 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p
                        className={`mt-1.5 truncate text-xs font-medium ${
                          slot.isMine
                            ? 'text-indigo-700 dark:text-indigo-300'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {slot.occupying.title || 'Зайнято'}
                      </p>
                      <p className="mt-0.5 text-[11px] tabular-nums text-slate-400">
                        Зустріч: {formatTime(slot.occupying.startUtc)} –{' '}
                        {formatTime(slot.occupying.endUtc)}
                      </p>
                    </div>
                  );
                }

                const disabled = !room.isActive || slot.isPast || slot.wouldConflict;

                return (
                  <button
                    key={slot.startMin}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      setDraftRange({
                        startUtc: slot.startDate.toISOString(),
                        endUtc: slot.durationEndDate.toISOString(),
                      })
                    }
                    className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                      disabled
                        ? 'cursor-not-allowed border-slate-100 bg-slate-50/70 opacity-55 dark:border-slate-800 dark:bg-slate-900/40'
                        : 'border-emerald-200/80 bg-white hover:border-indigo-500 hover:bg-indigo-50/40 hover:shadow-sm dark:border-emerald-500/25 dark:bg-slate-900 dark:hover:border-indigo-400 dark:hover:bg-indigo-500/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {timeLabel} – {endLabel}
                      </span>
                      {!disabled && (
                        <span className="h-2 w-2 rounded-full bg-emerald-500 group-hover:bg-indigo-500" />
                      )}
                    </div>
                    <p
                      className={`mt-1.5 text-xs font-medium ${
                        disabled
                          ? 'text-slate-400'
                          : 'text-emerald-600 group-hover:text-indigo-700 dark:text-emerald-400 dark:group-hover:text-indigo-300'
                      }`}
                    >
                      {!room.isActive
                        ? 'Недоступна'
                        : slot.isPast
                          ? 'Минулий час'
                          : slot.wouldConflict
                            ? `Не вистачає ${duration} хв`
                            : 'Вільно · натисніть для броні'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <CreateBookingModal
        open={Boolean(draftRange)}
        roomName={room.name}
        startUtc={draftRange?.startUtc ?? null}
        endUtc={draftRange?.endUtc ?? null}
        onClose={() => setDraftRange(null)}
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
