import {useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type TouchEvent} from 'react';
import {ArrowRight, ChevronLeft, ChevronRight, HardHat} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {useAppContext, type Lang} from '../../context/AppContext';
import type {Ad} from '../../data/adsData';
import type {ProjectItem} from '../../data/finishingData';
import {useLiveAds} from '../../utils/ads';
import {AdaptivePhoto, useImageRatio} from '../AdaptivePhoto';
import {AdCtaLink, getAdLabel} from './AdCtaLink';

interface HomeBannerCarouselProps {
  lang: Lang;
  onInspectProject?: (project: ProjectItem) => void;
  onRequestProjectQuote?: (project: ProjectItem) => void;
}

type BannerSlide =
  | {kind: 'project'; id: string; project: ProjectItem}
  | {kind: 'ad'; id: string; ad: Ad};

const SLIDE_VARIANTS = {
  enter: (dir: number) => ({
    x: dir >= 0 ? 48 : -48,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (dir: number) => ({
    x: dir >= 0 ? -48 : 48,
    opacity: 0,
  }),
};

const REDUCED_VARIANTS = {
  enter: {opacity: 0},
  center: {opacity: 1},
  exit: {opacity: 0},
};

export function HomeBannerCarousel({
  lang,
  onInspectProject,
  onRequestProjectQuote,
}: HomeBannerCarouselProps) {
  const ads = useLiveAds('home_banner');
  const {publicData} = useAppContext();
  const prefersReducedMotion = useReducedMotion();
  const [[activeIndex, direction], setSlide] = useState<[number, number]>([0, 1]);
  const [manualTick, setManualTick] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const slides: BannerSlide[] = useMemo(() => {
    const ongoingProjects = publicData.projects
      .filter((p) => p.workStatus === 'ongoing' && p.showOnBanner !== false)
      .map((project): BannerSlide => ({
        kind: 'project',
        id: `project-${project.id}`,
        project,
      }));
    const adSlides: BannerSlide[] = ads.map((ad) => ({
      kind: 'ad',
      id: `ad-${ad.id}`,
      ad,
    }));
    return [...ongoingProjects, ...adSlides];
  }, [publicData.projects, ads]);

  const count = slides.length;
  const safeIndex = count > 0 ? ((activeIndex % count) + count) % count : 0;

  useEffect(() => {
    if (count > 0 && activeIndex >= count) {
      setSlide([0, 1]);
    }
  }, [activeIndex, count]);

  // Preload slide cover images so transitions stay smooth with no pop-in
  useEffect(() => {
    slides.forEach((slide) => {
      const src = slide.kind === 'project' ? slide.project.image : slide.ad.image;
      if (!src) return;
      const img = new Image();
      img.src = src;
    });
  }, [slides]);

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
    if (count <= 1 || isPaused) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setSlide(([prev]) => [(prev + 1) % count, 1]);
    }, 4500);

    return () => window.clearInterval(intervalId);
  }, [count, isPaused, manualTick]);

  const currentSlide = count > 0 ? slides[safeIndex] : null;
  const activeImageSrc = currentSlide
    ? currentSlide.kind === 'project'
      ? currentSlide.project.image
      : currentSlide.ad.image
    : '';
  const {orientation: detectedOrientation} = useImageRatio(activeImageSrc);
  const isPortrait = detectedOrientation === 'portrait';

  if (count === 0 || !currentSlide) {
    return null;
  }

  const hasControls = count > 1;

  const getSlideLabel = (slide: BannerSlide) => {
    if (slide.kind === 'project') {
      return lang === 'en' ? slide.project.title : slide.project.titleAm;
    }
    return slide.ad.title[lang];
  };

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

  const renderTextColumn = (slide: BannerSlide) => {
    if (slide.kind === 'project') {
      const p = slide.project;
      const phaseText =
        (lang === 'am' ? p.currentPhaseAm || p.currentPhase : p.currentPhase) ||
        (lang === 'en' ? 'Active site execution' : 'በስራ ላይ');
      const hasProgressOrPhase =
        typeof p.progressPct === 'number' ||
        Boolean(lang === 'am' ? p.currentPhaseAm || p.currentPhase : p.currentPhase);

      return (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded bg-[#38BDF8] px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#0B0B0A] shadow-sm">
              <HardHat className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{lang === 'en' ? 'Current Project' : 'በመካሄድ ላይ ያለ ፕሮጀክት'}</span>
            </span>
            <span className="text-xs font-medium text-stone-200 tabular-nums sm:text-sm">
              {[
                p.location,
                p.area && p.area !== '—' ? p.area : '',
                lang === 'en' ? p.categoryLabel : p.categoryLabelAm,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>

          <h2 className="mt-2.5 font-display text-xl font-bold leading-tight tracking-tight text-white sm:mt-3 sm:text-2xl lg:text-4xl [text-wrap:balance]">
            {lang === 'en' ? p.title : p.titleAm}
          </h2>

          <p className="mt-2 line-clamp-3 max-w-xl text-xs leading-relaxed text-stone-200 sm:mt-2.5 sm:text-sm lg:text-base">
            {lang === 'en' ? p.summary : p.summaryAm}
          </p>

          {hasProgressOrPhase && (
            <div className="mt-3 max-w-md sm:mt-4">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="truncate font-medium text-[#7DD3FC]">{phaseText}</span>
                {typeof p.progressPct === 'number' && (
                  <span className="shrink-0 font-bold text-[#FACC15] tabular-nums">
                    {p.progressPct}%
                  </span>
                )}
              </div>
              {typeof p.progressPct === 'number' && (
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#FACC15] transition-all duration-300"
                    style={{
                      width: `${Math.max(4, Math.min(100, p.progressPct))}%`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-5">
            <button
              type="button"
              onClick={() => {
                if (onInspectProject) {
                  onInspectProject(p);
                } else {
                  document.getElementById('projects')?.scrollIntoView({behavior: 'smooth'});
                }
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#0284C7] hover:text-white active:scale-[0.98] whitespace-nowrap cursor-pointer sm:min-h-[44px] sm:px-5 sm:py-2.5 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
            >
              <span>{lang === 'en' ? 'Inspect Project' : 'ፕሮጀክቱን ይመልከቱ'}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (onRequestProjectQuote) {
                  onRequestProjectQuote(p);
                } else {
                  document.getElementById('contact')?.scrollIntoView({behavior: 'smooth'});
                }
              }}
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#38BDF8]/65 bg-black/45 px-3.5 py-2 text-xs font-semibold text-[#7DD3FC] backdrop-blur-sm transition-all duration-150 hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white active:scale-[0.98] whitespace-nowrap cursor-pointer sm:min-h-[44px] sm:px-4 sm:py-2.5 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
            >
              {lang === 'en' ? 'Get Quote' : 'ዋጋ ይጠይቁ'}
            </button>
          </div>
        </div>
      );
    }

    const ad = slide.ad;
    return (
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-white/25 bg-black/55 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-stone-200 uppercase backdrop-blur-sm">
            {getAdLabel(lang)}
          </span>
          {ad.badge?.[lang] && (
            <span className="rounded bg-[#38BDF8] px-2.5 py-0.5 text-[11px] font-bold text-[#0B0B0A] shadow-sm">
              {ad.badge[lang]}
            </span>
          )}
        </div>

        <h2 className="mt-2.5 font-display text-xl font-bold leading-tight tracking-tight text-white sm:mt-3 sm:text-2xl lg:text-4xl [text-wrap:balance]">
          {ad.title[lang]}
        </h2>

        <p className="mt-2 line-clamp-3 max-w-xl text-xs leading-relaxed text-stone-200 sm:mt-2.5 sm:text-sm lg:text-base">
          {ad.text[lang]}
        </p>

        <div className="mt-4 sm:mt-5">
          <AdCtaLink
            ad={ad}
            lang={lang}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#0284C7] hover:text-white active:scale-[0.98] sm:min-h-[44px] sm:px-5 sm:py-2.5 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
          >
            <span>{ad.ctaLabel[lang]}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </AdCtaLink>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={
        lang === 'en'
          ? 'Current projects and featured promotions'
          : 'በመካሄድ ላይ ያሉ ፕሮጀክቶች እና ማስታወቂያዎች'
      }
      tabIndex={hasControls ? 0 : undefined}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className="w-full px-4 py-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:px-8 sm:py-8 lg:px-12 xl:px-16 2xl:px-20 dark:focus-visible:outline-[#FACC15]"
    >
      <div className="relative overflow-hidden rounded-2xl border border-[#CA8A04]/40 bg-[#141413] shadow-[0_18px_45px_rgba(0,0,0,0.22)] transition-colors hover:border-[#0284C7] dark:border-[#FACC15]/35 dark:hover:border-[#FACC15]/70">
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {lang === 'en'
            ? `Slide ${safeIndex + 1} of ${count}: ${getSlideLabel(currentSlide)}`
            : `ስላይድ ${safeIndex + 1} ከ ${count}፡ ${getSlideLabel(currentSlide)}`}
        </div>

        <AnimatePresence initial={false} mode="wait" custom={direction}>
          <motion.div
            key={currentSlide.id}
            custom={direction}
            variants={prefersReducedMotion ? REDUCED_VARIANTS : SLIDE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              duration: prefersReducedMotion ? 0.2 : 0.4,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="relative w-full bg-[#141413] will-change-transform"
          >
            {/* Ambient color-matched atmospheric backdrop */}
            {activeImageSrc ? (
              <img
                src={activeImageSrc}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-28 blur-3xl"
              />
            ) : (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_28%,rgba(234,179,8,0.3),transparent_52%),radial-gradient(circle_at_22%_72%,rgba(56,189,248,0.34),rgba(11,11,10,0.98)_72%)]"
              />
            )}

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0B0A]/90 via-[#0B0B0A]/72 to-[#0B0B0A]/55"
            />

            {activeImageSrc ? (
              <div
                className={`relative z-10 grid grid-cols-1 items-center gap-5 p-4 sm:gap-7 sm:p-8 md:grid-cols-12 md:px-14 md:py-8 lg:px-16 ${
                  hasControls ? 'pb-16 sm:pb-14' : ''
                }`}
              >
                {/* Text & Action Column */}
                <div
                  className={`order-2 md:order-1 ${
                    isPortrait ? 'md:col-span-7' : 'md:col-span-5'
                  }`}
                >
                  {renderTextColumn(currentSlide)}
                </div>

                {/* Uncropped, Unzoomed Photography Frame matching exact 16:9 or 9:16 orientation */}
                <div
                  className={`order-1 flex items-center justify-center md:order-2 ${
                    isPortrait ? 'md:col-span-5' : 'md:col-span-7'
                  }`}
                >
                  {isPortrait ? (
                    <div className="aspect-[9/16] h-[300px] max-w-full overflow-hidden rounded-xl border border-white/20 bg-black/50 shadow-2xl sm:h-[410px] lg:h-[450px]">
                      <AdaptivePhoto
                        src={activeImageSrc}
                        alt={getSlideLabel(currentSlide)}
                        className="h-full w-full"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[16/9] w-full max-h-[430px] overflow-hidden rounded-xl border border-white/20 bg-black/50 shadow-2xl">
                      <AdaptivePhoto
                        src={activeImageSrc}
                        alt={getSlideLabel(currentSlide)}
                        className="h-full w-full"
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={`relative z-10 flex min-h-[280px] flex-col justify-center p-6 sm:p-10 md:min-h-[340px] md:px-16 lg:px-20 ${
                  hasControls ? 'pb-14 sm:pb-14' : ''
                }`}
              >
                <div className="max-w-2xl">{renderTextColumn(currentSlide)}</div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {hasControls && (
          <>
            <button
              type="button"
              onClick={goToPrev}
              aria-label={lang === 'en' ? 'Previous banner slide' : 'ቀዳሚ ስላይድ'}
              className="hidden sm:inline-flex absolute top-1/2 left-3 z-20 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white backdrop-blur-md transition-colors hover:border-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:hover:border-[#FACC15] dark:hover:text-[#FACC15]"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={goToNext}
              aria-label={lang === 'en' ? 'Next banner slide' : 'ቀጣይ ስላይድ'}
              className="hidden sm:inline-flex absolute top-1/2 right-3 z-20 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white backdrop-blur-md transition-colors hover:border-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:hover:border-[#FACC15] dark:hover:text-[#FACC15]"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>

            {/* Mobile bottom-right arrow controls so text stays clear on 360px screens */}
            <div className="absolute right-3 bottom-2.5 z-20 flex items-center gap-2 sm:hidden">
              <button
                type="button"
                onClick={goToPrev}
                aria-label={lang === 'en' ? 'Previous banner slide' : 'ቀዳሚ ስላይድ'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white backdrop-blur-md hover:border-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:hover:border-[#FACC15] dark:hover:text-[#FACC15]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={goToNext}
                aria-label={lang === 'en' ? 'Next banner slide' : 'ቀጣይ ስላይድ'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/65 text-white backdrop-blur-md hover:border-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] dark:hover:border-[#FACC15] dark:hover:text-[#FACC15]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              role="tablist"
              aria-label={lang === 'en' ? 'Banner slides' : 'የባነር ስላይዶች'}
              className="absolute bottom-3 left-4 z-20 flex items-center gap-1 sm:left-1/2 sm:-translate-x-1/2"
            >
              {slides.map((slide, idx) => {
                const active = idx === safeIndex;
                const title = getSlideLabel(slide);
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={
                      lang === 'en'
                        ? `Show slide ${idx + 1}: ${title}`
                        : `ስላይድ ${idx + 1} አሳይ፡ ${title}`
                    }
                    onClick={() => goToIndex(idx)}
                    className="inline-flex min-h-[40px] items-center justify-center px-1 cursor-pointer sm:min-h-[32px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                  >
                    <span
                      className={`block h-2 rounded-full transition-all ${
                        active
                          ? slide.kind === 'project'
                            ? 'w-6 bg-[#38BDF8]'
                            : 'w-6 bg-[#FACC15]'
                          : 'w-2 bg-white/55 hover:bg-white/85'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
