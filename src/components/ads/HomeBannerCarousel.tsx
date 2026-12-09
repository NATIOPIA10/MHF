import {useCallback, useEffect, useRef, useState, type KeyboardEvent, type TouchEvent} from 'react';
import {ArrowRight, ChevronLeft, ChevronRight} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import type {Lang} from '../../context/AppContext';
import {useLiveAds} from '../../utils/ads';
import {AdCtaLink, getAdLabel} from './AdCtaLink';

interface HomeBannerCarouselProps {
  lang: Lang;
}

const SLIDE_VARIANTS = {
  enter: (dir: number) => ({
    x: dir >= 0 ? '100%' : '-100%',
  }),
  center: {
    x: '0%',
  },
  exit: (dir: number) => ({
    x: dir >= 0 ? '-100%' : '100%',
  }),
};

const REDUCED_VARIANTS = {
  enter: {opacity: 0},
  center: {opacity: 1},
  exit: {opacity: 0},
};

export function HomeBannerCarousel({lang}: HomeBannerCarouselProps) {
  const ads = useLiveAds('home_banner');
  const prefersReducedMotion = useReducedMotion();
  const [[activeIndex, direction], setSlide] = useState<[number, number]>([0, 1]);
  const [manualTick, setManualTick] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const count = ads.length;
  const safeIndex = count > 0 ? ((activeIndex % count) + count) % count : 0;

  useEffect(() => {
    if (count > 0 && activeIndex >= count) {
      setSlide([0, 1]);
    }
  }, [activeIndex, count]);

  // Preload banner images so 2-second transitions stay smooth with no pop-in
  useEffect(() => {
    ads.forEach((ad) => {
      if (!ad.image) return;
      const img = new Image();
      img.src = ad.image;
    });
  }, [ads]);

  const goToNext = useCallback(() => {
    if (count <= 1) return;
    setSlide(([prev]) => [(prev + 1) % count, 1]);
    setManualTick((t) => t + 1);
  }, [count]);

  const goToPrev = useCallback(() => {
    if (count <= 1) return;
    setSlide(([prev]) => [(prev - 1 + count) % count, -1]);
    setManualTick((t) => t + 1);
  }, [count]);

  const goToIndex = useCallback(
    (idx: number) => {
      if (count <= 1 || idx === safeIndex) return;
      setSlide([idx, idx > safeIndex ? 1 : -1]);
      setManualTick((t) => t + 1);
    },
    [count, safeIndex],
  );

  useEffect(() => {
    if (count <= 1) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setSlide(([prev]) => [(prev + 1) % count, 1]);
    }, 2000);

    return () => window.clearInterval(intervalId);
  }, [count, manualTick]);

  if (count === 0) {
    return null;
  }

  const currentAd = ads[safeIndex];
  const hasControls = count > 1;

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!hasControls) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goToNext();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goToPrev();
    }
  };

  const handleTouchStart = (event: TouchEvent<HTMLElement>) => {
    if (!hasControls) return;
    touchStartX.current = event.changedTouches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLElement>) => {
    if (!hasControls || touchStartX.current === null) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
    const deltaX = endX - touchStartX.current;
    touchStartX.current = null;

    if (Math.abs(deltaX) < 40) return;
    if (deltaX < 0) {
      goToNext();
    } else {
      goToPrev();
    }
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={lang === 'en' ? 'Featured promotions' : 'ተለይተው የቀረቡ ማስታወቂያዎች'}
      tabIndex={hasControls ? 0 : undefined}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="w-full px-4 py-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:px-8 sm:py-8 lg:px-12 xl:px-16 2xl:px-20 dark:focus-visible:outline-[#FACC15]"
    >
      <div className="relative overflow-hidden rounded-2xl border border-[#CA8A04]/40 bg-[#141413] shadow-[0_18px_45px_rgba(0,0,0,0.22)] transition-colors hover:border-[#0284C7] dark:border-[#FACC15]/35 dark:hover:border-[#FACC15]/70">
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {lang === 'en'
            ? `Promotion ${safeIndex + 1} of ${count}: ${currentAd.title.en}`
            : `ማስታወቂያ ${safeIndex + 1} ከ ${count}፡ ${currentAd.title.am}`}
        </div>

        {/* Fixed aspect ratio container (16:10 on mobile, ~21:9 on desktop) prevents layout shift */}
        <div className="relative aspect-[16/10] min-h-[290px] w-full overflow-hidden sm:min-h-0 md:aspect-[21/9]">
          <AnimatePresence initial={false} custom={direction}>
            <motion.div
              key={currentAd.id}
              custom={direction}
              variants={prefersReducedMotion ? REDUCED_VARIANTS : SLIDE_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                duration: prefersReducedMotion ? 0.2 : 0.65,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="absolute inset-0 bg-[#141413] will-change-transform"
            >
              {currentAd.image ? (
                <img
                  src={currentAd.image}
                  alt={currentAd.title[lang]}
                  loading="eager"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="h-full w-full bg-[radial-gradient(circle_at_78%_28%,rgba(234,179,8,0.3),transparent_52%),radial-gradient(circle_at_22%_72%,rgba(56,189,248,0.34),rgba(11,11,10,0.98)_72%)]"
                />
              )}

              {/* Dark gradient scrim for consistent readable contrast */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#0B0B0A]/90 via-[#0B0B0A]/65 to-[#0B0B0A]/30"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20 sm:hidden"
              />

              <div className="relative z-10 flex h-full flex-col justify-center p-5 pb-14 sm:p-10 md:px-16 lg:px-20">
                <div className="max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-white/25 bg-black/55 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-stone-200 uppercase backdrop-blur-sm">
                      {getAdLabel(lang)}
                    </span>
                    {currentAd.badge?.[lang] && (
                      <span className="rounded bg-[#38BDF8] px-2.5 py-0.5 text-[11px] font-bold text-[#0B0B0A] shadow-sm">
                        {currentAd.badge[lang]}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-2.5 font-display text-lg font-bold leading-tight tracking-tight text-white sm:mt-3 sm:text-2xl lg:text-4xl [text-wrap:balance]">
                    {currentAd.title[lang]}
                  </h2>

                  <p className="mt-1.5 line-clamp-2 max-w-xl text-xs leading-relaxed text-stone-200 sm:mt-2.5 sm:line-clamp-none sm:text-sm lg:text-base">
                    {currentAd.text[lang]}
                  </p>

                  <div className="mt-3.5 sm:mt-5">
                    <AdCtaLink
                      ad={currentAd}
                      lang={lang}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#0284C7] hover:text-white active:scale-[0.98] sm:min-h-[44px] sm:px-5 sm:py-2.5 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
                    >
                      <span>{currentAd.ctaLabel[lang]}</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </AdCtaLink>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {hasControls && (
            <>
              <button
                type="button"
                onClick={goToPrev}
                aria-label={lang === 'en' ? 'Previous promotion' : 'ቀዳሚ ማስታወቂያ'}
                className="hidden sm:inline-flex absolute top-1/2 left-3 z-20 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md transition-colors hover:border-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:hover:border-[#FACC15] dark:hover:text-[#FACC15]"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={goToNext}
                aria-label={lang === 'en' ? 'Next promotion' : 'ቀጣይ ማስታወቂያ'}
                className="hidden sm:inline-flex absolute top-1/2 right-3 z-20 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md transition-colors hover:border-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:hover:border-[#FACC15] dark:hover:text-[#FACC15]"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>

              {/* Mobile bottom-right arrow controls so text stays clear on 360px screens */}
              <div className="absolute right-3 bottom-2.5 z-20 flex items-center gap-2 sm:hidden">
                <button
                  type="button"
                  onClick={goToPrev}
                  aria-label={lang === 'en' ? 'Previous promotion' : 'ቀዳሚ ማስታወቂያ'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white backdrop-blur-md hover:border-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:hover:border-[#FACC15] dark:hover:text-[#FACC15]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={goToNext}
                  aria-label={lang === 'en' ? 'Next promotion' : 'ቀጣይ ማስታወቂያ'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white backdrop-blur-md hover:border-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:hover:border-[#FACC15] dark:hover:text-[#FACC15]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div
                role="tablist"
                aria-label={lang === 'en' ? 'Promotion slides' : 'የማስታወቂያ ስላይዶች'}
                className="absolute bottom-3 left-4 z-20 flex items-center gap-1 sm:left-1/2 sm:-translate-x-1/2"
              >
                {ads.map((ad, idx) => {
                  const active = idx === safeIndex;
                  return (
                    <button
                      key={ad.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={
                        lang === 'en'
                          ? `Show promotion ${idx + 1}: ${ad.title.en}`
                          : `ማስታወቂያ ${idx + 1} አሳይ፡ ${ad.title.am}`
                      }
                      onClick={() => goToIndex(idx)}
                      className="inline-flex min-h-[32px] items-center justify-center px-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                    >
                      <span
                        className={`block h-2 rounded-full transition-all ${
                          active ? 'w-6 bg-[#FACC15]' : 'w-2 bg-white/55 hover:bg-white/85'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
