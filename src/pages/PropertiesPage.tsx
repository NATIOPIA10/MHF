import {useEffect, useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {
  Award,
  Bath,
  BedDouble,
  Building2,
  Clock,
  Info,
  MapPin,
  Maximize2,
  Phone,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {useAppContext} from '../context/AppContext';
import {
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
  type PropertyStatus,
  type PropertyType,
} from '../data/propertiesData';
import {AdaptivePhoto} from '../components/AdaptivePhoto';
import {daysAgo, formatPrice, updatePageMeta} from '../utils/formatters';

type TypeFilter = 'all' | PropertyType;
type StatusFilter = 'all' | PropertyStatus;
type BedsFilter = 'any' | '1' | '2' | '3' | '4+';
type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'area-desc';

const TYPE_KEYS: TypeFilter[] = [
  'all',
  'villa',
  'apartment',
  'condominium',
  'townhouse',
  'land',
  'commercial',
];

const STATUS_KEYS: StatusFilter[] = ['available', 'reserved', 'sold', 'all'];
const BEDS_KEYS: BedsFilter[] = ['any', '1', '2', '3', '4+'];

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function isValidType(val: string | null): val is TypeFilter {
  return val !== null && TYPE_KEYS.includes(val as TypeFilter);
}

function isValidStatus(val: string | null): val is StatusFilter {
  return val !== null && STATUS_KEYS.includes(val as StatusFilter);
}

function isValidBeds(val: string | null): val is BedsFilter {
  return val !== null && BEDS_KEYS.includes(val as BedsFilter);
}

function isValidSort(val: string | null): val is SortOption {
  return val === 'newest' || val === 'price-asc' || val === 'price-desc' || val === 'area-desc';
}

function sanitizeDigits(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}

function formatThousandsInput(digits: string): string {
  if (!digits) return '';
  const num = Number(digits);
  if (!Number.isFinite(num)) return '';
  return new Intl.NumberFormat('en-US', {maximumFractionDigits: 0}).format(num);
}

export function PropertiesPage() {
  const {lang, publicData, isLoadingPublicData} = useAppContext();
  const prefersReducedMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();

  const properties = publicData.properties;

  const uniqueAreas = useMemo(
    () =>
      Array.from(new Set(properties.map((p) => p.location.area).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [properties],
  );

  const initialQuery = searchParams.get('q') ?? '';
  const initialTypeParam = searchParams.get('type');
  const initialType: TypeFilter = isValidType(initialTypeParam) ? initialTypeParam : 'all';
  const initialStatusParam = searchParams.get('status');
  const initialStatus: StatusFilter = isValidStatus(initialStatusParam)
    ? initialStatusParam
    : 'available';
  const initialMinDigits = sanitizeDigits(searchParams.get('min') ?? '');
  const initialMaxDigits = sanitizeDigits(searchParams.get('max') ?? '');
  const initialBedsParam = searchParams.get('beds');
  const initialBeds: BedsFilter = isValidBeds(initialBedsParam) ? initialBedsParam : 'any';
  const initialAreaParam = searchParams.get('area')?.trim();
  const initialArea = initialAreaParam || 'all';
  const initialMhfOnly = searchParams.get('mhf') === '1';
  const initialSortParam = searchParams.get('sort');
  const initialSort: SortOption = isValidSort(initialSortParam) ? initialSortParam : 'newest';

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>(initialType);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);
  const [minPriceDigits, setMinPriceDigits] = useState(initialMinDigits);
  const [maxPriceDigits, setMaxPriceDigits] = useState(initialMaxDigits);
  const [bedsFilter, setBedsFilter] = useState<BedsFilter>(initialBeds);
  const [areaFilter, setAreaFilter] = useState(initialArea);
  const [mhfOnly, setMhfOnly] = useState(initialMhfOnly);
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    updatePageMeta(
      lang === 'en'
        ? 'Houses for Sale in Addis Ababa — Modern Home Finishing'
        : 'ቤቶች ለሽያጭ በአዲስ አበባ — ሞደርን ሆም ፊኒሺንግ',
      lang === 'en'
        ? 'Browse villas, apartments, condominiums, townhouses, land plots, and commercial properties marketed and finished by Modern Home Finishing in Addis Ababa.'
        : 'በሞደርን ሆም ፊኒሺንግ የሚሸጡ እና የተጠናቀቁ ዘመናዊ ቪላዎች፣ አፓርትመንቶች፣ ኮንዶሚኒየሞች፣ ታውንሀውሶች እና የንግድ ቦታዎችን ይመልከቱ።',
    );
  }, [lang]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsLoading(false);
    }, 300);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const nextParams = new URLSearchParams();
    const trimmed = debouncedSearch.trim();
    if (trimmed) nextParams.set('q', trimmed);
    if (typeFilter !== 'all') nextParams.set('type', typeFilter);
    if (statusFilter !== 'available') nextParams.set('status', statusFilter);
    if (minPriceDigits) nextParams.set('min', minPriceDigits);
    if (maxPriceDigits) nextParams.set('max', maxPriceDigits);
    if (bedsFilter !== 'any') nextParams.set('beds', bedsFilter);
    if (areaFilter !== 'all') nextParams.set('area', areaFilter);
    if (mhfOnly) nextParams.set('mhf', '1');
    if (sortBy !== 'newest') nextParams.set('sort', sortBy);

    setSearchParams(nextParams, {replace: true});
  }, [
    debouncedSearch,
    typeFilter,
    statusFilter,
    minPriceDigits,
    maxPriceDigits,
    bedsFilter,
    areaFilter,
    mhfOnly,
    sortBy,
    setSearchParams,
  ]);

  const filteredProperties = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    const minPrice = minPriceDigits ? Number(minPriceDigits) : null;
    const maxPrice = maxPriceDigits ? Number(maxPriceDigits) : null;

    const matching = properties.filter((property) => {
      if (typeFilter !== 'all' && property.type !== typeFilter) return false;
      if (statusFilter !== 'all' && property.status !== statusFilter) return false;
      if (areaFilter !== 'all' && property.location.area !== areaFilter) return false;
      if (mhfOnly && !property.finishedByMHF) return false;

      if (minPrice !== null && property.priceETB < minPrice) return false;
      if (maxPrice !== null && property.priceETB > maxPrice) return false;

      if (bedsFilter === '1' && property.bedrooms !== 1) return false;
      if (bedsFilter === '2' && property.bedrooms !== 2) return false;
      if (bedsFilter === '3' && property.bedrooms !== 3) return false;
      if (bedsFilter === '4+' && property.bedrooms < 4) return false;

      if (query) {
        const haystack = [
          property.title.en,
          property.title.am,
          property.location.area,
          property.address.en,
          property.address.am,
          ...property.features.en,
          ...property.features.am,
        ]
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    return [...matching].sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return new Date(b.listedAt).getTime() - new Date(a.listedAt).getTime();
        case 'price-asc':
          return a.priceETB - b.priceETB;
        case 'price-desc':
          return b.priceETB - a.priceETB;
        case 'area-desc': {
          const bSqm = b.areaSqm > 0 ? b.areaSqm : (b.plotSqm ?? 0);
          const aSqm = a.areaSqm > 0 ? a.areaSqm : (a.plotSqm ?? 0);
          return bSqm - aSqm;
        }
      }
    });
  }, [
    areaFilter,
    bedsFilter,
    debouncedSearch,
    maxPriceDigits,
    mhfOnly,
    minPriceDigits,
    properties,
    sortBy,
    statusFilter,
    typeFilter,
  ]);

  const loading = isLoading || isLoadingPublicData;

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setTypeFilter('all');
    setStatusFilter('available');
    setMinPriceDigits('');
    setMaxPriceDigits('');
    setBedsFilter('any');
    setAreaFilter('all');
    setMhfOnly(false);
    setSortBy('newest');
  };

  const hasActiveFilters =
    Boolean(debouncedSearch.trim()) ||
    typeFilter !== 'all' ||
    statusFilter !== 'available' ||
    Boolean(minPriceDigits) ||
    Boolean(maxPriceDigits) ||
    bedsFilter !== 'any' ||
    areaFilter !== 'all' ||
    mhfOnly ||
    sortBy !== 'newest';

  return (
    <main className="min-h-[calc(100dvh-10rem)] w-full bg-[#FAF9F6]/18 px-4 py-8 transition-colors duration-300 sm:px-8 sm:py-16 lg:px-12 xl:px-16 2xl:px-20 dark:bg-[#0B0B0A]/70">
      {/* Header */}
      <section className="border-b border-stone-900/10 pb-7 sm:pb-10 dark:border-white/10">
        <div className="max-w-3xl rounded-2xl border border-white/60 bg-[#FAF9F6]/72 p-5 shadow-sm backdrop-blur-md sm:p-7 dark:max-w-none dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:shadow-none dark:backdrop-blur-none">
          <p className="text-xs font-semibold tracking-widest text-[#A16207] dark:text-[#FACC15]">
            {lang === 'en' ? 'ADDIS ABABA PROPERTY LISTINGS' : 'በአዲስ አበባ የሚሸጡ ንብረቶች'}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#141413] sm:text-5xl [text-wrap:balance] dark:text-white">
            {lang === 'en' ? 'Houses for Sale' : 'ቤቶች ለሽያጭ'}
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm font-medium text-stone-700 sm:mt-3 sm:text-lg dark:text-stone-200">
            {lang === 'en'
              ? 'Curated villas, apartments, condominiums, plots, and commercial spaces across Addis Ababa — including turnkey residences finished by MHF.'
              : 'በአዲስ አበባ የተመረጡ ቪላዎች፣ አፓርትመንቶች፣ ኮንዶሚኒየሞች፣ ቦታዎች እና የንግድ ህንጻዎች — በMHF የተጠናቀቁ ዘመናዊ ቤቶችን ጨምሮ።'}
          </p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#0284C7]/40 bg-gradient-to-r from-[#E0F2FE]/85 to-[#0EA5E9]/14 px-3.5 py-2 text-xs font-semibold text-[#0369A1] shadow-sm sm:px-4 sm:py-2.5 dark:border-[#38BDF8]/35 dark:from-[#38BDF8]/15 dark:to-[#38BDF8]/05 dark:text-[#7DD3FC]">
            <Info className="h-4 w-4 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" aria-hidden="true" />
            <span>
              {lang === 'en'
                ? 'Prices are indicative; contact us to confirm and arrange a viewing'
                : 'ዋጋዎቹ አመላካች ናቸው፤ ለማረጋገጥ እና ቤቱን ለመጎብኘት ያግኙን'}
            </span>
          </p>
        </div>
      </section>

      {/* Filter & Sort Controls */}
      <section
        aria-label={lang === 'en' ? 'Filter properties for sale' : 'የሚሸጡ ቤቶችን ያጣሩ'}
        className="mt-8 space-y-5"
      >
        {/* Row 1: Search, Area, Bedrooms, Sort */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="property-search" className="sr-only">
              {lang === 'en'
                ? 'Search by title, area, or features'
                : 'በርዕስ፣ በሰፈር ወይም በመገለጫዎች ይፈልጉ'}
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400"
              />
              <input
                id="property-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'Search title, area (e.g. Lebu, Bole, CMC), or feature...'
                    : 'ርዕስ፣ አካባቢ (ለምሳሌ ለቡ፣ ቦሌ፣ ሲኤምሲ) ወይም ዝርዝር ይፈልጉ...'
                }
                className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/80 py-2.5 pr-4 pl-10 text-base text-[#141413] backdrop-blur-md outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15]"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="property-area-filter" className="sr-only">
              {lang === 'en' ? 'Area' : 'አካባቢ'}
            </label>
            <select
              id="property-area-filter"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/75 px-3 py-2.5 text-base text-[#141413] outline-none transition-colors focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-[#171715] dark:text-white dark:focus:border-[#FACC15]"
            >
              <option value="all">{lang === 'en' ? 'All areas' : 'ሁሉም አካባቢዎች'}</option>
              {uniqueAreas.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="property-beds-filter" className="sr-only">
              {lang === 'en' ? 'Bedrooms' : 'መኝታ ክፍሎች'}
            </label>
            <select
              id="property-beds-filter"
              value={bedsFilter}
              onChange={(e) => setBedsFilter(e.target.value as BedsFilter)}
              className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/75 px-3 py-2.5 text-base text-[#141413] outline-none transition-colors focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-[#171715] dark:text-white dark:focus:border-[#FACC15]"
            >
              <option value="any">{lang === 'en' ? 'Beds: Any' : 'መኝታ፡ ሁሉም'}</option>
              <option value="1">{lang === 'en' ? '1 Bedroom' : '1 መኝታ'}</option>
              <option value="2">{lang === 'en' ? '2 Bedrooms' : '2 መኝታ'}</option>
              <option value="3">{lang === 'en' ? '3 Bedrooms' : '3 መኝታ'}</option>
              <option value="4+">{lang === 'en' ? '4+ Bedrooms' : '4+ መኝታ'}</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="property-sort" className="sr-only">
              {lang === 'en' ? 'Sort properties' : 'ቅደም ተከተል'}
            </label>
            <select
              id="property-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/75 px-3 py-2.5 text-base text-[#141413] outline-none transition-colors focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-[#171715] dark:text-white dark:focus:border-[#FACC15]"
            >
              <option value="newest">{lang === 'en' ? 'Sort: Newest' : 'ቅደም ተከተል፡ አዲስ'}</option>
              <option value="price-asc">
                {lang === 'en' ? 'Price: Low to high' : 'ዋጋ፡ ከዝቅተኛ ወደ ከፍተኛ'}
              </option>
              <option value="price-desc">
                {lang === 'en' ? 'Price: High to low' : 'ዋጋ፡ ከከፍተኛ ወደ ዝቅተኛ'}
              </option>
              <option value="area-desc">{lang === 'en' ? 'Largest area' : 'ትልቅ ስፋት'}</option>
            </select>
          </div>
        </div>

        {/* Row 2: Price Range, Status, Finished by MHF Toggle */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:col-span-5">
            <div>
              <label htmlFor="property-min-price" className="sr-only">
                {lang === 'en' ? 'Min price in ETB' : 'ዝቅተኛ ዋጋ በብር'}
              </label>
              <input
                id="property-min-price"
                type="text"
                inputMode="numeric"
                value={formatThousandsInput(minPriceDigits)}
                onChange={(e) => setMinPriceDigits(sanitizeDigits(e.target.value))}
                placeholder={lang === 'en' ? 'Min ETB' : 'ዝቅተኛ (ብር)'}
                className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/75 px-3 py-2.5 text-base text-[#141413] tabular-nums outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:px-3.5 sm:text-sm dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15]"
              />
            </div>
            <div>
              <label htmlFor="property-max-price" className="sr-only">
                {lang === 'en' ? 'Max price in ETB' : 'ከፍተኛ ዋጋ በብር'}
              </label>
              <input
                id="property-max-price"
                type="text"
                inputMode="numeric"
                value={formatThousandsInput(maxPriceDigits)}
                onChange={(e) => setMaxPriceDigits(sanitizeDigits(e.target.value))}
                placeholder={lang === 'en' ? 'Max ETB' : 'ከፍተኛ (ብር)'}
                className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/75 px-3 py-2.5 text-base text-[#141413] tabular-nums outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:px-3.5 sm:text-sm dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15]"
              />
            </div>
          </div>

          <div
            role="group"
            aria-label={lang === 'en' ? 'Filter by listing status' : 'በሽያጭ ሁኔታ ይለዩ'}
            className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap lg:col-span-4"
          >
            {STATUS_KEYS.map((key) => {
              const isSelected = statusFilter === key;
              const label =
                key === 'all'
                  ? lang === 'en'
                    ? 'All'
                    : 'ሁሉም'
                  : lang === 'en'
                    ? PROPERTY_STATUS_LABELS[key].en
                    : PROPERTY_STATUS_LABELS[key].am;

              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setStatusFilter(key)}
                  className={`min-h-[44px] flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] ${
                    isSelected
                      ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                      : 'border-stone-900/15 bg-white/75 text-[#141413] hover:border-[#0284C7]/65 hover:bg-[#E0F2FE]/60 hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/35 dark:hover:bg-white/[0.08] dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-3">
            <button
              type="button"
              role="switch"
              aria-checked={mhfOnly}
              onClick={() => setMhfOnly((prev) => !prev)}
              className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] ${
                mhfOnly
                  ? 'border-[#CA8A04] bg-[#CA8A04] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                  : 'border-stone-900/15 bg-white/75 text-[#141413] hover:border-[#0284C7]/65 hover:bg-[#E0F2FE]/60 hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/35 dark:hover:bg-white/[0.08] dark:hover:text-white'
              }`}
            >
              <Award className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">
                {lang === 'en' ? 'Finished by MHF' : 'በMHF የተጠናቀቁ'}
              </span>
            </button>
          </div>
        </div>

        {/* Row 3: Property Type Chips */}
        <div
          role="tablist"
          aria-label={lang === 'en' ? 'Filter by property type' : 'በንብረት አይነት ይለዩ'}
          className="-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0"
        >
          {TYPE_KEYS.map((key) => {
            const isSelected = typeFilter === key;
            const label =
              key === 'all'
                ? lang === 'en'
                  ? 'All Types'
                  : 'ሁሉም አይነቶች'
                : lang === 'en'
                  ? PROPERTY_TYPE_LABELS[key].en
                  : PROPERTY_TYPE_LABELS[key].am;

            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setTypeFilter(key)}
                className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full border px-4 py-2 text-xs font-medium whitespace-nowrap transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:min-h-[40px] ${
                  isSelected
                    ? 'border-[#141413] bg-[#141413] text-white shadow-sm dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                    : 'border-stone-900/15 bg-white/70 text-[#141413] hover:border-[#0284C7]/70 hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/40 dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Result Count */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-900/10 pb-3.5 text-xs font-medium text-stone-600 sm:pb-4 dark:border-white/10 dark:text-stone-400">
          <p aria-live="polite" className="tabular-nums">
            {loading
              ? lang === 'en'
                ? 'Loading properties...'
                : 'ቤቶችን በመጫን ላይ...'
              : lang === 'en'
                ? `Showing ${filteredProperties.length} ${filteredProperties.length === 1 ? 'property' : 'properties'}`
                : `${filteredProperties.length} ንብረቶች ተገኝተዋል`}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="-mr-2 inline-flex min-h-[40px] items-center px-2 text-xs font-semibold text-[#0284C7] underline-offset-4 hover:underline cursor-pointer dark:text-[#38BDF8]"
            >
              {lang === 'en' ? 'Clear filters' : 'ማጣሪያዎችን አጽዳ'}
            </button>
          )}
        </div>
      </section>

      {/* Skeleton / Empty / Property Grid */}
      {loading ? (
        <div
          aria-busy="true"
          aria-label={lang === 'en' ? 'Loading property listings' : 'የንብረት ዝርዝር በመጫን ላይ'}
          className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          {Array.from({length: 6}).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-stone-900/10 bg-white/60 dark:border-white/10 dark:bg-white/[0.04]"
            >
              <div className="aspect-[16/10] animate-pulse bg-stone-200 dark:bg-stone-800" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-1/2 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                <div className="h-6 w-4/5 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                <div className="h-8 w-full animate-pulse rounded bg-stone-200 pt-3 dark:bg-stone-800" />
              </div>
            </div>
          ))}
        </div>
      ) : properties.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-stone-900/10 bg-white/60 px-6 py-16 text-center backdrop-blur-md dark:border-white/10 dark:bg-white/[0.03]">
          <Building2 className="h-9 w-9 text-[#CA8A04] dark:text-[#FACC15]" />
          <h2 className="mt-3 font-display text-xl font-semibold text-[#141413] dark:text-white">
            {lang === 'en'
              ? 'No properties currently listed'
              : 'በአሁኑ ጊዜ የተዘረዘሩ ቤቶች የሉም'}
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-stone-600 dark:text-stone-300">
            {lang === 'en'
              ? 'New houses, apartments, and villas for sale will appear here as soon as they are published. Looking to buy or finish a property in Addis Ababa? Reach our team directly.'
              : 'አዳዲስ የሚሸጡ ቤቶች፣ አፓርትመንቶች እና ቪላዎች ሲለቀቁ እዚህ ይታያሉ። በአዲስ አበባ ቤት መግዛት ወይም ማጠናቀቅ ከፈለጉ በቀጥታ ያግኙን።'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {publicData.brand.phoneDisplay && (
              <a
                href={publicData.brand.phoneRaw ? `tel:${publicData.brand.phoneRaw}` : '#contact'}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#141413] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0284C7] hover:text-white dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span className="tabular-nums">
                  {lang === 'en'
                    ? `Call ${publicData.brand.phoneDisplay}`
                    : `ይደውሉ ${publicData.brand.phoneDisplay}`}
                </span>
              </a>
            )}
            <Link
              to="/#contact"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-stone-900/20 bg-white px-5 py-2.5 text-xs font-semibold text-[#141413] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-white/20 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#FACC15] dark:hover:bg-white/10 dark:hover:text-white"
            >
              {lang === 'en' ? 'Request Consultation' : 'ምክክር ይጠይቁ'}
            </Link>
          </div>
        </div>
      ) : filteredProperties.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-stone-900/10 bg-white/60 px-6 py-16 text-center backdrop-blur-md dark:border-white/10 dark:bg-white/[0.03]">
          <SlidersHorizontal className="h-9 w-9 text-[#CA8A04] dark:text-[#FACC15]" />
          <h2 className="mt-3 font-display text-xl font-semibold text-[#141413] dark:text-white">
            {lang === 'en'
              ? 'No properties match your filters'
              : 'ከፍለጋዎ ጋር የሚዛመድ ቤት አልተገኘም'}
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-stone-500 dark:text-stone-400">
            {lang === 'en'
              ? 'Try widening your price range, switching property status to All, or clearing active filters.'
              : 'የዋጋ ገደቡን ያስፉ፣ ሁኔታውን ወደ ሁሉም ይቀይሩ ወይም ማጣሪያዎችን ያጽዱ።'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[#141413] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0284C7] hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
            >
              {lang === 'en' ? 'Clear filters' : 'ማጣሪያዎችን አጽዳ'}
            </button>
            {statusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-stone-900/20 bg-white px-5 py-2.5 text-xs font-semibold text-[#141413] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] cursor-pointer dark:border-white/20 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#FACC15] dark:hover:bg-white/10 dark:hover:text-white"
              >
                {lang === 'en' ? 'Show all statuses' : 'ሁሉንም ሁኔታዎች አሳይ'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredProperties.map((property, index) => {
            const title = lang === 'en' ? property.title.en : property.title.am;
            const typeLabel =
              lang === 'en'
                ? PROPERTY_TYPE_LABELS[property.type].en
                : PROPERTY_TYPE_LABELS[property.type].am;
            const statusLabel =
              lang === 'en'
                ? PROPERTY_STATUS_LABELS[property.status].en
                : PROPERTY_STATUS_LABELS[property.status].am;
            const isMutedStatus = property.status === 'reserved' || property.status === 'sold';

            return (
              <motion.div
                key={property.id}
                initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
                whileInView={prefersReducedMotion ? undefined : {opacity: 1, y: 0}}
                viewport={{once: true, amount: 0.1}}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.35,
                  delay: prefersReducedMotion ? 0 : Math.min(index * 0.04, 0.2),
                  ease: EASE_SMOOTH,
                }}
              >
                <Link
                  to={`/properties/${property.id}`}
                  aria-label={`${title} — ${formatPrice(property.priceETB, lang)}`}
                  className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-stone-900/10 bg-white/80 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0284C7]/75 hover:bg-white hover:shadow-[0_16px_38px_rgba(2,132,199,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-[#FACC15]/60 dark:hover:bg-white/[0.08] dark:hover:shadow-[0_16px_38px_rgba(250,204,21,0.12)] ${
                    isMutedStatus ? 'opacity-80' : ''
                  }`}
                >
                  {/* Image Header */}
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#141413]">
                    {property.images[0] ? (
                      <AdaptivePhoto
                        src={property.images[0]}
                        alt={title}
                        loading="lazy"
                        className="h-full w-full"
                        imgClassName={`transition-transform duration-500 group-hover:scale-[1.03] ${
                          property.status === 'sold'
                            ? 'grayscale-[55%] brightness-75'
                            : property.status === 'reserved'
                              ? 'saturate-75 brightness-90'
                              : ''
                        }`}
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-stone-200 to-stone-300 text-stone-500 dark:from-stone-800 dark:to-stone-900 dark:text-stone-400">
                        <Building2 className="h-8 w-8 text-[#CA8A04]/70 dark:text-[#FACC15]/70" />
                        <span className="text-[11px] font-medium">
                          {lang === 'en' ? 'No photo uploaded' : 'ፎቶ አልተጫነም'}
                        </span>
                      </div>
                    )}

                    {/* Diagonal Corner Ribbon for Reserved / Sold */}
                    {isMutedStatus && (
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-5 -left-10 z-20 w-40 -rotate-45 py-1 text-center text-[11px] font-bold tracking-wider uppercase shadow-md ${
                          property.status === 'sold'
                            ? 'bg-stone-900/95 text-white dark:bg-stone-950 dark:text-stone-100'
                            : 'bg-amber-600/95 text-white'
                        }`}
                      >
                        {statusLabel}
                      </div>
                    )}

                    {/* Top Right Badges: Type + MHF */}
                    <div className="absolute top-2.5 right-2.5 z-10 flex max-w-[calc(100%-1.25rem)] flex-wrap items-center justify-end gap-1.5 sm:top-3 sm:right-3 sm:max-w-none">
                      <span className="inline-flex items-center gap-1 rounded-md bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                        <Building2 className="h-3 w-3 text-[#FACC15]" aria-hidden="true" />
                        <span>{typeLabel}</span>
                      </span>
                      <span
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md ${
                          property.status === 'available'
                            ? 'bg-emerald-600/90 text-white'
                            : property.status === 'reserved'
                              ? 'bg-amber-600/90 text-white'
                              : 'bg-stone-800/90 text-stone-200'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    {/* Finished by MHF bottom-left overlay badge */}
                    {property.finishedByMHF && (
                      <span className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1 rounded-md bg-[#CA8A04] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm dark:bg-[#FACC15] dark:text-[#141413]">
                        <Award className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          {lang === 'en' ? 'Finished by MHF' : 'በMHF የተጠናቀቀ'}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-display text-lg font-bold tracking-tight text-[#141413] tabular-nums dark:text-white">
                          {formatPrice(property.priceETB, lang)}
                        </p>
                        {property.priceNegotiable && (
                          <span className="rounded-md border border-[#0284C7]/25 bg-[#E0F2FE]/80 px-2 py-0.5 text-[10px] font-bold text-[#0369A1] dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/15 dark:text-[#7DD3FC]">
                            {lang === 'en' ? 'Negotiable' : 'ድርድር አለው'}
                          </span>
                        )}
                      </div>

                      <h2 className="mt-2 font-display text-base font-semibold leading-snug text-[#141413] transition-colors group-hover:text-[#0284C7] dark:text-white dark:group-hover:text-[#FACC15]">
                        {title}
                      </h2>

                      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-300">
                        <MapPin
                          className="h-3.5 w-3.5 shrink-0 text-[#CA8A04] dark:text-[#FACC15]"
                          aria-hidden="true"
                        />
                        <span>
                          {property.location.area}, {property.location.city}
                        </span>
                      </p>
                    </div>

                    <div className="mt-5 border-t border-stone-900/10 pt-3.5 dark:border-white/10">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-stone-700 tabular-nums sm:gap-4 dark:text-stone-300">
                        <span className="inline-flex items-center gap-1.5">
                          <BedDouble
                            className="h-3.5 w-3.5 text-[#CA8A04] dark:text-[#FACC15]"
                            aria-hidden="true"
                          />
                          <span>
                            {property.bedrooms > 0
                              ? lang === 'en'
                                ? `${property.bedrooms} Beds`
                                : `${property.bedrooms} መኝታ`
                              : lang === 'en'
                                ? '—'
                                : '—'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Bath
                            className="h-3.5 w-3.5 text-[#CA8A04] dark:text-[#FACC15]"
                            aria-hidden="true"
                          />
                          <span>
                            {property.bathrooms > 0
                              ? lang === 'en'
                                ? `${property.bathrooms} Baths`
                                : `${property.bathrooms} መታጠቢያ`
                              : lang === 'en'
                                ? '—'
                                : '—'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-stone-700 dark:text-stone-300">
                          <Maximize2
                            className="h-3.5 w-3.5 text-[#0284C7] dark:text-[#38BDF8]"
                            aria-hidden="true"
                          />
                          <span>
                            {(() => {
                              const displaySqm =
                                property.areaSqm > 0 ? property.areaSqm : (property.plotSqm ?? 0);
                              return displaySqm > 0 ? `${displaySqm} m²` : '—';
                            })()}
                          </span>
                        </span>
                      </div>

                      <p className="mt-2.5 flex items-center gap-1 text-[11px] text-stone-500 tabular-nums dark:text-stone-400">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {lang === 'en'
                            ? `Listed ${daysAgo(property.listedAt, 'en')}`
                            : `የወጣው ${daysAgo(property.listedAt, 'am')}`}
                        </span>
                      </p>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </main>
  );
}
