import {useEffect, useState, type FormEvent} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {ChevronDown, ChevronUp, Lock, Mail, Moon, ShieldAlert, Sun} from 'lucide-react';
import {BrandLogoMark} from '../../components/Navbar';
import {useAppContext} from '../../context/AppContext';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {StatusBadge} from '../ui';

interface DemoAccountPreview {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'editor';
}

export default function AdminLoginPage() {
  const {theme, toggleTheme} = useAppContext();
  const {isAuthenticated, isPhpBackend, backendKind, login, loginDemoAccount, rateLimit} = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget =
    (location.state as {from?: string} | null)?.from || '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountPreview[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTarget, {replace: true});
    }
  }, [isAuthenticated, navigate, redirectTarget]);

  useEffect(() => {
    if (isPhpBackend) return;
    void adminApi.users.listDemoPreviews().then(setDemoAccounts);
  }, [isPhpBackend]);

  useEffect(() => {
    if (!rateLimit.lockedUntil) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [rateLimit.lockedUntil]);

  const lockSecondsLeft =
    rateLimit.lockedUntil && rateLimit.lockedUntil > nowMs
      ? Math.ceil((rateLimit.lockedUntil - nowMs) / 1000)
      : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(redirectTarget, {replace: true});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSignIn = async (actorId: string) => {
    setError(null);
    setSubmitting(true);
    try {
      await loginDemoAccount(actorId);
      navigate(redirectTarget, {replace: true});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in to demo account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-portal flex min-h-screen flex-col justify-between bg-[#FAF9F6] px-4 py-5 text-stone-900 sm:py-8 dark:bg-[#0B0B0A] dark:text-stone-100">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link
          to="/"
          className="inline-flex min-h-[40px] items-center text-sm font-medium text-stone-600 transition hover:text-[#0284C7] dark:text-stone-400 dark:hover:text-[#FACC15]"
        >
          ← Back to public website
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-stone-700 dark:hover:bg-stone-800"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <div className="mx-auto my-6 w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl sm:my-8 sm:p-8 dark:border-stone-800 dark:bg-stone-950">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-[#FAF9F6] dark:border-stone-800 dark:bg-stone-900">
            <BrandLogoMark className="h-7 w-7 shrink-0" />
          </div>
          <div>
            <h1 className="font-display text-xl font-semibold tracking-tight text-stone-900 dark:text-white">
              Modern Home Finishing
            </h1>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Admin Portal Sign In
            </p>
          </div>
        </div>

        {backendKind === 'php' ? (
          <div className="mt-4 rounded-xl border border-emerald-300/70 bg-emerald-50 p-3 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            Connected to MySQL database: sign in with your owner or editor account.
          </div>
        ) : (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300/70 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
            <span>
              Prototype Demo Mode: credentials are verified locally against SHA-256 digests in browser storage. Connect MySQL (Laragon, Node, or Ethio Telecom hosting) for live database storage.
            </span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="admin-login-email"
                className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="admin-login-email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={backendKind === 'php' ? 'you@example.com' : 'owner@mhf-demo.local'}
                  className="min-h-[46px] w-full rounded-lg border border-stone-300 bg-white py-2.5 pr-3 pl-9 text-base text-stone-900 focus:border-[#CA8A04] focus:outline-none focus:ring-2 focus:ring-[#CA8A04]/25 sm:min-h-[42px] sm:text-sm dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:focus:border-[#FACC15]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-login-password"
                className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="admin-login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="min-h-[46px] w-full rounded-lg border border-stone-300 bg-white py-2.5 pr-3 pl-9 text-base text-stone-900 focus:border-[#CA8A04] focus:outline-none focus:ring-2 focus:ring-[#CA8A04]/25 sm:min-h-[42px] sm:text-sm dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:focus:border-[#FACC15]"
                />
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                {error}
              </p>
            )}

            {lockSecondsLeft > 0 && (
              <p
                role="alert"
                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
              >
                Too many failed attempts. Login locked for {lockSecondsLeft}s.
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || lockSecondsLeft > 0}
              className="min-h-[46px] w-full rounded-lg bg-[#141413] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0284C7] disabled:opacity-50 sm:min-h-[42px] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

        {/* Collapsible Demo Accounts (prototype only) */}
        {!isPhpBackend && (
          <div className="mt-6 border-t border-stone-200 pt-4 dark:border-stone-800">
            <button
              type="button"
              onClick={() => setDemoOpen((o) => !o)}
              aria-expanded={demoOpen}
              className="flex min-h-[40px] w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:text-stone-300 dark:hover:bg-stone-900 dark:hover:text-white"
            >
              <span>Demo accounts (prototype shortcut)</span>
              {demoOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {demoOpen && (
              <div className="mt-2.5 space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3 dark:border-stone-800 dark:bg-stone-900/70">
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Use one-click demo sign-in to test Owner vs. Editor permissions without storing plaintext passwords in source code:
                </p>
                {demoAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 dark:border-stone-800 dark:bg-stone-950"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-stone-900 dark:text-white">
                          {acc.name}
                        </span>
                        <StatusBadge
                          label={acc.role}
                          variant={acc.role === 'owner' ? 'gold' : 'blue'}
                        />
                      </div>
                      <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                        {acc.email}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEmail(acc.email)}
                        className="min-h-[38px] rounded border border-stone-300 px-2.5 py-1 text-xs font-medium text-stone-700 transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] sm:min-h-[30px] dark:border-stone-700 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-800 dark:hover:text-white"
                      >
                        Fill email
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleDemoSignIn(acc.id)}
                        className="min-h-[38px] rounded bg-[#CA8A04] px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#0284C7] sm:min-h-[30px] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
                      >
                        Demo sign-in
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <p className="text-center text-xs text-stone-500 dark:text-stone-400">
        Modern Home Finishing · Addis Ababa {isPhpBackend ? 'Admin Portal' : 'Admin Prototype'}
      </p>
    </div>
  );
}
