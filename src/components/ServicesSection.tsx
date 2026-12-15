import {ArrowRight, Layers} from 'lucide-react';
import {motion} from 'motion/react';
import {useAppContext} from '../context/AppContext';
import {formatEstimatorUnitLabel, formatEtb} from '../data/estimatorFormula';
import type {EstimatorTradeConfig} from '../data/finishingData';

interface ServicesSectionProps {
  lang: 'en' | 'am';
  onSelectService: (serviceTitle: string, tradeId?: string) => void;
}

export function ServicesSection({lang, onSelectService}: ServicesSectionProps) {
  const {publicData, isLoadingPublicData, isPhpBackend} = useAppContext();
  const services = publicData.services;
  const trades = publicData.estimatorConfig.trades;
  const brand = publicData.brand;

  const gmName = (lang === 'en' ? brand.generalManagerEn : brand.generalManagerAm).trim();
  const gmRole =
    (lang === 'en' ? brand.generalManagerRoleEn : brand.generalManagerRoleAm)?.trim() ||
    (lang === 'en' ? 'General Manager' : 'ዋና ስራ አስኪያጅ');
  const gmPhoto = brand.generalManagerPhoto?.trim()
    ? brand.generalManagerPhoto.trim()
    : isPhpBackend
      ? ''
      : '/assets/aistudio/photo_2026-12-03_13-17-24_25cb5e1e.jpg';

  const countLabel =
    services.length > 0 ? ` · 01–${String(services.length).padStart(2, '0')}` : '';

  const findMatchedTrade = (service: (typeof services)[number]): EstimatorTradeConfig | undefined => {
    const key = service.key?.trim().toLowerCase();
    const num = service.number?.trim().padStart(2, '0');
    const titleLower = service.title.trim().toLowerCase();
    return (
      trades.find((tr) => key && tr.id.toLowerCase() === key) ??
      trades.find((tr) => num && (tr.numberCode ?? String(tr.sortOrder).padStart(2, '0')) === num) ??
      trades.find((tr) => tr.labelEn.trim().toLowerCase() === titleLower)
    );
  };

  return (
    <section
      id="services"
      className="w-full border-b border-stone-200 px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20 dark:border-stone-800"
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          <div className="rounded-2xl border border-white/40 bg-[#FAF9F6]/34 p-5 backdrop-blur-[4px] sm:p-6 dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:backdrop-blur-none">
            <p className="text-xs font-semibold tracking-wide text-[#A16207] dark:text-[#FACC15]">
              <span>{lang === 'en' ? 'Services Offered' : 'የሚሰጡ አገልግሎቶች'}</span>
              {countLabel && (
                <span className="text-[#0284C7] dark:text-[#38BDF8]">{countLabel}</span>
              )}
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
              {lang === 'en'
                ? 'Building, interior & exterior finishing under one roof.'
                : 'የህንፃ፣ የውስጥ እና የውጭ ፊኒሺንግ ሥራዎች በአንድ ቦታ።'}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-300">
              {lang === 'en'
                ? 'Ten specialized finishing trades from gypsum board & framing, chack, and ceramic tiling to electrical points, sanitary plumbing, aluminium, and decorative coatings.'
                : 'ከጂፕሰም ቦርድና ፍሬም፣ ቻክ እና ሴራሚክ ንጣፍ ጀምሮ እስከ ኤሌክትሪክ፣ ቧንቧ፣ አልሙኒየም እና ልዩ ዲኮሬቲቭ ቀለሞች ድረስ 10 የተሟሉ የፊኒሺንግ ሥራዎች።'}
            </p>
          </div>

          {/* Leadership Card (strictly from DB team_members / company_profile when PHP is active) */}
          {(gmName || gmPhoto) && (
            <figure className="mt-7 overflow-hidden rounded-2xl border border-stone-900/10 bg-white/75 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/[0.04]">
              {gmPhoto && (
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-200 sm:aspect-[4/4.2] dark:bg-stone-900">
                  <img
                    src={gmPhoto}
                    alt={gmName ? `${gmName}, ${gmRole}` : brand.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                </div>
              )}
              <figcaption className="p-4 sm:p-5">
                <p className="text-xs font-semibold text-[#A16207] dark:text-[#FACC15]">
                  {gmRole}
                  {gmName && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="text-stone-600 dark:text-stone-300">{gmName}</span>
                    </>
                  )}
                </p>
                {(brand.experienceYears || brand.licenseName || brand.establishedEc) && (
                  <p className="mt-1 text-sm font-medium leading-snug text-[#141413] dark:text-stone-100">
                    {[
                      brand.experienceYears
                        ? lang === 'en'
                          ? `${brand.experienceYears} years of construction & finishing leadership`
                          : `ከ${brand.experienceYears} ዓመት በላይ የግንባታ እና የፊኒሺንግ አመራር ልምድ`
                        : '',
                      brand.licenseName,
                      brand.establishedEc ? `Est. ${brand.establishedEc}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </figcaption>
            </figure>
          )}
        </div>

        <div className="divide-y divide-stone-200 border-t border-b border-stone-200 lg:col-span-8 dark:divide-stone-800 dark:border-stone-800">
          {services.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Layers className="h-8 w-8 text-[#CA8A04] dark:text-[#FACC15]" />
              <p className="mt-3 font-display text-lg font-semibold text-[#141413] dark:text-white">
                {isLoadingPublicData
                  ? lang === 'en'
                    ? 'Loading finishing services...'
                    : 'የፊኒሺንግ አገልግሎቶችን በመጫን ላይ...'
                  : lang === 'en'
                    ? 'No finishing services published yet'
                    : 'የተለቀቁ የፊኒሺንግ አገልግሎቶች ገና የሉም'}
              </p>
            </div>
          ) : (
            services.map((service, index) => {
              const matchedTrade = findMatchedTrade(service);
              const tradeItems = (matchedTrade?.items ?? [])
                .filter((it) => it.active !== false)
                .sort((a, b) => a.sortOrder - b.sortOrder);

              return (
                <motion.div
                  key={service.id ?? service.number}
                  initial={{opacity: 0, y: 14}}
                  whileInView={{opacity: 1, y: 0}}
                  viewport={{once: true, amount: 0.25}}
                  transition={{
                    duration: 0.4,
                    delay: index * 0.04,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="group -mx-3 flex flex-col justify-between gap-4 rounded-xl px-3 py-6 transition-colors hover:bg-[#E0F2FE]/45 sm:flex-row sm:items-start sm:gap-8 dark:hover:bg-white/[0.03]"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-4 sm:gap-6">
                    <span className="font-display text-lg font-semibold text-[#A16207] tabular-nums transition-colors group-hover:text-[#0284C7] dark:text-[#FACC15] dark:group-hover:text-[#FACC15]">
                      {service.number}.
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-xl font-semibold tracking-tight text-[#141413] transition-colors group-hover:text-[#0369A1] dark:text-white dark:group-hover:text-white">
                        {lang === 'en' ? service.title : service.titleAm}
                      </h3>
                      {(service.description || service.descriptionAm) && (
                        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                          {lang === 'en' ? service.description : service.descriptionAm}
                        </p>
                      )}

                      {tradeItems.length > 0 ? (
                        <div className="mt-3.5 divide-y divide-stone-200/80 border-t border-stone-200/80 dark:divide-stone-800 dark:border-stone-800">
                          {tradeItems.map((item) => {
                            const unitShort = formatEstimatorUnitLabel(item.unitType, lang, true);
                            const isQuote =
                              item.pricingMode === 'quality_quote' || item.unitType === 'quote';
                            const totalMin = item.materialMinPerUnit + item.laborMinPerUnit;
                            const totalMax = item.materialMaxPerUnit + item.laborMaxPerUnit;
                            const hasVariants =
                              Array.isArray(item.variants) && item.variants.length > 0;

                            return (
                              <div key={item.id} className="py-2.5 first:pt-2.5 last:pb-0">
                                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs">
                                  <div className="font-medium text-stone-800 dark:text-stone-200">
                                    {item.sectionCode && (
                                      <span className="mr-1.5 font-semibold text-[#A16207] tabular-nums dark:text-[#FACC15]">
                                        {item.sectionCode}
                                      </span>
                                    )}
                                    <span>{lang === 'en' ? item.labelEn : item.labelAm}</span>
                                  </div>

                                  {isQuote ? (
                                    <span className="font-semibold text-[#A16207] dark:text-[#FACC15]">
                                      {lang === 'en'
                                        ? 'Depends on Material Quality · Quote'
                                        : 'በእቃ ጥራት የሚወሰን · በጥናት'}
                                    </span>
                                  ) : (
                                    !hasVariants && (
                                      <span className="font-semibold text-[#0369A1] tabular-nums dark:text-[#7DD3FC]">
                                        {formatEtb(totalMin)}–{formatEtb(totalMax)} ETB / {unitShort}
                                      </span>
                                    )
                                  )}
                                </div>

                                {isQuote && (item.qualityNotesEn || item.qualityNotesAm) && (
                                  <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                                    {lang === 'en' ? item.qualityNotesEn : item.qualityNotesAm}
                                  </p>
                                )}

                                {hasVariants && (
                                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-600 tabular-nums dark:text-stone-400">
                                    {item.variants!.map((variant, vIdx) => {
                                      const vMin =
                                        variant.materialMinOverride + variant.laborMinOverride;
                                      const vMax =
                                        variant.materialMaxOverride + variant.laborMaxOverride;
                                      return (
                                        <span
                                          key={variant.id}
                                          className="inline-flex items-center gap-1.5"
                                        >
                                          {vIdx > 0 && (
                                            <span
                                              aria-hidden="true"
                                              className="text-stone-400 dark:text-stone-600"
                                            >
                                              ·
                                            </span>
                                          )}
                                          <span className="font-medium text-stone-700 dark:text-stone-300">
                                            {lang === 'en' ? variant.labelEn : variant.labelAm}:
                                          </span>
                                          <span className="font-semibold text-[#0369A1] dark:text-[#7DD3FC]">
                                            {formatEtb(vMin)}–{formatEtb(vMax)}/{unitShort}
                                          </span>
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <>
                          {service.deliverables.length > 0 && (
                            <p className="mt-2.5 text-xs font-medium text-stone-500 dark:text-stone-400">
                              {service.deliverables.join(' · ')}
                            </p>
                          )}
                          {service.priceFrom != null || service.priceTo != null ? (
                            <p className="mt-2.5 inline-block text-xs font-semibold text-[#0369A1] tabular-nums dark:text-[#7DD3FC]">
                              {service.priceFrom != null && service.priceTo != null
                                ? `${service.priceFrom.toLocaleString()} – ${service.priceTo.toLocaleString()} ETB`
                                : service.priceFrom != null
                                  ? `${lang === 'en' ? 'From' : 'ከ'} ${service.priceFrom.toLocaleString()} ETB`
                                  : `${lang === 'en' ? 'Up to' : 'እስከ'} ${service.priceTo!.toLocaleString()} ETB`}
                              {service.unit ? ` / ${service.unit}` : ''}
                            </p>
                          ) : (
                            service.unit === 'quote' && (
                              <p className="mt-2.5 text-xs font-semibold text-[#A16207] dark:text-[#FACC15]">
                                {lang === 'en'
                                  ? 'Depends on Material Quality · Quote'
                                  : 'በእቃ ጥራት የሚወሰን · በጥናት'}
                              </p>
                            )
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectService(service.title, matchedTrade?.id)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 self-start rounded-xl border border-stone-900/20 bg-white/80 px-4 py-2 text-xs font-semibold text-[#141413] backdrop-blur-md transition-all duration-150 hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white whitespace-nowrap shrink-0 sm:mt-1 sm:min-h-0 sm:w-auto sm:rounded-lg sm:px-3.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/20 dark:bg-white/[0.05] dark:text-stone-100 dark:hover:border-[#FACC15] dark:hover:bg-[#FACC15] dark:hover:text-[#141413]"
                  >
                    <span>{lang === 'en' ? 'Get Quote' : 'ዋጋ ይጠይቁ'}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </button>
                </motion.div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
