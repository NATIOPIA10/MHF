import {Award, Building2, CheckCircle2, Clock, Compass, MapPin, ShieldCheck, Target} from 'lucide-react';
import {motion} from 'motion/react';
import {useAppContext} from '../context/AppContext';

interface CompanyProfileSectionProps {
  lang: 'en' | 'am';
}

export function CompanyProfileSection({lang}: CompanyProfileSectionProps) {
  const {publicData} = useAppContext();
  const brand = publicData.brand;
  const profile = publicData.companyProfile;

  return (
    <section
      id="about"
      className="w-full border-b border-stone-200 px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20 dark:border-stone-800"
    >
      {/* Top Overview + Credentials */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-7">
          <p className="text-xs font-medium tracking-wide text-[#A16207] dark:text-[#FACC15]">
            {lang === 'en'
              ? `${brand.licenseName} · Est. ${brand.establishedEc}`
              : `${brand.licenseName} · የተመሰረተው ${brand.establishedEc}`}
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
            {lang === 'en'
              ? 'Building, interior & exterior finishing built on 18+ years of engineering leadership.'
              : 'ከ18 ዓመት በላይ የምህንድስና አመራር ልምድ ያለው የህንፃ፣ የውስጥ እና የውጭ ፊኒሺንግ ድርጅት።'}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-stone-700 sm:text-base dark:text-stone-300">
            {lang === 'en' ? profile.overviewEn : profile.overviewAm}
          </p>
        </div>

        {/* Credentials Matrix */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-5 lg:self-start">
          <div className="rounded-2xl border border-stone-900/10 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
            <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              {lang === 'en' ? 'Business License' : 'የንግድ ፈቃድ ስም'}
            </p>
            <p className="mt-1.5 font-display text-sm font-semibold text-[#141413] dark:text-white">
              {brand.licenseName}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-900/10 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
            <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              {lang === 'en' ? 'Year Established' : 'የተመሰረተበት ዓመት'}
            </p>
            <p className="mt-1.5 font-display text-lg font-semibold text-[#141413] tabular-nums dark:text-white">
              {brand.establishedEc}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-900/10 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
            <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              {lang === 'en' ? 'General Manager' : 'ዋና ስራ አስኪያጅ'}
            </p>
            <p className="mt-1.5 font-display text-sm font-semibold text-[#141413] dark:text-white">
              {lang === 'en' ? brand.generalManagerEn : brand.generalManagerAm}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-900/10 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
            <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              {lang === 'en' ? 'Sector Experience' : 'የዘርፉ ልምድ'}
            </p>
            <p className="mt-1.5 font-display text-lg font-semibold text-[#A16207] tabular-nums dark:text-[#FACC15]">
              {brand.experienceYears} {lang === 'en' ? 'Years' : 'ዓመታት'}
            </p>
          </div>
        </div>
      </div>

      {/* Vision, Mission, Quality & Punctuality */}
      <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <motion.div
          initial={{opacity: 0, y: 12}}
          whileInView={{opacity: 1, y: 0}}
          viewport={{once: true, amount: 0.25}}
          transition={{duration: 0.35}}
          className="rounded-2xl border border-stone-900/10 bg-white/60 p-5 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]"
        >
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#CA8A04]/15 text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
            <Compass className="h-4 w-4" />
          </div>
          <h3 className="mt-3 font-display text-base font-semibold text-[#141413] dark:text-white">
            {lang === 'en' ? 'Our Vision' : 'ራዕያችን'}
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm dark:text-stone-300">
            {lang === 'en' ? profile.visionEn : profile.visionAm}
          </p>
        </motion.div>

        <motion.div
          initial={{opacity: 0, y: 12}}
          whileInView={{opacity: 1, y: 0}}
          viewport={{once: true, amount: 0.25}}
          transition={{duration: 0.35, delay: 0.05}}
          className="rounded-2xl border border-stone-900/10 bg-white/60 p-5 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]"
        >
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#CA8A04]/15 text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
            <Target className="h-4 w-4" />
          </div>
          <h3 className="mt-3 font-display text-base font-semibold text-[#141413] dark:text-white">
            {lang === 'en' ? 'Our Mission' : 'ተልዕኳችን'}
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm dark:text-stone-300">
            {lang === 'en' ? profile.missionEn : profile.missionAm}
          </p>
        </motion.div>

        {profile.values.map((val, idx) => {
          const Icon = val.id === 'quality' ? Award : Clock;
          return (
            <motion.div
              key={val.id}
              initial={{opacity: 0, y: 12}}
              whileInView={{opacity: 1, y: 0}}
              viewport={{once: true, amount: 0.25}}
              transition={{duration: 0.35, delay: 0.1 + idx * 0.05}}
              className="rounded-2xl border border-stone-900/10 bg-white/60 p-5 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]"
            >
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#CA8A04]/15 text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
                <Icon className="h-4 w-4" />
              </div>
              <h3 className="mt-3 font-display text-base font-semibold text-[#141413] dark:text-white">
                {lang === 'en' ? val.titleEn : val.titleAm}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm dark:text-stone-300">
                {lang === 'en' ? val.descriptionEn : val.descriptionAm}
              </p>
            </motion.div>
          );
        })}
      </div>

      {/* Track Record, Notable Real Estate Projects & Service Areas */}
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-stone-900/10 bg-white/60 p-6 backdrop-blur-md lg:col-span-6 dark:border-white/10 dark:bg-white/[0.04]">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#A16207] dark:text-[#FACC15]">
            <Building2 className="h-4 w-4" />
            <span>{lang === 'en' ? 'Track Record & Key Projects' : 'የስራ ልምድ እና ዋና ዋና ፕሮጀክቶች'}</span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            {lang === 'en' ? profile.trackRecordEn : profile.trackRecordAm}
          </p>

          <div className="mt-5 border-t border-stone-900/10 pt-4 dark:border-white/10">
            <p className="text-xs font-semibold text-[#141413] dark:text-white">
              {lang === 'en'
                ? 'Notable Real Estate Developments Completed'
                : 'የሰራንባቸው ታዋቂ የሪል እስቴት ፕሮጀክቶች'}
            </p>
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {profile.realEstateProjects.map((client) => (
                <li
                  key={client}
                  className="flex items-center gap-2 text-xs font-medium text-stone-700 sm:text-sm dark:text-stone-200"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
                  <span>{client}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-900/10 bg-white/60 p-6 backdrop-blur-md lg:col-span-6 dark:border-white/10 dark:bg-white/[0.04]">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#A16207] dark:text-[#FACC15]">
            <MapPin className="h-4 w-4" />
            <span>{lang === 'en' ? 'Project Execution Coverage' : 'ስራ የሰራንባቸው አካባቢዎች'}</span>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <p className="text-xs font-semibold text-[#141413] dark:text-white">
                {lang === 'en' ? 'Addis Ababa & Surroundings' : 'አዲስ አበባ እና አካባቢው'}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
                {profile.addisAreas.join(' · ')}
              </p>
            </div>

            <div className="border-t border-stone-900/10 pt-4 dark:border-white/10">
              <p className="text-xs font-semibold text-[#141413] dark:text-white">
                {lang === 'en' ? 'Regional Cities' : 'የክልል ከተሞች'}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
                {profile.regionalCities.join(' · ')}
              </p>
            </div>

            <div className="flex items-center gap-2 border-t border-stone-900/10 pt-4 text-xs text-stone-600 dark:border-white/10 dark:text-stone-400">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
              <span>
                {lang === 'en'
                  ? 'Residential homes, apartments, villas, condominiums & G+3 / G+4 / G+5 commercial buildings.'
                  : 'የግል መኖሪያ ቤቶች፣ አፓርትመንቶች፣ ቪላዎች፣ ኮንዶሚኒየሞች እና G+3 / G+4 / G+5 ህንፃዎች።'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
