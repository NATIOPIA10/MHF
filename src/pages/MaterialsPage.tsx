import {Fragment, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {useNavigate, useSearchParams} from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Droplets,
  Grid2x2,
  Info,
  Layers,
  PackageCheck,
  Paintbrush,
  Search,
  Sparkles,
  Trees,
  Wrench,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {MaterialsAdCard} from '../components/ads';
import {useAppContext} from '../context/AppContext';
import type {SupplierCategory} from '../data/finishingData';
import type {
  Material,
  MaterialCategory,
  MaterialIconName,
  SupplierPrice,
} from '../data/materialsData';
import {daysAgo, formatPrice, isStale, updatePageMeta} from '../utils/formatters';

type SortOption = 'price-asc' | 'price-desc' | 'name-asc' | 'recent';
type CategoryFilter = 'all' | SupplierCategory;

interface EnrichedPriceRow extends SupplierPrice {
  supplierNameEn: string;
  supplierNameAm: string;
  stale: boolean;
}

interface EnrichedMaterial {
  material: Material;
  rows: EnrichedPriceRow[];
  matchingRows: EnrichedPriceRow[];
  lowestInStockRow: EnrichedPriceRow | null;
  lowestAnyRow: EnrichedPriceRow | null;
  latestUpdatedAt: string;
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

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function CategoryIcon({name, className}: {name: MaterialIconName; className?: string}) {
  switch (name) {
    case 'Layers':
      return <Layers className={className} aria-hidden="true" />;
    case 'Grid2x2':
      return <Grid2x2 className={className} aria-hidden="true" />;
    case 'Paintbrush':
      return <Paintbrush className={className} aria-hidden="true" />;
    case 'Sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'Zap':
      return <Zap className={className} aria-hidden="true" />;
    case 'Droplets':
      return <Droplets className={className} aria-hidden="true" />;
    case 'Trees':
      return <Trees className={className} aria-hidden="true" />;
    case 'Wrench':
      return <Wrench className={className} aria-hidden="true" />;
    default:
      return <Layers className={className} aria-hidden="true" />;
  }
}

function MaterialCardVisual({
  image,
  initials,
  alt,
  categoryIcon,
  categoryName,
}: {
  image?: string;
  initials: string;
  alt: string;
  categoryIcon: MaterialIconName;
  categoryName: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [image]);

  if (image && !failed) {
    return (
      <div className="relative mb-3.5 h-40 w-full overflow-hidden rounded-xl border border-stone-900/10 bg-stone-100 dark:border-white/10 dark:bg-stone-900">
        <img
          src={image}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-md border border-stone-900/10 bg-white/92 px-2.5 py-1 text-[11px] font-semibold text-[#A16207] shadow-sm backdrop-blur-sm dark:border-white/15 dark:bg-[#141413]/90 dark:text-[#FACC15]">
          <CategoryIcon name={categoryIcon} className="h-3 w-3" />
          <span>{categoryName}</span>
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-start justify-between gap-3">
      <span
        aria-hidden="true"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#CA8A04]/30 bg-[#CA8A04]/10 font-display text-sm font-bold tracking-wider text-[#A16207] dark:border-[#FACC15]/30 dark:bg-[#FACC15]/10 dark:text-[#FACC15]"
      >
        {initials}
      </span>

      <span className="inline-flex items-center gap-1 rounded-md bg-[#CA8A04]/12 px-2.5 py-1 text-[11px] font-semibold text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
        <CategoryIcon name={categoryIcon} className="h-3 w-3" />
        <span>{categoryName}</span>
      </span>
    </div>
  );
}

function MaterialDetailThumb({
  image,
  initials,
  alt,
}: {
  image?: string;
  initials: string;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [image]);

  if (image && !failed) {
    return (
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-stone-900/15 bg-stone-100 sm:h-24 sm:w-24 dark:border-white/15 dark:bg-stone-900">
        <img
          src={image}
          alt={alt}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#CA8A04]/35 bg-[#CA8A04]/12 font-display text-lg font-bold text-[#A16207] dark:border-[#FACC15]/35 dark:bg-[#FACC15]/15 dark:text-[#FACC15]"
    >
      {initials}
    </span>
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

function isValidCategory(
  val: string | null,
  categories: ReadonlyArray<MaterialCategory>,
): val is CategoryFilter {
  if (val === 'all') return true;
  return categories.some((cat) => cat.id === val);
}

function isValidSort(val: string | null): val is SortOption {
  return val === 'price-asc' || val === 'price-desc' || val === 'name-asc' || val === 'recent';
}

export function MaterialsPage() {
  const {lang, requestQuote, publicData, isLoadingPublicData} = useAppContext();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();

  const materialCategories = publicData.materialCategories;
  const materials = publicData.materials;
  const supplierPrices = publicData.prices;
  const suppliers = publicData.suppliers;

  const initialQuery = searchParams.get('q') ?? '';
  const initialCatParam = searchParams.get('cat');
  const initialCat: CategoryFilter = isValidCategory(initialCatParam, materialCategories)
    ? initialCatParam
    : 'all';
  const initialSortParam = searchParams.get('sort');
  const initialSort: SortOption = isValidSort(initialSortParam) ? initialSortParam : 'price-asc';
  const initialInStockOnly = searchParams.get('stock') === '1';
  const initialSupplier = searchParams.get('sup') ?? 'all';

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>(initialCat);
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);
  const [inStockOnly, setInStockOnly] = useState(initialInStockOnly);
  const [supplierFilter, setSupplierFilter] = useState(initialSupplier);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  // Set page title, description, and canonical URL in the active language
  useEffect(() => {
    updatePageMeta(
      lang === 'en'
        ? 'Building Materials & Supplier Prices — Modern Home Finishing'
        : 'የግንባታ ቁሳቁሶች እና የዋጋ ዝርዝር — ሞደርን ሆም ፊኒሺንግ',
      lang === 'en'
        ? 'Compare verified finishing material prices in ETB across Ethiopian suppliers — gypsum, ceramic tiles, paint, electrical, plumbing, and timber.'
        : 'የተረጋገጡ የግንባታ እና ፊኒሺንግ ቁሳቁሶችን የገበያ ዋጋ በብር ከአቅራቢዎች ጋር ያነጻጽሩ።',
    );
  }, [lang]);

  // Simulate ~300ms loading state on initial render
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsLoading(false);
    }, 300);
    return () => window.clearTimeout(timer);
  }, []);

  // Short debounce on search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Keep search, category, sort (and optional filters) synced in URL query string
  useEffect(() => {
    const nextParams = new URLSearchParams();
    const trimmed = debouncedSearch.trim();
    if (trimmed) nextParams.set('q', trimmed);
    if (activeCategory !== 'all') nextParams.set('cat', activeCategory);
    if (sortBy !== 'price-asc') nextParams.set('sort', sortBy);
    if (inStockOnly) nextParams.set('stock', '1');
    if (supplierFilter !== 'all') nextParams.set('sup', supplierFilter);

    setSearchParams(nextParams, {replace: true});
  }, [debouncedSearch, activeCategory, sortBy, inStockOnly, supplierFilter, setSearchParams]);

  const categoryMap = useMemo(
    () => Object.fromEntries(materialCategories.map((cat) => [cat.id, cat])),
    [materialCategories],
  );

  const supplierById = useMemo(
    () => Object.fromEntries(suppliers.map((sup) => [sup.id, sup])),
    [suppliers],
  );

  // Build enriched material records with supplier price comparisons
  const enrichedMaterials = useMemo<EnrichedMaterial[]>(() => {
    return materials.map((material) => {
      const rows: EnrichedPriceRow[] = supplierPrices
        .filter((p) => p.materialId === material.id)
        .map((priceRow) => {
          const supplier = supplierById[priceRow.supplierId];
          return {
            ...priceRow,
            supplierNameEn: supplier?.name.en ?? priceRow.supplierId,
            supplierNameAm: supplier?.name.am ?? priceRow.supplierId,
            stale: isStale(priceRow.updatedAt, 14),
          };
        })
        .sort((a, b) => {
          if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
          return a.priceETB - b.priceETB;
        });

      const matchingRows = rows.filter((row) => {
        if (inStockOnly && !row.inStock) return false;
        if (supplierFilter !== 'all' && row.supplierId !== supplierFilter) return false;
        return true;
      });

      const inStockRows = matchingRows.filter((r) => r.inStock);
      const lowestInStockRow =
        inStockRows.length > 0
          ? inStockRows.reduce((min, cur) => (cur.priceETB < min.priceETB ? cur : min), inStockRows[0])
          : null;

      const lowestAnyRow =
        matchingRows.length > 0
          ? matchingRows.reduce((min, cur) => (cur.priceETB < min.priceETB ? cur : min), matchingRows[0])
          : null;

      const latestUpdatedAt = rows.reduce((latest, cur) => {
        if (!latest) return cur.updatedAt;
        return new Date(cur.updatedAt).getTime() > new Date(latest).getTime()
          ? cur.updatedAt
          : latest;
      }, rows[0]?.updatedAt ?? '');

      return {
        material,
        rows,
        matchingRows,
        lowestInStockRow,
        lowestAnyRow,
        latestUpdatedAt,
      };
    });
  }, [inStockOnly, materials, supplierById, supplierFilter, supplierPrices]);

  const filteredMaterials = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();

    const filtered = enrichedMaterials.filter((item) => {
      if (activeCategory !== 'all' && item.material.categoryId !== activeCategory) {
        return false;
      }
      if (item.matchingRows.length === 0) {
        return false;
      }
      if (!query) return true;

      const haystack = [
        item.material.name.en,
        item.material.name.am,
        item.material.brand,
        item.material.spec.en,
        item.material.spec.am,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });

    const getComparablePrice = (item: EnrichedMaterial) =>
      item.lowestInStockRow?.priceETB ?? item.lowestAnyRow?.priceETB ?? Number.MAX_SAFE_INTEGER;

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'price-asc':
          return getComparablePrice(a) - getComparablePrice(b);
        case 'price-desc':
          return getComparablePrice(b) - getComparablePrice(a);
        case 'name-asc': {
          const nameA = lang === 'en' ? a.material.name.en : a.material.name.am;
          const nameB = lang === 'en' ? b.material.name.en : b.material.name.am;
          return nameA.localeCompare(nameB);
        }
        case 'recent':
          return (
            new Date(b.latestUpdatedAt).getTime() - new Date(a.latestUpdatedAt).getTime()
          );
      }
    });
  }, [activeCategory, debouncedSearch, enrichedMaterials, lang, sortBy]);

  const selectedEntry = useMemo(
    () => enrichedMaterials.find((item) => item.material.id === selectedMaterialId) ?? null,
    [enrichedMaterials, selectedMaterialId],
  );

  // Body scroll lock while detail panel is open
  useEffect(() => {
    if (!selectedEntry) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedEntry]);

  // Focus management, Escape close, and Tab trap inside detail panel
  useEffect(() => {
    if (!selectedEntry) {
      if (triggerRef.current) {
        triggerRef.current.focus();
        triggerRef.current = null;
      }
      return;
    }

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 25);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSelectedMaterialId(null);
        return;
      }

      if (event.key === 'Tab' && panelRef.current) {
        const focusable = getFocusableElements(panelRef.current);
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey) {
          if (document.activeElement === first || !panelRef.current.contains(document.activeElement)) {
            event.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !panelRef.current.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedEntry]);

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setActiveCategory('all');
    setSortBy('price-asc');
    setInStockOnly(false);
    setSupplierFilter('all');
  };

  const handleGetPrice = (material: Material, row: EnrichedPriceRow) => {
    const materialName = lang === 'en' ? material.name.en : material.name.am;
    const spec = lang === 'en' ? material.spec.en : material.spec.am;
    const supplierName = lang === 'en' ? row.supplierNameEn : row.supplierNameAm;
    const unit = lang === 'en' ? material.unit.en : material.unit.am;
    const formattedPrice = formatPrice(row.priceETB, lang);

    const prefillMessage =
      lang === 'en'
        ? `Requesting confirmed price for ${materialName} (${spec}) from ${supplierName} — listed at ${formattedPrice} / ${unit}.`
        : `የተረጋገጠ ዋጋ ጥያቄ፡ ${materialName} (${spec}) ከ ${supplierName} — የተዘረዘረ ዋጋ ${formattedPrice} / ${unit}።`;

    triggerRef.current = null;
    setSelectedMaterialId(null);
    requestQuote({
      service: CATEGORY_TO_TRADE[material.categoryId] ?? 'Full Turnkey Finishing',
      message: prefillMessage,
    });
    navigate('/#contact');
  };

  const loading = isLoading || isLoadingPublicData;

  const hasActiveFilters =
    Boolean(debouncedSearch.trim()) ||
    activeCategory !== 'all' ||
    inStockOnly ||
    supplierFilter !== 'all' ||
    sortBy !== 'price-asc';

  return (
    <main className="min-h-[calc(100dvh-10rem)] w-full bg-[#FAF9F6]/18 px-4 py-8 transition-colors duration-300 sm:px-8 sm:py-16 lg:px-12 xl:px-16 2xl:px-20 dark:bg-[#0B0B0A]/70">
      {/* Hero Header */}
      <section className="border-b border-stone-900/10 pb-7 sm:pb-10 dark:border-white/10">
        <div className="max-w-3xl rounded-2xl border border-white/60 bg-[#FAF9F6]/72 p-5 shadow-sm backdrop-blur-md sm:p-7 dark:max-w-none dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:shadow-none dark:backdrop-blur-none">
          <p className="text-xs font-semibold tracking-widest text-[#A16207] dark:text-[#FACC15]">
            {lang === 'en' ? 'SUPPLIER PRICE INDEX' : 'የአቅራቢዎች የዋጋ መረጃ'}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#141413] sm:text-5xl [text-wrap:balance] dark:text-white">
            {lang === 'en' ? 'Building Materials' : 'የግንባታ ቁሳቁሶች'}
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm font-medium text-stone-700 sm:mt-3 sm:text-lg dark:text-stone-200">
            {lang === 'en'
              ? 'Prices from our linked suppliers across Addis Ababa — compare current unit rates and availability.'
              : 'ከተባባሪ አቅራቢዎቻችን የቀረቡ ወቅታዊ ዋጋዎች — የቁሳቁስ ዋጋዎችን እና አቅርቦትን ያወዳድሩ።'}
          </p>
          <p className="mt-3 inline-flex items-start gap-2 rounded-xl border border-[#0284C7]/40 bg-gradient-to-r from-[#E0F2FE]/85 to-[#0EA5E9]/14 px-3.5 py-2 text-left text-xs font-semibold text-[#0369A1] shadow-sm sm:items-center sm:px-4 sm:py-2.5 dark:border-[#38BDF8]/35 dark:from-[#38BDF8]/15 dark:to-[#38BDF8]/05 dark:text-[#7DD3FC]">
            <Info className="h-4 w-4 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" aria-hidden="true" />
            <span>
              {lang === 'en'
                ? 'Prices are indicative and may change; request a confirmed price.'
                : 'ዋጋዎቹ አመላካች ሲሆኑ ሊለዋወጡ ይችላሉ፤ የተረጋገጠ ዋጋ ለማግኘት ጥያቄ ይላኩ።'}
            </span>
          </p>
        </div>
      </section>

      {/* Search, Sort & Filter Toolbar */}
      <section aria-label={lang === 'en' ? 'Filter building materials' : 'ቁሳቁሶችን ያጣሩ'} className="mt-8 space-y-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Search Input */}
          <div className="md:col-span-5">
            <label htmlFor="materials-search" className="sr-only">
              {lang === 'en' ? 'Search materials by name, brand, or spec' : 'በስም፣ በብራንድ ወይም በመለኪያ ይፈልጉ'}
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400"
              />
              <input
                id="materials-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'Search material, brand, or specification...'
                    : 'የቁሳቁስ ስም፣ ብራንድ ወይም መለኪያ ይፈልጉ...'
                }
                className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/80 py-2.5 pr-4 pl-10 text-base text-[#141413] backdrop-blur-md outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15]"
              />
            </div>
          </div>

          {/* Supplier Dropdown */}
          <div className="md:col-span-3">
            <label htmlFor="materials-supplier-filter" className="sr-only">
              {lang === 'en' ? 'Filter by supplier' : 'በአቅራቢ ይለዩ'}
            </label>
            <select
              id="materials-supplier-filter"
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/75 px-3.5 py-2.5 text-base text-[#141413] outline-none transition-colors focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-[#171715] dark:text-white dark:focus:border-[#FACC15]"
            >
              <option value="all">
                {lang === 'en' ? 'All linked suppliers' : 'ሁሉም አቅራቢዎች'}
              </option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {lang === 'en' ? supplier.name.en : supplier.name.am}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Dropdown */}
          <div className="md:col-span-2">
            <label htmlFor="materials-sort" className="sr-only">
              {lang === 'en' ? 'Sort materials' : 'ቅደም ተከተል'}
            </label>
            <select
              id="materials-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[44px] w-full rounded-xl border border-stone-900/15 bg-white/75 px-3.5 py-2.5 text-base text-[#141413] outline-none transition-colors focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-[#171715] dark:text-white dark:focus:border-[#FACC15]"
            >
              <option value="price-asc">{lang === 'en' ? 'Lowest price' : 'ዝቅተኛ ዋጋ'}</option>
              <option value="price-desc">{lang === 'en' ? 'Highest price' : 'ከፍተኛ ዋጋ'}</option>
              <option value="name-asc">{lang === 'en' ? 'Name A–Z' : 'በስም A–Z'}</option>
              <option value="recent">{lang === 'en' ? 'Recently updated' : 'በቅርብ የታደሰ'}</option>
            </select>
          </div>

          {/* In-Stock Only Toggle */}
          <div className="flex items-center md:col-span-2">
            <button
              type="button"
              role="switch"
              aria-checked={inStockOnly}
              onClick={() => setInStockOnly((prev) => !prev)}
              className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] ${
                inStockOnly
                  ? 'border-[#141413] bg-[#141413] text-white shadow-sm dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                  : 'border-stone-900/15 bg-white/75 text-[#141413] hover:border-[#0284C7]/65 hover:bg-[#E0F2FE]/60 hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/35 dark:hover:bg-white/[0.08] dark:hover:text-white'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">
                {lang === 'en' ? 'In stock only' : 'በመጋዘን ያሉ ብቻ'}
              </span>
            </button>
          </div>
        </div>

        {/* Category Chips */}
        <div
          role="tablist"
          aria-label={lang === 'en' ? 'Filter by material category' : 'በቁሳቁስ ዘርፍ ይለዩ'}
          className="-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            onClick={() => setActiveCategory('all')}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium whitespace-nowrap transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:min-h-[40px] ${
              activeCategory === 'all'
                ? 'border-[#141413] bg-[#141413] text-white shadow-sm dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                : 'border-stone-900/15 bg-white/70 text-[#141413] hover:border-[#0284C7]/70 hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/40 dark:hover:bg-white/10 dark:hover:text-white'
            }`}
          >
            <span>{lang === 'en' ? 'All' : 'ሁሉም'}</span>
          </button>

          {materialCategories.map((category) => {
            const isActive = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(category.id)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium whitespace-nowrap transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:min-h-[40px] ${
                  isActive
                    ? 'border-[#141413] bg-[#141413] text-white shadow-sm dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                    : 'border-stone-900/15 bg-white/70 text-[#141413] hover:border-[#0284C7]/70 hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-200 dark:hover:border-white/40 dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                <CategoryIcon name={category.icon} className="h-3.5 w-3.5" />
                <span>{lang === 'en' ? category.name.en : category.name.am}</span>
              </button>
            );
          })}
        </div>

        {/* Result Count & Clear Action */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-900/10 pb-3.5 text-xs font-medium text-stone-600 sm:pb-4 dark:border-white/10 dark:text-stone-400">
          <p aria-live="polite" className="tabular-nums">
            {loading
              ? lang === 'en'
                ? 'Loading supplier prices...'
                : 'የአቅራቢ ዋጋዎችን በመጫን ላይ...'
              : lang === 'en'
                ? `Showing ${filteredMaterials.length} ${filteredMaterials.length === 1 ? 'material' : 'materials'}`
                : `${filteredMaterials.length} ቁሳቁሶች ተገኝተዋል`}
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

      {/* Skeleton Loading State (~300ms) / Grid / Empty State */}
      {loading ? (
        <div
          aria-busy="true"
          aria-label={lang === 'en' ? 'Loading materials' : 'ቁሳቁሶች በመጫን ላይ'}
          className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {Array.from({length: 8}).map((_, idx) => (
            <div
              key={idx}
              className="flex h-[265px] animate-pulse flex-col justify-between rounded-2xl border border-stone-900/10 bg-white/60 p-5 dark:border-white/10 dark:bg-white/[0.04]"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="h-11 w-11 rounded-xl bg-stone-200 dark:bg-stone-800" />
                  <div className="h-6 w-20 rounded-md bg-stone-200 dark:bg-stone-800" />
                </div>
                <div className="mt-4 h-5 w-3/4 rounded bg-stone-200 dark:bg-stone-800" />
                <div className="mt-2 h-3.5 w-1/2 rounded bg-stone-200 dark:bg-stone-800" />
              </div>
              <div className="space-y-2 border-t border-stone-200 pt-4 dark:border-stone-800">
                <div className="h-5 w-2/3 rounded bg-stone-200 dark:bg-stone-800" />
                <div className="h-3 w-full rounded bg-stone-200 dark:bg-stone-800" />
              </div>
            </div>
          ))}
        </div>
      ) : materials.length === 0 || supplierPrices.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-stone-900/10 bg-white/60 px-6 py-16 text-center backdrop-blur-md dark:border-white/10 dark:bg-white/[0.03]">
          <PackageCheck className="h-9 w-9 text-[#CA8A04] dark:text-[#FACC15]" />
          <h2 className="mt-3 font-display text-xl font-semibold text-[#141413] dark:text-white">
            {lang === 'en'
              ? 'No published materials or prices yet'
              : 'የተለቀቁ ቁሳቁሶች ወይም ዋጋዎች ገና የሉም'}
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-stone-500 dark:text-stone-400">
            {lang === 'en'
              ? 'Supplier material prices will appear here as soon as they are published from the admin dashboard.'
              : 'የአቅራቢዎች የቁሳቁስ ዋጋዎች ከዳሽቦርዱ እንደተለቀቁ እዚህ ይታያሉ።'}
          </p>
        </div>
      ) : filteredMaterials.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-stone-900/10 bg-white/60 px-6 py-16 text-center backdrop-blur-md dark:border-white/10 dark:bg-white/[0.03]">
          <PackageCheck className="h-9 w-9 text-[#CA8A04] dark:text-[#FACC15]" />
          <h2 className="mt-3 font-display text-xl font-semibold text-[#141413] dark:text-white">
            {lang === 'en' ? 'No materials match your filters' : 'ከፍለጋዎ ጋር የሚዛመድ ቁሳቁስ አልተገኘም'}
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-stone-500 dark:text-stone-400">
            {lang === 'en'
              ? 'Try clearing your search terms, switching category, or turning off the in-stock filter.'
              : 'የፍለጋ ቃሉን ይቀይሩ፣ ዘርፉን ይለውጡ ወይም በመጋዘን ያሉ ብቻ የሚለውን ያጥፉ።'}
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="mt-5 inline-flex min-h-[44px] items-center rounded-lg bg-[#141413] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0284C7] hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
          >
            {lang === 'en' ? 'Clear filters' : 'ማጣሪያዎችን አጽዳ'}
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredMaterials.map((entry, index) => {
            const {material, matchingRows, lowestInStockRow, lowestAnyRow, latestUpdatedAt} = entry;
            const category = categoryMap[material.categoryId] ?? {
              id: material.categoryId,
              name: {en: material.categoryId, am: material.categoryId},
              icon: 'Layers' as MaterialIconName,
            };
            const displayPriceRow = lowestInStockRow ?? lowestAnyRow;
            const name = lang === 'en' ? material.name.en : material.name.am;
            const spec = lang === 'en' ? material.spec.en : material.spec.am;
            const unit = lang === 'en' ? material.unit.en : material.unit.am;
            const categoryName = lang === 'en' ? category.name.en : category.name.am;
            const offeringSupplierName = displayPriceRow
              ? lang === 'en'
                ? displayPriceRow.supplierNameEn
                : displayPriceRow.supplierNameAm
              : '';

            return (
              <Fragment key={material.id}>
                <motion.button
                  type="button"
                  onClick={(e) => {
                    triggerRef.current = e.currentTarget;
                    setSelectedMaterialId(material.id);
                  }}
                initial={prefersReducedMotion ? false : {opacity: 0, y: 14}}
                whileInView={prefersReducedMotion ? undefined : {opacity: 1, y: 0}}
                viewport={{once: true, amount: 0.1}}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.32,
                  delay: prefersReducedMotion ? 0 : Math.min(index * 0.03, 0.2),
                  ease: EASE_SMOOTH,
                }}
                aria-label={`${name} — ${categoryName}`}
                className="group flex h-full flex-col justify-between rounded-2xl border border-stone-900/10 bg-white/80 p-4 text-left backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0284C7]/70 hover:bg-white hover:shadow-[0_14px_34px_rgba(2,132,199,0.14)] cursor-pointer sm:p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-[#FACC15]/55 dark:hover:bg-white/[0.08] dark:hover:shadow-[0_14px_34px_rgba(250,204,21,0.12)]"
              >
                <div>
                  {/* Top Visual: Material Photo (or Initials Tile) + Category Badge */}
                  <MaterialCardVisual
                    image={material.image}
                    initials={material.imageInitials}
                    alt={name}
                    categoryIcon={category.icon}
                    categoryName={categoryName}
                  />

                  {/* Name, Brand, Spec */}
                  <div className="mt-4">
                    <p className="text-[11px] font-medium tracking-wide text-stone-500 uppercase dark:text-stone-400">
                      {material.brand}
                    </p>
                    <h2 className="mt-1 font-display text-base font-semibold leading-snug tracking-tight text-[#141413] transition-colors group-hover:text-[#0284C7] dark:text-white dark:group-hover:text-[#FACC15]">
                      {name}
                    </h2>
                    <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">{spec}</p>
                  </div>
                </div>

                {/* Price, Offering Supplier, Supplier Count & Updated Line */}
                <div className="mt-5 border-t border-stone-900/10 pt-3.5 dark:border-white/10">
                  {displayPriceRow ? (
                    <>
                      <p className="font-display text-sm font-bold text-[#0369A1] tabular-nums dark:text-[#7DD3FC]">
                        {lowestInStockRow
                          ? lang === 'en'
                            ? `From ${formatPrice(displayPriceRow.priceETB, 'en')} / ${unit}`
                            : `ከ${formatPrice(displayPriceRow.priceETB, 'am')} / ${unit}`
                          : lang === 'en'
                            ? `${formatPrice(displayPriceRow.priceETB, 'en')} / ${unit} (Out of stock)`
                            : `${formatPrice(displayPriceRow.priceETB, 'am')} / ${unit} (አልቋል)`}
                      </p>
                      <p className="mt-2 flex items-center gap-1.5 truncate text-xs font-medium text-stone-600 dark:text-stone-300">
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" aria-hidden="true" />
                        <span className="truncate">{offeringSupplierName}</span>
                      </p>
                    </>
                  ) : null}

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] font-medium text-stone-500 sm:flex-nowrap dark:text-stone-400">
                    <span>
                      {lang === 'en'
                        ? `${matchingRows.length} ${matchingRows.length === 1 ? 'supplier' : 'suppliers'}`
                        : `${matchingRows.length} አቅራቢዎች`}
                    </span>
                    {latestUpdatedAt && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {lang === 'en'
                            ? `Updated ${daysAgo(latestUpdatedAt, 'en')}`
                            : `የታደሰው ${daysAgo(latestUpdatedAt, 'am')}`}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
                </motion.button>
                {index === 3 && <MaterialsAdCard lang={lang} />}
              </Fragment>
            );
          })}
        </div>
      )}

      {/* Detail Panel (Modal on mobile, Side Drawer on desktop) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {selectedEntry && (
              <motion.div
                initial={prefersReducedMotion ? false : {opacity: 0}}
                animate={{opacity: 1}}
                exit={prefersReducedMotion ? undefined : {opacity: 0}}
                transition={{duration: prefersReducedMotion ? 0 : 0.2}}
                onClick={() => setSelectedMaterialId(null)}
                className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 backdrop-blur-md sm:items-center sm:p-4 lg:items-stretch lg:justify-end lg:p-0"
              >
                <motion.div
                  ref={panelRef}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="material-detail-title"
                  aria-describedby="material-detail-desc"
                  initial={
                    prefersReducedMotion
                      ? false
                      : {opacity: 0, x: 40, y: 12}
                  }
                  animate={{opacity: 1, x: 0, y: 0}}
                  exit={
                    prefersReducedMotion
                      ? undefined
                      : {opacity: 0, x: 40, y: 12}
                  }
                  transition={{duration: prefersReducedMotion ? 0 : 0.25, ease: EASE_SMOOTH}}
                  onClick={(e) => e.stopPropagation()}
                  className="relative flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-2xl border border-stone-900/15 bg-[#FAF9F6] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-[#141413] shadow-2xl sm:max-w-3xl sm:rounded-2xl sm:p-7 lg:h-full lg:max-h-full lg:max-w-3xl lg:rounded-l-2xl lg:rounded-r-none dark:border-white/15 dark:bg-[#141413] dark:text-stone-100"
                >
                  {/* Close Button */}
                  <button
                    ref={closeButtonRef}
                    type="button"
                    onClick={() => setSelectedMaterialId(null)}
                    aria-label={lang === 'en' ? 'Close price comparison' : 'የዋጋ ንጽጽሩን ዝጋ'}
                    className="absolute top-3.5 right-3.5 inline-flex h-11 w-11 items-center justify-center rounded-full border border-stone-900/15 bg-white text-[#141413] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:top-4 sm:right-4 sm:h-10 sm:w-10 dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-200 dark:hover:border-white/40 dark:hover:bg-white/15 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>

                  {/* Material Header */}
                  <div className="flex flex-wrap items-start gap-4 pr-12">
                    <MaterialDetailThumb
                      image={selectedEntry.material.image}
                      initials={selectedEntry.material.imageInitials}
                      alt={
                        lang === 'en'
                          ? selectedEntry.material.name.en
                          : selectedEntry.material.name.am
                      }
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#CA8A04]/15 px-2.5 py-0.5 text-xs font-semibold text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]">
                          <CategoryIcon
                            name={categoryMap[selectedEntry.material.categoryId]?.icon ?? 'Layers'}
                            className="h-3.5 w-3.5"
                          />
                          <span>
                            {lang === 'en'
                              ? categoryMap[selectedEntry.material.categoryId]?.name.en ??
                                selectedEntry.material.categoryId
                              : categoryMap[selectedEntry.material.categoryId]?.name.am ??
                                selectedEntry.material.categoryId}
                          </span>
                        </span>
                        <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                          {selectedEntry.material.brand}
                        </span>
                      </div>
                      <h2
                        id="material-detail-title"
                        className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#141413] dark:text-white"
                      >
                        {lang === 'en'
                          ? selectedEntry.material.name.en
                          : selectedEntry.material.name.am}
                      </h2>
                      <p className="mt-1 text-xs font-medium text-stone-500 dark:text-stone-400">
                        {lang === 'en'
                          ? selectedEntry.material.spec.en
                          : selectedEntry.material.spec.am}
                        {' · '}
                        {lang === 'en' ? 'Unit: ' : 'መለኪያ፡ '}
                        {lang === 'en'
                          ? selectedEntry.material.unit.en
                          : selectedEntry.material.unit.am}
                      </p>
                    </div>
                  </div>

                  <p
                    id="material-detail-desc"
                    className="mt-4 text-sm leading-relaxed text-stone-700 dark:text-stone-300"
                  >
                    {lang === 'en'
                      ? selectedEntry.material.description.en
                      : selectedEntry.material.description.am}
                  </p>

                  {/* Price Comparison Section */}
                  <div className="mt-6 border-t border-stone-900/10 pt-5 dark:border-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-[#141413] dark:text-white">
                        {lang === 'en' ? 'Supplier Price Comparison' : 'የአቅራቢዎች የዋጋ ንጽጽር'}
                      </h3>
                      <span className="text-xs text-stone-500 dark:text-stone-400">
                        {lang === 'en'
                          ? `${selectedEntry.rows.length} linked quotes`
                          : `${selectedEntry.rows.length} የአቅራቢ ዋጋዎች`}
                      </span>
                    </div>

                    {(() => {
                      const cheapestInStock = selectedEntry.rows.find((r) => r.inStock) ?? null;
                      const unit =
                        lang === 'en'
                          ? selectedEntry.material.unit.en
                          : selectedEntry.material.unit.am;

                      return (
                        <>
                          {/* Mobile Stacked Cards */}
                          <div className="mt-4 space-y-3 sm:hidden">
                            {selectedEntry.rows.map((row) => {
                              const isCheapest =
                                cheapestInStock?.supplierId === row.supplierId && row.inStock;
                              const supplierName =
                                lang === 'en' ? row.supplierNameEn : row.supplierNameAm;

                              return (
                                <div
                                  key={row.supplierId}
                                  className={`rounded-xl border p-4 transition-opacity ${
                                    isCheapest
                                      ? 'border-[#0284C7]/45 bg-[#E0F2FE]/45 dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/10'
                                      : 'border-stone-900/10 bg-white/70 dark:border-white/10 dark:bg-white/[0.04]'
                                  } ${row.stale ? 'opacity-70' : ''}`}
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                      <p className="text-sm font-semibold text-[#141413] dark:text-white">
                                        {supplierName}
                                      </p>
                                      {isCheapest && (
                                        <span className="mt-1 inline-block rounded bg-[#0284C7]/15 px-2 py-0.5 text-[10px] font-bold text-[#0369A1] dark:bg-[#38BDF8]/20 dark:text-[#7DD3FC]">
                                          {lang === 'en' ? 'Lowest in stock' : 'ዝቅተኛ ዋጋ'}
                                        </span>
                                      )}
                                    </div>
                                    <p className="font-display text-base font-bold text-[#141413] tabular-nums dark:text-white">
                                      {formatPrice(row.priceETB, lang)}
                                      <span className="text-xs font-normal text-stone-500 dark:text-stone-400">
                                        {' '}
                                        / {unit}
                                      </span>
                                    </p>
                                  </div>

                                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                                    {row.inStock ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                        <span>{lang === 'en' ? 'In stock' : 'በመጋዘን አለ'}</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-stone-500/15 px-2.5 py-0.5 font-medium text-stone-600 dark:text-stone-400">
                                        <XCircle className="h-3 w-3" aria-hidden="true" />
                                        <span>{lang === 'en' ? 'Out of stock' : 'አልቋል'}</span>
                                      </span>
                                    )}
                                    <span className="text-stone-600 tabular-nums dark:text-stone-300">
                                      {lang === 'en'
                                        ? `Min: ${row.minOrder} ${unit}`
                                        : `ዝቅተኛ ትዕዛዝ: ${row.minOrder} ${unit}`}
                                    </span>
                                    <span className="text-stone-500 tabular-nums dark:text-stone-400">
                                      · {daysAgo(row.updatedAt, lang)}
                                    </span>
                                  </div>

                                  {row.stale && (
                                    <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                      <span>
                                        {lang === 'en'
                                          ? 'Price may be outdated'
                                          : 'ዋጋው ጊዜው ያለፈበት ሊሆን ይችላል'}
                                      </span>
                                    </p>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleGetPrice(selectedEntry.material, row)}
                                    className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#141413] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0284C7] hover:text-white cursor-pointer dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
                                  >
                                    <span>{lang === 'en' ? 'Get this price' : 'ይህን ዋጋ ይጠይቁ'}</span>
                                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>

                          {/* Desktop Comparison Table */}
                          <div className="mt-4 hidden overflow-x-auto rounded-xl border border-stone-900/10 bg-white/70 sm:block dark:border-white/10 dark:bg-white/[0.03]">
                            <table className="w-full border-collapse text-left text-xs">
                              <thead>
                                <tr className="border-b border-stone-900/10 text-[11px] font-semibold text-stone-500 uppercase dark:border-white/10 dark:text-stone-400">
                                  <th className="px-3.5 py-3">
                                    {lang === 'en' ? 'Supplier' : 'አቅራቢ'}
                                  </th>
                                  <th className="px-3 py-3">
                                    {lang === 'en' ? 'Price' : 'ዋጋ'}
                                  </th>
                                  <th className="px-3 py-3">
                                    {lang === 'en' ? 'Stock' : 'አቅርቦት'}
                                  </th>
                                  <th className="px-3 py-3">
                                    {lang === 'en' ? 'Min Order' : 'ዝቅተኛ ትዕዛዝ'}
                                  </th>
                                  <th className="px-3 py-3">
                                    {lang === 'en' ? 'Updated' : 'የታደሰበት'}
                                  </th>
                                  <th className="px-3.5 py-3 text-right">
                                    <span className="sr-only">
                                      {lang === 'en' ? 'Action' : 'ተግባር'}
                                    </span>
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-stone-900/10 dark:divide-white/10">
                                {selectedEntry.rows.map((row) => {
                                  const isCheapest =
                                    cheapestInStock?.supplierId === row.supplierId && row.inStock;
                                  const supplierName =
                                    lang === 'en' ? row.supplierNameEn : row.supplierNameAm;

                                  return (
                                      <tr
                                        key={row.supplierId}
                                        className={`${
                                          isCheapest
                                            ? 'bg-[#E0F2FE]/45 dark:bg-[#38BDF8]/10'
                                            : ''
                                        } ${row.stale ? 'opacity-65' : ''}`}
                                      >
                                      <td className="px-3.5 py-3.5 align-top">
                                        <p className="font-semibold text-[#141413] dark:text-white">
                                          {supplierName}
                                        </p>
                                        {isCheapest && (
                                          <span className="mt-1 inline-block rounded bg-[#0284C7]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#0369A1] dark:bg-[#38BDF8]/20 dark:text-[#7DD3FC]">
                                            {lang === 'en' ? 'Best price' : 'ምርጥ ዋጋ'}
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-3 py-3.5 align-top font-semibold whitespace-nowrap text-[#141413] tabular-nums dark:text-white">
                                        <span>{formatPrice(row.priceETB, lang)}</span>
                                        <span className="block text-[11px] font-normal text-stone-500 dark:text-stone-400">
                                          / {unit}
                                        </span>
                                      </td>
                                      <td className="px-3 py-3.5 align-top whitespace-nowrap">
                                        {row.inStock ? (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                            <span>{lang === 'en' ? 'In stock' : 'አለ'}</span>
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-stone-500/15 px-2 py-0.5 text-[11px] font-medium text-stone-600 dark:text-stone-400">
                                            <XCircle className="h-3 w-3" aria-hidden="true" />
                                            <span>{lang === 'en' ? 'Out' : 'አልቋል'}</span>
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-3 py-3.5 align-top whitespace-nowrap text-stone-700 tabular-nums dark:text-stone-300">
                                        {row.minOrder} {unit}
                                      </td>
                                      <td className="px-3 py-3.5 align-top">
                                        <span className="whitespace-nowrap text-stone-600 tabular-nums dark:text-stone-300">
                                          {daysAgo(row.updatedAt, lang)}
                                        </span>
                                        {row.stale && (
                                          <span className="mt-1 flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                            <AlertTriangle
                                              className="h-3 w-3 shrink-0"
                                              aria-hidden="true"
                                            />
                                            <span>
                                              {lang === 'en'
                                                ? 'Price may be outdated'
                                                : 'ዋጋው ጊዜው ያለፈበት ሊሆን ይችላል'}
                                            </span>
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-3.5 py-3.5 text-right align-top">
                                        <button
                                          type="button"
                                          onClick={() => handleGetPrice(selectedEntry.material, row)}
                                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#141413] px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#0284C7] hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
                                        >
                                          <span>
                                            {lang === 'en' ? 'Get this price' : 'ይህን ዋጋ ይጠይቁ'}
                                          </span>
                                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </main>
  );
}
