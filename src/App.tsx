// DEPLOY NOTE: Configure your static host / CDN with an SPA fallback rewrite so
// routes such as /materials, /partners, /properties, /properties/:id, and /admin/* serve /index.html.

// Set to true to enable the fixed desktop-only vertical social bar
const SHOW_FLOATING_SOCIAL_BAR = false;

import {lazy, Suspense, useEffect, useState} from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {ArrowDownRight, Mail, MapPin, Phone} from 'lucide-react';
import {motion, MotionConfig} from 'motion/react';
import {AnnouncementBar, BetweenSectionsBanner, HomeBannerCarousel} from './components/ads';
import {BackToTopButton} from './components/BackToTopButton';
import {CompanyProfileSection} from './components/CompanyProfileSection';
import {ContactSection} from './components/ContactSection';
import {CostEstimatorSection} from './components/CostEstimatorSection';
import {DynamicBackground} from './components/DynamicBackground';
import {FAQSection} from './components/FAQSection';
import {BrandLogoMark, Navbar} from './components/Navbar';
import {OfficeLocationSection} from './components/OfficeLocationSection';
import {PageDisabledNotice} from './components/PageDisabledNotice';
import {ProjectGallery} from './components/ProjectGallery';
import {ServicesSection} from './components/ServicesSection';
import {SocialLinks} from './components/SocialLinks';
import {FeaturedSuppliersStrip} from './components/SuppliersSection';
import {TikTokShowcase} from './components/TikTokShowcase';
import {AppProvider, useAppContext} from './context/AppContext';
import {MaterialsPage} from './pages/MaterialsPage';
import {PartnersPage} from './pages/PartnersPage';
import {PropertiesPage} from './pages/PropertiesPage';
import {PropertyDetailPage} from './pages/PropertyDetailPage';
import {useLiveAds} from './utils/ads';
import {updatePageMeta} from './utils/formatters';

const AdminRoutes = lazy(() => import('./admin/AdminRoutes'));

