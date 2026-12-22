import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Users,
  Zap,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../contexts/AuthContext';

const FEATURES = [
  {
    icon: Zap,
    title: 'Миттєві оновлення Live',
    description:
      'Усі зміни в розкладі автоматично синхронізуються між учасниками через SignalR без перезавантаження сторінки.',
  },
  {
    icon: Lock,
    title: 'Захист від подвійних бронювань',
    description:
      'Транзакційне блокування рядків у PostgreSQL гарантує, що один слот не зможуть забронювати двоє одночасно.',
  },
  {
    icon: ShieldCheck,
    title: 'Приватність і ролі',
    description:
      'Назви зустрічей бачать лише власники та адміністратори. Повне керування кімнатами доступне тільки в адмін-панелі.',
  },
];

const PREVIEW_SLOTS = [
  { time: '09:00 – 10:00', label: 'Ранковий синк', status: 'mine' as const },
  { time: '10:00 – 10:30', label: 'Вільно для бронювання', status: 'free' as const },
  { time: '10:30 – 12:00', label: 'Зайнято', status: 'taken' as const },
  { time: '12:00 – 13:00', label: 'Вільно для бронювання', status: 'free' as const },
  { time: '14:00 – 15:00', label: 'Презентація релізу', status: 'mine' as const },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700"
              >
                Перейти в кабінет
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Увійти
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700"
                >
                  Реєстрація
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/60 bg-gradient-to-b from-slate-50 via-white to-white dark:border-slate-800 dark:from-slate-900/60 dark:via-slate-950 dark:to-slate-950">
        <div className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-indigo-100/70 blur-3xl dark:bg-indigo-900/20" />
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-6">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Синхронізація в реальному часі · PostgreSQL + SignalR
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[54px] lg:leading-[1.1] dark:text-white">
              Розумне бронювання{' '}
              <span className="text-indigo-600 dark:text-indigo-400">переговорних кімнат</span>{' '}
              без накладок
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600 dark:text-slate-400">
              Єдиний календар для всієї команди: перевіряйте вільні слоти, бронюйте в один клік,
              переносьте зустрічі та керуйте приміщеннями з чітким розмежуванням ролей.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={isAuthenticated ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/25 transition hover:bg-indigo-700"
              >
                {isAuthenticated ? 'Відкрити дашборд' : 'Створити акаунт'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!isAuthenticated && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Увійти в систему
                </Link>
              )}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-6 text-sm text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Безкоштовний старт
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Підтримка темної теми
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Ролі Admin / User
              </span>
            </div>
          </div>

          {/* Interactive-style SaaS card preview */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xl shadow-slate-900/8 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    <CalendarCheck2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Кімната «Aurora»
                    </p>
                    <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" /> 12 місць
                      </span>
                      <span>·</span>
                      <span>Поверх 1</span>
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Live
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                {PREVIEW_SLOTS.map((slot) => (
                  <div
                    key={slot.time}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm transition ${
                      slot.status === 'mine'
                        ? 'border-indigo-200 bg-indigo-50/70 text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200'
                        : slot.status === 'taken'
                          ? 'border-slate-200 bg-slate-100/80 text-slate-500 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-400'
                          : 'border-emerald-200/80 bg-white text-slate-800 dark:border-emerald-500/20 dark:bg-slate-900/60 dark:text-slate-200'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 font-semibold tabular-nums">
                      <Clock className="h-4 w-4 opacity-70" />
                      {slot.time}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        slot.status === 'free'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : slot.status === 'mine'
                            ? 'text-indigo-700 dark:text-indigo-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {slot.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Усе необхідне для комфортної роботи офісу
          </h2>
          <p className="mt-3 text-slate-600 dark:text-slate-400">
            Продуманий корпоративний інтерфейс поверх надійної Clean Architecture.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-6 transition hover:border-indigo-200 hover:bg-white hover:shadow-lg hover:shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-indigo-500/30 dark:hover:bg-slate-900"
              >
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {f.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {f.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-slate-200/70 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
        RoomFlow · Meeting Room Booking System · ASP.NET Core + PostgreSQL + React
      </footer>
    </div>
  );
}
