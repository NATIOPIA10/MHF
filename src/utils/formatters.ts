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

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.content = content;
}

export function updatePageMeta(title: string, description: string): void {
  if (typeof document === 'undefined') return;
  document.title = title;

  upsertMetaTag('name', 'description', description);
  upsertMetaTag('property', 'og:title', title);
  upsertMetaTag('property', 'og:description', description);
  upsertMetaTag('name', 'twitter:title', title);
  upsertMetaTag('name', 'twitter:description', description);

  if (typeof window !== 'undefined') {
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    upsertMetaTag('property', 'og:url', canonicalUrl);
    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;
  }
}

let defaultFaviconHref: string | null = null;
let defaultAppleIconHref: string | null = null;
let faviconSyncToken = 0;

function isSafeFaviconSrc(src: string | undefined | null): string | null {
  const trimmed = (src ?? '').trim();
  if (!trimmed || /[\s<>"'`]/.test(trimmed)) return null;
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? null : trimmed;
  }
  if (/^data:image\/(jpeg|jpg|png|webp|svg\+xml);base64,[A-Za-z0-9+/=]{16,}$/i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.toLowerCase().startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' ? trimmed : null;
    } catch {
      return null;
    }
  }
  return null;
}

function inferImageMimeType(src: string): string {
  const lower = src.toLowerCase();
  if (lower.startsWith('data:image/png') || lower.endsWith('.png')) return 'image/png';
  if (lower.startsWith('data:image/webp') || lower.endsWith('.webp')) return 'image/webp';
  if (lower.startsWith('data:image/jpeg') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  if (lower.startsWith('data:image/svg+xml') || lower.endsWith('.svg')) return 'image/svg+xml';
  return 'image/png';
}

function setDocumentFaviconLinks(href: string, mimeType: string, appleHref: string): void {
  if (typeof document === 'undefined') return;

  let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!iconLink) {
    iconLink = document.createElement('link');
    iconLink.rel = 'icon';
    document.head.appendChild(iconLink);
  }
  iconLink.type = mimeType;
  iconLink.href = href;

  let appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  if (!appleLink) {
    appleLink = document.createElement('link');
    appleLink.rel = 'apple-touch-icon';
    document.head.appendChild(appleLink);
  }
  appleLink.href = appleHref;
}

export function updateFavicon(logoUrl?: string): void {
  if (typeof document === 'undefined') return;

  if (defaultFaviconHref === null) {
    defaultFaviconHref =
      document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.getAttribute('href') ||
      '/favicon.svg';
  }
  if (defaultAppleIconHref === null) {
    defaultAppleIconHref =
      document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')?.getAttribute('href') ||
      '/apple-touch-icon.png';
  }

  const token = ++faviconSyncToken;
  const safeSrc = isSafeFaviconSrc(logoUrl);

  if (!safeSrc) {
    setDocumentFaviconLinks(defaultFaviconHref, 'image/svg+xml', defaultAppleIconHref);
    return;
  }

  const img = new Image();
  if (safeSrc.toLowerCase().startsWith('https://')) {
    img.crossOrigin = 'anonymous';
  }
  img.onload = () => {
    if (token !== faviconSyncToken) return;
    let iconHref = safeSrc;
    let iconMime = inferImageMimeType(safeSrc);
    try {
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const x = Math.round((size - w) / 2);
        const y = Math.round((size - h) / 2);
        ctx.drawImage(img, x, y, w, h);
        iconHref = canvas.toDataURL('image/png');
        iconMime = 'image/png';
      }
    } catch {
      // Cross-origin canvas taint fallback: use validated direct URL
    }
    setDocumentFaviconLinks(iconHref, iconMime, iconHref);
  };
  img.onerror = () => {
    if (token !== faviconSyncToken) return;
    if (defaultFaviconHref && defaultAppleIconHref) {
      setDocumentFaviconLinks(defaultFaviconHref, 'image/svg+xml', defaultAppleIconHref);
    }
  };
  img.src = safeSrc;
}
