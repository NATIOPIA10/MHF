import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Heart,
  Link2,
  MapPin,
  Maximize2,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {isLocalVideoRef, useResolvedVideoSrc} from '../admin/api/localVideoStore';
import {useAppContext} from '../context/AppContext';
import type {TikTokReel} from '../data/finishingData';
import {TelegramIcon, TikTokIcon} from './SocialIcons';
import {SocialLinks} from './SocialLinks';

interface TikTokShowcaseProps {
  lang: 'en' | 'am';
}

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function getReelOffsets(total: number): number[] {
  if (total <= 1) return [0];
  if (total === 2) return [0, 1];
  if (total <= 4) return [-1, 0, 1];
  return [-2, -1, 0, 1, 2];
}

function DirectReelVideoPlayer({
  src,
  poster,
  title,
  autoPlay = true,
  className = 'h-full w-full bg-black object-contain',
}: {
  src: string;
  poster?: string;
  title: string;
  autoPlay?: boolean;
  className?: string;
}) {
  const resolvedSrc = useResolvedVideoSrc(src);
  if (!resolvedSrc) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-black text-xs text-stone-300">
        Loading video...
      </div>
    );
  }
  return (
    <video
      key={resolvedSrc}
      src={resolvedSrc}
      poster={poster || undefined}
      controls
      autoPlay={autoPlay}
      playsInline
      preload="metadata"
      aria-label={title}
      className={className}
    />
  );
}

