import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  DoorOpen,
  Edit3,
  Loader2,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { CancelBookingModal } from '../components/BookingModals';
import { RoomModal } from '../components/RoomModal';
import { DeleteUserModal, UserModal } from '../components/UserModal';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../lib/api';
import { formatDateShort, formatDuration, formatTime } from '../lib/dates';
import {
  BookingStatus,
  type AdminUpdateUserPayload,
  type BookingDto,
  type RoomDto,
  type UserProfile,
} from '../types';

export function AdminPage() {
  const { user: currentUser, refreshProfile } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<'rooms' | 'bookings' | 'users'>('rooms');

  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [includeCancelled, setIncludeCancelled] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomDto | null>(null);
  const [cancelTarget, setCancelTarget] = useState<BookingDto | null>(null);

  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const from = new Date();
      from.setDate(from.getDate() - 14);
      const to = new Date();
      to.setDate(to.getDate() + 90);

      const [roomsData, bookingsData, usersData] = await Promise.all([
        apiRequest<RoomDto[]>('/api/rooms?includeInactive=true'),
        apiRequest<BookingDto[]>(
          `/api/bookings?includeCancelled=${includeCancelled}&from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`,
        ),
        apiRequest<UserProfile[]>('/api/users'),
      ]);
      setRooms(roomsData);
      setBookings(bookingsData);
      setUsers(usersData);
    } catch (err) {
      toast.error(
        'Помилка завантаження даних',
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setLoading(false);
    }
  }, [includeCancelled, toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const raw = userSearch.trim().toLowerCase();
    if (!raw) return users;
    const normalizedIdQuery = raw.startsWith('#') ? raw.slice(1) : raw;

    return users.filter((u) => {
      const fullName = `${u.firstName ?? ''} ${u.lastName ?? ''} ${u.displayName ?? ''}`.toLowerCase();
      const email = (u.email ?? u.userName ?? '').toLowerCase();
      const numStr = String(u.userNumber);
      return (
        numStr === normalizedIdQuery ||
        numStr.includes(normalizedIdQuery) ||
        u.userId.toLowerCase().includes(raw) ||
        fullName.includes(raw) ||
        email.includes(raw)
      );
    });
  }, [users, userSearch]);

  const handleSaveRoom = async (data: {
    name: string;
    capacity: number;
    location: string | null;
  }) => {
    if (editingRoom) {
      await apiRequest<RoomDto>(`/api/rooms/${editingRoom.id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      toast.success('Кімнату оновлено', data.name);
    } else {
      await apiRequest<RoomDto>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      toast.success('Кімнату створено', data.name);
    }
    await loadData();
  };

  const handleToggleActive = async (room: RoomDto) => {
    try {
      const action = room.isActive ? 'deactivate' : 'activate';
      await apiRequest<RoomDto>(`/api/rooms/${room.id}/${action}`, { method: 'POST' });
      toast.success(
        room.isActive ? 'Кімнату деактивовано' : 'Кімнату активовано',
        room.name,
      );
      await loadData();
    } catch (err) {
      toast.error(
        'Не вдалося змінити статус',
        err instanceof Error ? err.message : undefined,
      );
    }
  };

  const handleCancelBooking = async () => {
    if (!cancelTarget) return;
    await apiRequest<void>(`/api/bookings/${cancelTarget.id}`, { method: 'DELETE' });
    toast.success('Бронювання скасовано');
    await loadData();
  };

  const handleUpdateUser = async (data: AdminUpdateUserPayload) => {
    if (!editingUser) return;
    await apiRequest<UserProfile>(`/api/users/${editingUser.userId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    toast.success('Користувача оновлено', `${data.firstName} ${data.lastName}`);
    if (currentUser && editingUser.userId === currentUser.userId) {
      await refreshProfile();
    }
    await loadData();
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    try {
      await apiRequest<void>(`/api/users/${deletingUser.userId}`, { method: 'DELETE' });
      toast.success('Користувача видалено');
      await loadData();
    } catch (err) {
      toast.error(
        'Не вдалося видалити користувача',
        err instanceof Error ? err.message : undefined,
      );
    }
  };

  return (
    <Layout
      title="Адмін-панель"
      subtitle="Керування кімнатами, користувачами та всіма бронюваннями організації"
      actions={
        <button
          type="button"
          onClick={() => {
            setEditingRoom(null);
            setRoomModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Додати кімнату
        </button>
      }
    >
      {/* Tabs */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('rooms')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'rooms'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <DoorOpen className="h-4 w-4" />
            Кімнати ({rooms.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('bookings')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'bookings'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            Усі бронювання ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'users'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Users className="h-4 w-4" />
            Користувачі ({users.length})
          </button>
        </div>

        {tab === 'bookings' && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <input
              type="checkbox"
              checked={includeCancelled}
              onChange={(e) => setIncludeCancelled(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Показувати скасовані
          </label>
        )}

        {tab === 'users' && (
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Пошук за ID, імʼям, прізвищем..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex min-h-[260px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : tab === 'rooms' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3.5">Назва</th>
                  <th className="px-6 py-3.5">Локація</th>
                  <th className="px-6 py-3.5">Місткість</th>
                  <th className="px-6 py-3.5">Статус</th>
                  <th className="px-6 py-3.5 text-right">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rooms.map((room) => (
                  <tr
                    key={room.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-6 py-4 font-semibold text-slate-900 dark:text-white">
                      {room.name}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-400">
                      {room.location || '—'}
                    </td>
                    <td className="px-6 py-4 tabular-nums text-slate-600 dark:text-slate-400">
                      {room.capacity} осіб
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          room.isActive
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {room.isActive ? 'Активна' : 'Деактивована'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRoom(room);
                            setRoomModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Змінити
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(room)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            room.isActive
                              ? 'border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/15'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/30 dark:text-emerald-300 dark:hover:bg-emerald-500/15'
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {room.isActive ? 'Вимкнути' : 'Увімкнути'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'bookings' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3.5">Тема</th>
                  <th className="px-6 py-3.5">Кімната</th>
                  <th className="px-6 py-3.5">Дата і час</th>
                  <th className="px-6 py-3.5">Статус</th>
                  <th className="px-6 py-3.5 text-right">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-slate-500">
                      Бронювань не знайдено.
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => {
                    const isCancelled = b.status === BookingStatus.Cancelled;
                    return (
                      <tr
                        key={b.id}
                        className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-6 py-4 font-semibold text-slate-900 dark:text-white">
                          {b.title}
                        </td>
                        <td className="px-6 py-4 text-slate-600 dark:text-slate-400">
                          {b.roomName || '—'}
                        </td>
                        <td className="px-6 py-4 tabular-nums text-slate-600 dark:text-slate-400">
                          {formatDateShort(b.startUtc)}, {formatTime(b.startUtc)} –{' '}
                          {formatTime(b.endUtc)}{' '}
                          <span className="text-xs text-slate-400">
                            ({formatDuration(b.startUtc, b.endUtc)})
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              isCancelled
                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            }`}
                          >
                            {isCancelled ? 'Скасовано' : 'Активне'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          {!isCancelled && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(b)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/15"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Скасувати
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3.5">ID</th>
                  <th className="px-6 py-3.5">Імʼя</th>
                  <th className="px-6 py-3.5">Прізвище</th>
                  <th className="px-6 py-3.5">Email</th>
                  <th className="px-6 py-3.5">Роль</th>
                  <th className="px-6 py-3.5 text-right">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                      Користувачів не знайдено.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const userIsAdmin = Boolean(u.isAdmin || u.roles?.includes('Admin'));
                    const isSelf = currentUser?.userId === u.userId;
                    const parts = (u.displayName ?? '').trim().split(/\s+/);
                    const fName = u.firstName || parts[0] || '—';
                    const lName = u.lastName || parts.slice(1).join(' ') || '—';

                    return (
                      <tr
                        key={u.userId}
                        className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            #{u.userNumber}
                          </span>
                          <span
                            title={u.userId}
                            className="ml-2 font-mono text-[11px] text-slate-400"
                          >
                            {u.userId.slice(0, 8)}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-semibold text-slate-900 dark:text-white">
                          {fName}
                        </td>
                        <td className="px-6 py-4 font-semibold text-slate-900 dark:text-white">
                          {lName}
                        </td>
                        <td className="px-6 py-4 text-slate-600 dark:text-slate-400">
                          {u.email || u.userName}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              userIsAdmin
                                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <ShieldCheck className="h-3 w-3" />
                            {userIsAdmin ? 'Admin' : 'User'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingUser(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Редагувати
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              title={isSelf ? 'Неможливо видалити власний акаунт' : 'Видалити користувача'}
                              onClick={() => setDeletingUser(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/15"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Видалити
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <RoomModal
        open={roomModalOpen}
        room={editingRoom}
        onClose={() => setRoomModalOpen(false)}
        onSubmit={handleSaveRoom}
      />

      <CancelBookingModal
        open={Boolean(cancelTarget)}
        label={cancelTarget ? `«${cancelTarget.title}»` : 'це бронювання'}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelBooking}
      />

      <UserModal
        user={editingUser}
        onClose={() => setEditingUser(null)}
        onSubmit={handleUpdateUser}
      />

      <DeleteUserModal
        user={deletingUser}
        onClose={() => setDeletingUser(null)}
        onConfirm={handleDeleteUser}
      />
    </Layout>
  );
}
