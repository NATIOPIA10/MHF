import {useEffect, useMemo, useState} from 'react';
import {useAppContext} from '../context/AppContext';
import {ADS, SHOW_ADS, type Ad, type AdPlacement} from '../data/adsData';

export type AdState = 'scheduled' | 'live' | 'expired' | 'paused';

export function getAdState(ad: Ad, now: Date = new Date()): AdState {
  if (!ad.isActive) {
    return 'paused';
  }

  const startMs = new Date(ad.startsAt).getTime();
  const endMs = new Date(ad.endsAt).getTime();
  const nowMs = now.getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return 'paused';
  }

  if (nowMs < startMs) {
    return 'scheduled';
  }

  if (nowMs > endMs) {
    return 'expired';
  }

  return 'live';
}

export function isSafeLink(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;

  // Internal hash anchor (e.g. "#contact")
  if (trimmed.startsWith('#')) {
    return trimmed.length > 1 && !/[\s<>"'`]/.test(trimmed);
  }

  // Internal app route (e.g. "/materials", "/#contact"), reject protocol-relative "//..."
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !/[\s<>"'`]/.test(trimmed);
  }

  // Strict https:// external links only (rejects javascript:, data:, http:, etc.)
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

export function getLiveAds(
  placement: AdPlacement,
  now: Date = new Date(),
  adsList: Ad[] = ADS,
): Ad[] {
  if (!SHOW_ADS) {
    return [];
  }

  return adsList
    .filter((ad) => {
      if (ad.placement !== placement || getAdState(ad, now) !== 'live') {
        return false;
      }
      const hasContent = Boolean(
        ad.title?.en?.trim() ||
          ad.title?.am?.trim() ||
          ad.text?.en?.trim() ||
          ad.text?.am?.trim(),
      );
      return hasContent;
    })
    .sort((a, b) => b.priority - a.priority);
}

export function useLiveAds(placement: AdPlacement): Ad[] {
  const {publicData, isLoadingPublicData} = useAppContext();
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);

    return () => window.clearInterval(intervalId);
  }, []);

  return useMemo(() => {
    if (isLoadingPublicData && publicData.ads.length === 0) {
      return [];
    }
    return getLiveAds(placement, now, publicData.ads);
  }, [placement, now, publicData.ads, isLoadingPublicData]);
}
