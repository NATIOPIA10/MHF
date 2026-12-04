// PROTOTYPE ONLY: Real authentication will use server-side PHP password_hash() and password_verify().

export const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
export const INACTIVITY_WARNING_MS = 28 * 60 * 1000; // warn 2 minutes before auto-logout
export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOGIN_LOCKOUT_MS = 30 * 1000; // 30-second lockout

export async function sha256Hex(value: string): Promise<string> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this environment.');
  }
  const encoder = new TextEncoder();
  const data = encoder.encode(value);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface LoginRateLimitState {
  failedAttempts: number;
  lockedUntil: number | null;
}

const RATE_LIMIT_KEY = 'mhf_admin_login_limit_v1';

export function getLoginRateLimit(): LoginRateLimitState {
  if (typeof window === 'undefined') {
    return {failedAttempts: 0, lockedUntil: null};
  }
  try {
    const raw = window.sessionStorage.getItem(RATE_LIMIT_KEY);
    if (!raw) return {failedAttempts: 0, lockedUntil: null};
    const parsed = JSON.parse(raw) as Partial<LoginRateLimitState>;
    const lockedUntil = typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : null;
    if (lockedUntil && Date.now() >= lockedUntil) {
      resetLoginRateLimit();
      return {failedAttempts: 0, lockedUntil: null};
    }
    return {
      failedAttempts: typeof parsed.failedAttempts === 'number' ? parsed.failedAttempts : 0,
      lockedUntil,
    };
  } catch {
    return {failedAttempts: 0, lockedUntil: null};
  }
}

export function recordFailedLoginAttempt(): LoginRateLimitState {
  const current = getLoginRateLimit();
  const failedAttempts = current.failedAttempts + 1;
  const lockedUntil =
    failedAttempts >= MAX_FAILED_LOGIN_ATTEMPTS ? Date.now() + LOGIN_LOCKOUT_MS : null;
  const next: LoginRateLimitState = {failedAttempts, lockedUntil};
  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(next));
  }
  return next;
}

export function resetLoginRateLimit(): void {
  if (typeof window !== 'undefined') {
    window.sessionStorage.removeItem(RATE_LIMIT_KEY);
  }
}
