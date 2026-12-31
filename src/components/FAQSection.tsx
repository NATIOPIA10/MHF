import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowDownRight, ArrowUpRight, ChevronDown, CircleHelp, Phone} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useAppContext} from '../context/AppContext';
import type {FaqCategoryId} from '../data/finishingData';

type FaqFilterId = 'all' | FaqCategoryId;

interface FAQSectionProps {
  lang: 'en' | 'am';
  onRequestConsultation?: () => void;
}

const FAQ_CATEGORIES: Array<{
  id: FaqFilterId;
  labelEn: string;
  labelAm: string;
}> = [
  {id: 'all', labelEn: 'All Questions', labelAm: 'ሁሉም ጥያቄዎች'},
  {id: 'timelines', labelEn: 'Project Timelines', labelAm: 'የጊዜ ሰሌዳ'},
  {id: 'materials', labelEn: 'Material Sourcing', labelAm: 'የቁሳቁስ አቅርቦት'},
  {id: 'payment', labelEn: 'Payment Terms', labelAm: 'የክፍያ ሁኔታ'},
];

const CATEGORY_BADGE_LABELS: Record<FaqCategoryId, {en: string; am: string}> = {
  timelines: {en: 'Project Timelines', am: 'የፕሮጀክት የጊዜ ሰሌዳ'},
  materials: {en: 'Material Sourcing', am: 'የቁሳቁስ አቅርቦት'},
  payment: {en: 'Payment Terms', am: 'የክፍያ ሁኔታዎች'},
};