function HomePage() {
  const {
    lang,
    preselectedService,
    prefilledQuoteMessage,
    quoteMessageTrigger,
    focusTrigger,
    requestQuote,
    publicData,
  } = useAppContext();
  const brand = publicData.brand;
  const homeBannerAds = useLiveAds('home_banner');
  const hasCurrentBannerProjects = publicData.projects.some(
    (p) => p.workStatus === 'ongoing' && p.showOnBanner !== false,
  );
  const [inspectProjectRequest, setInspectProjectRequest] = useState<{
    projectId: string;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    const headline =
      (lang === 'en' ? brand.heroHeadlineEn : brand.heroHeadlineAm) || brand.name;
    const subtitle =
      (lang === 'en' ? brand.heroSubtitleEn : brand.heroSubtitleAm) ||
      (lang === 'en'
        ? 'Building, Interior & Exterior Finishing'
        : 'የህንፃ፣ የውስጥ እና የውጭ ፊኒሺንግ ሥራዎች');
    const details = [
      brand.licenseName,
      brand.generalManagerEn ? `${brand.generalManagerEn}` : '',
      lang === 'en' ? brand.officeAddressEn : brand.officeAddressAm,
    ]
      .filter(Boolean)
      .join(' · ');

    updatePageMeta(
      `${headline} — ${subtitle}`,
      details ? `${headline} — ${subtitle}. ${details}.` : `${headline} — ${subtitle}.`,
    );
  }, [
    lang,
    brand.name,
    brand.heroHeadlineEn,
    brand.heroHeadlineAm,
    brand.heroSubtitleEn,
    brand.heroSubtitleAm,
    brand.licenseName,
    brand.generalManagerEn,
    brand.officeAddressEn,
    brand.officeAddressAm,
  ]);

  const scrollToContact = (serviceTitle?: string, tradeId?: string) => {
    requestQuote(
      serviceTitle || tradeId
        ? {
            service: serviceTitle,
            trades: tradeId ? [tradeId] : undefined,
          }
        : undefined,
    );
    const el = document.getElementById('contact');
    el?.scrollIntoView({behavior: 'smooth'});
  };

  const eyebrowParts = [
    brand.licenseName,
    brand.establishedEc
      ? lang === 'en'
        ? `Est. ${brand.establishedEc}`
        : brand.establishedEc
      : '',
    lang === 'en' ? brand.officeAddressEn : brand.officeAddressAm,
  ].filter((part) => part.trim().length > 0);

  const addressHeadline = lang === 'en' ? brand.officeAddressEn : brand.officeAddressAm;
  const gmName = lang === 'en' ? brand.generalManagerEn : brand.generalManagerAm;

  const marqueeItems = [
    ...publicData.services
      .map((s) => (lang === 'en' ? s.title : s.titleAm))
      .filter((t) => t.trim().length > 0),
    brand.licenseName,
    addressHeadline,
  ].filter((item) => item.trim().length > 0);

  const proofColsClass =
    'mt-10 grid grid-cols-2 gap-4 rounded-2xl border border-white/40 bg-[#FAF9F6]/34 px-4 py-5 backdrop-blur-[4px] sm:grid-cols-4 sm:gap-6 sm:px-6 dark:rounded-none dark:border-x-0 dark:border-b-0 dark:border-t dark:border-white/15 dark:bg-transparent dark:px-0 dark:pb-0 dark:pt-6 dark:backdrop-blur-none';

  const hasProofStrip = Boolean(
    brand.establishedEc ||
      brand.experienceYears ||
      gmName ||
      addressHeadline ||
      brand.phoneDisplay ||
      (publicData.companyProfile.projectsCompleted ?? 0) > 0,
  );

  return (
    <>
      <main>
        {/* Full-Viewport Centered Hero Over Unobstructed Interior View */}
        <section className="flex w-full flex-col justify-between px-4 pt-5 pb-8 sm:px-8 sm:pt-10 sm:pb-10 lg:min-h-[calc(100dvh-4rem)] lg:px-12 xl:px-16 2xl:px-20">
          <div className="flex flex-1 flex-col items-center justify-center py-5 sm:py-12">
            <motion.div
              initial={{opacity: 0, y: 18}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1]}}
              className="mx-auto max-w-3xl rounded-3xl border border-white/40 bg-[#FAF9F6]/32 px-5 py-7 text-center shadow-[0_8px_32px_rgba(20,20,19,0.06)] backdrop-blur-[4px] sm:px-10 sm:py-9 dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:shadow-none dark:backdrop-blur-none"
            >
              {eyebrowParts.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-semibold tracking-wide sm:gap-2.5 sm:text-sm">
                  {eyebrowParts.map((part, idx) => {
                    const isFirst = idx === 0;
                    const isLastAddress = eyebrowParts.length > 1 && idx === eyebrowParts.length - 1;
                    return (
                      <span key={`${part}-${idx}`} className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 sm:gap-2.5">
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-[#CA8A04] dark:text-[#FACC15]">
                            ·
                          </span>
                        )}
                        <span
                          className={
                            isFirst
                              ? 'text-[#92400E] dark:text-[#FACC15]'
                              : isLastAddress
                                ? 'text-[#0369A1] dark:text-[#7DD3FC]'
                                : 'text-stone-700 dark:text-stone-300'
                          }
                        >
                          {part}
                        </span>
                      </span>
                    );
                  })}
                </div>
              )}

              <h1 className="mt-3.5 font-display text-[clamp(2rem,8.4vw,4.5rem)] font-bold leading-[1.06] tracking-tight text-[#141413] [text-wrap:balance] sm:mt-4 sm:text-[clamp(2.5rem,5.4vw,4.5rem)] sm:leading-[1.04] dark:text-white">
                {lang === 'en' ? brand.heroHeadlineEn : brand.heroHeadlineAm}
              </h1>

              {(brand.heroSubtitleEn || brand.heroSubtitleAm) && (
                <p className="mx-auto mt-4 max-w-2xl text-base font-medium leading-relaxed text-stone-900 sm:mt-5 sm:text-[21px] dark:text-stone-100">
                  {lang === 'en' ? brand.heroSubtitleEn : brand.heroSubtitleAm}
                </p>
              )}

              <div className="mt-6 flex w-full flex-col items-stretch justify-center gap-3 sm:mt-8 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                <button
                  type="button"
                  onClick={() => scrollToContact()}
                  className="group inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-3.5 text-center text-sm font-semibold leading-snug text-white shadow-sm transition-all duration-150 hover:bg-[#0284C7] hover:text-white active:scale-[0.98] whitespace-normal cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:min-h-[44px] sm:w-auto sm:rounded-lg sm:px-6 sm:font-medium sm:leading-normal sm:whitespace-nowrap dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300"
                >
                  <span>{lang === 'en' ? 'Request a Project Quote' : 'የዋጋ ግምት ይጠይቁ'}</span>
                  <ArrowDownRight className="h-4 w-4 shrink-0 text-[#FACC15] transition-colors group-hover:text-white dark:text-[#141413] dark:group-hover:text-[#141413]" />
                </button>

                <a
                  href="#projects"
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#0284C7]/45 bg-white/75 px-4 py-3 text-center text-sm font-semibold leading-snug text-[#0369A1] backdrop-blur-md transition-all duration-150 hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white whitespace-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] sm:min-h-[44px] sm:w-auto sm:rounded-lg sm:px-5 sm:leading-normal sm:whitespace-nowrap dark:border-[#38BDF8]/45 dark:bg-white/[0.06] dark:text-[#7DD3FC] dark:hover:border-[#38BDF8] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
                >
                  {lang === 'en' ? 'Explore Project Gallery' : 'የስራ ጋለሪውን ይመልከቱ'}
                </a>
              </div>

              <SocialLinks lang={lang} variant="default" className="mt-5 justify-center" />
            </motion.div>
          </div>

          {/* Transparent proof strip directly over the interior backdrop */}
          {hasProofStrip && (
            <motion.div
              initial={{opacity: 0, y: 14}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.75, delay: 0.4, ease: [0.22, 1, 0.36, 1]}}
              className={proofColsClass}
            >
              {(brand.establishedEc || (publicData.companyProfile.projectsCompleted ?? 0) > 0) && (
                <div>
                  <a
                    href="#about"
                    className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CA8A04]"
                  >
                    <p className="font-display text-2xl font-semibold tracking-tight text-[#141413] tabular-nums transition-colors group-hover:text-[#0284C7] sm:text-3xl dark:text-white dark:group-hover:text-[#FACC15]">
                      {brand.establishedEc || `${publicData.companyProfile.projectsCompleted}+`}
                    </p>
                    <p className="mt-1 text-xs font-medium text-stone-800 dark:text-stone-200">
                      {brand.establishedEc
                        ? lang === 'en'
                          ? 'Established'
                          : 'የተመሰረተበት ዓመት'
                        : lang === 'en'
                          ? 'Completed Projects'
                          : 'የተጠናቀቁ ፕሮጀክቶች'}
                    </p>
                  </a>
                </div>
              )}

              {(brand.experienceYears || gmName) && (
                <div>
                  <a
                    href="#about"
                    className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CA8A04]"
                  >
                    <p className="font-display text-xl font-semibold leading-tight tracking-tight text-[#A16207] break-words tabular-nums transition-colors group-hover:text-[#0284C7] sm:text-3xl sm:leading-normal dark:text-[#FACC15] dark:group-hover:text-white">
                      {brand.experienceYears
                        ? `${brand.experienceYears} ${lang === 'en' ? 'Years' : 'ዓመታት'}`
                        : gmName}
                    </p>
                    <p className="mt-1 text-xs font-medium text-stone-800 dark:text-stone-200">
                      {gmName
                        ? lang === 'en'
                          ? `GM · ${gmName}`
                          : `ዋና ስራ አስኪያጅ · ${gmName}`
                        : lang === 'en'
                          ? 'Finishing & Contracting'
                          : 'የፊኒሺንግ እና ግንባታ ልምድ'}
                    </p>
                  </a>
                </div>
              )}

              {addressHeadline && (
                <div className="min-w-0">
                  <a
                    href="#location"
                    className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CA8A04]"
                  >
                    <p className="font-display text-[15px] font-semibold leading-snug tracking-tight text-[#141413] break-words transition-colors group-hover:text-[#0284C7] sm:text-2xl sm:leading-normal dark:text-white dark:group-hover:text-[#FACC15]">
                      {addressHeadline}
                    </p>
                    <p className="mt-1 text-xs font-medium text-stone-800 dark:text-stone-200">
                      {lang === 'en' ? 'Main Office Location' : 'ዋና የቢሮ መገኛ'}
                    </p>
                  </a>
                </div>
              )}

              {brand.phoneDisplay && (
                <div className="min-w-0">
                  <a
                    href={brand.phoneRaw ? `tel:${brand.phoneRaw}` : '#contact'}
                    className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0284C7]"
                  >
                    <p className="font-display text-[15px] font-semibold leading-snug tracking-tight text-[#0369A1] break-words tabular-nums transition-colors group-hover:text-[#0284C7] sm:whitespace-nowrap sm:text-3xl sm:leading-normal dark:text-[#7DD3FC] dark:group-hover:text-[#38BDF8]">
                      {brand.phoneDisplay}
                    </p>
                    <p className="mt-1 text-xs font-medium text-stone-800 dark:text-stone-200">
                      {lang === 'en' ? 'Direct Consultation Line' : 'ቀጥታ የምክክር ስልክ'}
                    </p>
                  </a>
                </div>
              )}
            </motion.div>
          )}
        </section>

        {(homeBannerAds.length > 0 || hasCurrentBannerProjects) && (
          <HomeBannerCarousel
            lang={lang}
            onInspectProject={(project) => {
              setInspectProjectRequest({projectId: project.id, nonce: Date.now()});
              document.getElementById('projects')?.scrollIntoView({behavior: 'smooth'});
            }}
            onRequestProjectQuote={(project) => {
              const serviceLabel =
                project.trades.length > 1 && project.trades.length < 6
                  ? project.trades.join(', ')
                  : project.categoryLabel;
              scrollToContact(serviceLabel || project.title);
            }}
          />
        )}

        {/* Subtle Marquee Section Divider */}
        {marqueeItems.length > 0 && (
          <div className="overflow-hidden border-y border-stone-900/12 bg-[#FAF9F6]/32 py-3.5 backdrop-blur-[3px] transition-colors duration-200 dark:border-white/15 dark:bg-white/[0.03]">
            <div className="animate-marquee flex w-max items-center gap-8 text-xs font-medium tracking-wide text-stone-700 dark:text-stone-300">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex items-center gap-8 shrink-0">
                  {marqueeItems.map((item, idx) => (
                    <span key={`${dup}-${idx}`} className="inline-flex items-center gap-8 shrink-0">
                      <span
                        className={
                          idx % 3 === 1
                            ? 'font-semibold text-[#92400E] dark:text-[#FACC15]'
                            : idx % 3 === 2
                              ? 'font-semibold text-[#0369A1] dark:text-[#7DD3FC]'
                              : ''
                        }
                      >
                        {item}
                      </span>
                      <span
                        aria-hidden="true"
                        className={
                          idx % 2 === 0
                            ? 'font-bold text-[#CA8A04] dark:text-[#FACC15]'
                            : 'font-bold text-[#0284C7] dark:text-[#38BDF8]'
                        }
                      >
                        ·
                      </span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-[#FAF9F6]/16 transition-colors duration-300 dark:bg-[#0B0B0A]/58">
          <ProjectGallery
            lang={lang}
            inspectRequest={inspectProjectRequest}
            onInquireProject={(tradeLabel) => scrollToContact(tradeLabel)}
          />

          <BetweenSectionsBanner lang={lang} slotIndex={0} />

          <TikTokShowcase lang={lang} />

          <CompanyProfileSection lang={lang} />

          <ServicesSection
            lang={lang}
            onSelectService={(serviceTitle, tradeId) => scrollToContact(serviceTitle, tradeId)}
          />

          <BetweenSectionsBanner lang={lang} slotIndex={1} />

          <CostEstimatorSection lang={lang} />

          <OfficeLocationSection lang={lang} />

          <FAQSection
            lang={lang}
            onRequestConsultation={() => scrollToContact()}
          />

          <ContactSection
            lang={lang}
            preselectedService={preselectedService}
            prefilledMessage={prefilledQuoteMessage}
            messageTrigger={quoteMessageTrigger}
            focusTrigger={focusTrigger}
          />
        </div>
      </main>

      <FeaturedSuppliersStrip
        lang={lang}
        onRequestPrice={(tradeLabel) => scrollToContact(tradeLabel)}
      />
    </>
  );
}

function AppShell() {
  const {lang, requestQuote, publicData} = useAppContext();
  const brand = publicData.brand;
  const pageVisibility = publicData.pageVisibility;
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  // Support deep links (e.g. /#contact) and reset scroll position on /materials
  useEffect(() => {
    if (location.pathname === '/' && location.hash) {
      const targetId = location.hash.slice(1);
      const timer = window.setTimeout(() => {
        const el = document.getElementById(targetId);
        el?.scrollIntoView({behavior: 'smooth'});
      }, 60);
      return () => window.clearTimeout(timer);
    }

    if (!location.hash) {
      window.scrollTo({top: 0, behavior: 'auto'});
    }
    return undefined;
  }, [location.pathname, location.hash]);

  const handleRequestQuote = () => {
    requestQuote();
    if (location.pathname === '/') {
      const el = document.getElementById('contact');
      el?.scrollIntoView({behavior: 'smooth'});
      if (location.hash !== '#contact') {
        navigate('/#contact');
      }
    } else {
      navigate('/#contact');
    }
  };

  const handleFooterSectionClick = (hash: string) => {
    if (location.pathname === '/') {
      const el = document.getElementById(hash.slice(1));
      el?.scrollIntoView({behavior: 'smooth'});
      if (location.hash !== hash) {
        navigate(`/${hash}`);
      }
    } else {
      navigate(`/${hash}`);
    }
  };

  return (
    <div
      id="top"
      className="relative min-h-screen w-full overflow-x-clip bg-transparent text-[#141413] transition-colors duration-200 dark:text-stone-100"
    >
      {/* Dynamic, calm architectural background with crossfading scenes, ambient lighting & scroll depth */}
      <DynamicBackground />

      {mapsQuotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <AnnouncementBar lang={lang} />

      <Navbar onRequestQuote={handleRequestQuote} />

      {SHOW_FLOATING_SOCIAL_BAR && <SocialLinks lang={lang} variant="floating" />}

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route
          path="/properties"
          element={
            pageVisibility.properties ? (
              <PropertiesPage />
            ) : (
              <PageDisabledNotice page="properties" />
            )
          }
        />
        <Route
          path="/properties/:id"
          element={
            pageVisibility.properties ? (
              <PropertyDetailPage />
            ) : (
              <PageDisabledNotice page="properties" />
            )
          }
        />
        <Route
          path="/partners"
          element={
            pageVisibility.partners ? (
              <PartnersPage />
            ) : (
              <PageDisabledNotice page="partners" />
            )
          }
        />
        <Route
          path="/materials"
          element={
            pageVisibility.materials ? (
              <MaterialsPage />
            ) : (
              <PageDisabledNotice page="materials" />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Quiet Footer shared across routes */}
      <footer className="border-t border-stone-900/10 bg-white/45 backdrop-blur-md transition-colors duration-200 dark:border-white/15 dark:bg-black/45">
        <div className="flex w-full flex-col items-start justify-between gap-6 px-4 py-8 sm:flex-row sm:items-center sm:px-8 sm:py-10 lg:px-12 xl:px-16 2xl:px-20">
          <Link to="/" className="flex items-center gap-3">
            <BrandLogoMark />
            <div>
              <p className="font-display text-sm font-semibold text-[#141413] dark:text-white">
                {brand.name}
              </p>
              {(brand.officeAddressEn || brand.officeAddressAm) && (
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {lang === 'en' ? brand.officeAddressEn : brand.officeAddressAm}
                </p>
              )}
            </div>
          </Link>

          <div className="grid w-full grid-cols-2 gap-x-4 gap-y-1 text-xs font-medium text-stone-600 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-6 dark:text-stone-400">
            <Link
              to="/#projects"
              onClick={(e) => {
                e.preventDefault();
                handleFooterSectionClick('#projects');
              }}
              className="inline-flex min-h-[44px] items-center transition-colors hover:text-[#0284C7] sm:min-h-0 dark:hover:text-[#FACC15]"
            >
              {lang === 'en' ? 'Projects' : 'ስራዎች'}
            </Link>
            <Link
              to="/#reels"
              onClick={(e) => {
                e.preventDefault();
                handleFooterSectionClick('#reels');
              }}
              className="inline-flex min-h-[44px] items-center transition-colors hover:text-[#0284C7] sm:min-h-0 dark:hover:text-[#FACC15]"
            >
              {lang === 'en' ? 'Reels' : 'ቪዲዮዎች'}
            </Link>
            <Link
              to="/#services"
              onClick={(e) => {
                e.preventDefault();
                handleFooterSectionClick('#services');
              }}
              className="inline-flex min-h-[44px] items-center transition-colors hover:text-[#0284C7] sm:min-h-0 dark:hover:text-[#FACC15]"
            >
              {lang === 'en' ? 'Services' : 'አገልግሎቶች'}
            </Link>
            <Link
              to="/#estimator"
              onClick={(e) => {
                e.preventDefault();
                handleFooterSectionClick('#estimator');
              }}
              className="inline-flex min-h-[44px] items-center transition-colors hover:text-[#0284C7] sm:min-h-0 dark:hover:text-[#FACC15]"
            >
              {lang === 'en' ? 'Cost Estimator' : 'የዋጋ ግምት'}
            </Link>
            <Link
              to="/#faq"
              onClick={(e) => {
                e.preventDefault();
                handleFooterSectionClick('#faq');
              }}
              className="inline-flex min-h-[44px] items-center transition-colors hover:text-[#0284C7] sm:min-h-0 dark:hover:text-[#FACC15]"
            >
              {lang === 'en' ? 'FAQ' : 'ጥያቄዎች'}
            </Link>
            {pageVisibility.properties && (
              <Link
                to="/properties"
                className="inline-flex min-h-[44px] items-center font-semibold text-[#0369A1] transition-colors hover:text-[#0284C7] sm:min-h-0 dark:text-[#7DD3FC] dark:hover:text-[#38BDF8]"
              >
                {lang === 'en' ? 'Houses for Sale' : 'ቤቶች ለሽያጭ'}
              </Link>
            )}
            {pageVisibility.partners && (
              <Link
                to="/partners"
                className="inline-flex min-h-[44px] items-center transition-colors hover:text-[#0284C7] sm:min-h-0 dark:hover:text-[#FACC15]"
              >
                {lang === 'en' ? 'Partners' : 'አጋሮች'}
              </Link>
            )}
            {pageVisibility.materials && (
              <Link
                to="/materials"
                className="inline-flex min-h-[44px] items-center transition-colors hover:text-[#0284C7] sm:min-h-0 dark:hover:text-[#FACC15]"
              >
                {lang === 'en' ? 'Materials' : 'ቁሳቁሶች'}
              </Link>
            )}
            <Link
              to="/#location"
              onClick={(e) => {
                e.preventDefault();
                handleFooterSectionClick('#location');
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[#0369A1] transition-colors hover:text-[#0284C7] sm:min-h-0 dark:text-[#7DD3FC] dark:hover:text-[#38BDF8]"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
              <span>{lang === 'en' ? 'Office Location' : 'አድራሻ'}</span>
            </Link>
            {brand.phoneDisplay && (
              <a
                href={brand.phoneRaw ? `tel:${brand.phoneRaw}` : '#contact'}
                className="inline-flex min-h-[44px] items-center gap-1.5 text-[#141413] tabular-nums transition-colors hover:text-[#0284C7] sm:min-h-0 dark:text-stone-200 dark:hover:text-[#FACC15]"
              >
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
                <span className="truncate">{brand.phoneDisplay}</span>
              </a>
            )}
            {brand.email?.trim() && (
              <a
                href={`mailto:${brand.email.trim()}`}
                className="col-span-2 inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[#0369A1] transition-colors hover:text-[#0284C7] sm:col-span-1 sm:min-h-0 dark:text-[#7DD3FC] dark:hover:text-[#38BDF8]"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
                <span className="truncate">{brand.email.trim()}</span>
              </a>
            )}
            <div className="col-span-2 pt-2 sm:col-span-1 sm:pt-0">
              <SocialLinks lang={lang} variant="default" />
            </div>
          </div>

          <p className="text-xs text-stone-500 dark:text-stone-400">
            © {new Date().getFullYear()} {brand.name}
          </p>
        </div>
      </footer>

      <BackToTopButton lang={lang} />
    </div>
  );
}

function RootRouter() {
  return (
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense
            fallback={
              <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-xs font-semibold text-stone-500 dark:bg-[#0B0B0A] dark:text-stone-400">
                Loading admin portal...
              </div>
            }
          >
            <AdminRoutes />
          </Suspense>
        }
      />
      <Route path="/*" element={<AppShell />} />
    </Routes>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <BrowserRouter>
          <RootRouter />
        </BrowserRouter>
      </AppProvider>
    </MotionConfig>
  );
}
