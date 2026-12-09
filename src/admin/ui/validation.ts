import type {SocialPostPlatform} from '../types';

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export function isValidEthiopianPhone(value: string): boolean {
  const digits = value.replace(/[\s()-]/g, '');
  return /^(\+251|0)?[79]\d{8}$/.test(digits) || /^\+?[0-9]{7,15}$/.test(digits);
}

/** Rejects javascript:/data: schemes and checks safe http/https or relative / paths. */
export function isSafeHttpOrRelativeUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/** Validates ad CTA links: #section anchors, internal /routes, or https:// URLs. */
export function isSafeAdLinkUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || /[\s<>"'`]/.test(trimmed)) return false;
  if (trimmed.startsWith('#')) {
    return trimmed.length > 1;
  }
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  if (trimmed.toLowerCase().startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }
  return false;
}

export function isSafeHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

type ExternalSocialPlatform = Exclude<SocialPostPlatform, 'direct'>;

const ALLOWED_SOCIAL_HOSTS: Record<ExternalSocialPlatform, string[]> = {
  tiktok: ['tiktok.com', 'www.tiktok.com', 'vm.tiktok.com', 'm.tiktok.com'],
  youtube: ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'],
  facebook: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.watch'],
};

export interface ParsedSocialUrl {
  valid: boolean;
  platform: ExternalSocialPlatform | null;
  videoId?: string;
  thumbnailUrl?: string;
  error?: string;
}

export function isValidDirectVideoUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\s<>"'`]/.test(trimmed)) return false;
  if (/^local-video:\/\/[a-zA-Z0-9_-]{4,80}$/.test(trimmed)) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractYouTubeVideoId(url: URL): string | undefined {
  const host = url.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const seg = url.pathname.split('/').filter(Boolean)[0];
    return seg && /^[a-zA-Z0-9_-]{6,16}$/.test(seg) ? seg : undefined;
  }
  const vParam = url.searchParams.get('v');
  if (vParam && /^[a-zA-Z0-9_-]{6,16}$/.test(vParam)) {
    return vParam;
  }
  const parts = url.pathname.split('/').filter(Boolean);
  if ((parts[0] === 'shorts' || parts[0] === 'embed') && parts[1]) {
    return /^[a-zA-Z0-9_-]{6,16}$/.test(parts[1]) ? parts[1] : undefined;
  }
  return undefined;
}

export function parseAndValidateSocialUrl(rawUrl: string): ParsedSocialUrl {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {valid: false, platform: null, error: 'URL is required.'};
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {valid: false, platform: null, error: 'Enter a complete https:// URL.'};
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {valid: false, platform: null, error: 'Only http:// or https:// URLs are allowed.'};
  }

  const host = parsed.hostname.toLowerCase();
  let matchedPlatform: ExternalSocialPlatform | null = null;
  (Object.keys(ALLOWED_SOCIAL_HOSTS) as ExternalSocialPlatform[]).forEach((platform) => {
    if (ALLOWED_SOCIAL_HOSTS[platform].includes(host)) {
      matchedPlatform = platform;
    }
  });

  if (!matchedPlatform) {
    return {
      valid: false,
      platform: null,
      error: 'Host must belong to tiktok.com, youtube.com/youtu.be, or facebook.com/fb.watch.',
    };
  }

  if (matchedPlatform === 'youtube') {
    const videoId = extractYouTubeVideoId(parsed);
    return {
      valid: true,
      platform: 'youtube',
      videoId,
      thumbnailUrl: videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : undefined,
    };
  }

  return {valid: true, platform: matchedPlatform};
}
