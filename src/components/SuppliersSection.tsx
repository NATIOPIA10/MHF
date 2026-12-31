import {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  Search,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {useAppContext} from '../context/AppContext';
import type {Supplier, SupplierCategory} from '../data/finishingData';
import type {PartnerItem} from '../data/publicSiteApi';
import {isSafeLink} from '../utils/ads';

type DirectoryEntry = Supplier & {
  specialty?: string;
  rawLinkType?: 'supplier' | 'subcontractor' | 'partner' | 'consultant';
  isPartnerTable?: boolean;
};

interface SuppliersSectionProps {
  lang: 'en' | 'am';
  onRequestPrice: (tradeLabel: string) => void;
}

interface FeaturedSuppliersStripProps {
  lang: 'en' | 'am';
  onRequestPrice: (tradeLabel: string) => void;
}

interface SupplierDetailModalProps {
  lang: 'en' | 'am';
  supplier: DirectoryEntry | null;
  onClose: () => void;
  onRequestPrice: (tradeLabel: string) => void;
  restoreFocusTo?: HTMLElement | null;
}

type FilterKey = 'all' | SupplierCategory;

const CATEGORY_LABELS: Record<FilterKey, {en: string; am: string}> = {
  all: {en: 'All', am: 'ሁሉም'},
  cement: {en: 'Cement', am: 'ሲሚንቶ'},
  tiles: {en: 'Tiles', am: 'ሴራሚክ'},
  paint: {en: 'Paint', am: 'ቀለም'},
  gypsum: {en: 'Gypsum', am: 'ጂፕሰም'},
  electrical: {en: 'Electrical', am: 'ኤሌክትሪክ'},
  plumbing: {en: 'Plumbing', am: 'ቧንቧ'},
  wood: {en: 'Wood', am: 'እንጨት'},
  hardware: {en: 'Hardware', am: 'ሃርድዌር'},
};

const LINK_TYPE_LABELS: Record<'supplier' | 'subcontractor' | 'partner' | 'consultant', {en: string; am: string}> = {
  supplier: {en: 'Supplier', am: 'አቅራቢ'},
  subcontractor: {en: 'Subcontractor', am: 'ንዑስ ተቋራጭ'},
  partner: {en: 'Partner', am: 'አጋር'},
  consultant: {en: 'Consultant', am: 'አማካሪ'},
};

function partnerToDirectoryEntry(partner: PartnerItem): DirectoryEntry {
  return {
    id: `partner-${partner.id}`,
    name: partner.name,
    category: 'hardware',
    description: partner.description,
    materials: {
      en: partner.specialty ? [partner.specialty] : [],
      am: partner.specialty ? [partner.specialty] : [],
    },
    linkType: partner.linkType === 'subcontractor' ? 'subcontractor' : 'partner',
    rawLinkType: partner.linkType,
    specialty: partner.specialty,
    isPartnerTable: true,
    phone: partner.phone,
    email: partner.email ?? '',
    website: partner.website,
    logo: partner.logo,
    address: partner.address,
    since: partner.since,
    featured: partner.featured,
  };
}

const CATEGORY_TO_TRADE: Record<SupplierCategory, string> = {
  cement: 'Full Turnkey Finishing',
  tiles: 'Ceramic Tiling',
  paint: 'Interior Painting',
  gypsum: 'Gypsum Board',
  electrical: 'Electrical & Plumbing',
  plumbing: 'Electrical & Plumbing',
  wood: 'Custom Furniture',
  hardware: 'Full Turnkey Finishing',
};

const FILTER_KEYS: FilterKey[] = [
  'all',
  'cement',
  'tiles',
  'paint',
  'gypsum',
  'electrical',
  'plumbing',
  'wood',
  'hardware',
];

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function getCompanyInitials(name: string): string {
  const skipWords = new Set(['sample', 'plc', 'ltd', 'ltd.', 'inc', 'co']);
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 0 && !skipWords.has(word.toLowerCase()));

  const source = words.length > 0 ? words : name.split(/\s+/).filter(Boolean);
  if (source.length === 0) return 'MF';
  if (source.length === 1) return source[0].slice(0, 2).toUpperCase();
  return `${source[0][0]}${source[1][0]}`.toUpperCase();
}

