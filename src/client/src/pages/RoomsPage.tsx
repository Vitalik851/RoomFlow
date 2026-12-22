import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, DoorOpen, Loader2, Map as MapIcon, MapPin, Monitor, Search, Users } from 'lucide-react';
import { Layout } from '../components/Layout';
import { apiRequest } from '../lib/api';
import { SpaceType, type RoomDto, type RoomSlotDto } from '../types';

export function RoomsPage() {
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [busyNowMap, setBusyNowMap] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'rooms' | 'desks'>('all');
  const [minCapacity, setMinCapacity] = useState<number>(0);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const now = new Date();
        const soon = new Date(now.getTime() + 60 * 60 * 1000);
        const data = await apiRequest<RoomDto[]>('/api/rooms');
        if (!active) return;
        setRooms(data);

        const statuses = await Promise.all(
          data.map(async (room) => {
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
        if (active) setBusyNowMap(Object.fromEntries(statuses));
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      const matchesType =
        typeFilter === 'all' ||
        (typeFilter === 'rooms' && r.type !== SpaceType.Desk) ||
        (typeFilter === 'desks' && r.type === SpaceType.Desk);

      const matchesQuery =
        !q ||
        r.name.toLowerCase().includes(q) ||
        (r.location ?? '').toLowerCase().includes(q) ||
        (r.zone ?? '').toLowerCase().includes(q);
      const matchesCap = r.capacity >= minCapacity;
      return matchesType && matchesQuery && matchesCap;
    });
  }, [rooms, typeFilter, search, minCapacity]);

  return (
    <Layout
      title="Кімнати та робочі місця"
      subtitle="Оберіть переговорну кімнату або індивідуальне місце в коворкінгу"
      actions={
        <Link
          to="/map"
          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
        >
          <MapIcon className="h-4 w-4" />
          Карта коворкінгу
        </Link>
      }
    >
      {/* Filters */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTypeFilter('all')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              typeFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Усі ({rooms.length})
          </button>
          <button
            type="button"
            onClick={() => setTypeFilter('rooms')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              typeFilter === 'rooms'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Кімнати ({rooms.filter((r) => r.type !== SpaceType.Desk).length})
          </button>
          <button
            type="button"
            onClick={() => setTypeFilter('desks')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              typeFilter === 'desks'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Робочі місця ({rooms.filter((r) => r.type === SpaceType.Desk).length})
          </button>
        </div>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пошук за назвою, зоною або обладнанням..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
            Місткість:
          </label>
          <select
            value={minCapacity}
            onChange={(e) => setMinCapacity(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value={0}>Будь-яка</option>
            <option value={4}>від 4 осіб</option>
            <option value={8}>від 8 осіб</option>
            <option value={12}>від 12 осіб</option>
            <option value={20}>від 20 осіб</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[260px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-slate-700 dark:bg-slate-900">
          <DoorOpen className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            Ресурсів не знайдено
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Спробуйте змінити параметри пошуку або фільтр.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((room) => {
            const isBusy = busyNowMap[room.id];
            const isDesk = room.type === SpaceType.Desk;
            return (
              <div
                key={room.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-lg hover:shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                        isDesk
                          ? 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400'
                          : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400'
                      }`}
                    >
                      {isDesk ? <Monitor className="h-5 w-5" /> : <DoorOpen className="h-5 w-5" />}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                        isBusy
                          ? 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isBusy ? 'bg-slate-400' : 'bg-emerald-500'
                        }`}
                      />
                      {isBusy ? 'Зайнято зараз' : 'Вільно зараз'}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      {room.name}
                    </h2>
                    {room.zone && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {room.zone}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-4 w-4" />
                      {isDesk ? '1 особа (індивідуальне)' : `До ${room.capacity} осіб`}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4" />
                      {room.location || 'Локацію не вказано'}
                    </span>
                  </div>
                </div>

                <Link
                  to={`/rooms/${room.id}`}
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition group-hover:border-indigo-600 group-hover:bg-indigo-600 group-hover:text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:group-hover:border-indigo-500 dark:group-hover:bg-indigo-600"
                >
                  {isDesk ? 'Забронювати місце' : 'Відкрити календар'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </Layout>
  );
}
