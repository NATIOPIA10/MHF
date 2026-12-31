import {Award, Building2, CheckCircle2, Clock, Compass, MapPin, ShieldCheck, Target} from 'lucide-react';
import {motion} from 'motion/react';
import {useAppContext} from '../context/AppContext';

interface CompanyProfileSectionProps {
  lang: 'en' | 'am';
}

function splitEditorialLead(text: string): {lead: string; rest: string} {
  const clean = text.trim();
  if (!clean) return {lead: '', rest: ''};
  const amIdx = clean.indexOf('። ');
  if (amIdx >= 25) {
    return {lead: clean.slice(0, amIdx + 1).trim(), rest: clean.slice(amIdx + 2).trim()};
  }
  let searchFrom = 35;
  while (searchFrom < clean.length) {
    const idx = clean.indexOf('. ', searchFrom);
    if (idx === -1) break;
    const before = clean.slice(0, idx + 1);
    if (!before.endsWith('E.C.')) {
      return {lead: before.trim(), rest: clean.slice(idx + 2).trim()};
    }
    searchFrom = idx + 2;
  }
  return {lead: clean, rest: ''};
}

export function CompanyProfileSection({lang}: CompanyProfileSectionProps) {
  const {publicData, isLoadingPublicData} = useAppContext();
  const brand = publicData.brand;
  const profile = publicData.companyProfile;

  const overview = (lang === 'en' ? profile.overviewEn : profile.overviewAm).trim();
  const {lead: overviewLead, rest: overviewRest} = splitEditorialLead(overview);
  const vision = (lang === 'en' ? profile.visionEn : profile.visionAm).trim();
  const mission = (lang === 'en' ? profile.missionEn : profile.missionAm).trim();
  const trackRecord = (lang === 'en' ? profile.trackRecordEn : profile.trackRecordAm).trim();
  const gmName = (lang === 'en' ? brand.generalManagerEn : brand.generalManagerAm).trim();
  const gmRole =
    (lang === 'en' ? brand.generalManagerRoleEn : brand.generalManagerRoleAm)?.trim() ||
    (lang === 'en' ? 'General Manager' : 'ዋና ስራ አስኪያጅ');

  const eyebrowText = [
    brand.licenseName,
    brand.establishedEc
      ? lang === 'en'
        ? `Est. ${brand.establishedEc}`
        : `የተመሰረተው ${brand.establishedEc}`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const hasCredentials = Boolean(
    brand.licenseName ||
      brand.establishedEc ||
      gmName ||
      brand.experienceYears ||
      (profile.projectsCompleted ?? 0) > 0 ||
      (profile.happyClients ?? 0) > 0,
  );
  const hasCoreValues = profile.values.length > 0;
  const hasVisionMissionRow = Boolean(vision || mission || hasCoreValues);
  const hasTrackRecordSection = Boolean(
    trackRecord ||
      profile.realEstateProjects.length > 0 ||
      profile.addisAreas.length > 0 ||
      profile.regionalCities.length > 0,
  );

  if (!overview && !hasCredentials && !hasVisionMissionRow && !hasTrackRecordSection) {
    if (isLoadingPublicData) {
      return (
        <section
          id="about"
          className="w-full border-b border-stone-200 px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20 dark:border-stone-800"
        >
          <div className="h-40 animate-pulse rounded-2xl border border-stone-900/10 bg-white/40 dark:border-white/10 dark:bg-white/[0.03]" />
        </section>
      );
    }
    return null;
  }

  const ledgerMetrics: Array<{value: string; label: string; accent?: boolean}> = [];
  if (brand.establishedEc) {
    ledgerMetrics.push({
      value: brand.establishedEc,
      label: lang === 'en' ? 'Established' : 'የተመሰረተበት',
    });
  }
  if (brand.experienceYears) {
    ledgerMetrics.push({
      value: `${brand.experienceYears} ${lang === 'en' ? 'Years' : 'ዓመታት'}`,
      label: lang === 'en' ? 'Sector Experience' : 'የዘርፉ ልምድ',
      accent: true,
    });
  }
  if ((profile.projectsCompleted ?? 0) > 0) {
    ledgerMetrics.push({
      value: `${profile.projectsCompleted}+`,
      label: lang === 'en' ? 'Completed Projects' : 'የተጠናቀቁ ፕሮጀክቶች',
    });
  } else if ((profile.happyClients ?? 0) > 0) {
    ledgerMetrics.push({
      value: `${profile.happyClients}+`,
      label: lang === 'en' ? 'Satisfied Clients' : 'ደስተኛ ደንበኞች',
    });
  }

  return (
    <section
      id="about"
      className="w-full border-b border-stone-200 px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20 dark:border-stone-800"
    >
      {/* Top Editorial Story + Architectural Leadership Dossier */}
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
        <div
          className={`flex flex-col rounded-2xl border border-white/40 bg-[#FAF9F6]/34 p-4 backdrop-blur-[4px] sm:p-7 dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:backdrop-blur-none ${
            hasCredentials ? 'lg:col-span-7' : 'lg:col-span-12'
          }`}
        >
          <div>
            {eyebrowText && (
              <p className="text-xs font-semibold tracking-wide text-[#A16207] dark:text-[#FACC15]">
                {eyebrowText}
              </p>
            )}

            <h2 className="mt-2.5 max-w-2xl font-display text-3xl font-semibold leading-[1.12] tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
              {brand.experienceYears
                ? lang === 'en'
                  ? `Crafting modern spaces with ${brand.experienceYears} years of finishing mastery.`
                  : `ከ${brand.experienceYears} ዓመት በላይ የምህንድስና አመራር ልምድ ያለው የህንፃ እና የውስጥ ፊኒሺንግ ድርጅት።`
                : lang === 'en'
                  ? 'About Modern Home Finishing & Engineering Leadership'
                  : 'ስለ ሞደርን ሆም ፊኒሺንግ እና የምህንድስና አመራር'}
            </h2>

            {overview && (
              <div className="mt-6 max-w-[66ch] border-t border-stone-900/10 pt-6 dark:border-white/10">
                <p className="text-base font-medium leading-[1.7] text-[#141413] sm:text-[18px] dark:text-stone-100">
                  {overviewLead}
                </p>
                {overviewRest && (
                  <p className="mt-3.5 text-[15px] leading-[1.78] text-stone-700 sm:text-base dark:text-stone-300">
                    {overviewRest}
                  </p>
                )}
              </div>
            )}
          </div>

          {ledgerMetrics.length > 0 && (
            <div className="mt-8 grid grid-cols-2 gap-6 border-t border-stone-900/15 pt-6 sm:grid-cols-3 dark:border-white/15">
              {ledgerMetrics.map((metric, idx) => (
                <div key={metric.label}>
                  <p
                    className={`font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-[28px] ${
                      metric.accent
                        ? 'text-[#A16207] dark:text-[#FACC15]'
                        : idx === ledgerMetrics.length - 1
                          ? 'text-[#0284C7] dark:text-[#38BDF8]'
                          : 'text-[#141413] dark:text-white'
                    }`}
                  >
                    {metric.value}
                  </p>
                  <p className="mt-1 text-xs font-medium text-stone-600 dark:text-stone-400">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Compact Single-Elevation Leadership & Contractor Dossier */}
        {hasCredentials && (
          <div className="lg:col-span-5 lg:self-center">
            <div className="rounded-2xl border border-stone-900/12 bg-white/38 p-5 backdrop-blur-[4px] sm:p-6 dark:border-white/15 dark:bg-white/[0.04]">
              {gmName && (
                <div className="flex items-center gap-4">
                  {brand.generalManagerPhoto ? (
                    <img
                      src={brand.generalManagerPhoto}
                      alt={gmName}
                      referrerPolicy="no-referrer"
                      className="h-20 w-20 shrink-0 rounded-2xl border border-stone-900/15 object-cover object-top shadow-xs sm:h-24 sm:w-24 dark:border-white/20"
                    />
                  ) : (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-stone-900/10 bg-[#CA8A04]/10 font-display text-xl font-bold text-[#A16207] sm:h-24 sm:w-24 dark:border-white/15 dark:bg-[#FACC15]/10 dark:text-[#FACC15]">
                      {gmName
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join('')
                        .toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#A16207] dark:text-[#FACC15]">
                      {gmRole}
                    </p>
                    <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-[#141413] sm:text-xl dark:text-white">
                      {gmName}
                    </h3>
                    {brand.experienceYears && (
                      <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                        {lang === 'en'
                          ? `${brand.experienceYears} years construction & finishing experience`
                          : `በግንባታ እና ፊኒሺንግ ዘርፍ ${brand.experienceYears} ዓመት ልምድ`}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <dl
                className={`divide-y divide-stone-900/10 text-sm dark:divide-white/10 ${
                  gmName ? 'mt-5 border-t border-stone-900/10 dark:border-white/10' : ''
                }`}
              >
                {brand.licenseName && (
                  <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-2">
                    <dt className="text-xs font-medium text-stone-500 dark:text-stone-400">
                      {lang === 'en' ? 'Licensed Firm' : 'የንግድ ፈቃድ ስም'}
                    </dt>
                    <dd className="font-display text-xs font-semibold tracking-wide text-[#141413] sm:text-sm dark:text-white">
                      {brand.licenseName}
                    </dd>
                  </div>
                )}

                <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-2">
                  <dt className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    {lang === 'en' ? 'Specialization' : 'ዋና የስራ ዘርፍ'}
                  </dt>
                  <dd className="text-left text-xs font-medium text-[#141413] sm:text-right sm:text-sm dark:text-stone-200">
                    {lang === 'en'
                      ? 'Building Finishing, Interior Design & Decoration'
                      : 'የህንፃ ማጠናቀቂያ፣ የውስጥ ዲዛይን እና ማስዋብ'}
                  </dd>
                </div>

                <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-2">
                  <dt className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    {lang === 'en' ? 'Project Scope' : 'የምንሰራባቸው ህንፃዎች'}
                  </dt>
                  <dd className="text-left text-xs font-medium text-[#141413] sm:text-right sm:text-sm dark:text-stone-200">
                    {lang === 'en'
                      ? 'Homes, Apartments, Villas & Commercial'
                      : 'መኖሪያ ቤቶች፣ አፓርትመንቶች፣ ቪላዎች እና የንግድ ህንፃዎች'}
                  </dd>
                </div>

                {(profile.happyClients ?? 0) > 0 && (
                  <div className="flex flex-row flex-wrap items-baseline justify-between gap-2 pt-3">
                    <dt className="text-xs font-medium text-stone-500 dark:text-stone-400">
                      {lang === 'en' ? 'Satisfied Clients' : 'ደስተኛ ደንበኞች'}
                    </dt>
                    <dd className="font-display text-base font-semibold text-[#0284C7] tabular-nums dark:text-[#38BDF8]">
                      {profile.happyClients}+
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        )}
      </div>

      {/* Unified 2x2 Architectural Cards: High Quality, Punctuality, Our Vision & Our Mission */}
      {hasVisionMissionRow && (
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
          {[
            ...profile.values.map((val) => ({
              key: val.id,
              icon: val.id === 'quality' ? Award : Clock,
              title: (lang === 'en' ? val.titleEn : val.titleAm) || val.titleEn,
              description:
                (lang === 'en' ? val.descriptionEn : val.descriptionAm) || val.descriptionEn,
            })),
            ...(vision
              ? [
                  {
                    key: 'vision',
                    icon: Compass,
                    title: lang === 'en' ? 'Our Vision' : 'ራዕያችን',
                    description: vision,
                  },
                ]
              : []),
            ...(mission
              ? [
                  {
                    key: 'mission',
                    icon: Target,
                    title: lang === 'en' ? 'Our Mission' : 'ተልዕኳችን',
                    description: mission,
                  },
                ]
              : []),
          ].map((card, idx) => {
            const Icon = card.icon;
            const indexLabel = String(idx + 1).padStart(2, '0');
            const useSkyAccent = card.key === 'mission';
            return (
              <motion.div
                key={card.key}
                initial={{opacity: 0, y: 12}}
                whileInView={{opacity: 1, y: 0}}
                viewport={{once: true, amount: 0.25}}
                transition={{duration: 0.35, delay: idx * 0.05}}
                className={`group flex h-full flex-col justify-between rounded-2xl border p-5 backdrop-blur-[4px] transition-all duration-200 hover:-translate-y-0.5 sm:p-6 ${
                  useSkyAccent
                    ? 'border-[#0284C7]/28 bg-gradient-to-br from-[#E0F2FE]/32 via-white/40 to-white/30 hover:border-[#0284C7] hover:shadow-[0_12px_28px_rgba(2,132,199,0.14)] dark:border-[#38BDF8]/25 dark:from-[#38BDF8]/[0.10] dark:via-white/[0.05] dark:to-white/[0.02] dark:hover:border-[#38BDF8]/65'
                    : 'border-stone-900/12 bg-gradient-to-b from-white/40 to-white/28 hover:border-[#0284C7]/65 hover:shadow-[0_12px_28px_rgba(2,132,199,0.12)] dark:border-white/15 dark:from-white/[0.06] dark:to-white/[0.025] dark:hover:border-[#FACC15]/45'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <div
                      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-xs ${
                        useSkyAccent
                          ? 'bg-[#0284C7]/15 text-[#0284C7] dark:bg-[#38BDF8]/18 dark:text-[#38BDF8]'
                          : 'bg-[#CA8A04]/15 text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span
                      className={`font-display text-xs font-semibold tracking-wider tabular-nums ${
                        useSkyAccent
                          ? 'text-[#0369A1] dark:text-[#7DD3FC]'
                          : 'text-[#A16207]/85 dark:text-[#FACC15]/85'
                      }`}
                    >
                      {indexLabel}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-lg font-semibold text-[#141413] transition-colors group-hover:text-[#0369A1] sm:text-xl dark:text-white dark:group-hover:text-white">
                    {card.title}
                  </h3>

                  {card.description && (
                    <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                      {card.description}
                    </p>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Track Record & Project Execution Coverage */}
      {hasTrackRecordSection && (() => {
        const hasTrackCard = Boolean(trackRecord || profile.realEstateProjects.length > 0);
        const hasCoverageCard = Boolean(
          profile.addisAreas.length > 0 || profile.regionalCities.length > 0,
        );
        const cardSpanClass = hasTrackCard && hasCoverageCard ? 'lg:col-span-6' : 'lg:col-span-12';
        const totalLocations = profile.addisAreas.length + profile.regionalCities.length;

        return (
          <div className="mt-6 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
            {hasTrackCard && (
              <motion.div
                initial={{opacity: 0, y: 12}}
                whileInView={{opacity: 1, y: 0}}
                viewport={{once: true, amount: 0.2}}
                transition={{duration: 0.35}}
                className={`group flex h-full flex-col rounded-2xl border border-stone-900/12 bg-gradient-to-b from-white/40 to-white/28 p-5 backdrop-blur-[4px] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0284C7]/65 hover:shadow-[0_12px_28px_rgba(2,132,199,0.12)] sm:p-6 dark:border-white/15 dark:from-white/[0.06] dark:to-white/[0.025] dark:hover:border-[#FACC15]/40 ${cardSpanClass}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#CA8A04]/15 text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#141413] sm:text-xl dark:text-white">
                      {lang === 'en' ? 'Track Record & Key Projects' : 'የስራ ልምድ እና ዋና ዋና ፕሮጀክቶች'}
                    </h3>
                  </div>
                  {profile.realEstateProjects.length > 0 && (
                    <span className="shrink-0 font-display text-xs font-semibold text-[#A16207]/90 tabular-nums dark:text-[#FACC15]/90">
                      {profile.realEstateProjects.length}{' '}
                      {lang === 'en' ? 'Developers' : 'ሪል እስቴቶች'}
                    </span>
                  )}
                </div>

                {trackRecord && (
                  <p className="mt-4 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                    {trackRecord}
                  </p>
                )}

                {profile.realEstateProjects.length > 0 && (
                  <div className="mt-auto pt-5">
                    <div className="border-t border-stone-900/10 pt-4 dark:border-white/10">
                      <p className="text-xs font-semibold text-[#141413] dark:text-white">
                        {lang === 'en'
                          ? 'Notable Real Estate Developments Completed'
                          : 'የሰራንባቸው ታዋቂ የሪል እስቴት ፕሮጀክቶች'}
                      </p>
                      <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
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
                )}
              </motion.div>
            )}

            {hasCoverageCard && (
              <motion.div
                initial={{opacity: 0, y: 12}}
                whileInView={{opacity: 1, y: 0}}
                viewport={{once: true, amount: 0.2}}
                transition={{duration: 0.35, delay: 0.05}}
                className={`group flex h-full flex-col rounded-2xl border border-[#0284C7]/28 bg-gradient-to-br from-[#E0F2FE]/30 via-white/40 to-white/30 p-5 backdrop-blur-[4px] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0284C7] hover:shadow-[0_12px_28px_rgba(2,132,199,0.14)] sm:p-6 dark:border-[#38BDF8]/25 dark:from-[#38BDF8]/[0.10] dark:via-white/[0.05] dark:to-white/[0.02] dark:hover:border-[#38BDF8]/65 ${cardSpanClass}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0284C7]/15 text-[#0284C7] dark:bg-[#38BDF8]/18 dark:text-[#38BDF8]">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#141413] sm:text-xl dark:text-white">
                      {lang === 'en' ? 'Project Execution Coverage' : 'ስራ የሰራንባቸው አካባቢዎች'}
                    </h3>
                  </div>
                  {totalLocations > 0 && (
                    <span className="shrink-0 font-display text-xs font-semibold text-[#0369A1] tabular-nums dark:text-[#7DD3FC]">
                      {totalLocations} {lang === 'en' ? 'Locations' : 'አካባቢዎች'}
                    </span>
                  )}
                </div>

                <div className="mt-4 divide-y divide-stone-900/10 dark:divide-white/10">
                  {profile.addisAreas.length > 0 && (
                    <div className="pb-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-xs font-semibold text-[#141413] dark:text-white">
                          {lang === 'en' ? 'Addis Ababa & Surroundings' : 'አዲስ አበባ እና አካባቢው'}
                        </p>
                        <span className="text-[11px] font-medium text-stone-500 tabular-nums dark:text-stone-400">
                          {profile.addisAreas.length} {lang === 'en' ? 'Districts' : 'አካባቢዎች'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm leading-[1.8] text-stone-600 dark:text-stone-300">
                        {profile.addisAreas.map((area, idx) => (
                          <span key={`${area}-${idx}`}>
                            {idx > 0 && (
                              <span
                                aria-hidden="true"
                                className="mx-1.5 text-[#0284C7] dark:text-[#38BDF8]"
                              >
                                ·
                              </span>
                            )}
                            <span>{area}</span>
                          </span>
                        ))}
                      </p>
                    </div>
                  )}

                  {profile.regionalCities.length > 0 && (
                    <div className={profile.addisAreas.length > 0 ? 'py-4' : 'pb-4'}>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-xs font-semibold text-[#141413] dark:text-white">
                          {lang === 'en' ? 'Regional Cities' : 'የክልል ከተሞች'}
                        </p>
                        <span className="text-[11px] font-medium text-stone-500 tabular-nums dark:text-stone-400">
                          {profile.regionalCities.length} {lang === 'en' ? 'Cities' : 'ከተሞች'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm leading-[1.8] text-stone-600 dark:text-stone-300">
                        {profile.regionalCities.map((city, idx) => (
                          <span key={`${city}-${idx}`}>
                            {idx > 0 && (
                              <span
                                aria-hidden="true"
                                className="mx-1.5 text-[#0284C7] dark:text-[#38BDF8]"
                              >
                                ·
                              </span>
                            )}
                            <span>{city}</span>
                          </span>
                        ))}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-auto flex items-center gap-2.5 border-t border-stone-900/10 pt-4 text-xs leading-relaxed text-stone-600 dark:border-white/10 dark:text-stone-400">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
                  <span>
                    {lang === 'en'
                      ? 'Residential homes, apartments, villas, condominiums & G+3 / G+4 / G+5 commercial buildings.'
                      : 'የግል መኖሪያ ቤቶች፣ አፓርትመንቶች፣ ቪላዎች፣ ኮንዶሚኒየሞች እና G+3 / G+4 / G+5 ህንፃዎች።'}
                  </span>
                </div>
              </motion.div>
            )}
          </div>
        );
      })()}
    </section>
  );
}