function SupplierLogoMark({
  supplier,
  size = 'md',
  lang = 'en',
}: {
  supplier: DirectoryEntry;
  size?: 'sm' | 'md' | 'lg' | 'circle';
  lang?: 'en' | 'am';
}) {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [supplier.logo]);

  const displayName =
    lang === 'am' ? supplier.name.am || supplier.name.en : supplier.name.en;

  if (supplier.logo && !logoFailed) {
    if (size === 'circle') {
      return (
        <img
          src={supplier.logo}
          alt={displayName}
          referrerPolicy="no-referrer"
          onError={() => setLogoFailed(true)}
          className="h-full w-full rounded-full object-contain transition-transform duration-200 group-hover:scale-105"
        />
      );
    }
    if (size === 'lg') {
      return (
        <img
          src={supplier.logo}
          alt={displayName}
          referrerPolicy="no-referrer"
          onError={() => setLogoFailed(true)}
          className="h-14 w-14 shrink-0 rounded-2xl border border-stone-900/10 bg-white object-contain p-1.5 dark:border-white/10 dark:bg-white"
        />
      );
    }
    return (
      <img
        src={supplier.logo}
        alt={displayName}
        referrerPolicy="no-referrer"
        onError={() => setLogoFailed(true)}
        className="max-h-20 max-w-[168px] w-auto h-auto object-contain transition-transform duration-200 group-hover:scale-105"
      />
    );
  }

  const initials = getCompanyInitials(supplier.name.en);

  const renderGlyph = () => {
    if (supplier.isPartnerTable) {
      return (
        <path
          d="M6 25h20M8 25V11l6-4v18M14 14h6v11M20 9l4 2v14"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }
    switch (supplier.category) {
      case 'cement':
        return (
          <path
            d="M8 22h16M10 17h12l2 5H8l2-5Zm3-6h6l1 6H12l1-6Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        );
      case 'tiles':
        return (
          <path
            d="M7 7h8v8H7V7Zm10 0h8v8h-8V7ZM7 17h8v8H7v-8Zm10 0h8v8h-8v-8Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        );
      case 'paint':
        return (
          <path
            d="M8 9h14v5H8V9Zm14 2.5h2.5v4.5L15 19v6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      case 'gypsum':
        return (
          <path
            d="M6 11h20M9 16h14M12 21h8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        );
      case 'electrical':
        return (
          <path
            d="M17 6 9 17h7l-1 9 8-11h-7l1-9Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        );
      case 'plumbing':
        return (
          <path
            d="M16 7c-3.5 4.8-5.5 7.7-5.5 10.5a5.5 5.5 0 0 0 11 0C21.5 14.7 19.5 11.8 16 7Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        );
      case 'wood':
        return (
          <path
            d="M8 7v18M13.5 7v18M19 7v18M24.5 7v18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        );
      case 'hardware':
      default:
        return (
          <path
            d="M16 7a5 5 0 0 0-4.9 6L7 17.1V23h5.9l4.1-4.1A5 5 0 1 0 16 7Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        );
    }
  };

  if (size === 'circle') {
    return (
      <div className="flex flex-col items-center justify-center gap-0.5 text-[#A16207] transition-transform duration-200 group-hover:scale-105 dark:text-[#FACC15]">
        <svg
          width="24"
          height="24"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="h-5 w-5 sm:h-6 sm:w-6"
        >
          {renderGlyph()}
        </svg>
        <span className="font-display text-[10px] font-bold tracking-widest leading-none text-[#141413] dark:text-white sm:text-[11px]">
          {initials}
        </span>
      </div>
    );
  }

  if (size === 'sm') {
    return (
      <div className="flex items-center justify-center gap-2.5">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#CA8A04]/30 bg-[#CA8A04]/10 text-[#A16207] dark:border-[#FACC15]/30 dark:bg-[#FACC15]/10 dark:text-[#FACC15]">
          <svg
            width="22"
            height="22"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="h-5 w-5"
          >
            {renderGlyph()}
          </svg>
        </span>
        <span className="font-display text-base font-bold tracking-wider text-[#141413] dark:text-white">
          {initials}
        </span>
      </div>
    );
  }

  if (size === 'lg') {
    return (
      <div className="inline-flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border border-[#CA8A04]/35 bg-[#CA8A04]/12 text-[#A16207] dark:border-[#FACC15]/35 dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
        <svg
          width="24"
          height="24"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="h-6 w-6"
        >
          {renderGlyph()}
        </svg>
        <span className="font-display text-[10px] font-bold tracking-widest leading-none">
          {initials}
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-2.5 text-center">
      <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-[#CA8A04]/35 bg-[#CA8A04]/10 text-[#A16207] transition-transform duration-200 group-hover:scale-105 dark:border-[#FACC15]/35 dark:bg-[#FACC15]/10 dark:text-[#FACC15]">
        <svg
          width="32"
          height="32"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="h-8 w-8"
        >
          {renderGlyph()}
        </svg>
      </div>
      <span className="font-display text-lg font-bold tracking-[0.18em] text-[#141413] transition-colors group-hover:text-[#0284C7] dark:text-white dark:group-hover:text-[#FACC15]">
        {initials}
      </span>
      <span className="line-clamp-1 text-xs font-medium text-stone-600 dark:text-stone-300">
        {displayName}
      </span>
    </div>
  );
}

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

function SupplierDetailModal({
  lang,
  supplier,
  onClose,
  onRequestPrice,
  restoreFocusTo,
}: SupplierDetailModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!supplier) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [supplier]);

  useEffect(() => {
    if (!supplier) return;

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && modalRef.current) {
        const focusable = getFocusableElements(modalRef.current);
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey) {
          if (document.activeElement === first || !modalRef.current.contains(document.activeElement)) {
            event.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !modalRef.current.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      restoreFocusTo?.focus();
    };
  }, [supplier, onClose, restoreFocusTo]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {supplier && (
        <motion.div
          initial={prefersReducedMotion ? false : {opacity: 0}}
          animate={{opacity: 1}}
          exit={prefersReducedMotion ? undefined : {opacity: 0}}
          transition={{duration: prefersReducedMotion ? 0 : 0.2}}
          onClick={onClose}
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-6"
        >
          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="supplier-modal-title"
            aria-describedby="supplier-modal-desc"
            initial={prefersReducedMotion ? false : {opacity: 0, scale: 0.96, y: 16}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={prefersReducedMotion ? undefined : {opacity: 0, scale: 0.97, y: 12}}
            transition={{duration: prefersReducedMotion ? 0 : 0.24, ease: EASE_SMOOTH}}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-stone-900/15 bg-[#FAF9F6] p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-[#141413] shadow-2xl sm:rounded-2xl sm:p-8 dark:border-white/15 dark:bg-[#141413] dark:text-stone-100"
          >
            {/* Close Button */}
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label={lang === 'en' ? 'Close supplier details' : 'ዝርዝሩን ዝጋ'}
              className="absolute top-3.5 right-3.5 inline-flex h-11 w-11 items-center justify-center rounded-full border border-stone-900/15 bg-white text-[#141413] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:top-4 sm:right-4 sm:h-10 sm:w-10 dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-200 dark:hover:border-white/40 dark:hover:bg-white/15 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Modal Header */}
            <div className="flex flex-wrap items-start gap-4 pr-12 sm:pr-10">
              <SupplierLogoMark supplier={supplier} size="lg" lang={lang} />
              <div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-stone-500 dark:text-stone-400">
                  <span className="font-semibold text-[#A16207] dark:text-[#FACC15]">
                    {supplier.isPartnerTable && supplier.specialty
                      ? supplier.specialty
                      : lang === 'en'
                        ? CATEGORY_LABELS[supplier.category].en
                        : CATEGORY_LABELS[supplier.category].am}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {lang === 'en'
                      ? LINK_TYPE_LABELS[supplier.rawLinkType ?? supplier.linkType].en
                      : LINK_TYPE_LABELS[supplier.rawLinkType ?? supplier.linkType].am}
                  </span>
                  {supplier.since > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {lang === 'en'
                          ? `Linked since ${supplier.since}`
                          : `ከ${supplier.since} ጀምሮ አጋር`}
                      </span>
                    </>
                  )}
                </div>
                <h3
                  id="supplier-modal-title"
                  className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#141413] dark:text-white"
                >
                  {lang === 'en' ? supplier.name.en : supplier.name.am}
                </h3>
              </div>
            </div>

            {/* Description */}
            {(supplier.description.en || supplier.description.am) && (
              <p
                id="supplier-modal-desc"
                className="mt-5 text-sm leading-relaxed text-stone-700 sm:text-base dark:text-stone-300"
              >
                {lang === 'en' ? supplier.description.en : supplier.description.am}
              </p>
            )}

            {/* All Materials */}
            {supplier.materials.en.length > 0 && (
              <div className="mt-6 border-t border-stone-900/10 pt-5 dark:border-white/10">
                <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase dark:text-stone-400">
                  {lang === 'en' ? 'Materials & Capabilities' : 'የሚቀርቡ ማቴሪያሎች እና አገልግሎቶች'}
                </p>
                <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(lang === 'en' ? supplier.materials.en : supplier.materials.am).map((material) => (
                    <li
                      key={material}
                      className="flex items-center gap-2 rounded-lg border border-stone-900/10 bg-white/75 px-3 py-2 text-xs font-medium text-[#141413] dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-200"
                    >
                      <CheckCircle2
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 text-[#CA8A04] dark:text-[#FACC15]"
                      />
                      <span>{material}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Contact Details */}
            {(supplier.phone || supplier.email || supplier.address.en || supplier.address.am || (supplier.website && isSafeLink(supplier.website))) && (
              <div className="mt-6 grid grid-cols-1 gap-3 border-t border-stone-900/10 pt-5 sm:grid-cols-2 dark:border-white/10">
                {supplier.phone && (
                  <a
                    href={`tel:${supplier.phone.replace(/\s+/g, '')}`}
                    className="flex items-center gap-2.5 rounded-xl border border-stone-900/10 bg-white/75 px-3.5 py-2.5 text-xs font-medium text-[#141413] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/45 dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-[#FACC15] dark:hover:bg-white/[0.06]"
                  >
                    <Phone className="h-4 w-4 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
                    <span className="tabular-nums">{supplier.phone}</span>
                  </a>
                )}

                {supplier.email && (
                  <a
                    href={`mailto:${supplier.email}`}
                    className="flex items-center gap-2.5 rounded-xl border border-[#0284C7]/30 bg-[#E0F2FE]/55 px-3.5 py-2.5 text-xs font-semibold text-[#0369A1] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE] dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/10 dark:text-[#7DD3FC] dark:hover:border-[#38BDF8]"
                  >
                    <Mail className="h-4 w-4 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
                    <span className="truncate">{supplier.email}</span>
                  </a>
                )}

                {(supplier.address.en || supplier.address.am) && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-stone-900/10 bg-white/75 px-3.5 py-2.5 text-xs font-medium text-stone-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-300">
                    <MapPin className="h-4 w-4 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
                    <span>{lang === 'en' ? supplier.address.en : supplier.address.am}</span>
                  </div>
                )}

                {supplier.website && isSafeLink(supplier.website) && (
                  <a
                    href={supplier.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#0284C7]/30 bg-[#E0F2FE]/55 px-3.5 py-2.5 text-xs font-semibold text-[#0369A1] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE] dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/10 dark:text-[#7DD3FC] dark:hover:border-[#38BDF8]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Globe className="h-4 w-4 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
                      <span className="truncate">{supplier.website.replace(/^https?:\/\//, '')}</span>
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
                  </a>
                )}
              </div>
            )}

            {/* Modal Footer CTA */}
            <div className="mt-7 flex flex-col-reverse gap-2.5 border-t border-stone-900/10 pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-3 dark:border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/80 px-4 py-2.5 text-xs font-semibold text-stone-700 transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:w-auto sm:rounded-lg dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-200 dark:hover:border-white/40 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {lang === 'en' ? 'Close' : 'ዝጋ'}
              </button>
              <button
                type="button"
                onClick={() => onRequestPrice(CATEGORY_TO_TRADE[supplier.category])}
                className="group inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0284C7] hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:min-h-[44px] sm:w-auto sm:rounded-lg dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
              >
                <span>{lang === 'en' ? 'Request a price' : 'የዋጋ ግምት ይጠይቁ'}</span>
                <ArrowRight className="h-4 w-4 text-[#FACC15] transition-colors group-hover:text-white dark:text-[#141413] dark:group-hover:text-[#141413]" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function SuppliersSection({lang, onRequestPrice}: SuppliersSectionProps) {
  const {publicData, isLoadingPublicData} = useAppContext();
  const prefersReducedMotion = useReducedMotion();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<FilterKey>('all');
  const [selectedSupplier, setSelectedSupplier] = useState<DirectoryEntry | null>(null);
  const triggerElRef = useRef<HTMLElement | null>(null);

  const allEntries = useMemo<DirectoryEntry[]>(
    () => [
      ...publicData.suppliers.filter((s) => Boolean(s.featured)),
      ...publicData.partners.map(partnerToDirectoryEntry),
    ],
    [publicData.suppliers, publicData.partners],
  );

  const filteredSuppliers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allEntries.filter((supplier) => {
      const matchesCategory =
        activeCategory === 'all' ||
        (supplier.isPartnerTable
          ? (supplier.specialty ?? '').toLowerCase().includes(activeCategory)
          : supplier.category === activeCategory);
      if (!matchesCategory) return false;
      if (!query) return true;

      const haystack = [
        supplier.name.en,
        supplier.name.am,
        supplier.specialty ?? '',
        ...supplier.materials.en,
        ...supplier.materials.am,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [activeCategory, allEntries, searchQuery]);

  const handleOpenModal = (supplier: DirectoryEntry, trigger: HTMLElement | null) => {
    triggerElRef.current = trigger;
    setSelectedSupplier(supplier);
  };

  const handleCloseModal = () => {
    setSelectedSupplier(null);
  };

  const handleRequestSupplierPrice = (tradeLabel: string) => {
    triggerElRef.current = null;
    setSelectedSupplier(null);
    onRequestPrice(tradeLabel);
  };

  return (
    <section
      id="partners"
      aria-labelledby="partners-heading"
      className="w-full border-b border-stone-900/10 px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20 dark:border-white/10"
    >
      {/* Header & Search Bar */}
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl rounded-2xl border border-white/60 bg-[#FAF9F6]/72 p-5 shadow-sm backdrop-blur-md sm:p-6 dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:shadow-none dark:backdrop-blur-none">
          <p className="text-xs font-semibold tracking-widest text-[#A16207] dark:text-[#FACC15]">
            {lang === 'en' ? 'SUPPLY NETWORK' : 'የአቅርቦት አጋሮች'}
          </p>
          <h2
            id="partners-heading"
            className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white"
          >
            {lang === 'en' ? 'Linked Companies & Suppliers' : 'ተባባሪ ድርጅቶች እና አቅራቢዎች'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-300">
            {lang === 'en'
              ? 'Select any partner logo to view their company profile, supplied materials, and contact details.'
              : 'የአጋር ድርጅቱን ዝርዝር መግለጫ፣ የሚያቀርቡትን ማቴሪያሎች እና የመገኛ አድራሻ ለማየት ሎጎውን ይጫኑ።'}
          </p>
        </div>

        {/* Search Input */}
        <div className="w-full lg:max-w-sm">
          <label htmlFor="supplier-search" className="sr-only">
            {lang === 'en' ? 'Search suppliers or materials' : 'አቅራቢዎችን ወይም ማቴሪያሎችን ይፈልጉ'}
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400"
            />
            <input
              id="supplier-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'en'
                  ? 'Search by company or material...'
                  : 'በድርጅት ስም ወይም በማቴሪያል ይፈልጉ...'
              }
              className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/80 py-2.5 pr-4 pl-10 text-base text-[#141413] backdrop-blur-md outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-white/[0.05] dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15]"
            />
          </div>
        </div>
      </div>

      {/* Category Filter Chips: horizontal swipe strip on mobile */}
      <div
        role="tablist"
        aria-label={lang === 'en' ? 'Filter suppliers by category' : 'አቅራቢዎችን በዘርፍ ይለዩ'}
        className="-mx-4 mt-7 flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar px-4 pb-1 sm:mx-0 sm:mt-8 sm:flex-wrap sm:px-0 sm:pb-0"
      >
        {FILTER_KEYS.map((key) => {
          const isActive = activeCategory === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveCategory(key)}
              className={`min-h-[44px] rounded-full border px-4 py-2 text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer sm:min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] ${
                isActive
                  ? 'border-[#141413] bg-[#141413] text-white shadow-sm dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                  : 'border-stone-900/15 bg-white/65 text-[#141413] hover:border-[#0284C7]/70 hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/40 dark:hover:bg-white/10 dark:hover:text-white'
              }`}
            >
              {lang === 'en' ? CATEGORY_LABELS[key].en : CATEGORY_LABELS[key].am}
            </button>
          );
        })}
      </div>

      {/* Logo-Only Grid or Empty State */}
      {filteredSuppliers.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-stone-900/10 bg-white/55 px-6 py-14 text-center backdrop-blur-md dark:border-white/10 dark:bg-white/[0.03]">
          <PackageCheck className="h-8 w-8 text-[#CA8A04] dark:text-[#FACC15]" />
          <p className="mt-3 font-display text-lg font-semibold text-[#141413] dark:text-white">
            {isLoadingPublicData && allEntries.length === 0
              ? lang === 'en'
                ? 'Loading linked companies & partners...'
                : 'አጋር ድርጅቶችን በመጫን ላይ...'
              : allEntries.length === 0
                ? lang === 'en'
                  ? 'No suppliers or partners published yet'
                  : 'የተለቀቁ አቅራቢዎች ወይም አጋሮች ገና የሉም'
                : lang === 'en'
                  ? 'No suppliers match your search'
                  : 'ከፍለጋዎ ጋር የሚዛመድ አቅራቢ አልተገኘም'}
          </p>
          {allEntries.length > 0 && (
            <>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                {lang === 'en'
                  ? 'Try another material keyword or clear your category filter.'
                  : 'ሌላ የማቴሪያል ስም ይሞክሩ ወይም ማጣሪያውን ያጽዱ።'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('all');
                }}
                className="mt-5 inline-flex min-h-[44px] items-center rounded-lg border border-stone-900/20 bg-white/80 px-4 py-2 text-xs font-semibold text-[#141413] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] cursor-pointer sm:min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/20 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#FACC15] dark:hover:bg-white/10 dark:hover:text-white"
              >
                {lang === 'en' ? 'Show all suppliers' : 'ሁሉንም አቅራቢዎች አሳይ'}
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {filteredSuppliers.map((supplier, index) => {
            const name = lang === 'en' ? supplier.name.en : supplier.name.am;

            return (
              <motion.button
                key={supplier.id}
                type="button"
                onClick={(e) => handleOpenModal(supplier, e.currentTarget)}
                initial={prefersReducedMotion ? false : {opacity: 0, y: 14}}
                whileInView={prefersReducedMotion ? undefined : {opacity: 1, y: 0}}
                viewport={{once: true, amount: 0.15}}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.35,
                  delay: prefersReducedMotion ? 0 : Math.min(index * 0.04, 0.24),
                  ease: EASE_SMOOTH,
                }}
                title={name}
                aria-label={`${name} — ${lang === 'en' ? 'Open company description' : 'የድርጅቱን መግለጫ ክፈት'}`}
                className={`group flex min-h-[144px] items-center justify-center rounded-2xl border p-4 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0284C7] hover:shadow-[0_12px_28px_rgba(2,132,199,0.16)] cursor-pointer sm:p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CA8A04] dark:hover:border-[#FACC15] dark:hover:shadow-[0_12px_28px_rgba(250,204,21,0.14)] dark:focus-visible:ring-[#FACC15] ${
                  supplier.logo
                    ? 'border-stone-900/12 bg-white/95 hover:bg-white dark:border-white/15 dark:bg-white/95 dark:hover:bg-white'
                    : 'border-stone-900/10 bg-white/80 hover:bg-white dark:border-white/12 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]'
                }`}
              >
                <SupplierLogoMark supplier={supplier} size="md" lang={lang} />
              </motion.button>
            );
          })}
        </div>
      )}

      <SupplierDetailModal
        lang={lang}
        supplier={selectedSupplier}
        onClose={handleCloseModal}
        onRequestPrice={handleRequestSupplierPrice}
        restoreFocusTo={triggerElRef.current}
      />
    </section>
  );
}

export function FeaturedSuppliersStrip({lang, onRequestPrice}: FeaturedSuppliersStripProps) {
  const {publicData} = useAppContext();
  const [selectedSupplier, setSelectedSupplier] = useState<DirectoryEntry | null>(null);
  const triggerElRef = useRef<HTMLElement | null>(null);

  const suppliers = useMemo<DirectoryEntry[]>(
    () => [
      ...publicData.suppliers.filter((s) => Boolean(s.featured)),
      ...publicData.partners.map(partnerToDirectoryEntry),
    ],
    [publicData.suppliers, publicData.partners],
  );

  if (suppliers.length === 0) {
    return null;
  }

  const handleRequestSupplierPrice = (tradeLabel: string) => {
    triggerElRef.current = null;
    setSelectedSupplier(null);
    onRequestPrice(tradeLabel);
  };

  return (
    <section
      aria-label={lang === 'en' ? 'Our linked companies' : 'አጋር ድርጅቶቻችን'}
      className="w-full border-t border-stone-900/10 bg-white/55 px-4 py-10 backdrop-blur-md sm:px-8 lg:px-12 xl:px-16 2xl:px-20 dark:border-white/10 dark:bg-white/[0.02]"
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-display text-base font-semibold tracking-tight text-[#141413] dark:text-stone-100">
            {lang === 'en' ? 'Our Linked Companies' : 'አጋር ድርጅቶቻችን'}
          </p>
          {publicData.pageVisibility.partners && (
            <Link
              to="/partners"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#0284C7]/45 bg-white/80 px-3.5 py-2 text-xs font-semibold text-[#0369A1] shadow-sm transition-colors hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:ring-offset-4 sm:min-h-[36px] sm:py-1.5 dark:border-[#38BDF8]/40 dark:bg-white/[0.05] dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
            >
              <span>{lang === 'en' ? 'View all' : 'ሁሉንም ይመልከቱ'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-7 lg:gap-9">
          {suppliers.map((supplier) => {
            const name = lang === 'en' ? supplier.name.en : supplier.name.am || supplier.name.en;
            const hasLogo = Boolean(supplier.logo);

            return (
              <button
                key={supplier.id}
                type="button"
                onClick={(e) => {
                  triggerElRef.current = e.currentTarget;
                  setSelectedSupplier(supplier);
                }}
                title={name}
                aria-label={`${name} — ${lang === 'en' ? 'Open company description' : 'የድርጅቱን መግለጫ ክፈት'}`}
                className={`group inline-flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 p-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0284C7] hover:shadow-[0_10px_24px_rgba(2,132,199,0.20)] sm:h-24 sm:w-24 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CA8A04] focus-visible:ring-offset-2 dark:hover:border-[#FACC15] dark:hover:shadow-[0_10px_24px_rgba(250,204,21,0.18)] dark:focus-visible:ring-[#FACC15] dark:focus-visible:ring-offset-[#141413] ${
                  hasLogo
                    ? 'border-stone-900/15 bg-white/95 hover:bg-white dark:border-white/20 dark:bg-white/95 dark:hover:bg-white'
                    : 'border-stone-900/15 bg-white/90 hover:bg-white dark:border-white/20 dark:bg-white/[0.06] dark:hover:bg-white/[0.12]'
                }`}
              >
                <SupplierLogoMark supplier={supplier} size="circle" lang={lang} />
              </button>
            );
          })}
        </div>
      </div>

      <SupplierDetailModal
        lang={lang}
        supplier={selectedSupplier}
        onClose={() => setSelectedSupplier(null)}
        onRequestPrice={handleRequestSupplierPrice}
        restoreFocusTo={triggerElRef.current}
      />
    </section>
  );
}
