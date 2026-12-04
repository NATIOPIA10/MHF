import {ArrowRight} from 'lucide-react';
import {motion} from 'motion/react';
import {SERVICES} from '../data/finishingData';

interface ServicesSectionProps {
  lang: 'en' | 'am';
  onSelectService: (serviceTitle: string) => void;
}

export function ServicesSection({lang, onSelectService}: ServicesSectionProps) {
  return (
    <section
      id="services"
      className="w-full border-b border-stone-200 px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20 dark:border-stone-800"
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          <p className="text-xs font-medium tracking-wide text-[#A16207] dark:text-[#FACC15]">
            {lang === 'en' ? 'Services Offered · 01–06' : 'የሚሰጡ አገልግሎቶች · 01–06'}
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
            {lang === 'en'
              ? 'Building, interior & exterior finishing under one roof.'
              : 'የህንፃ፣ የውስጥ እና የውጭ ፊኒሺንግ ሥራዎች በአንድ ቦታ።'}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-300">
            {lang === 'en'
              ? 'From aluminum & metal works, Turkish and Italian decorative paints, and gypsum cornices to full electrical, plumbing, and ceramic/granite/parquet tiling.'
              : 'ከአልሙኒየምና ብረታ ብረት ሥራዎች፣ የቱርክና የጣሊያን ዲኮሬቲቭ ቀለሞች እና የጂፕሰም ኮርኒሶች ጀምሮ እስከ ሙሉ ኤሌክትሪክ፣ ቧንቧ እና ሴራሚክ/ግራናይት/ፓርኬ ንጣፍ ድረስ።'}
          </p>

          {/* General Manager Portrait */}
          <figure className="mt-7 overflow-hidden rounded-2xl border border-stone-900/10 bg-white/65 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
            <div className="relative aspect-[4/4.2] w-full overflow-hidden bg-stone-200 dark:bg-stone-900">
              <img
                src="/assets/aistudio/photo_2026-12-03_13-17-24_25cb5e1e.jpg"
                alt={
                  lang === 'en'
                    ? 'Engineer Tilahun Geremew, General Manager of Modern Home Finishing'
                    : 'ኢንጂነር ጥላሁን ገረመው፣ የሞደርን ሆም ፊኒሺንግ ዋና ስራ አስኪያጅ'
                }
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
            </div>
            <figcaption className="p-4 sm:p-5">
              <p className="text-xs font-semibold text-[#A16207] dark:text-[#FACC15]">
                {lang === 'en' ? 'General Manager' : 'ዋና ስራ አስኪያጅ'}
                <span aria-hidden="true"> · </span>
                <span className="text-stone-600 dark:text-stone-300">
                  {lang === 'en' ? 'Engineer Tilahun Geremew' : 'ኢንጂነር ጥላሁን ገረመው'}
                </span>
              </p>
              <p className="mt-1 text-sm font-medium leading-snug text-[#141413] dark:text-stone-100">
                {lang === 'en'
                  ? '18+ years of construction & finishing leadership under Tilahun Building Contractor (Est. 2010 E.C.).'
                  : 'ከ18 ዓመት በላይ የግንባታ እና የፊኒሺንግ አመራር ልምድ በጥላሁን የህንፃ ስራ ተቋራጭ (የተመሰረተው 2010 ዓ.ም.)።'}
              </p>
            </figcaption>
          </figure>
        </div>

        <div className="divide-y divide-stone-200 border-t border-b border-stone-200 lg:col-span-8 dark:divide-stone-800 dark:border-stone-800">
          {SERVICES.map((service, index) => (
            <motion.div
              key={service.number}
              initial={{opacity: 0, y: 14}}
              whileInView={{opacity: 1, y: 0}}
              viewport={{once: true, amount: 0.25}}
              transition={{
                duration: 0.4,
                delay: index * 0.05,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="group flex flex-col justify-between gap-4 py-6 sm:flex-row sm:items-start sm:gap-8"
            >
              <div className="flex items-start gap-4 sm:gap-6">
                <span className="font-display text-lg font-semibold text-[#A16207] tabular-nums dark:text-[#FACC15]">
                  {service.number}.
                </span>
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-[#141413] dark:text-white">
                    {lang === 'en' ? service.title : service.titleAm}
                  </h3>
                  <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                    {lang === 'en' ? service.description : service.descriptionAm}
                  </p>
                  <p className="mt-2.5 text-xs font-medium text-stone-500 dark:text-stone-400">
                    {service.deliverables.join(' · ')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectService(service.title)}
                className="inline-flex items-center gap-1.5 self-start rounded-lg border border-stone-900/15 bg-white/55 px-3.5 py-2 text-xs font-medium text-[#141413] backdrop-blur-md transition-all duration-150 hover:border-[#141413] hover:bg-[#141413] hover:text-white whitespace-nowrap shrink-0 sm:mt-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-100 dark:hover:border-[#FACC15] dark:hover:bg-[#FACC15] dark:hover:text-[#141413]"
              >
                <span>{lang === 'en' ? 'Inquire' : 'ይጠይቁ'}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
              </button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
