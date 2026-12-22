import { useEffect, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { SpaceType, type CreateRoomPayload, type RoomDto, type SpaceTypeValue } from '../types';

interface RoomModalProps {
  open: boolean;
  room: RoomDto | null;
  onClose: () => void;
  onSubmit: (data: CreateRoomPayload) => Promise<void>;
}

export function RoomModal({ open, room, onClose, onSubmit }: RoomModalProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<SpaceTypeValue>(SpaceType.MeetingRoom);
  const [capacity, setCapacity] = useState('8');
  const [location, setLocation] = useState('');
  const [zone, setZone] = useState('');
  const [mapX, setMapX] = useState('');
  const [mapY, setMapY] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName(room?.name ?? '');
      setType(room?.type ?? SpaceType.MeetingRoom);
      setCapacity(String(room?.capacity ?? 8));
      setLocation(room?.location ?? '');
      setZone(room?.zone ?? '');
      setMapX(room?.mapX != null ? String(room.mapX) : '');
      setMapY(room?.mapY != null ? String(room.mapY) : '');
      setError(null);
    }
  }, [open, room]);

  const handleTypeChange = (nextType: SpaceTypeValue) => {
    setType(nextType);
    if (nextType === SpaceType.Desk) {
      setCapacity('1');
    } else if (capacity === '1') {
      setCapacity('6');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedCap = type === SpaceType.Desk ? 1 : Number(capacity);
    if (!name.trim()) {
      setError('Вкажіть назву ресурсу.');
      return;
    }
    if (!Number.isInteger(parsedCap) || parsedCap < 1) {
      setError('Місткість має бути цілим числом більше 0.');
      return;
    }

    const parsedX = mapX.trim() ? Number(mapX) : null;
    const parsedY = mapY.trim() ? Number(mapY) : null;

    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        capacity: parsedCap,
        location: location.trim() || null,
        type,
        zone: zone.trim() || null,
        mapX: parsedX !== null && Number.isFinite(parsedX) ? parsedX : null,
        mapY: parsedY !== null && Number.isFinite(parsedY) ? parsedY : null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося зберегти ресурс.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={room ? 'Редагувати ресурс' : 'Новий ресурс коворкінгу'}
      description={
        room
          ? 'Змініть параметри кімнати чи робочого місця — зміни одразу відобразяться на карті.'
          : 'Додайте переговорну кімнату або індивідуальне робоче місце.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => handleTypeChange(SpaceType.MeetingRoom)}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              type === SpaceType.MeetingRoom
                ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            Переговорна кімната
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange(SpaceType.Desk)}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              type === SpaceType.Desk
                ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            Робоче місце (1 особа)
          </button>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            {type === SpaceType.Desk ? 'Назва / номер місця' : 'Назва кімнати'}
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={type === SpaceType.Desk ? 'Наприклад, Місце A-05' : 'Наприклад, Horizon'}
            required
            maxLength={200}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Місткість (осіб)
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              disabled={type === SpaceType.Desk}
              value={type === SpaceType.Desk ? '1' : capacity}
              onChange={(e) => setCapacity(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:disabled:bg-slate-800/60"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Зона коворкінгу
            </label>
            <input
              type="text"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              placeholder={type === SpaceType.Desk ? 'Тиха зона / Open Space' : 'Переговорні'}
              maxLength={100}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Опис / обладнання / поверх
          </label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={
              type === SpaceType.Desk ? 'Монітор 27", USB-C, біля вікна' : 'Поверх 1 · Проектор'
            }
            maxLength={200}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Координата X на карті (0–950)
            </label>
            <input
              type="number"
              min={0}
              max={1000}
              value={mapX}
              onChange={(e) => setMapX(e.target.value)}
              placeholder="Авто"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Координата Y на карті (0–550)
            </label>
            <input
              type="number"
              min={0}
              max={600}
              value={mapY}
              onChange={(e) => setMapY(e.target.value)}
              placeholder="Авто"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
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
            {room ? 'Зберегти зміни' : 'Створити'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
