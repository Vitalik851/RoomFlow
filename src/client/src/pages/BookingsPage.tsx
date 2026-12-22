import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  Edit3,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { CancelBookingModal, RescheduleBookingModal } from '../components/BookingModals';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../lib/api';
import { formatDateShort, formatDayNumber, formatDuration, formatTime } from '../lib/dates';
import { BookingStatus, type BookingDto } from '../types';

export function BookingsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'active' | 'cancelled'>('active');
  const [search, setSearch] = useState('');

  const [rescheduleTarget, setRescheduleTarget] = useState<BookingDto | null>(null);
  const [cancelTarget, setCancelTarget] = useState<BookingDto | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const from = new Date();
      from.setDate(from.getDate() - 7);
      const to = new Date();
      to.setDate(to.getDate() + 90);
      const url = `/api/bookings?includeCancelled=true&from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
      const data = await apiRequest<BookingDto[]>(url);
      setBookings(data);
    } catch (err) {
      toast.error(
        'Не вдалося завантажити бронювання',
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings
      .filter((b) =>
        tab === 'active'
          ? b.status === BookingStatus.Confirmed
          : b.status === BookingStatus.Cancelled,
      )
      .filter(
        (b) =>
          !q ||
          b.title.toLowerCase().includes(q) ||
          (b.roomName ?? '').toLowerCase().includes(q),
      )
      .sort((a, b) => new Date(b.startUtc).getTime() - new Date(a.startUtc).getTime());
  }, [bookings, tab, search]);

  const activeCount = bookings.filter((b) => b.status === BookingStatus.Confirmed).length;
  const cancelledCount = bookings.filter((b) => b.status === BookingStatus.Cancelled).length;

  const handleReschedule = async (data: { startUtc: string; endUtc: string; title: string }) => {
    if (!rescheduleTarget) return;
    await apiRequest<BookingDto>(`/api/bookings/${rescheduleTarget.id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    toast.success('Бронювання оновлено', `${formatTime(data.startUtc)} – ${formatTime(data.endUtc)}`);
    await loadBookings();
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    await apiRequest<void>(`/api/bookings/${cancelTarget.id}`, { method: 'DELETE' });
    toast.success('Бронювання скасовано');
    await loadBookings();
  };

  return (
    <Layout
      title={isAdmin ? 'Усі бронювання' : 'Мої бронювання'}
      subtitle="Переглядайте, переносьте або скасовуйте заплановані зустрічі"
      actions={
        <Link
          to="/rooms"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700"
        >
          <CalendarPlus className="h-4 w-4" />
          Нове бронювання
        </Link>
      }
    >
      {/* Tabs & search */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
              tab === 'active'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Активні ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('cancelled')}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
              tab === 'cancelled'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Скасовані ({cancelledCount})
          </button>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пошук за темою або кімнатою..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[260px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-slate-700 dark:bg-slate-900">
          <CalendarDays className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            {tab === 'active' ? 'Активних бронювань немає' : 'Скасованих бронювань немає'}
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {tab === 'active'
              ? 'Оберіть вільний слот у каталозі кімнат, щоб створити зустріч.'
              : 'Усі скасовані бронювання зʼявлятимуться у цій вкладці.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((booking) => {
            const { day, month } = formatDayNumber(booking.startUtc);
            const isCancelled = booking.status === BookingStatus.Cancelled;
            const isPast = new Date(booking.endUtc).getTime() < Date.now();

            return (
              <div
                key={booking.id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border ${
                      isCancelled
                        ? 'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                        : 'border-indigo-100 bg-indigo-50/80 text-indigo-700 dark:border-indigo-500/20 dark:bg-indigo-500/15 dark:text-indigo-300'
                    }`}
                  >
                    <span className="text-lg font-bold leading-none tabular-nums">{day}</span>
                    <span className="mt-0.5 text-[10px] font-semibold uppercase">{month}</span>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`text-base font-bold ${
                          isCancelled
                            ? 'text-slate-500 line-through dark:text-slate-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {booking.title}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isCancelled
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                            : isPast
                              ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        }`}
                      >
                        {isCancelled ? 'Скасовано' : isPast ? 'Завершено' : 'Підтверджено'}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Clock className="h-4 w-4" />
                        {formatTime(booking.startUtc)} – {formatTime(booking.endUtc)} (
                        {formatDuration(booking.startUtc, booking.endUtc)})
                      </span>
                      {booking.roomName && (
                        <Link
                          to={`/rooms/${booking.roomId}`}
                          className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          {booking.roomName}
                        </Link>
                      )}
                      {isCancelled && booking.cancelledUtc && (
                        <span className="text-xs text-slate-400">
                          Скасовано {formatDateShort(booking.cancelledUtc)} о{' '}
                          {formatTime(booking.cancelledUtc)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {!isCancelled && !isPast && (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRescheduleTarget(booking)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Перенести
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelTarget(booking)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Скасувати
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <RescheduleBookingModal
        booking={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onSubmit={handleReschedule}
      />

      <CancelBookingModal
        open={Boolean(cancelTarget)}
        label={
          cancelTarget
            ? `«${cancelTarget.title}» (${formatTime(cancelTarget.startUtc)} – ${formatTime(cancelTarget.endUtc)})`
            : 'це бронювання'
        }
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
      />
    </Layout>
  );
}
