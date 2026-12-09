import {ArrowRight} from 'lucide-react';
import type {Lang} from '../../context/AppContext';
import {useLiveAds} from '../../utils/ads';
import {AdCtaLink, getAdLabel, type AdContent} from './AdCtaLink';

interface MaterialsAdCardProps {
  lang: Lang;
  ad?: AdContent;
}

export function MaterialsAdCard({lang, ad: explicitAd}: MaterialsAdCardProps) {
  const liveAds = useLiveAds('materials_page');
  const ad = explicitAd ?? liveAds[0];

  if (!ad) {
    return null;
  }

  return (
    <aside
      aria-label={`${getAdLabel(lang)}: ${ad.title[lang]}`}
      className="group flex h-full flex-col justify-between rounded-2xl border border-[#CA8A04]/35 bg-gradient-to-br from-[#CA8A04]/[0.06] via-white/90 to-white/80 p-5 text-left shadow-sm backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0284C7] hover:shadow-[0_14px_34px_rgba(2,132,199,0.16)] dark:border-[#FACC15]/30 dark:from-[#FACC15]/[0.07] dark:via-white/[0.04] dark:to-white/[0.02] dark:hover:border-[#FACC15]"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="rounded border border-stone-900/15 bg-white/75 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-stone-600 uppercase dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-300">
            {getAdLabel(lang)}
          </span>
          {ad.badge?.[lang] && (
            <span className="rounded-md bg-[#0284C7]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1] dark:bg-[#38BDF8]/18 dark:text-[#7DD3FC]">
              {ad.badge[lang]}
            </span>
          )}
        </div>

        {ad.image && (
          <div className="mt-3 aspect-[16/9] w-full overflow-hidden rounded-xl border border-stone-900/10 bg-stone-200 dark:border-white/10 dark:bg-stone-900">
            <img
              src={ad.image}
              alt={ad.title[lang]}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </div>
        )}

        <h2 className="mt-3.5 font-display text-base font-semibold leading-snug tracking-tight text-[#141413] transition-colors group-hover:text-[#0369A1] dark:text-white dark:group-hover:text-white">
          {ad.title[lang]}
        </h2>

        <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
          {ad.text[lang]}
        </p>
      </div>

      <div className="mt-4 border-t border-stone-900/10 pt-3.5 dark:border-white/10">
        <AdCtaLink
          ad={ad}
          lang={lang}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#141413] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#0284C7] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
        >
          <span>{ad.ctaLabel[lang]}</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </AdCtaLink>
      </div>
    </aside>
  );
}