export function TikTokShowcase({lang}: TikTokShowcaseProps) {
  const {publicData} = useAppContext();
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [playingReelId, setPlayingReelId] = useState<string | null>(null);
  const [expandedReel, setExpandedReel] = useState<TikTokReel | null>(null);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const dragStartXRef = useRef<number | null>(null);

  const brand = publicData.brand;
  const reels = publicData.tiktokReels;
  const total = reels.length;
  const safeActiveIndex = total > 0 ? ((activeIndex % total) + total) % total : 0;
  const activeReel = total > 0 ? reels[safeActiveIndex] : null;
  const visibleOffsets = getReelOffsets(total);

  const stepReel = (delta: number) => {
    if (total < 2) return;
    setSlideDirection(delta >= 0 ? 1 : -1);
    setPlayingReelId(null);
    setActiveIndex((prev) => (prev + delta + total) % total);
  };

  const jumpToReel = (targetIndex: number) => {
    if (targetIndex === safeActiveIndex) return;
    setSlideDirection(targetIndex > safeActiveIndex ? 1 : -1);
    setPlayingReelId(null);
    setActiveIndex(targetIndex);
  };

  const toggleLike = (id: string) => {
    setLikedIds((prev) => ({...prev, [id]: !prev[id]}));
  };

  const handleCopyReelLink = async (reel: TikTokReel) => {
    const shareUrl =
      reel.platform === 'direct'
        ? isLocalVideoRef(reel.url)
          ? `${window.location.origin}${window.location.pathname}#reels`
          : reel.url.startsWith('/')
            ? `${window.location.origin}${reel.url}`
            : reel.url
        : reel.url;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(reel.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === reel.id ? null : prev));
      }, 1800);
    } catch {
      if (reel.platform !== 'direct') {
        window.open(shareUrl, '_blank', 'noopener,noreferrer');
      }
    }
  };

  // Auto-advance every 2 seconds when idle (not hovered, not playing inline, not in theater modal)
  useEffect(() => {
    if (prefersReducedMotion || isPaused || playingReelId || expandedReel || total < 2) return;
    const timer = window.setInterval(() => {
      setSlideDirection(1);
      setActiveIndex((prev) => (prev + 1) % total);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, isPaused, playingReelId, expandedReel, total]);

  // Lock page scroll and bind Escape key when expanded theater modal is open
  useEffect(() => {
    if (!expandedReel) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpandedReel(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [expandedReel]);

  if (!activeReel) {
    return null;
  }

  const isActiveLiked = Boolean(likedIds[activeReel.id]);

  return (
    <section
      id="reels"
      className="relative overflow-hidden border-y border-white/10 bg-[#11100E]/88 py-16 text-white backdrop-blur-xl sm:py-24 dark:border-white/10 dark:bg-[#090908]/82"
    >
      {/* Golden Yellow & Light Blue ambient architectural stage glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_40%,rgba(234,179,8,0.20)_0%,transparent_58%),radial-gradient(ellipse_at_70%_52%,rgba(56,189,248,0.14)_0%,transparent_60%)]"
      />

      <div className="relative z-10 w-full px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
        {/* Clean Editorial Header */}
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-widest text-[#FACC15]">
            <span>{brand.handle || brand.name}</span>
            {brand.followers && (
              <span className="text-[#7DD3FC]">
                {` · ${brand.followers} ${lang === 'en' ? 'Followers' : 'ተከታዮች'}`}
              </span>
            )}
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
            {lang === 'en'
              ? 'On-site walkthroughs & finished reels'
              : 'በስራ ቦታ የተቀረጹ የፊኒሺንግ ቪዲዮዎች'}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-stone-300">
            {lang === 'en'
              ? 'Swipe or click any reel card to bring it forward, play inline, or expand in full theater view.'
              : 'ማንኛውንም የቪዲዮ ካርድ በመጫን ወደ መሃል ያምጡ፣ በቀጥታ ያጫውቱ ወይም በሰፊው ይመልከቱ።'}
          </p>

          <SocialLinks lang={lang} variant="default" className="mt-5 justify-center" />
        </div>

        {/* 3D Curved Spatial Frosted-Glass Carousel Stage */}
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onPointerDown={(e) => {
            dragStartXRef.current = e.clientX;
          }}
          onPointerUp={(e) => {
            if (dragStartXRef.current === null) return;
            const diff = e.clientX - dragStartXRef.current;
            dragStartXRef.current = null;
            if (Math.abs(diff) > 48) {
              stepReel(diff < 0 ? 1 : -1);
            }
          }}
          style={{perspective: '1400px'}}
          className="relative mx-auto mt-10 flex h-[485px] w-full max-w-[1380px] items-center justify-center select-none sm:h-[545px] lg:h-[580px]"
        >
          {/* Floating Left Vertical Glass Utility Strip */}
          <div className="absolute top-1/2 left-1 z-40 hidden -translate-y-1/2 flex-col items-center gap-1.5 rounded-full border border-white/15 bg-black/50 p-1.5 shadow-xl backdrop-blur-2xl md:flex lg:left-4">
            <button
              type="button"
              onClick={() => void handleCopyReelLink(activeReel)}
              aria-label={lang === 'en' ? 'Copy reel link' : 'የቪዲዮ ሊንክ ቅዳ'}
              title={lang === 'en' ? 'Copy link' : 'ሊንክ ቅዳ'}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-stone-200 transition-colors hover:bg-[#38BDF8]/20 hover:text-[#7DD3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
            >
              {copiedId === activeReel.id ? (
                <Check className="h-4 w-4 text-[#38BDF8]" />
              ) : (
                <Link2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => toggleLike(activeReel.id)}
              aria-label={lang === 'en' ? 'Like active reel' : 'ቪዲዮውን ውደድ'}
              aria-pressed={isActiveLiked}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-stone-200 transition-colors hover:bg-[#38BDF8]/20 hover:text-[#7DD3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
            >
              <Heart
                className={`h-4 w-4 transition-colors ${
                  isActiveLiked ? 'fill-[#FACC15] text-[#FACC15]' : ''
                }`}
              />
            </button>

            {brand.tiktokProfileUrl && (
              <a
                href={brand.tiktokProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={lang === 'en' ? `Visit ${brand.handle || brand.name} on TikTok` : 'የቲክቶክ ገጻችንን ይጎብኙ'}
                title={brand.handle ? `TikTok · ${brand.handle}` : 'TikTok'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-stone-200 transition-colors hover:bg-[#38BDF8]/20 hover:text-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
              >
                <TikTokIcon className="h-4 w-4" />
              </a>
            )}

            {brand.telegramChannelUrl && (
              <a
                href={brand.telegramChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={lang === 'en' ? `Join Telegram ${brand.telegramDisplay}` : 'የቴሌግራም ቻናላችንን ይቀላቀሉ'}
                title={brand.telegramDisplay ? `Telegram · ${brand.telegramDisplay}` : 'Telegram'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-stone-200 transition-colors hover:bg-[#38BDF8]/20 hover:text-[#7DD3FC] focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
              >
                <TelegramIcon className="h-4 w-4" />
              </a>
            )}
          </div>

          <AnimatePresence initial={false} custom={slideDirection}>
            {visibleOffsets.map((offset) => {
              const idx = (safeActiveIndex + offset + total) % total;
              const reel = reels[idx];
              if (!reel) return null;

              const absOffset = Math.abs(offset);
              const isCenter = offset === 0;
              const isPlayingInline = isCenter && playingReelId === reel.id && !reel.isChannelCard;

              // Curved spatial fan matching reference: inner edges angle inward toward viewer depth
              const xPercent =
                offset === 0 ? 0 : Math.sign(offset) * (absOffset === 1 ? 76 : 132);
              const yPx = absOffset === 0 ? 0 : absOffset === 1 ? 4 : 10;
              const scale = isCenter ? 1 : absOffset === 1 ? 0.84 : 0.7;
              const rotateY =
                offset === 0 ? 0 : Math.sign(offset) * -(absOffset === 1 ? 20 : 28);
              const zIndex = isCenter ? 30 : absOffset === 1 ? 20 : 10;
              const opacity = isCenter ? 1 : absOffset === 1 ? 0.92 : 0.78;

              return (
                <motion.article
                  key={reel.id}
                  custom={slideDirection}
                  style={{zIndex}}
                  variants={{
                    enter: (dir: number) => ({
                      x: `${(dir > 0 ? 185 : -185)}%`,
                      y: 16,
                      scale: 0.58,
                      rotateY: dir > 0 ? -34 : 34,
                      opacity: 0,
                    }),
                    exit: (dir: number) => ({
                      x: `${(dir > 0 ? -185 : 185)}%`,
                      y: 16,
                      scale: 0.58,
                      rotateY: dir > 0 ? 34 : -34,
                      opacity: 0,
                      transition: {duration: 0.76, ease: EASE_SMOOTH},
                    }),
                  }}
                  initial="enter"
                  animate={{
                    x: `${xPercent}%`,
                    y: yPx,
                    scale,
                    rotateY,
                    opacity,
                  }}
                  exit="exit"
                  transition={{duration: 0.76, ease: EASE_SMOOTH}}
                  onClick={() => {
                    if (!isCenter) {
                      stepReel(offset);
                    }
                  }}
                  className={`group absolute flex h-[465px] w-[285px] flex-col overflow-hidden rounded-[24px] backdrop-blur-2xl will-change-transform sm:h-[525px] sm:w-[335px] lg:h-[565px] lg:w-[375px] ${
                    isCenter
                      ? 'border-2 border-[#FACC15]/80 bg-black/60 shadow-[0_32px_90px_rgba(234,179,8,0.20)]'
                      : 'cursor-pointer border border-white/20 bg-black/45 shadow-[0_20px_50px_rgba(0,0,0,0.45)]'
                  }`}
                >
                  {isCenter ? (
                    <>
                      {/* Upper Visual / Live Embed or Direct Video Zone */}
                      <div className="relative min-h-0 flex-1 overflow-hidden bg-black">
                        {isPlayingInline ? (
                          reel.platform === 'direct' ? (
                            <DirectReelVideoPlayer
                              src={reel.url}
                              poster={reel.posterImage}
                              title={reel.title}
                            />
                          ) : (
                            <iframe
                              src={reel.embedUrl}
                              title={reel.title}
                              className="h-full w-full border-0"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
                              allowFullScreen
                            />
                          )
                        ) : (
                          <>
                            {reel.posterImage ? (
                              <img
                                src={reel.posterImage}
                                alt={reel.title}
                                referrerPolicy="no-referrer"
                                loading="eager"
                                decoding="async"
                                className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_35%,rgba(234,179,8,0.22),rgba(20,20,19,0.96)_70%)]">
                                {reel.platform === 'direct' ? (
                                  <Film className="h-14 w-14 text-white/20" />
                                ) : (
                                  <TikTokIcon className="h-14 w-14 text-white/15" />
                                )}
                              </div>
                            )}
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/35" />

                            {/* Centered Play Trigger */}
                            <div className="absolute inset-0 flex items-center justify-center">
                              {reel.isChannelCard ? (
                                <a
                                  href={reel.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-black/45 px-5 py-2.5 text-xs font-semibold text-white backdrop-blur-xl transition-all duration-200 hover:border-[#FACC15] hover:bg-[#FACC15] hover:text-[#141413]"
                                >
                                  <span>
                                    {reel.platform === 'facebook'
                                      ? lang === 'en'
                                        ? 'Watch on Facebook'
                                        : 'በፌስቡክ ይመልከቱ'
                                      : reel.platform === 'youtube'
                                        ? lang === 'en'
                                          ? 'Watch on YouTube'
                                          : 'በዩቲዩብ ይመልከቱ'
                                        : lang === 'en'
                                          ? 'Open Full TikTok Feed'
                                          : 'ሙሉ የቲክቶክ ገጽ ይክፈቱ'}
                                  </span>
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPlayingReelId(reel.id);
                                  }}
                                  aria-label={`Play video: ${reel.title}`}
                                  className="flex h-14 w-14 items-center justify-center rounded-full border border-white/40 bg-black/35 text-white shadow-xl backdrop-blur-xl transition-all duration-200 hover:scale-110 hover:border-[#FACC15] hover:bg-[#FACC15] hover:text-[#141413] cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                                >
                                  <Play className="ml-0.5 h-6 w-6 fill-current" />
                                </button>
                              )}
                            </div>
                          </>
                        )}

                        {/* Top Translucent Glass Controls Inside Center Card */}
                        <div className="pointer-events-none absolute top-3 right-3 left-3 z-20 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:top-3.5 sm:right-3.5 sm:left-3.5">
                          <div className="pointer-events-auto justify-self-start">
                            {isPlayingInline && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPlayingReelId(null);
                                }}
                                aria-label="Stop inline video preview"
                                className="inline-flex h-10 items-center gap-1 rounded-full border border-white/25 bg-black/55 px-3 text-xs font-medium text-white backdrop-blur-xl transition-colors hover:bg-black/75 cursor-pointer sm:h-8 sm:text-[11px]"
                              >
                                <RotateCcw className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                                <span>{lang === 'en' ? 'Preview' : 'መልስ'}</span>
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedReel(reel);
                            }}
                            className="pointer-events-auto justify-self-center inline-flex h-10 items-center gap-1.5 rounded-full border border-[#38BDF8]/60 bg-black/60 px-4 text-xs font-semibold text-[#7DD3FC] shadow-md backdrop-blur-xl transition-colors hover:border-[#38BDF8] hover:bg-[#38BDF8] hover:text-[#0B0B0A] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38BDF8] sm:h-8 sm:px-3.5"
                          >
                            <Maximize2 className="h-3.5 w-3.5" />
                            <span>{lang === 'en' ? 'Expand' : 'አስፋ'}</span>
                          </button>

                          {reel.platform === 'direct' ? (
                            <span
                              title={lang === 'en' ? 'Direct site video' : 'በድረ-ገጹ የተጫነ ቪዲዮ'}
                              className="pointer-events-none justify-self-end inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/50 text-[#FACC15] backdrop-blur-xl sm:h-8 sm:w-8"
                            >
                              <Film className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                            </span>
                          ) : (
                            <a
                              href={reel.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              aria-label={
                                reel.platform === 'youtube'
                                  ? 'Open video on YouTube'
                                  : reel.platform === 'facebook'
                                    ? 'Open video on Facebook'
                                    : 'Open video on TikTok'
                              }
                              title={
                                reel.platform === 'youtube'
                                  ? 'Open on YouTube'
                                  : reel.platform === 'facebook'
                                    ? 'Open on Facebook'
                                    : 'Open on TikTok'
                              }
                              className="pointer-events-auto justify-self-end inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white backdrop-blur-xl transition-colors hover:bg-[#FACC15] hover:border-[#FACC15] hover:text-[#141413] focus-visible:outline-2 focus-visible:outline-white sm:h-8 sm:w-8"
                            >
                              {reel.platform === 'youtube' || reel.platform === 'facebook' ? (
                                <ExternalLink className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              ) : (
                                <TikTokIcon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              )}
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Lower Frosted Glass Details Panel */}
                      <div className="relative shrink-0 border-t border-white/15 bg-white/[0.08] p-5 text-white backdrop-blur-2xl sm:p-6">
                        <div className="flex items-baseline justify-between gap-3">
                          <h3 className="truncate font-display text-lg font-semibold tracking-tight text-white sm:text-[22px]">
                            {lang === 'en' ? reel.title : reel.titleAm}
                          </h3>
                          <span className="shrink-0 text-xs font-medium text-stone-300 tabular-nums">
                            {safeActiveIndex + 1} / {total}
                          </span>
                        </div>

                        <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-stone-200/90 sm:text-[13px]">
                          {lang === 'en' ? reel.description : reel.descriptionAm}
                        </p>

                        <div className="mt-3.5 flex items-center gap-1.5 text-[11px] text-stone-300">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                          <span className="truncate">
                            {reel.location} · {lang === 'en' ? reel.category : reel.categoryAm}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    /* Wing Cards: Crisp Full-Height Portrait Photo + Subtle Bottom Title/Subtitle */
                    <div className="relative h-full w-full overflow-hidden">
                      {reel.posterImage ? (
                        <img
                          src={reel.posterImage}
                          alt={reel.title}
                          referrerPolicy="no-referrer"
                          loading="eager"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_35%,rgba(234,179,8,0.18),rgba(20,20,19,0.96)_72%)]">
                          <TikTokIcon className="h-12 w-12 text-white/15" />
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/88 via-black/25 to-black/15" />

                      <div className="pointer-events-none absolute right-0 bottom-0 left-0 p-4 text-white sm:p-5">
                        <p className="font-display text-sm font-semibold leading-snug text-white sm:text-base">
                          {lang === 'en' ? reel.title : reel.titleAm}
                        </p>
                        <p className="mt-1 truncate text-[11px] text-stone-300">
                          {lang === 'en' ? reel.category : reel.categoryAm}
                        </p>
                      </div>
                    </div>
                  )}
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Floating Frosted-Glass Bottom Control Dock */}
        <div className="mt-6 flex flex-col items-center justify-center">
          <div className="flex w-full max-w-[440px] items-center justify-between gap-2.5 rounded-full border border-white/15 bg-black/50 p-2 shadow-[0_20px_55px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:gap-3">
            <button
              type="button"
              onClick={() => stepReel(-1)}
              aria-label="Previous TikTok reel"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-all duration-150 hover:bg-white/20 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FACC15]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 flex-1 items-center gap-3">
              {activeReel.posterImage ? (
                <img
                  src={activeReel.posterImage}
                  alt={activeReel.title}
                  referrerPolicy="no-referrer"
                  className="h-11 w-11 shrink-0 rounded-full border border-white/25 object-cover"
                />
              ) : (
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-[#FACC15]">
                  <TikTokIcon className="h-4 w-4" />
                </span>
              )}
              <div className="min-w-0 flex-1 text-left">
                <p className="truncate font-display text-sm font-semibold text-white">
                  {lang === 'en' ? activeReel.title : activeReel.titleAm}
                </p>
                <p className="truncate text-[11px] text-stone-300">
                  {lang === 'en' ? activeReel.category : activeReel.categoryAm}
                  {brand.handle ? ` · ${brand.handle}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => toggleLike(activeReel.id)}
              aria-label={lang === 'en' ? 'Favorite reel' : 'ቪዲዮውን ውደድ'}
              aria-pressed={isActiveLiked}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-all duration-150 hover:bg-white/20 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FACC15]"
            >
              <Heart
                className={`h-4 w-4 transition-colors ${
                  isActiveLiked ? 'fill-[#FACC15] text-[#FACC15]' : ''
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => stepReel(1)}
              aria-label="Next TikTok reel"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-all duration-150 hover:bg-white/20 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FACC15]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Pagination Dots Beneath Dock */}
          <div className="mt-3 flex items-center justify-center gap-1" role="tablist" aria-label="TikTok reel slides">
            {reels.map((reel, idx) => {
              const active = idx === safeActiveIndex;
              return (
                <button
                  key={reel.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Select reel ${idx + 1}: ${reel.title}`}
                  onClick={() => jumpToReel(idx)}
                  className="inline-flex min-h-[34px] items-center justify-center px-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FACC15]"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all duration-300 ${
                      active ? 'w-6 bg-[#FACC15]' : 'w-2 bg-white/35 hover:bg-white/65'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Expanded Theater Modal Rendered into document.body Portal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {expandedReel && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                transition={{duration: 0.22}}
                onClick={() => setExpandedReel(null)}
                role="dialog"
                aria-modal="true"
                aria-label={expandedReel.title}
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-2.5 backdrop-blur-lg sm:p-4"
              >
                <motion.div
                  initial={{opacity: 0, scale: 0.96, y: 12}}
                  animate={{opacity: 1, scale: 1, y: 0}}
                  exit={{opacity: 0, scale: 0.97, y: 10}}
                  transition={{duration: 0.25, ease: EASE_SMOOTH}}
                  onClick={(e) => e.stopPropagation()}
                  className="relative grid max-h-[92dvh] w-full max-w-4xl grid-cols-1 overflow-y-auto rounded-2xl border border-[#FACC15]/35 bg-[#121210] text-white shadow-2xl sm:rounded-3xl md:grid-cols-12 md:overflow-hidden"
                >
              <button
                type="button"
                onClick={() => setExpandedReel(null)}
                aria-label="Close reel theater"
                className="absolute top-3 right-3 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/75 text-white backdrop-blur-md transition-colors hover:bg-black cursor-pointer sm:top-4 sm:right-4 sm:h-10 sm:w-10"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="aspect-[9/16] max-h-[58dvh] w-full bg-black md:col-span-6 md:max-h-[82vh]">
                {expandedReel.platform === 'direct' ? (
                  <DirectReelVideoPlayer
                    src={expandedReel.url}
                    poster={expandedReel.posterImage}
                    title={expandedReel.title}
                  />
                ) : expandedReel.isChannelCard ? (
                  expandedReel.posterImage ? (
                    <img
                      src={expandedReel.posterImage}
                      alt={expandedReel.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_50%_40%,rgba(234,179,8,0.22),rgba(15,15,14,0.98)_75%)] p-6 text-center">
                      <TikTokIcon className="h-12 w-12 text-[#FACC15]" />
                      <a
                        href={expandedReel.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-5 py-2.5 text-xs font-semibold text-[#141413]"
                      >
                        <span>{lang === 'en' ? 'Watch Video' : 'ቪዲዮውን ይመልከቱ'}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  )
                ) : (
                  <iframe
                    src={expandedReel.embedUrl}
                    title={expandedReel.title}
                    className="h-full w-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                )}
              </div>

              <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-6">
                <div>
                  <p className="text-xs font-medium text-[#7DD3FC]">
                    {lang === 'en' ? expandedReel.category : expandedReel.categoryAm}
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white">
                    {lang === 'en' ? expandedReel.title : expandedReel.titleAm}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-stone-300">
                    {lang === 'en' ? expandedReel.description : expandedReel.descriptionAm}
                  </p>
                  {expandedReel.location && (
                    <p className="mt-4 flex items-center gap-1.5 text-xs text-stone-400">
                      <MapPin className="h-3.5 w-3.5 text-[#38BDF8]" />
                      <span>{expandedReel.location}</span>
                    </p>
                  )}
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
                  {expandedReel.platform === 'direct' ? (
                    <span className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#FACC15]/40 bg-[#FACC15]/15 px-3.5 text-xs font-semibold text-[#FACC15]">
                      <Film className="h-3.5 w-3.5" />
                      <span>{lang === 'en' ? 'Site Video' : 'የድረ-ገጽ ቪዲዮ'}</span>
                    </span>
                  ) : (
                    <a
                      href={expandedReel.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={
                        expandedReel.platform === 'youtube'
                          ? 'Watch on YouTube'
                          : expandedReel.platform === 'facebook'
                            ? 'Watch on Facebook'
                            : 'Watch on TikTok'
                      }
                      title={
                        expandedReel.platform === 'youtube'
                          ? 'YouTube'
                          : expandedReel.platform === 'facebook'
                            ? 'Facebook'
                            : brand.handle
                              ? `TikTok · ${brand.handle}`
                              : 'TikTok'
                      }
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FACC15] text-[#141413] transition-transform hover:scale-105"
                    >
                      {expandedReel.platform === 'youtube' || expandedReel.platform === 'facebook' ? (
                        <ExternalLink className="h-4 w-4" />
                      ) : (
                        <TikTokIcon className="h-4 w-4" />
                      )}
                    </a>
                  )}
                  {brand.telegramChannelUrl && (
                    <a
                      href={brand.telegramChannelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Join Telegram channel"
                      title={brand.telegramDisplay ? `Telegram · ${brand.telegramDisplay}` : 'Telegram'}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white transition-colors hover:border-[#FACC15] hover:text-[#FACC15]"
                    >
                      <TelegramIcon className="h-4 w-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopyReelLink(expandedReel)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-white/10 cursor-pointer"
                  >
                    {copiedId === expandedReel.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#FACC15]" />
                        <span>{lang === 'en' ? 'Link Copied' : 'ሊንክ ተቀድቷል'}</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5" />
                        <span>{lang === 'en' ? 'Copy Link' : 'ሊንክ ቅዳ'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
          </AnimatePresence>,
          document.body,
        )}
    </section>
  );
}
