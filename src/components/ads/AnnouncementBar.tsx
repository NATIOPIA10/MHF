import {useEffect, useMemo, useState} from 'react';
import {ArrowRight, X} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import type {Lang} from '../../context/AppContext';
import {useLiveAds} from '../../utils/ads';
import {AdCtaLink, getAdLabel} from './AdCtaLink';

interface AnnouncementBarProps {
  lang: Lang;
}

const DISMISS_STORAGE_PREFIX = 'mhf-ad-dismissed:';

function readDismissedMap(adIds: string[]): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  const dismissed: Record<string, boolean> = {};
  try {
    for (const id of adIds) {
      if (window.sessionStorage.getItem(`${DISMISS_STORAGE_PREFIX}${id}`) === '1') {
        dismissed[id] = true;
      }
    }
  } catch {
    // Ignore sessionStorage restrictions in private browsing
  }
  return dismissed;
}

export function AnnouncementBar({lang}: AnnouncementBarProps) {
  const liveAds = useLiveAds('announcement_bar');
  const prefersReducedMotion = useReducedMotion();

  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>(() =>
    readDismissedMap(liveAds.map((ad) => ad.id)),
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  // Sync newly arriving live ads against sessionStorage dismissals
  useEffect(() => {
    if (liveAds.length === 0) return;
    const stored = readDismissedMap(liveAds.map((ad) => ad.id));
    if (Object.keys(stored).length > 0) {
      setDismissedIds((prev) => ({...stored, ...prev}));
    }
  }, [liveAds]);

  const visibleAds = useMemo(
    () => liveAds.filter((ad) => !dismissedIds[ad.id]),
    [liveAds, dismissedIds],
  );

  useEffect(() => {
    if (visibleAds.length > 0 && activeIndex >= visibleAds.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, visibleAds.length]);

  useEffect(() => {
    if (visibleAds.length <= 1 || isHovered || isFocused) {
      return undefined;
    }

    const timerId = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % visibleAds.length);
    }, 6000);

    return () => window.clearInterval(timerId);
  }, [isFocused, isHovered, visibleAds.length]);

  const handleDismiss = (id: string) => {
    try {
      window.sessionStorage.setItem(`${DISMISS_STORAGE_PREFIX}${id}`, '1');
    } catch {
      // Ignore storage errors
    }
    setDismissedIds((prev) => ({...prev, [id]: true}));
  };

  const currentAd =
    visibleAds.length > 0 ? visibleAds[activeIndex % visibleAds.length] : null;

  return (
    <AnimatePresence initial={false}>
      {currentAd && (
        <motion.aside
          key="announcement-bar-shell"
          aria-label={lang === 'en' ? 'Promotional announcement' : 'የማስታወቂያ መልዕክት'}
          initial={prefersReducedMotion ? false : {opacity: 0, height: 0}}
          animate={{opacity: 1, height: 'auto'}}
          exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, height: 0}}
          transition={{duration: prefersReducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1]}}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onFocusCapture={() => setIsFocused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setIsFocused(false);
            }
          }}
          className="relative z-40 overflow-hidden border-b border-white/15 bg-[#141413] text-stone-100"
        >
          <div className="mx-auto flex w-full items-center justify-between gap-2 px-3 py-1.5 sm:gap-4 sm:px-8 sm:py-2 lg:px-12 xl:px-16 2xl:px-20">
            <div className="flex min-w-0 flex-1 items-center justify-center">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={currentAd.id}
                  initial={prefersReducedMotion ? false : {opacity: 0}}
                  animate={{opacity: 1}}
                  exit={prefersReducedMotion ? undefined : {opacity: 0}}
                  transition={{duration: prefersReducedMotion ? 0 : 0.25}}
                  className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center text-xs sm:gap-x-2.5 sm:gap-y-1 sm:text-[13px]"
                >
                  <span className="hidden rounded border border-white/25 bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-stone-200 uppercase sm:inline-block">
                    {getAdLabel(lang)}
                  </span>

                  {currentAd.badge?.[lang] && (
                    <span className="rounded bg-[#38BDF8] px-2 py-0.5 text-[10px] font-bold text-[#0B0B0A] shadow-sm sm:text-[11px]">
                      {currentAd.badge[lang]}
                    </span>
                  )}

                  <span className="line-clamp-2 font-medium text-stone-100 sm:line-clamp-none">
                    {currentAd.text[lang]}
                  </span>

                  <AdCtaLink
                    ad={currentAd}
                    lang={lang}
                    className="group inline-flex min-h-[28px] items-center gap-1 font-semibold text-[#FACC15] underline-offset-4 transition-colors hover:text-[#7DD3FC] hover:underline whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:hover:text-white"
                  >
                    <span>{currentAd.ctaLabel[lang]}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#FACC15] transition-colors group-hover:text-[#7DD3FC] dark:group-hover:text-white" aria-hidden="true" />
                  </AdCtaLink>
                </motion.div>
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => handleDismiss(currentAd.id)}
              aria-label={
                lang === 'en' ? 'Dismiss announcement' : 'ማስታወቂያውን ዝጋ'
              }
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-stone-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] sm:h-8 sm:w-8"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