export function FAQSection({lang, onRequestConsultation}: FAQSectionProps) {
  const {publicData, isLoadingPublicData} = useAppContext();
  const brand = publicData.brand;
  const faqs = publicData.faqs;

  const [activeCategory, setActiveCategory] = useState<FaqFilterId>('all');
  const [openId, setOpenId] = useState<string>(() => faqs[0]?.id ?? '');

  const visibleItems =
    activeCategory === 'all' ? faqs : faqs.filter((item) => item.category === activeCategory);

  useEffect(() => {
    if (visibleItems.length > 0 && !visibleItems.some((item) => item.id === openId)) {
      setOpenId(visibleItems[0].id);
    }
  }, [visibleItems, openId]);

  const handleCategoryChange = (nextCategory: FaqFilterId) => {
    setActiveCategory(nextCategory);
    const nextList =
      nextCategory === 'all' ? faqs : faqs.filter((item) => item.category === nextCategory);
    if (!nextList.some((item) => item.id === openId) && nextList.length > 0) {
      setOpenId(nextList[0].id);
    }
  };

  return (
    <section
      id="faq"
      className="w-full border-b border-stone-200 px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20 dark:border-stone-800"
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Sticky Left Intro & Direct Consultation Card */}
        <div className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          <div className="rounded-2xl border border-white/60 bg-[#FAF9F6]/72 p-5 shadow-sm backdrop-blur-md sm:p-6 dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:shadow-none dark:backdrop-blur-none">
            <p className="text-xs font-medium tracking-wide text-[#A16207] dark:text-[#FACC15]">
              {lang === 'en' ? 'Frequently Asked Questions' : 'በተደጋጋሚ የሚጠየቁ ጥያቄዎች'}
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
              {lang === 'en'
                ? 'Clear answers on timelines, materials, and payment.'
                : 'ስለ ጊዜ ሰሌዳ፣ ቁሳቁስ እና ክፍያ ግልጽ መልሶች።'}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-300">
              {lang === 'en'
                ? 'Everything you need to know before booking an on-site inspection—how we schedule trades, verify material grades, and structure milestone payments.'
                : 'የቦታ ጉብኝት ከማዘዝዎ በፊት ስለ የሥራ ጊዜ ሰሌዳ፣ የቁሳቁስ አቅርቦትና ጥራት እንዲሁም በደረጃ የተከፋፈለ የክፍያ ሥርዓታችን ማወቅ የሚገባዎት መረጃ።'}
            </p>
          </div>

          <div className="mt-7 rounded-2xl border border-[#CA8A04]/25 bg-white/80 p-5 shadow-sm backdrop-blur-md dark:border-[#FACC15]/25 dark:bg-white/[0.04]">
            <p className="text-xs font-semibold tracking-wide text-[#A16207] dark:text-[#FACC15]">
              {lang === 'en' ? 'Need a project-specific answer?' : 'ለፕሮጀክትዎ የተለየ መረጃ ይፈልጋሉ?'}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
              {lang === 'en'
                ? 'Share your property type and floor area so our engineering team can prepare an exact BoQ and schedule.'
                : 'የቤትዎን አይነትና ስፋት ያጋሩን፤ የምህንድስና ቡድናችን ትክክለኛ የBoQ ዋጋና የጊዜ ሰሌዳ ያዘጋጅልዎታል።'}
            </p>

            <div className="mt-4 flex flex-col gap-2.5">
              {onRequestConsultation ? (
                <button
                  type="button"
                  onClick={onRequestConsultation}
                  className="group inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-2.5 text-center text-sm font-medium leading-snug text-white transition-colors hover:bg-[#0284C7] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] whitespace-normal sm:leading-normal sm:whitespace-nowrap sm:shrink-0 dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
                >
                  <span>{lang === 'en' ? 'Ask Engineering Team' : 'የምህንድስና ቡድኑን ይጠይቁ'}</span>
                  <ArrowDownRight className="h-4 w-4 shrink-0 text-[#FACC15] transition-colors group-hover:text-white dark:text-[#141413] dark:group-hover:text-[#141413]" />
                </button>
              ) : (
                <a
                  href="#contact"
                  className="group inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-2.5 text-center text-sm font-medium leading-snug text-white transition-colors hover:bg-[#0284C7] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] whitespace-normal sm:leading-normal sm:whitespace-nowrap sm:shrink-0 dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
                >
                  <span>{lang === 'en' ? 'Ask Engineering Team' : 'የምህንድስና ቡድኑን ይጠይቁ'}</span>
                  <ArrowDownRight className="h-4 w-4 shrink-0 text-[#FACC15] transition-colors group-hover:text-white dark:text-[#141413] dark:group-hover:text-[#141413]" />
                </a>
              )}

              {brand.phoneRaw && brand.phoneDisplay && (
                <a
                  href={`tel:${brand.phoneRaw}`}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-stone-900/15 bg-white px-4 py-2.5 text-center text-sm font-semibold leading-snug text-[#141413] tabular-nums transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] whitespace-normal sm:leading-normal sm:whitespace-nowrap sm:shrink-0 dark:border-white/20 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#FACC15] dark:hover:bg-white/[0.1] dark:hover:text-[#FACC15]"
                >
                  <Phone className="h-4 w-4 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
                  <span>{brand.phoneDisplay}</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Topic Filter + Accessible Accordion */}
        <div className="lg:col-span-8">
          <div
            role="tablist"
            aria-label={lang === 'en' ? 'FAQ categories' : 'የጥያቄ መደቦች'}
            className="-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar px-4 pb-5 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-6"
          >
            {FAQ_CATEGORIES.map((category) => {
              const count =
                category.id === 'all'
                  ? faqs.length
                  : faqs.filter((item) => item.category === category.id).length;
              const isSelected = activeCategory === category.id;

              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleCategoryChange(category.id)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:min-h-[42px] sm:text-sm ${
                    isSelected
                      ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                      : 'border-stone-900/12 bg-white/70 text-stone-700 hover:border-[#0284C7]/70 hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-white/12 dark:bg-white/[0.04] dark:text-stone-300 dark:hover:border-white/30 dark:hover:bg-white/[0.08] dark:hover:text-white'
                  }`}
                >
                  <span>{lang === 'en' ? category.labelEn : category.labelAm}</span>
                  <span
                    className={`tabular-nums text-xs ${
                      isSelected
                        ? 'text-stone-300 dark:text-[#141413]/75'
                        : 'text-stone-500 dark:text-stone-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="divide-y divide-stone-200 border-t border-b border-stone-200 dark:divide-stone-800 dark:border-stone-800">
            {visibleItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-center">
                <CircleHelp className="h-8 w-8 text-[#CA8A04] dark:text-[#FACC15]" />
                <p className="mt-3 font-display text-lg font-semibold text-[#141413] dark:text-white">
                  {isLoadingPublicData
                    ? lang === 'en'
                      ? 'Loading frequently asked questions...'
                      : 'ተደጋጋሚ ጥያቄዎችን በመጫን ላይ...'
                    : lang === 'en'
                      ? 'No questions published in this category yet'
                      : 'በዚህ መደብ ውስጥ የተለቀቁ ጥያቄዎች ገና የሉም'}
                </p>
              </div>
            ) : (
              visibleItems.map((item, idx) => {
                const isOpen = openId === item.id;
                const triggerId = `faq-trigger-${item.id}`;
                const panelId = `faq-panel-${item.id}`;
                const numberLabel = String(idx + 1).padStart(2, '0');
                const catLabel = CATEGORY_BADGE_LABELS[item.category];
                const highlightText = lang === 'en' ? item.highlightEn : item.highlightAm;

                return (
                  <div key={item.id} className="group">
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenId(isOpen ? '' : item.id)}
                      className="flex min-h-[64px] w-full items-start justify-between gap-3 py-5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:gap-6 sm:py-6"
                    >
                      <div className="flex min-w-0 items-start gap-3 sm:gap-6">
                        <span
                          className={`mt-1 shrink-0 font-display text-sm font-semibold tabular-nums transition-colors ${
                            isOpen
                              ? 'text-[#CA8A04] dark:text-[#FACC15]'
                              : 'text-stone-400 group-hover:text-[#0284C7] dark:text-stone-500 dark:group-hover:text-[#FACC15]'
                          }`}
                        >
                          {numberLabel}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#A16207] dark:text-[#FACC15]">
                            {lang === 'en' ? catLabel.en : catLabel.am}
                          </p>
                          <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-[#141413] transition-colors group-hover:text-[#0369A1] [text-wrap:balance] sm:text-xl dark:text-white dark:group-hover:text-white">
                            {lang === 'en' ? item.questionEn : item.questionAm}
                          </h3>
                        </div>
                      </div>

                      <span
                        aria-hidden="true"
                        className={`mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          isOpen
                            ? 'border-[#141413] bg-[#141413] text-[#FACC15] dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                            : 'border-stone-900/15 bg-white/70 text-[#141413] group-hover:border-[#0284C7] group-hover:bg-[#E0F2FE]/70 group-hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-200 dark:group-hover:border-[#FACC15] dark:group-hover:bg-white/[0.1] dark:group-hover:text-[#FACC15]'
                        }`}
                      >
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          id={panelId}
                          role="region"
                          aria-labelledby={triggerId}
                          initial={{height: 0, opacity: 0}}
                          animate={{height: 'auto', opacity: 1}}
                          exit={{height: 0, opacity: 0}}
                          transition={{duration: 0.24, ease: [0.22, 1, 0.36, 1]}}
                          className="overflow-hidden"
                        >
                          <div className="pb-6 pl-0 sm:pl-12">
                            <p className="max-w-3xl text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-300">
                              {lang === 'en' ? item.answerEn : item.answerAm}
                            </p>

                            {(highlightText.trim().length > 0 || item.actionType !== 'none') && (
                              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                                {highlightText.trim().length > 0 && (
                                  <p className="rounded-lg border border-[#0284C7]/25 bg-[#0EA5E9]/10 px-3 py-1.5 text-xs font-semibold text-[#0369A1] dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC]">
                                    {highlightText}
                                  </p>
                                )}

                                {item.actionType === 'materials' &&
                                  publicData.pageVisibility.materials && (
                                  <Link
                                    to="/materials"
                                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#0284C7]/35 bg-[#E0F2FE]/60 px-3.5 py-2 text-center text-xs font-semibold leading-snug text-[#0369A1] transition-colors hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white whitespace-normal sm:min-h-[36px] sm:w-auto sm:py-1.5 sm:leading-normal sm:whitespace-nowrap sm:shrink-0 dark:border-[#38BDF8]/35 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
                                  >
                                    <span>
                                      {lang === 'en'
                                        ? 'Browse Materials Directory'
                                        : 'የቁሳቁስ ዋጋ ዝርዝር ይመልከቱ'}
                                    </span>
                                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                                  </Link>
                                )}

                                {item.actionType === 'contact' && onRequestConsultation && (
                                  <button
                                    type="button"
                                    onClick={onRequestConsultation}
                                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#0284C7]/35 bg-[#E0F2FE]/60 px-3.5 py-2 text-center text-xs font-semibold leading-snug text-[#0369A1] transition-colors hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white whitespace-normal cursor-pointer sm:min-h-[36px] sm:w-auto sm:py-1.5 sm:leading-normal sm:whitespace-nowrap sm:shrink-0 dark:border-[#38BDF8]/35 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
                                  >
                                    <span>
                                      {lang === 'en' ? 'Request project estimate' : 'የዋጋ ግምት ይጠይቁ'}
                                    </span>
                                    <ArrowDownRight className="h-3.5 w-3.5 shrink-0" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
