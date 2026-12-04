import type {Lang} from '../context/AppContext';

export function formatPrice(amount: number, lang: Lang = 'en'): string {
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(amount);

  return lang === 'en' ? `${formatted} ETB` : `${formatted} ብር`;
}

export function getElapsedDays(isoDate: string, now: Date = new Date()): number {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 0;
  const diffMs = now.getTime() - parsed.getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(0, days);
}

export function daysAgo(isoDate: string, lang: Lang = 'en', now: Date = new Date()): string {
  const days = getElapsedDays(isoDate, now);

  if (days === 0) {
    return lang === 'en' ? 'Today' : 'ዛሬ';
  }
  if (days === 1) {
    return lang === 'en' ? '1 day ago' : 'ከ1 ቀን በፊት';
  }
  return lang === 'en' ? `${days} days ago` : `ከ${days} ቀናት በፊት`;
}

export function isStale(isoDate: string, days = 14, now: Date = new Date()): boolean {
  return getElapsedDays(isoDate, now) > days;
}

export function updatePageMeta(title: string, description: string): void {
  if (typeof document === 'undefined') return;
  document.title = title;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'description';
    document.head.appendChild(meta);
  }
  meta.content = description;
}

