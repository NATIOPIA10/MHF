import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Link, useNavigate, useParams} from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bath,
  BedDouble,
  Building2,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Layers,
  MapPin,
  Maximize2,
  Phone,
  Ruler,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {useAppContext} from '../context/AppContext';
import {
  FINISH_LEVEL_LABELS,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
  type Property,
} from '../data/propertiesData';
import {AdaptivePhoto, useImageRatio} from '../components/AdaptivePhoto';
import {fetchPublicPropertyById} from '../data/publicSiteApi';
import {daysAgo, formatPrice, updatePageMeta} from '../utils/formatters';

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
}

export function PropertyDetailPage() {
  const {id} = useParams<{id: string}>();
  const {lang, requestQuote, publicData, isLoadingPublicData, isPhpBackend} = useAppContext();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const brand = publicData.brand;
  const properties = publicData.properties;

  const contextProperty = useMemo(
    () => properties.find((item) => item.id === id) ?? null,
    [properties, id],
  );

  const [fetchedProperty, setFetchedProperty] = useState<Property | null>(null);
  const [isFetchingSingle, setIsFetchingSingle] = useState(false);

  useEffect(() => {
    setFetchedProperty(null);
    if (!id || !isPhpBackend || isLoadingPublicData || contextProperty) {
      setIsFetchingSingle(false);
      return;
    }

    let cancelled = false;
    setIsFetchingSingle(true);
    void fetchPublicPropertyById(id, true).then((res) => {
      if (!cancelled) {
        setFetchedProperty(res);
        setIsFetchingSingle(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [id, isPhpBackend, isLoadingPublicData, contextProperty]);

  const property = contextProperty ?? fetchedProperty;

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const touchStartXRef = useRef<number | null>(null);
  const lightboxRef = useRef<HTMLDivElement>(null);
  const lightboxCloseBtnRef = useRef<HTMLButtonElement>(null);
  const expandTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setActiveImageIndex(0);
    setLightboxOpen(false);
    setShareCopied(false);
  }, [id]);

  useEffect(() => {
    if (!property) {
      updatePageMeta(
        lang === 'en'
          ? 'Property Not Found — Modern Home Finishing'
          : 'ንብረቱ አልተገኘም — ሞደርን ሆም ፊኒሺንግ',
        lang === 'en'
          ? 'The requested property listing could not be found. Browse available houses for sale in Addis Ababa.'
          : 'የተጠየቀው ንብረት አልተገኘም። በአዲስ አበባ የሚሸጡ ቤቶችን ይመልከቱ።',
      );
      return;
    }

    const title = lang === 'en' ? property.title.en : property.title.am;
    const desc = lang === 'en' ? property.description.en : property.description.am;
    updatePageMeta(
      `${title} — ${lang === 'en' ? 'Modern Home Finishing' : 'ሞደርን ሆም ፊኒሺንግ'}`,
      desc,
    );
  }, [lang, property]);

  const activePhotoForRatio =
    property?.images[activeImageIndex] ?? property?.images[0] ?? '';
  const {orientation: activePhotoOrientation} = useImageRatio(activePhotoForRatio);

  const totalImages = property?.images.length ?? 0;

  const stepImage = useCallback(
    (delta: number) => {
      if (totalImages < 2) return;
      setActiveImageIndex((prev) => (prev + delta + totalImages) % totalImages);
    },
    [totalImages],
  );

  // Scroll lock when lightbox is open
  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [lightboxOpen]);

  // Focus trap, Escape, and arrow-key navigation inside full-screen lightbox
  useEffect(() => {
    if (!lightboxOpen) return;

    const timer = window.setTimeout(() => {
      lightboxCloseBtnRef.current?.focus();
    }, 25);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setLightboxOpen(false);
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepImage(-1);
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepImage(1);
        return;
      }
      if (event.key === 'Tab' && lightboxRef.current) {
        const focusable = getFocusableElements(lightboxRef.current);
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey) {
          if (document.activeElement === first || !lightboxRef.current.contains(document.activeElement)) {
            event.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !lightboxRef.current.contains(document.activeElement)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
      expandTriggerRef.current?.focus();
    };
  }, [lightboxOpen, stepImage]);

  const similarProperties = useMemo<Property[]>(() => {
    if (!property) return [];
    return properties
      .filter(
        (candidate) =>
          candidate.id !== property.id &&
          (candidate.type === property.type || candidate.location.area === property.location.area),
      )
      .sort((a, b) => {
        const aScore =
          (a.type === property.type ? 2 : 0) +
          (a.location.area === property.location.area ? 2 : 0) +
          (a.status === 'available' ? 1 : 0);
        const bScore =
          (b.type === property.type ? 2 : 0) +
          (b.location.area === property.location.area ? 2 : 0) +
          (b.status === 'available' ? 1 : 0);
        return bScore - aScore;
      })
      .slice(0, 3);
  }, [properties, property]);

  const handleTouchStart = (clientX: number) => {
    touchStartXRef.current = clientX;
  };

  const handleTouchEnd = (clientX: number) => {
    if (touchStartXRef.current === null) return;
    const diff = clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(diff) > 40) {
      stepImage(diff < 0 ? 1 : -1);
    }
  };

  const handleAskAboutProperty = () => {
    if (!property || property.status === 'sold') return;
    const title = lang === 'en' ? property.title.en : property.title.am;
    const formattedPrice = formatPrice(property.priceETB, lang);
    const message =
      lang === 'en'
        ? `Inquiry about property "${title}" (ID: ${property.id}), listed at ${formattedPrice}. Please confirm availability and arrange a viewing.`
        : `ስለ "${title}" (መለያ: ${property.id})፣ ዋጋ ${formattedPrice} ጥያቄ። እባክዎ መገኘቱን ያረጋግጡልኝ እና የጉብኝት ቀጠሮ ያስይዙልኝ።`;

    const mappedPropertyType =
      property.type === 'villa' || property.type === 'townhouse'
        ? 'Villa'
        : property.type === 'condominium'
          ? 'Condominium'
          : property.type === 'apartment'
            ? 'Apartment'
            : property.type === 'land'
              ? 'Land'
              : 'Commercial';
    const areaVal =
      property.areaSqm > 0
        ? String(property.areaSqm)
        : property.plotSqm
          ? String(property.plotSqm)
          : undefined;

    requestQuote({
      inquiryType: 'property',
      propertyId: property.id,
      propertyType: mappedPropertyType,
      propertyCategory: property.type === 'commercial' ? 'Commercial' : 'Residential',
      siteLocation: [property.location.area, property.location.city].filter(Boolean).join(', '),
      areaSqm: areaVal,
      service: property.finishedByMHF ? 'Full Turnkey Finishing' : undefined,
      message,
    });
    navigate('/#contact');
  };

  const handleShare = async () => {
    if (!property) return;
    const title = lang === 'en' ? property.title.en : property.title.am;
    const shareUrl = window.location.href;
    const shareText = `${title} — ${formatPrice(property.priceETB, lang)}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({title, text: shareText, url: shareUrl});
        return;
      } catch {
        // User canceled native share or share unsupported in iframe context; fall back to clipboard
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 2400);
      } catch {
        // Ignore clipboard denial
      }
    }
  };

  // Loading state while fetching live property data
  if (!property && isPhpBackend && (isLoadingPublicData || isFetchingSingle)) {
    return (
      <main className="min-h-[calc(100dvh-10rem)] w-full bg-[#FAF9F6]/18 px-4 py-10 sm:px-8 sm:py-14 lg:px-12 xl:px-16 2xl:px-20 dark:bg-[#0B0B0A]/70">
        <div
          aria-busy="true"
          aria-label={lang === 'en' ? 'Loading property details' : 'የንብረት ዝርዝር በመጫን ላይ'}
          className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12"
        >
          <div className="space-y-6 lg:col-span-8">
            <div className="aspect-[16/10] w-full animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
            <div className="h-44 w-full animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
          </div>
          <div className="h-80 animate-pulse rounded-2xl bg-stone-200 lg:col-span-4 dark:bg-stone-800" />
        </div>
      </main>
    );
  }

  // Unknown property ID view
  if (!property) {
    return (
      <main className="flex min-h-[calc(100dvh-10rem)] w-full items-center justify-center bg-[#FAF9F6]/18 px-4 py-16 sm:px-8 dark:bg-[#0B0B0A]/70">
        <div className="max-w-lg rounded-2xl border border-stone-900/10 bg-white/80 p-8 text-center backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04]">
          <Building2 className="mx-auto h-10 w-10 text-[#CA8A04] dark:text-[#FACC15]" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#141413] dark:text-white">
            {lang === 'en' ? 'Property not found' : 'ንብረቱ አልተገኘም'}
          </h1>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
            {lang === 'en'
              ? 'This listing may have been removed or the link may be incorrect. Explore our current houses for sale below.'
              : 'ይህ ንብረት ተሰርዞ ሊሆን ይችላል ወይም ሊንኩ ትክክል አይደለም። ከታች ያሉትን የሚሸጡ ቤቶች ይመልከቱ።'}
          </p>
          <Link
            to="/properties"
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#141413] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0284C7] hover:text-white dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{lang === 'en' ? 'Back to Houses for Sale' : 'ወደ ቤቶች ዝርዝር ይመለሱ'}</span>
          </Link>
        </div>
      </main>
    );
  }

  const title = lang === 'en' ? property.title.en : property.title.am;
  const description = lang === 'en' ? property.description.en : property.description.am;
  const addressText = lang === 'en' ? property.address.en : property.address.am;
  const featuresList = lang === 'en' ? property.features.en : property.features.am;
  const typeLabel =
    lang === 'en'
      ? PROPERTY_TYPE_LABELS[property.type].en
      : PROPERTY_TYPE_LABELS[property.type].am;
  const statusLabel =
    lang === 'en'
      ? PROPERTY_STATUS_LABELS[property.status].en
      : PROPERTY_STATUS_LABELS[property.status].am;
  const finishLabel =
    lang === 'en'
      ? FINISH_LEVEL_LABELS[property.finishLevel].en
      : FINISH_LEVEL_LABELS[property.finishLevel].am;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    property.address.en,
  )}`;

  const activePhoto =
    property.images[activeImageIndex] ?? property.images[0] ?? '';

  const keyFacts = [
    {
      icon: Building2,
      label: lang === 'en' ? 'Property Type' : 'የንብረት አይነት',
      value: typeLabel,
    },
    {
      icon: BedDouble,
      label: lang === 'en' ? 'Bedrooms' : 'መኝታ ክፍሎች',
      value: property.bedrooms > 0 ? String(property.bedrooms) : '—',
    },
    {
      icon: Bath,
      label: lang === 'en' ? 'Bathrooms' : 'መታጠቢያ ቤቶች',
      value: property.bathrooms > 0 ? String(property.bathrooms) : '—',
    },
    {
      icon: Maximize2,
      label: lang === 'en' ? 'Built Area' : 'የግንባታ ስፋት',
      value: property.areaSqm > 0 ? `${property.areaSqm} m²` : '—',
    },
    {
      icon: Ruler,
      label: lang === 'en' ? 'Plot Area' : 'የመሬት ስፋት',
      value: property.plotSqm ? `${property.plotSqm} m²` : '—',
    },
    {
      icon: Layers,
      label: lang === 'en' ? 'Floors' : 'ፎቅ',
      value: property.floors > 0 ? String(property.floors) : '—',
    },
    {
      icon: Car,
      label: lang === 'en' ? 'Parking' : 'የመኪና ማቆሚያ',
      value:
        property.parking > 0
          ? lang === 'en'
            ? `${property.parking} spaces`
            : `${property.parking} መኪና`
          : '—',
    },
    {
      icon: Calendar,
      label: lang === 'en' ? 'Year Built' : 'የተሰራበት ዓ.ም',
      value: property.type !== 'land' && property.yearBuilt > 0 ? String(property.yearBuilt) : '—',
    },
    {
      icon: Sparkles,
      label: lang === 'en' ? 'Finish Level' : 'የፊኒሺንግ ደረጃ',
      value: finishLabel,
    },
  ];

  return (
    <main className="min-h-[calc(100dvh-10rem)] w-full bg-[#FAF9F6]/18 px-4 py-6 transition-colors duration-300 sm:px-8 sm:py-14 lg:px-12 xl:px-16 2xl:px-20 dark:bg-[#0B0B0A]/70">
      {/* Top Bar: Back + Share */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/properties"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-stone-900/15 bg-white/75 px-3.5 py-2 text-xs font-semibold text-[#141413] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-100 dark:hover:border-[#FACC15] dark:hover:bg-white/10 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{lang === 'en' ? 'Back to Houses for Sale' : 'ወደ ቤቶች ዝርዝር ተመለስ'}</span>
        </Link>

        <button
          type="button"
          onClick={handleShare}
          aria-live="polite"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#0284C7]/35 bg-white/80 px-3.5 py-2 text-xs font-semibold text-[#0369A1] transition-colors hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] dark:border-[#38BDF8]/35 dark:bg-white/[0.06] dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
        >
          {shareCopied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{lang === 'en' ? 'Link copied!' : 'ሊንኩ ተቀድቷል!'}</span>
            </>
          ) : (
            <>
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'en' ? 'Share' : 'አጋራ'}</span>
            </>
          )}
        </button>
      </div>

      {/* Main Layout: Left Details + Right Sticky Contact Card */}
      <div className="mt-5 grid grid-cols-1 gap-6 sm:mt-6 sm:gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
        {/* Left Column */}
        <div className="space-y-6 sm:space-y-8 lg:col-span-8">
          {/* Interactive Photo Gallery */}
          <section
            aria-label={lang === 'en' ? 'Property photo gallery' : 'የቤቱ ፎቶዎች'}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                stepImage(-1);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                stepImage(1);
              }
            }}
            className="outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CA8A04]"
          >
            <div
              onTouchStart={(e) => handleTouchStart(e.changedTouches[0].clientX)}
              onTouchEnd={(e) => handleTouchEnd(e.changedTouches[0].clientX)}
              className="relative flex w-full items-center justify-center overflow-hidden rounded-2xl border border-stone-900/12 bg-[#141413] shadow-sm dark:border-white/15"
            >
              <AnimatePresence mode="wait">
                {activePhoto ? (
                  <motion.div
                    key={activePhoto}
                    initial={prefersReducedMotion ? false : {opacity: 0.4}}
                    animate={{opacity: 1}}
                    exit={prefersReducedMotion ? undefined : {opacity: 0.4}}
                    transition={{duration: prefersReducedMotion ? 0 : 0.22}}
                    className={
                      activePhotoOrientation === 'portrait'
                        ? 'relative flex w-full items-center justify-center overflow-hidden bg-[#141413] py-3 sm:py-5'
                        : 'aspect-[16/9] w-full'
                    }
                  >
                    {activePhotoOrientation === 'portrait' && (
                      <img
                        src={activePhoto}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
                      />
                    )}
                    <div
                      className={
                        activePhotoOrientation === 'portrait'
                          ? 'relative z-10 aspect-[9/16] h-[380px] max-w-full overflow-hidden rounded-xl border border-white/15 shadow-2xl sm:h-[480px] lg:h-[540px]'
                          : 'h-full w-full'
                      }
                    >
                      <AdaptivePhoto
                        src={activePhoto}
                        alt={`${title} — ${lang === 'en' ? 'Photo' : 'ፎቶ'} ${activeImageIndex + 1}`}
                        className="h-full w-full"
                        imgClassName={
                          property.status === 'sold' ? 'grayscale-[45%] brightness-90' : ''
                        }
                      />
                    </div>
                  </motion.div>
                ) : (
                  <div className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-stone-200 to-stone-300 text-stone-500 dark:from-stone-800 dark:to-stone-900 dark:text-stone-400">
                    <Building2 className="h-10 w-10 text-[#CA8A04]/70 dark:text-[#FACC15]/70" />
                    <span className="text-xs font-medium">
                      {lang === 'en' ? 'No photos uploaded yet' : 'ፎቶዎች ገና አልተጫኑም'}
                    </span>
                  </div>
                )}
              </AnimatePresence>

              {/* Diagonal ribbon for Reserved / Sold */}
              {(property.status === 'reserved' || property.status === 'sold') && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-6 -left-11 z-20 w-44 -rotate-45 py-1.5 text-center text-xs font-bold tracking-wider uppercase shadow-md ${
                    property.status === 'sold'
                      ? 'bg-stone-900/95 text-white dark:bg-stone-950'
                      : 'bg-amber-600/95 text-white'
                  }`}
                >
                  {statusLabel}
                </div>
              )}

              {/* Prev / Next Gallery Arrows */}
              {totalImages > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepImage(-1)}
                    aria-label={lang === 'en' ? 'Previous photo' : 'ቀዳሚ ፎቶ'}
                    className="absolute top-1/2 left-3 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md transition-colors hover:bg-black/85 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepImage(1)}
                    aria-label={lang === 'en' ? 'Next photo' : 'ቀጣይ ፎቶ'}
                    className="absolute top-1/2 right-3 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md transition-colors hover:bg-black/85 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}

              {/* Counter + Fullscreen Lightbox Trigger */}
              {totalImages > 0 && (
                <div className="absolute right-2.5 bottom-2.5 flex items-center gap-2 sm:right-3 sm:bottom-3">
                  <span className="rounded-md bg-black/65 px-2.5 py-1 text-xs font-medium text-white tabular-nums backdrop-blur-md">
                    {activeImageIndex + 1} / {totalImages}
                  </span>
                  <button
                    ref={expandTriggerRef}
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label={lang === 'en' ? 'Open full-screen gallery' : 'ፎቶውን በሙሉ ስክሪን ክፈት'}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-white/20 bg-black/75 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:border-[#38BDF8] hover:bg-[#0284C7]/90 cursor-pointer sm:min-h-[38px] sm:px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                  >
                    <Maximize2 className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>{lang === 'en' ? 'Full screen' : 'ሙሉ ስክሪን'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Thumbnails */}
            {totalImages > 1 && (
              <div className="mt-3 flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {property.images.map((imgSrc, idx) => {
                  const isActive = idx === activeImageIndex;
                  return (
                    <button
                      key={`${imgSrc}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      aria-label={`${lang === 'en' ? 'View photo' : 'ፎቶ ይመልከቱ'} ${idx + 1}`}
                      aria-current={isActive ? 'true' : undefined}
                      className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] ${
                        isActive
                          ? 'border-[#CA8A04] shadow-[0_0_14px_rgba(202,138,4,0.28)] dark:border-[#FACC15]'
                          : 'border-transparent opacity-65 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={imgSrc}
                        alt={`${title} ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Title, Badges & Description */}
          <section className="rounded-2xl border border-stone-900/10 bg-white/70 p-5 backdrop-blur-md sm:p-8 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  property.status === 'available'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : property.status === 'reserved'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'bg-stone-500/20 text-stone-700 dark:text-stone-300'
                }`}
              >
                {statusLabel}
              </span>
              <span className="rounded-md bg-[#CA8A04]/15 px-2.5 py-1 text-xs font-semibold text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
                {typeLabel}
              </span>
              {property.finishedByMHF && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#141413] px-2.5 py-1 text-xs font-semibold text-white dark:bg-[#FACC15] dark:text-[#141413]">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'en' ? 'Finished by MHF' : 'በMHF የተጠናቀቀ'}</span>
                </span>
              )}
              <span className="ml-0 inline-flex w-full items-center gap-1 text-xs text-stone-500 tabular-nums sm:ml-auto sm:w-auto dark:text-stone-400">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? `Listed ${daysAgo(property.listedAt, 'en')}`
                    : `የወጣው ${daysAgo(property.listedAt, 'am')}`}
                </span>
              </span>
            </div>

            <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
              {title}
            </h1>

            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <p className="font-display text-2xl font-bold text-[#141413] tabular-nums sm:text-3xl dark:text-white">
                {formatPrice(property.priceETB, lang)}
              </p>
              {property.priceNegotiable && (
                <span className="rounded-md border border-[#0284C7]/25 bg-[#E0F2FE]/80 px-2.5 py-0.5 text-xs font-bold text-[#0369A1] dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/15 dark:text-[#7DD3FC]">
                  {lang === 'en' ? 'Price negotiable' : 'ዋጋው ድርድር አለው'}
                </span>
              )}
            </div>

            {/* Mobile Quick Inquiry Action Strip */}
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row lg:hidden">
              <button
                type="button"
                disabled={property.status === 'sold'}
                onClick={handleAskAboutProperty}
                className={`inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] ${
                  property.status === 'sold'
                    ? 'cursor-not-allowed bg-stone-300 text-stone-500 dark:bg-stone-800 dark:text-stone-500'
                    : 'cursor-pointer bg-[#141413] text-white hover:bg-[#0284C7] dark:bg-[#FACC15] dark:text-[#141413]'
                }`}
              >
                <span>
                  {property.status === 'sold'
                    ? lang === 'en'
                      ? 'Sold'
                      : 'ተሽጧል'
                    : lang === 'en'
                      ? 'Ask about this property'
                      : 'ስለዚህ ቤት ይጠይቁ'}
                </span>
                {property.status !== 'sold' && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
              <a
                href={`tel:${brand.phoneRaw}`}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-stone-900/15 bg-white px-4 py-2.5 text-sm font-semibold text-[#141413] transition-colors hover:border-[#0284C7] hover:text-[#0369A1] dark:border-white/20 dark:bg-white/[0.06] dark:text-white"
              >
                <Phone className="h-4 w-4 text-[#CA8A04] dark:text-[#FACC15]" aria-hidden="true" />
                <span className="tabular-nums">{brand.phoneDisplay}</span>
              </a>
            </div>

            {description && (
              <p className="mt-5 text-sm leading-relaxed text-stone-700 sm:text-base dark:text-stone-300">
                {description}
              </p>
            )}
          </section>

          {/* Key Facts Grid */}
          <section className="rounded-2xl border border-stone-900/10 bg-white/70 p-5 backdrop-blur-md sm:p-8 dark:border-white/10 dark:bg-white/[0.04]">
            <h2 className="font-display text-xl font-semibold text-[#141413] dark:text-white">
              {lang === 'en' ? 'Key Facts' : 'ዋና ዋና መረጃዎች'}
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:grid-cols-3 sm:gap-3">
              {keyFacts.map((fact, idx) => {
                const Icon = fact.icon;
                const isSkyValue = idx === 3 || idx === 8;
                return (
                  <div
                    key={fact.label}
                    className="rounded-xl border border-stone-900/10 bg-white/75 p-3.5 sm:p-4 dark:border-white/10 dark:bg-white/[0.03]"
                  >
                    <div className="flex items-center gap-2 text-xs font-medium text-stone-600 dark:text-stone-400">
                      <Icon
                        className="h-4 w-4 shrink-0 text-[#CA8A04] dark:text-[#FACC15]"
                        aria-hidden="true"
                      />
                      <span className="truncate">{fact.label}</span>
                    </div>
                    <p
                      className={`mt-1.5 font-display text-sm break-words font-semibold tabular-nums sm:text-base ${
                        isSkyValue
                          ? 'text-[#0369A1] dark:text-[#7DD3FC]'
                          : 'text-[#141413] dark:text-white'
                      }`}
                    >
                      {fact.value}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Features List */}
          {featuresList.length > 0 && (
            <section className="rounded-2xl border border-stone-900/10 bg-white/70 p-5 backdrop-blur-md sm:p-8 dark:border-white/10 dark:bg-white/[0.04]">
              <h2 className="font-display text-xl font-semibold text-[#141413] dark:text-white">
                {lang === 'en' ? 'Property Features' : 'የቤቱ ልዩ መገለጫዎች'}
              </h2>
              <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:mt-5 sm:grid-cols-2 sm:gap-3">
                {featuresList.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2.5 rounded-xl border border-stone-900/10 bg-white/75 px-3.5 py-3 text-sm font-medium text-[#141413] sm:px-4 dark:border-white/10 dark:bg-white/[0.03] dark:text-stone-200"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#CA8A04] dark:text-[#FACC15]"
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Location + Open in Google Maps link */}
          <section className="rounded-2xl border border-stone-900/10 bg-white/70 p-5 backdrop-blur-md sm:p-8 dark:border-white/10 dark:bg-white/[0.04]">
            <h2 className="font-display text-xl font-semibold text-[#141413] dark:text-white">
              {lang === 'en' ? 'Location' : 'አድራሻ'}
            </h2>
            <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <MapPin
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#CA8A04] dark:text-[#FACC15]"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-display text-base font-semibold text-[#141413] dark:text-white">
                    {property.location.area}, {property.location.city}
                  </p>
                  <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-300">
                    {addressText}
                  </p>
                </div>
              </div>

              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-[#0284C7]/45 bg-[#E0F2FE]/55 px-4 py-2.5 text-xs font-semibold text-[#0369A1] transition-colors hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] sm:w-auto dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
              >
                <span>
                  {lang === 'en' ? 'Open in Google Maps' : 'በGoogle ካርታ ይክፈቱ'}
                </span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </section>
        </div>

        {/* Right Column: Sticky Contact Card */}
        <aside className="lg:sticky lg:top-24 lg:col-span-4">
          <div className="rounded-2xl border border-[#CA8A04]/35 bg-white/85 p-5 shadow-sm backdrop-blur-md sm:p-6 dark:border-[#FACC15]/30 dark:bg-white/[0.04]">
            <p className="text-xs font-semibold tracking-widest text-[#A16207] uppercase dark:text-[#FACC15]">
              {lang === 'en' ? 'Property Inquiry' : 'የንብረት ጥያቄ'}
            </p>
            <p className="mt-2 font-display text-2xl font-bold text-[#141413] tabular-nums dark:text-white">
              {formatPrice(property.priceETB, lang)}
            </p>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {lang === 'en' ? `Listing ID: ${property.id}` : `የንብረት መለያ: ${property.id}`}
            </p>

            {property.status === 'sold' && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-stone-900/15 bg-stone-100 px-4 py-3 text-xs font-semibold text-stone-700 dark:border-white/15 dark:bg-white/[0.08] dark:text-stone-200"
              >
                {lang === 'en' ? 'This property has been sold' : 'ይህ ንብረት ተሽጧል'}
              </div>
            )}

            <div className="mt-6 space-y-3">
              <button
                type="button"
                disabled={property.status === 'sold'}
                onClick={handleAskAboutProperty}
                className={`group inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] ${
                  property.status === 'sold'
                    ? 'cursor-not-allowed bg-stone-300 text-stone-500 dark:bg-stone-800 dark:text-stone-500'
                    : 'cursor-pointer bg-[#141413] text-white hover:bg-[#0284C7] hover:text-white active:scale-[0.99] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]'
                }`}
              >
                <span>
                  {property.status === 'sold'
                    ? lang === 'en'
                      ? 'This property has been sold'
                      : 'ይህ ንብረት ተሽጧል'
                    : lang === 'en'
                      ? 'Ask about this property'
                      : 'ስለዚህ ቤት ይጠይቁ'}
                </span>
                {property.status !== 'sold' && (
                  <ArrowRight className="h-4 w-4 text-[#FACC15] transition-colors group-hover:text-white dark:text-[#141413] dark:group-hover:text-[#141413]" aria-hidden="true" />
                )}
              </button>

              <a
                href={`tel:${brand.phoneRaw}`}
                className="group inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border border-stone-900/15 bg-white px-5 py-3 text-center text-sm font-semibold text-[#141413] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/20 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#FACC15] dark:hover:bg-white/10 dark:hover:text-[#FACC15]"
              >
                <Phone className="h-4 w-4 shrink-0 text-[#CA8A04] transition-colors group-hover:text-[#0284C7] dark:text-[#FACC15] dark:group-hover:text-[#FACC15]" aria-hidden="true" />
                <span className="tabular-nums">
                  {lang === 'en'
                    ? `Call us · ${brand.phoneDisplay}`
                    : `ይደውሉልን · ${brand.phoneDisplay}`}
                </span>
              </a>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
              {lang === 'en'
                ? 'Schedule a private site tour or request interior finishing customization estimates with our team.'
                : 'ቤቱን በአካል ለመጎብኘት ወይም ተጨማሪ የፊኒሺንግ አማራጮችን ለመጠየቅ ያግኙን።'}
            </p>
          </div>
        </aside>
      </div>

      {/* Similar Properties */}
      {similarProperties.length > 0 && (
        <section className="mt-12 border-t border-stone-900/10 pt-10 sm:mt-16 sm:pt-12 dark:border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#141413] dark:text-white">
              {lang === 'en' ? 'Similar properties' : 'ተመሳሳይ ቤቶች'}
            </h2>
            <Link
              to="/properties"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#0284C7]/45 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-[#0369A1] transition-colors hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white dark:border-[#38BDF8]/40 dark:bg-white/[0.05] dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
            >
              <span>{lang === 'en' ? 'View all listings' : 'ሁሉንም ይመልከቱ'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {similarProperties.map((item) => {
              const itemTitle = lang === 'en' ? item.title.en : item.title.am;
              const itemType =
                lang === 'en'
                  ? PROPERTY_TYPE_LABELS[item.type].en
                  : PROPERTY_TYPE_LABELS[item.type].am;

              return (
                <Link
                  key={item.id}
                  to={`/properties/${item.id}`}
                  className="group overflow-hidden rounded-2xl border border-stone-900/10 bg-white/80 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0284C7]/70 hover:bg-white hover:shadow-[0_14px_34px_rgba(2,132,199,0.14)] dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-[#FACC15]/60 dark:hover:bg-white/[0.08] dark:hover:shadow-[0_14px_34px_rgba(250,204,21,0.12)]"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#141413]">
                    {item.images[0] ? (
                      <AdaptivePhoto
                        src={item.images[0]}
                        alt={itemTitle}
                        loading="lazy"
                        className="h-full w-full"
                        imgClassName="transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-stone-200 to-stone-300 text-stone-500 dark:from-stone-800 dark:to-stone-900 dark:text-stone-400">
                        <Building2 className="h-7 w-7 text-[#CA8A04]/70 dark:text-[#FACC15]/70" />
                        <span className="text-[11px] font-medium">
                          {lang === 'en' ? 'No photo' : 'ፎቶ የለም'}
                        </span>
                      </div>
                    )}
                    <span className="absolute top-3 right-3 rounded-md bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                      {itemType}
                    </span>
                  </div>
                  <div className="p-4">
                    <p className="font-display text-base font-bold text-[#141413] tabular-nums dark:text-white">
                      {formatPrice(item.priceETB, lang)}
                    </p>
                    <h3 className="mt-1 line-clamp-1 font-display text-sm font-semibold text-[#141413] transition-colors group-hover:text-[#0284C7] dark:text-white dark:group-hover:text-[#FACC15]">
                      {itemTitle}
                    </h3>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      {(() => {
                        const itemSqm = item.areaSqm > 0 ? item.areaSqm : (item.plotSqm ?? 0);
                        return `${item.location.area}, ${item.location.city}${itemSqm > 0 ? ` · ${itemSqm} m²` : ''}`;
                      })()}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Fullscreen Lightbox */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {lightboxOpen && (
              <motion.div
                ref={lightboxRef}
                role="dialog"
                aria-modal="true"
                aria-label={lang === 'en' ? 'Property photo lightbox' : 'የቤቱ ፎቶ በሙሉ ስክሪን'}
                initial={prefersReducedMotion ? false : {opacity: 0}}
                animate={{opacity: 1}}
                exit={prefersReducedMotion ? undefined : {opacity: 0}}
                transition={{duration: prefersReducedMotion ? 0 : 0.2}}
                onClick={() => setLightboxOpen(false)}
                className="fixed inset-0 z-[110] flex flex-col items-center justify-center bg-black/92 p-4 backdrop-blur-md sm:p-8"
              >
                <button
                  ref={lightboxCloseBtnRef}
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label={lang === 'en' ? 'Close full-screen photo' : 'ሙሉ ስክሪን ፎቶውን ዝጋ'}
                  className="absolute top-4 right-4 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                >
                  <X className="h-5 w-5" />
                </button>

                <div
                  onClick={(e) => e.stopPropagation()}
                  onTouchStart={(e) => handleTouchStart(e.changedTouches[0].clientX)}
                  onTouchEnd={(e) => handleTouchEnd(e.changedTouches[0].clientX)}
                  className="relative flex max-h-[82dvh] w-full max-w-5xl items-center justify-center"
                >
                  {activePhoto && (
                    <img
                      src={activePhoto}
                      alt={`${title} — ${lang === 'en' ? 'Photo' : 'ፎቶ'} ${activeImageIndex + 1}`}
                      className="max-h-[80dvh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
                    />
                  )}

                  {totalImages > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => stepImage(-1)}
                        aria-label={lang === 'en' ? 'Previous photo' : 'ቀዳሚ ፎቶ'}
                        className="absolute top-1/2 left-2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/90 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                      >
                        <ChevronLeft className="h-6 w-6" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepImage(1)}
                        aria-label={lang === 'en' ? 'Next photo' : 'ቀጣይ ፎቶ'}
                        className="absolute top-1/2 right-2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/90 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
                      >
                        <ChevronRight className="h-6 w-6" />
                      </button>
                    </>
                  )}
                </div>

                <p className="mt-4 text-xs font-medium text-stone-300 tabular-nums">
                  {title} · {activeImageIndex + 1} / {totalImages}
                </p>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </main>
  );
}
