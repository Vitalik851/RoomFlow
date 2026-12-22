import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, Sparkles } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const user = await login({ email: email.trim(), password });
      toast.success('Вітаємо!', `Ви увійшли як ${user.displayName || user.email}`);
      navigate(from && from !== '/login' && from !== '/register' ? from : '/dashboard', {
        replace: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося увійти. Перевірте дані.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAdmin = () => {
    setEmail('admin@mrb.local');
    setPassword('AdminPassword123!');
    setError(null);
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-slate-50 lg:grid-cols-12 dark:bg-slate-950">
      {/* Left form column */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:col-span-6 lg:px-16 xl:px-24">
        <div>
          <Link to="/">
            <BrandLogo />
          </Link>
        </div>

        <div className="mx-auto w-full max-w-md py-12">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Вхід у систему
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Увійдіть, щоб переглядати доступні кімнати та керувати своїми зустрічами.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Електронна пошта
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Пароль
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Введіть пароль"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'Сховати пароль' : 'Показати пароль'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/25 transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Увійти
            </button>
          </form>

          {/* Test Admin helper card */}
          <div className="mt-6 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 dark:border-indigo-500/20 dark:bg-indigo-500/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                <Sparkles className="h-4 w-4" />
                Тестовий адміністратор
              </div>
              <button
                type="button"
                onClick={fillDemoAdmin}
                className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 shadow-xs ring-1 ring-indigo-200 transition hover:bg-indigo-100 dark:bg-slate-900 dark:text-indigo-300 dark:ring-indigo-500/40"
              >
                Підставити
              </button>
            </div>
            <p className="mt-1.5 font-mono text-xs text-indigo-900/80 dark:text-indigo-200/80">
              admin@mrb.local · AdminPassword123!
            </p>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            Ще не маєте акаунта?{' '}
            <Link
              to="/register"
              className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Зареєструватися
            </Link>
          </p>
        </div>

        <p className="text-xs text-slate-400">
          © {new Date().getFullYear()} RoomFlow. Усі права захищено.
        </p>
      </div>

      {/* Right visual column */}
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 p-12 text-white lg:col-span-6 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative z-10 inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Онлайн-розклад кімнат
        </div>

        <div className="relative z-10 max-w-lg">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Організовуйте зустрічі швидко, прозоро й без конфліктів у розкладі.
          </h2>
          <ul className="mt-6 space-y-3.5 text-sm text-indigo-100">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" />
              Миттєва синхронізація слотів між усіма вкладками браузера
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" />
              Перенесення, редагування та скасування бронювань у 2 кліки
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" />
              Окрема адмін-панель для керування кімнатами й усім розкладом
            </li>
          </ul>
        </div>

        <div className="relative z-10 rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md">
          <p className="text-sm font-medium text-white/95">
            «Жодного подвійного бронювання навіть коли 10 людей одночасно натискають “Забронювати”».
          </p>
          <p className="mt-2 text-xs text-indigo-200">
            Забезпечено транзакційним блокуванням PostgreSQL (`FOR UPDATE`).
          </p>
        </div>
      </div>
    </div>
  );
}
