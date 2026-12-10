import {ArrowRight} from 'lucide-react';
import type {Lang} from '../../context/AppContext';
import {useLiveAds} from '../../utils/ads';
import {AdaptivePhoto, useImageRatio} from '../AdaptivePhoto';
import {AdCtaLink, getAdLabel} from './AdCtaLink';

interface BetweenSectionsBannerProps {
  lang: Lang;
  slotIndex?: number;
  className?: string;
}

export function BetweenSectionsBanner({
  lang,
  slotIndex = 0,
  className,
}: BetweenSectionsBannerProps) {
  const ads = useLiveAds('between_sections');
  const ad = ads[slotIndex];
  const {orientation} = useImageRatio(ad?.image);

  if (!ad) {
    return null;
  }

  const reverseDesktop = slotIndex % 2 === 1;
  const isPortrait = orientation === 'portrait';

  return (
    <aside
      aria-label={`${getAdLabel(lang)}: ${ad.title[lang]}`}
      className={`w-full px-4 py-6 sm:px-8 sm:py-8 lg:px-12 xl:px-16 2xl:px-20 ${className ?? ''}`}
    >
      <div
        className={`flex flex-col overflow-hidden rounded-2xl border border-stone-900/12 bg-white/85 shadow-sm backdrop-blur-md transition-all duration-200 hover:border-[#0284C7]/70 hover:shadow-[0_14px_34px_rgba(2,132,199,0.12)] dark:border-white/12 dark:bg-white/[0.04] dark:hover:border-[#FACC15]/50 dark:hover:shadow-none ${
          reverseDesktop ? 'md:flex-row-reverse' : 'md:flex-row'
        }`}
      >
        <div
          className={`relative shrink-0 overflow-hidden bg-[#141413] ${
            isPortrait
              ? 'flex items-center justify-center p-3 md:w-[240px] lg:w-[270px]'
              : 'aspect-[16/9] w-full md:w-[44%] md:self-center lg:w-[40%]'
          }`}
        >
          {ad.image ? (
            isPortrait ? (
              <div className="aspect-[9/16] h-[320px] max-w-full overflow-hidden rounded-xl border border-white/15 shadow-lg sm:h-[360px]">
                <AdaptivePhoto src={ad.image} alt={ad.title[lang]} loading="lazy" className="h-full w-full" />
              </div>
            ) : (
              <AdaptivePhoto
                src={ad.image}
                alt={ad.title[lang]}
                loading="lazy"
                className="h-full w-full"
              />
            )
          ) : (
            <div
              aria-hidden="true"
              className="aspect-[16/9] h-full w-full bg-[radial-gradient(circle_at_60%_35%,rgba(234,179,8,0.28),transparent_55%),radial-gradient(circle_at_24%_75%,rgba(56,189,248,0.3),rgba(20,20,19,0.96)_72%)]"
            />
          )}
          <span className="absolute top-3 left-3 z-20 rounded border border-white/25 bg-black/70 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-stone-200 uppercase backdrop-blur-sm">
            {getAdLabel(lang)}
          </span>
        </div>

        <div className="flex flex-1 flex-col justify-center p-5 sm:p-7 lg:p-9">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-[#A16207] uppercase dark:text-[#FACC15]">
              {getAdLabel(lang)}
            </span>
            {ad.badge?.[lang] && (
              <span className="rounded bg-[#0284C7]/15 px-2.5 py-0.5 text-xs font-bold text-[#0369A1] dark:bg-[#38BDF8]/18 dark:text-[#7DD3FC]">
                {ad.badge[lang]}
              </span>
            )}
          </div>

          <h3 className="mt-2 font-display text-xl font-semibold tracking-tight text-[#141413] sm:text-2xl [text-wrap:balance] dark:text-white">
            {ad.title[lang]}
          </h3>

          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-600 dark:text-stone-300">
            {ad.text[lang]}
          </p>

          <div className="mt-4">
            <AdCtaLink
              ad={ad}
              lang={lang}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#0284C7] hover:text-white active:scale-[0.98] sm:w-auto sm:rounded-lg sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
            >
              <span>{ad.ctaLabel[lang]}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </AdCtaLink>
          </div>
        </div>
      </div>
    </aside>
  );
}
