import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Calendar, Clock, Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import {
  DURATION_OPTIONS,
  buildLocalSlotDate,
  formatDateLong,
  formatMinutesLabel,
  formatTime,
  generateDaySlotTimes,
  toLocalDateInputValue,
} from '../lib/dates';
import type { BookingDto } from '../types';

interface CreateBookingModalProps {
  open: boolean;
  roomName: string;
  startUtc: string | null;
  endUtc: string | null;
  onClose: () => void;
  onConfirm: (title: string) => Promise<void>;
}

export function CreateBookingModal({
  open,
  roomName,
  startUtc,
  endUtc,
  onClose,
  onConfirm,
}: CreateBookingModalProps) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle('');
      setError(null);
    }
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Введіть тему зустрічі.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(title.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося створити бронювання.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Підтвердити бронювання"
      description={`Кімната «${roomName}»`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {startUtc && endUtc && (
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-900 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-200">
            <span className="inline-flex items-center gap-1.5 font-medium capitalize">
              <Calendar className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              {formatDateLong(startUtc)}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
              <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              {formatTime(startUtc)} – {formatTime(endUtc)}
            </span>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Назва / тема зустрічі
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Наприклад, Щотижневий синк команди"
            required
            autoFocus
            maxLength={200}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Інші користувачі бачитимуть слот як «Зайнято» — назва доступна лише вам і адміністраторам.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Скасувати
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Забронювати
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface RescheduleBookingModalProps {
  booking: BookingDto | null;
  onClose: () => void;
  onSubmit: (data: { startUtc: string; endUtc: string; title: string }) => Promise<void>;
}

const ALL_TIMES = generateDaySlotTimes();

export function RescheduleBookingModal({
  booking,
  onClose,
  onSubmit,
}: RescheduleBookingModalProps) {
  const [title, setTitle] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [startMinutes, setStartMinutes] = useState(540);
  const [duration, setDuration] = useState(60);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (booking) {
      const start = new Date(booking.startUtc);
      const end = new Date(booking.endUtc);
      setTitle(booking.title);
      setDateStr(toLocalDateInputValue(start));
      setStartMinutes(start.getHours() * 60 + start.getMinutes());
      const diff = Math.round((end.getTime() - start.getTime()) / 60000);
      setDuration(DURATION_OPTIONS.some((o) => o.value === diff) ? diff : 60);
      setError(null);
    }
  }, [booking]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dateStr || !title.trim()) {
      setError('Заповніть усі обовʼязкові поля.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const startDate = buildLocalSlotDate(dateStr, startMinutes);
      const endDate = new Date(startDate.getTime() + duration * 60000);
      await onSubmit({
        startUtc: startDate.toISOString(),
        endUtc: endDate.toISOString(),
        title: title.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося перенести бронювання.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(booking)}
      onClose={onClose}
      title="Перенести або змінити зустріч"
      description={booking?.roomName ? `Кімната «${booking.roomName}»` : undefined}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Назва зустрічі
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={200}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Нова дата
            </label>
            <input
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Час початку
            </label>
            <select
              value={startMinutes}
              onChange={(e) => setStartMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {ALL_TIMES.map((m) => (
                <option key={m} value={m}>
                  {formatMinutesLabel(m)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Тривалість
            </label>
            <select
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {DURATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Скасувати
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Зберегти зміни
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface CancelBookingModalProps {
  open: boolean;
  label: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function CancelBookingModal({ open, label, onClose, onConfirm }: CancelBookingModalProps) {
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Скасувати бронювання?" maxWidthClass="max-w-sm">
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-rose-100 bg-rose-50/70 p-3.5 text-sm text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
          <p>
            Ви дійсно хочете скасувати <strong>{label}</strong>? Цей слот одразу стане доступним для
            інших користувачів.
          </p>
        </div>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Назад
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirm()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Так, скасувати
          </button>
        </div>
      </div>
    </Modal>
  );
}
