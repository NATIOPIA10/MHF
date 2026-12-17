import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  adminApi,
  detectBackendKind,
  getBackendKind,
  isPhpBackendActive,
  type BackendKind,
} from '../api/mockApi';
import {fetchPhpSessionMe} from '../api/phpApi';
import {
  getLoginRateLimit,
  INACTIVITY_TIMEOUT_MS,
  INACTIVITY_WARNING_MS,
  recordFailedLoginAttempt,
  resetLoginRateLimit,
  type LoginRateLimitState,
} from '../auth/crypto';
import {hasPermission} from '../auth/permissions';
import type {AdminSession, Permission, PublicAdminUser} from '../types';

const SESSION_KEY = 'mhf_admin_session_v1';

interface AdminAuthContextValue {
  user: PublicAdminUser | null;
  isAuthenticated: boolean;
  isPhpBackend: boolean;
  backendKind: BackendKind;
  adminLang: 'en' | 'am';
  setAdminLang: (lang: 'en' | 'am') => void;
  rateLimit: LoginRateLimitState;
  inactivityWarningOpen: boolean;
  secondsUntilLogout: number;
  extendSession: () => void;
  login: (email: string, password: string) => Promise<PublicAdminUser>;
  loginDemoAccount: (actorId: string) => Promise<PublicAdminUser>;
  logout: () => Promise<void>;
  can: (permission: Permission) => boolean;
  unreadInquiriesBadge: number;
  stalePricesBadge: number;
  refreshBadges: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

function loadStoredSession(): AdminSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminSession;
    if (!parsed?.user?.id || typeof parsed.lastActiveAt !== 'number') return null;
    if (Date.now() - parsed.lastActiveAt >= INACTIVITY_TIMEOUT_MS) {
      window.sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function AdminAuthProvider({children}: {children: ReactNode}) {
  const [backendKind, setBackendKind] = useState<BackendKind>(() => getBackendKind());
  const [isPhpBackend, setIsPhpBackend] = useState<boolean>(() => isPhpBackendActive());
  const [session, setSession] = useState<AdminSession | null>(() =>
    import.meta.env.VITE_USE_PHP_API === 'false' ? loadStoredSession() : null,
  );
  const [authReady, setAuthReady] = useState<boolean>(
    () => import.meta.env.VITE_USE_PHP_API === 'false',
  );
  const [adminLang, setAdminLang] = useState<'en' | 'am'>('en');
  const [rateLimit, setRateLimit] = useState<LoginRateLimitState>(getLoginRateLimit);
  const [inactivityWarningOpen, setInactivityWarningOpen] = useState(false);
  const [secondsUntilLogout, setSecondsUntilLogout] = useState(120);
  const [unreadInquiriesBadge, setUnreadInquiriesBadge] = useState(0);
  const [stalePricesBadge, setStalePricesBadge] = useState(0);
  const lastActivityRef = useRef<number>(session?.lastActiveAt ?? Date.now());

  const saveSession = useCallback((next: AdminSession | null, phpActive?: boolean) => {
    setSession(next);
    if (typeof window === 'undefined') return;
    const usePhp = phpActive ?? isPhpBackendActive();
    if (usePhp) {
      if (next) {
        lastActivityRef.current = next.lastActiveAt;
      }
      return;
    }
    if (next) {
      lastActivityRef.current = next.lastActiveAt;
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    } else {
      window.sessionStorage.removeItem(SESSION_KEY);
    }
  }, []);

  useEffect(() => {
    if (import.meta.env.VITE_USE_PHP_API === 'false') return;
    let active = true;

    void detectBackendKind().then(async (kind) => {
      if (!active) return;
      setBackendKind(kind);
      setIsPhpBackend(kind !== 'none');

      if (kind === 'php') {
        try {
          const serverUser = await fetchPhpSessionMe();
          if (!active) return;
          if (serverUser) {
            const now = Date.now();
            saveSession({user: serverUser, issuedAt: now, lastActiveAt: now}, true);
          } else {
            saveSession(null, true);
          }
        } catch {
          if (active) saveSession(null, true);
        } finally {
          if (active) setAuthReady(true);
        }
      } else {
        const local = loadStoredSession();
        if (local) {
          lastActivityRef.current = local.lastActiveAt;
          setSession(local);
        }
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
    };
  }, [saveSession]);

  const refreshBadges = useCallback(async () => {
    if (!session?.user) {
      setUnreadInquiriesBadge(0);
      setStalePricesBadge(0);
      return;
    }
    try {
      const summary = await adminApi.dashboard.getSummary(session.user, 14);
      setUnreadInquiriesBadge(summary.unreadInquiriesCount);
      setStalePricesBadge(summary.stalePricesCount);
    } catch {
      // Ignore transient refresh failures
    }
  }, [session?.user]);

  useEffect(() => {
    void refreshBadges();
  }, [refreshBadges]);

  const logout = useCallback(async () => {
    const current = session?.user;
    setInactivityWarningOpen(false);
    if (current) {
      try {
        await adminApi.auth.logout(current);
      } catch {
        // Clear client session even if server logout fails
      }
    }
    saveSession(null);
  }, [saveSession, session?.user]);

  const extendSession = useCallback(() => {
    if (!session) return;
    const now = Date.now();
    lastActivityRef.current = now;
    setInactivityWarningOpen(false);
    saveSession({...session, lastActiveAt: now});
    if (isPhpBackend) {
      void fetchPhpSessionMe().catch(() => {});
    }
  }, [isPhpBackend, saveSession, session]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleExpired = () => {
      setInactivityWarningOpen(false);
      saveSession(null);
    };
    window.addEventListener('mhf-auth-expired', handleExpired);
    return () => window.removeEventListener('mhf-auth-expired', handleExpired);
  }, [saveSession]);

  useEffect(() => {
    if (!session) return;

    let lastServerKeepalive = Date.now();
    const bumpActivity = () => {
      const now = Date.now();
      lastActivityRef.current = now;
      if (inactivityWarningOpen) {
        setInactivityWarningOpen(false);
      }
      if (isPhpBackend && now - lastServerKeepalive > 5 * 60 * 1000) {
        lastServerKeepalive = now;
        void fetchPhpSessionMe().catch(() => {});
      } else if (!isPhpBackend && now - session.lastActiveAt > 15000) {
        const updated: AdminSession = {...session, lastActiveAt: now};
        window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(updated));
      }
    };

    const events: Array<keyof WindowEventMap> = [
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
    ];
    events.forEach((evt) => window.addEventListener(evt, bumpActivity, {passive: true}));

    const interval = window.setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= INACTIVITY_TIMEOUT_MS) {
        void logout();
      } else if (idleMs >= INACTIVITY_WARNING_MS) {
        setInactivityWarningOpen(true);
        setSecondsUntilLogout(Math.max(0, Math.ceil((INACTIVITY_TIMEOUT_MS - idleMs) / 1000)));
      }
    }, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, bumpActivity));
      window.clearInterval(interval);
    };
  }, [inactivityWarningOpen, isPhpBackend, logout, session]);

  useEffect(() => {
    if (!rateLimit.lockedUntil) return;
    const timer = window.setInterval(() => {
      const fresh = getLoginRateLimit();
      setRateLimit(fresh);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [rateLimit.lockedUntil]);

  const login = useCallback(
    async (email: string, password: string) => {
      const currentLimit = getLoginRateLimit();
      setRateLimit(currentLimit);
      if (currentLimit.lockedUntil && Date.now() < currentLimit.lockedUntil) {
        const remaining = Math.ceil((currentLimit.lockedUntil - Date.now()) / 1000);
        throw new Error(`Too many login attempts. Try again in ${remaining}s.`);
      }

      try {
        const loggedIn = await adminApi.auth.login({email, password});
        resetLoginRateLimit();
        setRateLimit({failedAttempts: 0, lockedUntil: null});
        const now = Date.now();
        saveSession({user: loggedIn, issuedAt: now, lastActiveAt: now});
        return loggedIn;
      } catch (err) {
        const nextLimit = recordFailedLoginAttempt();
        setRateLimit(nextLimit);
        throw err;
      }
    },
    [saveSession],
  );

  const loginDemoAccount = useCallback(
    async (actorId: string) => {
      const loggedIn = await adminApi.auth.loginDemoAccount(actorId);
      resetLoginRateLimit();
      setRateLimit({failedAttempts: 0, lockedUntil: null});
      const now = Date.now();
      saveSession({user: loggedIn, issuedAt: now, lastActiveAt: now});
      return loggedIn;
    },
    [saveSession],
  );

  const can = useCallback(
    (permission: Permission) => hasPermission(session?.user.role, permission),
    [session?.user.role],
  );

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-xs font-semibold text-stone-500 dark:bg-[#0B0B0A] dark:text-stone-400">
        Verifying database session...
      </div>
    );
  }

  return (
    <AdminAuthContext.Provider
      value={{
        user: session?.user ?? null,
        isAuthenticated: Boolean(session?.user),
        isPhpBackend,
        backendKind,
        adminLang,
        setAdminLang,
        rateLimit,
        inactivityWarningOpen,
        secondsUntilLogout,
        extendSession,
        login,
        loginDemoAccount,
        logout,
        can,
        unreadInquiriesBadge,
        stalePricesBadge,
        refreshBadges,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}
