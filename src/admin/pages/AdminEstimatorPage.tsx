import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Calculator,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  ListChecks,
  Plus,
  RotateCcw,
  Ruler,
  Save,
  Trash2,
} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import {
  buildInitialItemSelections,
  calculateItemizedEstimatorTotals,
  computeSingleTradeLaborRange,
  computeTradeMaterialRatesPerSqm,
  formatEtb,
} from '../../data/estimatorFormula';
import {
  DEFAULT_ESTIMATOR_CONFIG,
  type EstimatorConfig,
  type EstimatorItemVariant,
  type EstimatorPricingMode,
  type EstimatorPropertyType,
  type EstimatorTradeConfig,
  type EstimatorWorkItemConfig,
  type EstimatorWorkUnit,
  type FinishTierId,
  type LaborBillingMode,
  type SupplierCategory,
} from '../../data/finishingData';
import type {Material, SupplierPrice} from '../../data/materialsData';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import {PageHeader} from '../ui';

const CATEGORY_OPTIONS: Array<{value: SupplierCategory; label: string}> = [
  {value: 'cement', label: 'Cement & Mortars'},
  {value: 'tiles', label: 'Tiles & Flooring'},
  {value: 'paint', label: 'Paints & Coatings'},
  {value: 'gypsum', label: 'Gypsum & Profiles'},
  {value: 'electrical', label: 'Electrical & Lighting'},
  {value: 'plumbing', label: 'Plumbing & Sanitary'},
  {value: 'wood', label: 'Timber & Joinery'},
  {value: 'hardware', label: 'Hardware & Fittings'},
];

const WORK_UNIT_OPTIONS: Array<{value: EstimatorWorkUnit; label: string}> = [
  {value: 'sqm', label: 'Sqm (/m²)'},
  {value: 'meter', label: 'Linear Meter (/m)'},
  {value: 'point', label: 'Point (/point)'},
  {value: 'set', label: 'Set (/set)'},
  {value: 'quote', label: 'Quote Only'},
];

function slugifyId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function AdminEstimatorPage() {
  const {refreshPublicData} = useAppContext();
  const {user, adminLang} = useAdminAuth();
  const {showToast} = useToast();

  const [config, setConfig] = useState<EstimatorConfig>(DEFAULT_ESTIMATOR_CONFIG);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [prices, setPrices] = useState<SupplierPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [bulkMinPerDay, setBulkMinPerDay] = useState<number>(600);
  const [bulkMaxPerDay, setBulkMaxPerDay] = useState<number>(1000);

  const [previewArea, setPreviewArea] = useState<number>(100);
  const [previewProperty, setPreviewProperty] = useState<EstimatorPropertyType>('Apartment');
  const [previewTier, setPreviewTier] = useState<FinishTierId>('standard');
  const [openItemsTradeIds, setOpenItemsTradeIds] = useState<Record<string, boolean>>({});

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [cfg, rawCats, rawMats, rawPrices] = await Promise.all([
        adminApi.estimator.getConfig(user),
        adminApi.materialCategories.list(user),
        adminApi.materials.list(user, false),
        adminApi.prices.listAll(user),
      ]);

      const validCats = new Set<SupplierCategory>([
        'cement',
        'tiles',
        'paint',
        'gypsum',
        'electrical',
        'plumbing',
        'wood',
        'hardware',
      ]);
      const catSlugById = new Map<string, SupplierCategory>();
      for (const cat of rawCats) {
        const slug = String(cat.slug || '').toLowerCase() as SupplierCategory;
        if (validCats.has(slug)) {
          catSlugById.set(String(cat.id), slug);
        }
      }

      const mappedMats: Material[] = rawMats
        .filter((m) => !m.deletedAt && m.status === 'published')
        .map((m) => {
          const rawCat = String(m.categoryId || 'cement');
          const resolvedSlug =
            catSlugById.get(rawCat) ??
            (validCats.has(rawCat.toLowerCase() as SupplierCategory)
              ? (rawCat.toLowerCase() as SupplierCategory)
              : 'cement');
          return {
            id: m.id,
            categoryId: resolvedSlug,
            name: {en: m.name.en, am: m.name.am || m.name.en},
            brand: m.brand,
            spec: {en: m.spec.en, am: m.spec.am || m.spec.en},
            unit: {en: m.unit.en, am: m.unit.am || m.unit.en},
            description: {en: m.description.en, am: m.description.am || m.description.en},
            imageInitials: m.imageInitials,
          };
        });

      const mappedPrices: SupplierPrice[] = rawPrices
        .filter((p) => !p.deletedAt)
        .map((p) => ({
          materialId: p.materialId,
          supplierId: p.supplierId,
          priceETB: p.priceETB,
          inStock: p.inStock,
          minOrder: p.minOrder,
          updatedAt: p.updatedAt,
        }));

      setConfig(cfg);
      if (cfg.trades[0]) {
        setBulkMinPerDay(cfg.trades[0].laborMinPerDay);
        setBulkMaxPerDay(cfg.trades[0].laborMaxPerDay);
      }
      setMaterials(mappedMats);
      setPrices(mappedPrices);
      setDirty(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to load estimator configuration.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [showToast, user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const materialPriceLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const mat of materials) {
      const matPrices = prices.filter((p) => p.materialId === mat.id && p.priceETB > 0);
      const inStock = matPrices.filter((p) => p.inStock);
      const list = inStock.length > 0 ? inStock : matPrices;
      if (list.length === 0) {
        map.set(mat.id, `${mat.name.en} (no active price — uses category avg)`);
      } else {
        const min = Math.min(...list.map((p) => p.priceETB));
        const max = Math.max(...list.map((p) => p.priceETB));
        const range =
          min === max ? `ETB ${formatEtb(min)}` : `ETB ${formatEtb(min)}–${formatEtb(max)}`;
        map.set(mat.id, `${mat.name.en} (${range} / ${mat.unit.en || 'unit'})`);
      }
    }
    return map;
  }, [materials, prices]);

  const livePreviewTotals = useMemo(() => {
    const activeIds = config.trades.filter((t) => t.active).map((t) => t.id);
    const selections = buildInitialItemSelections(config, previewArea, activeIds);
    return calculateItemizedEstimatorTotals({
      config,
      materials,
      prices,
      propertyType: previewProperty,
      areaSqm: previewArea,
      finishTier: previewTier,
      supplyMode: 'turnkey',
      selectedTrades: activeIds,
      itemSelections: selections,
    });
  }, [config, materials, prices, previewArea, previewProperty, previewTier]);

  const allTradesPreviewMap = useMemo(() => {
    const previewConfig: EstimatorConfig = {
      ...config,
      trades: config.trades.map((t) => ({...t, active: true})),
    };
    const allIds = previewConfig.trades.map((t) => t.id);
    const selections = buildInitialItemSelections(previewConfig, previewArea, allIds);
    const allResult = calculateItemizedEstimatorTotals({
      config: previewConfig,
      materials,
      prices,
      propertyType: previewProperty,
      areaSqm: previewArea,
      finishTier: previewTier,
      supplyMode: 'turnkey',
      selectedTrades: allIds,
      itemSelections: selections,
    });
    const map = new Map<string, (typeof allResult.breakdown)[number]>();
    for (const tb of allResult.breakdown) {
      map.set(tb.trade.id, tb);
    }
    return map;
  }, [config, materials, prices, previewArea, previewProperty, previewTier]);

  const updateTrade = (
    tradeId: string,
    updater: (prev: EstimatorTradeConfig) => EstimatorTradeConfig,
  ) => {
    setDirty(true);
    setConfig((prev) => ({
      ...prev,
      trades: prev.trades.map((tr) => (tr.id === tradeId ? updater(tr) : tr)),
    }));
  };

  const updateTradeItem = (
    tradeId: string,
    itemId: string,
    updater: (prev: EstimatorWorkItemConfig) => EstimatorWorkItemConfig,
  ) => {
    updateTrade(tradeId, (tr) => ({
      ...tr,
      items: (tr.items ?? []).map((it) => (it.id === itemId ? updater(it) : it)),
    }));
  };

  const addTradeWorkItem = (tradeId: string) => {
    setOpenItemsTradeIds((prev) => ({...prev, [tradeId]: true}));
    updateTrade(tradeId, (tr) => {
      const currentItems = tr.items ?? [];
      const prefix = (tr.numberCode ?? String(tr.sortOrder)).replace(/^0+/, '') || '1';
      const nextIndex = currentItems.length + 1;
      const newItem: EstimatorWorkItemConfig = {
        id: slugifyId(`${tradeId}-item`),
        sectionCode: `${prefix}.${nextIndex}`,
        labelEn: 'New Finishing Work Item',
        labelAm: 'አዲስ የፊኒሺንግ ስራ',
        unitType: 'sqm',
        defaultQtyPer100Sqm: 100,
        minQty: 1,
        pricingMode: 'etb_range',
        materialMinPerUnit: 500,
        materialMaxPerUnit: 850,
        laborMinPerUnit: 350,
        laborMaxPerUnit: 550,
        variants: [],
        sortOrder: nextIndex,
        active: true,
      };
      return {
        ...tr,
        items: [...currentItems, newItem],
      };
    });
  };

  const removeTradeWorkItem = (tradeId: string, itemId: string) => {
    updateTrade(tradeId, (tr) => ({
      ...tr,
      items: (tr.items ?? []).filter((it) => it.id !== itemId),
    }));
  };

  const addItemVariant = (tradeId: string, itemId: string) => {
    updateTradeItem(tradeId, itemId, (item) => {
      const currentVariants = item.variants ?? [];
      const newVariant: EstimatorItemVariant = {
        id: slugifyId('var'),
        labelEn: `Option ${currentVariants.length + 1}`,
        labelAm: `አማራጭ ${currentVariants.length + 1}`,
        materialMinOverride: item.materialMinPerUnit || 0,
        materialMaxOverride: item.materialMaxPerUnit || 0,
        laborMinOverride: item.laborMinPerUnit || 0,
        laborMaxOverride: item.laborMaxPerUnit || 0,
      };
      return {
        ...item,
        variants: [...currentVariants, newVariant],
      };
    });
  };

  const updateItemVariant = (
    tradeId: string,
    itemId: string,
    variantId: string,
    updater: (prev: EstimatorItemVariant) => EstimatorItemVariant,
  ) => {
    updateTradeItem(tradeId, itemId, (item) => ({
      ...item,
      variants: (item.variants ?? []).map((v) => (v.id === variantId ? updater(v) : v)),
    }));
  };

  const removeItemVariant = (tradeId: string, itemId: string, variantId: string) => {
    updateTradeItem(tradeId, itemId, (item) => ({
      ...item,
      variants: (item.variants ?? []).filter((v) => v.id !== variantId),
    }));
  };

  const applyDailyRateToAll = () => {
    const safeMin = Math.max(0, Number(bulkMinPerDay) || 0);
    const safeMax = Math.max(safeMin, Number(bulkMaxPerDay) || safeMin);
    setDirty(true);
    setConfig((prev) => ({
      ...prev,
      trades: prev.trades.map((tr) => ({
        ...tr,
        laborMinPerDay: safeMin,
        laborMaxPerDay: safeMax,
      })),
    }));
    showToast(
      adminLang === 'en'
        ? `Applied ETB ${formatEtb(safeMin)}–${formatEtb(safeMax)} / day to all ${config.trades.length} trades. Click Save to persist.`
        : `በቀን ETB ${formatEtb(safeMin)}–${formatEtb(safeMax)} ለሁሉም ${config.trades.length} ስራዎች ተተግብሯል። ለማስቀመጥ "Save" ይጫኑ።`,
      'info',
    );
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const saved = await adminApi.estimator.updateConfig(user, config);
      setConfig(saved);
      setDirty(false);
      await refreshPublicData();
      showToast(
        adminLang === 'en'
          ? '01–10 finishing estimator rates, itemized units & material formulas saved.'
          : 'የ01–10 ፊኒሺንግ ወጪ ማስያ ተመኖች እና ዝርዝር መለኪያዎች ተቀምጠዋል።',
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save estimator rates.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDirty(true);
    setBulkMinPerDay(600);
    setBulkMaxPerDay(1000);
    const baselineCopy: EstimatorConfig = JSON.parse(JSON.stringify(DEFAULT_ESTIMATOR_CONFIG));
    setConfig((prev) => ({
      ...baselineCopy,
      trades: baselineCopy.trades.map((defTrade) => {
        const current = prev.trades.find((t) => t.id === defTrade.id);
        return {
          ...defTrade,
          materials: defTrade.materials.map((m, idx) => ({
            ...m,
            materialId: current?.materials[idx]?.materialId || m.materialId,
          })),
        };
      }),
    }));
    showToast(
      adminLang === 'en'
        ? 'Restored 01–10 Owner Baseline schedule. Click Save to persist.'
        : 'የ01–10 ባለቤት ነባሪ ዝርዝር ተመልሷል። ለማስቀመጥ "Save" ይጫኑ።',
      'info',
    );
  };

  return (
    <div>
      <PageHeader
        title={
          adminLang === 'en'
            ? 'Estimator Trades, Itemized Units (01–10) & Variants'
            : 'የወጪ ማስያ ዝርዝር ስራዎች (01–10) እና ተመኖች'
        }
        subtitle={
          adminLang === 'en'
            ? 'Manage finishing categories 01–10, itemized work lines (/m², /m, /point, /set), brand/origin variants, quality-quoted flags, and labor formulas.'
            : 'ከ01–10 ያሉትን የፊኒሺንግ ዘርፎች፣ ዝርዝር መለኪያዎች (/m², /m, /point, /set)፣ የእቃ አማራጮችን እና የእጅ ዋጋ ስሌቶችን ያስተዳድሩ።'
        }
        actions={
          <>
            <button
              type="button"
              onClick={handleResetDefaults}
              disabled={loading || saving}
              className="inline-flex items-center gap-2 rounded-lg border border-[#CA8A04]/45 bg-[#FEF3C7]/75 px-3.5 py-2 text-xs font-semibold text-[#A16207] transition hover:border-[#CA8A04] hover:bg-[#CA8A04] hover:text-white disabled:opacity-50 dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC] dark:hover:border-[#38BDF8] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>
                {adminLang === 'en' ? 'Restore 01–10 Owner Baseline' : 'ነባሪ 01–10 ተመኖችን መልስ'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={loading || saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0369A1] disabled:opacity-50 dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300 whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {saving
                  ? adminLang === 'en'
                    ? 'Saving...'
                    : 'በማስቀመጥ ላይ...'
                  : adminLang === 'en'
                    ? 'Save Estimator Rates'
                    : 'ተመኖችን አስቀምጥ'}
              </span>
            </button>
          </>
        }
      />

      {/* Live Formula Summary + Quick Bulk Daily Rate Card */}
      <div className="mb-6 space-y-4">
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-950">
          {/* Card Top Bar */}
          <div className="flex flex-col gap-3 border-b border-stone-200/80 bg-gradient-to-r from-[#E0F2FE]/45 via-stone-50/75 to-[#FEF3C7]/45 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-stone-800 dark:from-[#FACC15]/[0.06] dark:via-stone-900/60 dark:to-[#38BDF8]/[0.06]">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0284C7] to-[#0369A1] text-white shadow-sm dark:from-[#FACC15] dark:to-[#EAB308] dark:text-[#141413]">
                <Calculator className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold tracking-tight text-stone-900 sm:text-lg dark:text-white">
                  {adminLang === 'en'
                    ? 'Multi-Unit Itemized Formula (01–10) + Live DB Material Fallback'
                    : 'ዝርዝር መለኪያ ስሌት (01–10) + ቀጥታ የዳታቤዝ ዋጋ'}
                </h2>
                <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
                  {adminLang === 'en'
                    ? 'Quantified lines compute ETB ranges by unit & brand variant; quality-dependent items (4.3, 5.2, 10) display Quote cleanly.'
                    : 'ዋጋ ያላቸው ስራዎች በመለኪያ እና በብራንድ አማራጭ ሲሰሉ በእቃ ጥራት የሚወሰኑት (4.3, 5.2, 10) በጥናት (Quote) ይቀርባሉ።'}
                </p>
              </div>
            </div>
            {dirty && (
              <span className="inline-flex shrink-0 items-center rounded-lg bg-[#CA8A04] px-3 py-1.5 text-xs font-bold text-white shadow-sm dark:bg-[#38BDF8] dark:text-[#0B0B0A]">
                {adminLang === 'en' ? 'Unsaved changes' : 'ያልተቀመጠ ለውጥ አለ'}
              </span>
            )}
          </div>

          {/* 3-Column Formula Architecture */}
          <div className="grid grid-cols-1 divide-y divide-stone-200/80 md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-stone-800">
            {/* 1. Itemized Work Lines */}
            <div className="p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0369A1] dark:text-[#7DD3FC]">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0284C7] text-white dark:bg-[#38BDF8] dark:text-[#0B0B0A]">
                  <Layers className="h-3.5 w-3.5" />
                </span>
                <span>
                  {adminLang === 'en' ? '1. Itemized Unit Rates' : '1. ዝርዝር የመለኪያ ዋጋ'}
                </span>
              </div>
              <div className="mt-2.5 rounded-lg border border-[#0284C7]/25 bg-[#E0F2FE]/55 px-3 py-2 font-mono text-xs font-semibold text-[#0369A1] tabular-nums dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC]">
                Qty (/m², /m, /pt) × (Mat + Labor) × Prop × Tier
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                {adminLang === 'en'
                  ? 'Default quantities scale from floor area; brand variants override unit rates, and Property × Finish Tier multipliers scale every quantified item cleanly.'
                  : 'ነባሪ ብዛቶች ከቤቱ ስፋት የሚሰሉ ሲሆኑ የንብረት እና የጥራት ደረጃ ማባዣዎች በሁሉም ዋጋ ባላቸው ስራዎች ላይ ይተገበራሉ።'}
              </p>
            </div>

            {/* 2. Per-Day Labor */}
            <div className="p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#A16207] dark:text-[#FACC15]">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FEF3C7] text-[#A16207] ring-1 ring-[#CA8A04]/40 dark:bg-[#FACC15] dark:text-[#0B0B0A] dark:ring-0">
                  <Clock className="h-3.5 w-3.5" />
                </span>
                <span>
                  {adminLang === 'en' ? '2. Schedule & Per-Day Fallback' : '2. የጊዜ ግምት እና በቀን ስሌት'}
                </span>
              </div>
              <div className="mt-2.5 rounded-lg border border-[#CA8A04]/30 bg-[#FEF3C7]/65 px-3 py-2 font-mono text-xs font-semibold text-[#A16207] tabular-nums dark:border-[#FACC15]/30 dark:bg-[#FACC15]/10 dark:text-[#FACC15]">
                Base Days × Crew × ETB/day
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                {adminLang === 'en'
                  ? 'Used for estimated workdays across trades and for custom trades without itemized lines.'
                  : 'የስራ ቀናትን ለመገመት እና ዝርዝር መለኪያ ለሌላቸው ስራዎች ያገለግላል።'}
              </p>
            </div>

            {/* 3. Quality Quote Handling */}
            <div className="p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-stone-900 dark:text-white">
                <span className="flex h-6 w-6 items-center justify-center rounded-md border border-[#CA8A04]/50 bg-[#141413] text-[#38BDF8] dark:border-[#38BDF8]/50 dark:text-[#FACC15]">
                  <Ruler className="h-3.5 w-3.5" />
                </span>
                <span>
                  {adminLang === 'en' ? '3. Quality-Quoted Lines' : '3. በእቃ ጥራት የሚወሰኑ'}
                </span>
              </div>
              <div className="mt-2.5 rounded-lg border border-stone-200/80 bg-gradient-to-r from-[#E0F2FE]/35 to-[#FEF3C7]/35 px-3 py-2 font-mono text-xs font-semibold text-stone-800 tabular-nums dark:border-stone-800 dark:from-[#FACC15]/[0.08] dark:to-[#38BDF8]/[0.08] dark:text-stone-200">
                4.3 · 5.2 · 10 → Quote by Spec
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                {adminLang === 'en'
                  ? 'Listed cleanly under "Quoted After Material Selection" instead of guessing fixture prices.'
                  : 'የእቃ ጥራት እስኪመረጥ ድረስ በጠቅላላው ድምር ውስጥ ሳይገቡ በጥናት ይቀርባሉ።'}
              </p>
            </div>
          </div>
        </div>

        {/* Global Quick Daily Labor Rate Setter */}
        <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-950">
          <div>
            <p className="text-xs font-bold text-stone-900 dark:text-white">
              {adminLang === 'en'
                ? 'Quick Daily Labor Rate Update (Sample: 600 – 1,000 ETB / day)'
                : 'ፈጣን የየቀኑ የእጅ ዋጋ ማስተካከያ (ናሙና: 600 – 1,000 ብር / ቀን)'}
            </p>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              Apply a standard daily labor min/max rate across all {config.trades.length} trades at once, or customize per trade below.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                Min (ETB / Day)
              </label>
              <input
                type="number"
                min={0}
                step={50}
                value={bulkMinPerDay}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  setBulkMinPerDay(val);
                  if (bulkMaxPerDay < val) setBulkMaxPerDay(val);
                }}
                className="mt-1 w-28 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                Max (ETB / Day)
              </label>
              <input
                type="number"
                min={bulkMinPerDay}
                step={50}
                value={bulkMaxPerDay}
                onChange={(e) =>
                  setBulkMaxPerDay(Math.max(bulkMinPerDay, Number(e.target.value) || bulkMinPerDay))
                }
                className="mt-1 w-28 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={applyDailyRateToAll}
              disabled={loading || saving}
              className="rounded-lg border border-[#0284C7] bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white transition hover:border-[#0369A1] hover:bg-[#0369A1] disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:border-yellow-300 dark:hover:bg-yellow-300"
            >
              {adminLang === 'en' ? 'Apply to All Trades' : 'ለሁሉም ስራዎች ተግብር'}
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-stone-200 bg-white p-10 text-center text-xs font-semibold text-stone-500 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-400">
          Loading 01–10 trades, itemized units & material prices...
        </div>
      ) : (
        <div className="space-y-8">
          {/* Section 1: Trade Labor Rates, Itemized Work Lines & DB Material Recipes */}
          <div className="space-y-4">
            <div className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-950">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold tracking-tight text-stone-900 sm:text-lg dark:text-white">
                    {adminLang === 'en'
                      ? `1. Finishing Trades (01–${String(config.trades.length).padStart(2, '0')}): Itemized Units, Variants & Labor`
                      : `1. የስራ ዘርፎች (01–${String(config.trades.length).padStart(2, '0')}): ዝርዝር መለኪያዎች እና የእጅ ዋጋ`}
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    {adminLang === 'en'
                      ? 'Test live itemized calculations below across any floor area, property type, and finish tier.'
                      : 'በማንኛውም ስፋት፣ የንብረት አይነት እና የጥራት ደረጃ ቀጥታ የዳታቤዝ ስሌቱን ከታች ይመልከቱ።'}
                  </p>
                </div>

                {/* Live Combined Total Readout across all visible trades */}
                <div className="rounded-xl border border-[#CA8A04]/55 bg-[#141413] px-4 py-2.5 text-white shadow-sm dark:border-[#38BDF8]/50">
                  <p className="text-xs font-semibold tracking-wider text-stone-300 uppercase">
                    {adminLang === 'en'
                      ? `Estimated Project Cost (${livePreviewTotals.safeArea} m² · ×${(
                          livePreviewTotals.propMultiplier * livePreviewTotals.tierMultiplier
                        ).toFixed(2)})`
                      : `ግምታዊ የፕሮጀክት ወጪ (${livePreviewTotals.safeArea} ካሬ)`}
                  </p>
                  <p className="mt-0.5 font-display text-sm font-bold text-[#FACC15] tabular-nums">
                    ETB {formatEtb(livePreviewTotals.totalMin)} –{' '}
                    {formatEtb(livePreviewTotals.totalMax)}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-300 tabular-nums">
                    <span className="text-[#7DD3FC]">
                      Mat: {formatEtb(livePreviewTotals.materialsSubtotalMin)}–
                      {formatEtb(livePreviewTotals.materialsSubtotalMax)}
                    </span>{' '}
                    ·{' '}
                    <span className="text-[#FDE047]">
                      Labor: {formatEtb(livePreviewTotals.laborSubtotalMin)}–
                      {formatEtb(livePreviewTotals.laborSubtotalMax)}
                    </span>
                    {livePreviewTotals.quotedItems.length > 0 && (
                      <span className="text-stone-300">
                        {' '}
                        · +{livePreviewTotals.quotedItems.length} quote
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Live Calculation Parameters */}
              <div className="grid grid-cols-1 gap-3 border-t border-stone-200 pt-3 sm:grid-cols-3 dark:border-stone-800">
                <div>
                  <label className="block text-xs font-semibold text-stone-500 uppercase dark:text-stone-400">
                    {adminLang === 'en' ? 'Preview Area (m²)' : 'የሙከራ ስፋት (ካሬ)'}
                  </label>
                  <input
                    type="number"
                    min={20}
                    max={2500}
                    step={5}
                    value={previewArea}
                    onChange={(e) =>
                      setPreviewArea(Math.max(20, Math.min(2500, Number(e.target.value) || 20)))
                    }
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-500 uppercase dark:text-stone-400">
                    {adminLang === 'en' ? 'Preview Property Type' : 'የንብረት አይነት'}
                  </label>
                  <select
                    value={previewProperty}
                    onChange={(e) =>
                      setPreviewProperty(e.target.value as EstimatorPropertyType)
                    }
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                  >
                    {config.propertyMultipliers.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.labelEn} (×{pm.multiplier})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-500 uppercase dark:text-stone-400">
                    {adminLang === 'en' ? 'Preview Finish Tier' : 'የጥራት ደረጃ'}
                  </label>
                  <select
                    value={previewTier}
                    onChange={(e) => setPreviewTier(e.target.value as FinishTierId)}
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                  >
                    {config.tierMultipliers.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.labelEn} (×{tm.multiplier})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              {config.trades.map((trade, idx) => {
                const combinedMultiplier =
                  livePreviewTotals.propMultiplier * livePreviewTotals.tierMultiplier;
                const safeArea = livePreviewTotals.safeArea;
                const liveMats = computeTradeMaterialRatesPerSqm(trade, materials, prices);
                const previewRow = allTradesPreviewMap.get(trade.id);
                const liveLabor = computeSingleTradeLaborRange({
                  trade,
                  safeArea,
                  combinedMultiplier,
                });
                const displayMatMin = previewRow
                  ? previewRow.materialsTotalMin
                  : Math.round(liveMats.materialMinPerSqm * combinedMultiplier * safeArea);
                const displayMatMax = previewRow
                  ? previewRow.materialsTotalMax
                  : Math.round(liveMats.materialMaxPerSqm * combinedMultiplier * safeArea);
                const displayLabMin = previewRow
                  ? previewRow.laborTotalMin
                  : liveLabor.laborTotalMin;
                const displayLabMax = previewRow
                  ? previewRow.laborTotalMax
                  : liveLabor.laborTotalMax;
                const tradeItems = trade.items ?? [];
                const isItemsOpen = Boolean(openItemsTradeIds[trade.id]);
                const numCode =
                  trade.numberCode ?? String(trade.sortOrder || idx + 1).padStart(2, '0');

                return (
                  <div
                    key={trade.id}
                    className={`rounded-xl border bg-white p-5 transition dark:bg-stone-950 ${
                      trade.active
                        ? 'border-stone-200 dark:border-stone-800'
                        : 'border-stone-200/70 opacity-65 dark:border-stone-800/60'
                    }`}
                  >
                    {/* Card Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-3.5 dark:border-stone-800">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-bold tracking-wider text-stone-500 uppercase dark:text-stone-400">
                              No.
                            </label>
                            <input
                              type="text"
                              value={numCode}
                              maxLength={6}
                              onChange={(e) =>
                                updateTrade(trade.id, (prev) => ({
                                  ...prev,
                                  numberCode: e.target.value,
                                }))
                              }
                              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-center text-xs font-bold text-[#A16207] tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-[#FACC15]"
                            />
                          </div>
                          <div className="sm:col-span-5">
                            <label className="block text-xs font-bold tracking-wider text-stone-500 uppercase dark:text-stone-400">
                              Trade Label (EN)
                            </label>
                            <input
                              type="text"
                              value={trade.labelEn}
                              onChange={(e) =>
                                updateTrade(trade.id, (prev) => ({
                                  ...prev,
                                  labelEn: e.target.value,
                                }))
                              }
                              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                            />
                          </div>
                          <div className="sm:col-span-5">
                            <label className="block text-xs font-bold tracking-wider text-stone-500 uppercase dark:text-stone-400">
                              Trade Label (አማርኛ)
                            </label>
                            <input
                              type="text"
                              value={trade.labelAm}
                              onChange={(e) =>
                                updateTrade(trade.id, (prev) => ({
                                  ...prev,
                                  labelAm: e.target.value,
                                }))
                              }
                              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                            />
                          </div>
                        </div>
                      </div>

                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 dark:border-stone-800 dark:text-stone-200">
                        <input
                          type="checkbox"
                          checked={trade.active}
                          onChange={(e) =>
                            updateTrade(trade.id, (prev) => ({
                              ...prev,
                              active: e.target.checked,
                            }))
                          }
                          className="h-3.5 w-3.5 accent-[#0284C7] dark:accent-[#FACC15]"
                        />
                        <span>{trade.active ? 'Visible' : 'Hidden'}</span>
                      </label>
                    </div>

                    {/* Itemized Work Lines & Brand/Origin Variants Drawer */}
                    <div className="mt-3.5 rounded-lg border border-[#0284C7]/30 bg-[#E0F2FE]/25 p-3 dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/[0.05]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenItemsTradeIds((prev) => ({
                              ...prev,
                              [trade.id]: !isItemsOpen,
                            }))
                          }
                          className="inline-flex items-center gap-2 text-left text-xs font-bold text-[#0369A1] hover:text-[#0284C7] cursor-pointer dark:text-[#7DD3FC] dark:hover:text-white"
                        >
                          <ListChecks className="h-4 w-4 shrink-0" />
                          <span>
                            {adminLang === 'en'
                              ? `Itemized Work Lines & Variants (${tradeItems.length})`
                              : `ዝርዝር የስራ መለኪያዎች እና አማራጮች (${tradeItems.length})`}
                          </span>
                          {isItemsOpen ? (
                            <ChevronUp className="h-4 w-4 shrink-0" />
                          ) : (
                            <ChevronDown className="h-4 w-4 shrink-0" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => addTradeWorkItem(trade.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#0284C7]/45 bg-white px-2.5 py-1 text-xs font-semibold text-[#0369A1] transition hover:bg-[#0284C7] hover:text-white whitespace-nowrap shrink-0 cursor-pointer dark:border-[#38BDF8]/40 dark:bg-stone-900 dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
                        >
                          <Plus className="h-3 w-3" />
                          <span>{adminLang === 'en' ? 'Add Work Line' : 'ንዑስ ስራ ጨምር'}</span>
                        </button>
                      </div>

                      {!isItemsOpen && tradeItems.length > 0 && (
                        <p className="mt-1.5 text-[11px] text-stone-600 dark:text-stone-400">
                          {tradeItems
                            .map(
                              (it) =>
                                `${it.sectionCode ? `${it.sectionCode} ` : ''}${
                                  adminLang === 'en' ? it.labelEn : it.labelAm
                                } (${it.unitType})`,
                            )
                            .join(' · ')}
                        </p>
                      )}

                      {isItemsOpen && (
                        <div className="mt-3 space-y-3">
                          {tradeItems.length === 0 ? (
                            <p className="text-xs text-stone-500 dark:text-stone-400">
                              No itemized lines yet — fallback trade-level labor & materials apply.
                            </p>
                          ) : (
                            tradeItems.map((item) => {
                              const itemPreview = previewRow?.itemLines.find(
                                (l) => l.item.id === item.id,
                              );
                              return (
                              <div
                                key={item.id}
                                className="rounded-lg border border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-stone-950"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-12">
                                    <div className="sm:col-span-2">
                                      <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                        Code
                                      </label>
                                      <input
                                        type="text"
                                        value={item.sectionCode}
                                        onChange={(e) =>
                                          updateTradeItem(trade.id, item.id, (p) => ({
                                            ...p,
                                            sectionCode: e.target.value,
                                          }))
                                        }
                                        className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-xs font-bold text-[#A16207] tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-[#FACC15]"
                                      />
                                    </div>
                                    <div className="sm:col-span-5">
                                      <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                        Item Name (EN)
                                      </label>
                                      <input
                                        type="text"
                                        value={item.labelEn}
                                        onChange={(e) =>
                                          updateTradeItem(trade.id, item.id, (p) => ({
                                            ...p,
                                            labelEn: e.target.value,
                                          }))
                                        }
                                        className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-xs font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                      />
                                    </div>
                                    <div className="sm:col-span-5">
                                      <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                        Item Name (አማርኛ)
                                      </label>
                                      <input
                                        type="text"
                                        value={item.labelAm}
                                        onChange={(e) =>
                                          updateTradeItem(trade.id, item.id, (p) => ({
                                            ...p,
                                            labelAm: e.target.value,
                                          }))
                                        }
                                        className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-xs font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                      />
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 pt-4 sm:pt-5">
                                    <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-stone-600 dark:text-stone-300">
                                      <input
                                        type="checkbox"
                                        checked={item.active}
                                        onChange={(e) =>
                                          updateTradeItem(trade.id, item.id, (p) => ({
                                            ...p,
                                            active: e.target.checked,
                                          }))
                                        }
                                        className="h-3.5 w-3.5 accent-[#0284C7] dark:accent-[#FACC15]"
                                      />
                                      <span>On</span>
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => removeTradeWorkItem(trade.id, item.id)}
                                      aria-label="Remove work item"
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-stone-200 text-stone-500 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-stone-700 dark:text-stone-400 dark:hover:border-red-900 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* Unit, Default Qty, Min Qty & Pricing Mode */}
                                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                                  <div>
                                    <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                      Unit
                                    </label>
                                    <select
                                      value={item.unitType}
                                      onChange={(e) =>
                                        updateTradeItem(trade.id, item.id, (p) => ({
                                          ...p,
                                          unitType: e.target.value as EstimatorWorkUnit,
                                        }))
                                      }
                                      className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-xs font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                    >
                                      {WORK_UNIT_OPTIONS.map((u) => (
                                        <option key={u.value} value={u.value}>
                                          {u.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                      Qty / 100 m²
                                    </label>
                                    <input
                                      type="number"
                                      min={0}
                                      step={1}
                                      value={item.defaultQtyPer100Sqm}
                                      onChange={(e) =>
                                        updateTradeItem(trade.id, item.id, (p) => ({
                                          ...p,
                                          defaultQtyPer100Sqm: Math.max(0, Number(e.target.value) || 0),
                                        }))
                                      }
                                      className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-right text-xs font-semibold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                      Min Qty
                                    </label>
                                    <input
                                      type="number"
                                      min={1}
                                      step={1}
                                      value={item.minQty}
                                      onChange={(e) =>
                                        updateTradeItem(trade.id, item.id, (p) => ({
                                          ...p,
                                          minQty: Math.max(1, Number(e.target.value) || 1),
                                        }))
                                      }
                                      className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-right text-xs font-semibold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                      Pricing Mode
                                    </label>
                                    <select
                                      value={item.pricingMode}
                                      onChange={(e) =>
                                        updateTradeItem(trade.id, item.id, (p) => ({
                                          ...p,
                                          pricingMode: e.target.value as EstimatorPricingMode,
                                        }))
                                      }
                                      className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-xs font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                    >
                                      <option value="etb_range">Admin ETB Range</option>
                                      <option value="quality_quote">Quality Quote</option>
                                    </select>
                                  </div>
                                </div>

                                {item.pricingMode === 'quality_quote' ? (
                                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    <div>
                                      <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                        Quality Quote Note (EN)
                                      </label>
                                      <input
                                        type="text"
                                        value={item.qualityNotesEn ?? ''}
                                        onChange={(e) =>
                                          updateTradeItem(trade.id, item.id, (p) => ({
                                            ...p,
                                            qualityNotesEn: e.target.value,
                                          }))
                                        }
                                        placeholder="Depends on Material Quality..."
                                        className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                        Quality Quote Note (አማርኛ)
                                      </label>
                                      <input
                                        type="text"
                                        value={item.qualityNotesAm ?? ''}
                                        onChange={(e) =>
                                          updateTradeItem(trade.id, item.id, (p) => ({
                                            ...p,
                                            qualityNotesAm: e.target.value,
                                          }))
                                        }
                                        placeholder="በእቃ ጥራት የሚወሰን..."
                                        className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                      />
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                                      <div>
                                        <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                          Mat Min / Unit
                                        </label>
                                        <input
                                          type="number"
                                          min={0}
                                          step={10}
                                          value={item.materialMinPerUnit}
                                          onChange={(e) => {
                                            const val = Math.max(0, Number(e.target.value) || 0);
                                            updateTradeItem(trade.id, item.id, (p) => ({
                                              ...p,
                                              materialMinPerUnit: val,
                                              materialMaxPerUnit: Math.max(val, p.materialMaxPerUnit),
                                            }));
                                          }}
                                          className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-right text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                          Mat Max / Unit
                                        </label>
                                        <input
                                          type="number"
                                          min={item.materialMinPerUnit}
                                          step={10}
                                          value={item.materialMaxPerUnit}
                                          onChange={(e) => {
                                            const val = Math.max(
                                              item.materialMinPerUnit,
                                              Number(e.target.value) || item.materialMinPerUnit,
                                            );
                                            updateTradeItem(trade.id, item.id, (p) => ({
                                              ...p,
                                              materialMaxPerUnit: val,
                                            }));
                                          }}
                                          className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-right text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                          Labor Min / Unit
                                        </label>
                                        <input
                                          type="number"
                                          min={0}
                                          step={10}
                                          value={item.laborMinPerUnit}
                                          onChange={(e) => {
                                            const val = Math.max(0, Number(e.target.value) || 0);
                                            updateTradeItem(trade.id, item.id, (p) => ({
                                              ...p,
                                              laborMinPerUnit: val,
                                              laborMaxPerUnit: Math.max(val, p.laborMaxPerUnit),
                                            }));
                                          }}
                                          className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-right text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                                          Labor Max / Unit
                                        </label>
                                        <input
                                          type="number"
                                          min={item.laborMinPerUnit}
                                          step={10}
                                          value={item.laborMaxPerUnit}
                                          onChange={(e) => {
                                            const val = Math.max(
                                              item.laborMinPerUnit,
                                              Number(e.target.value) || item.laborMinPerUnit,
                                            );
                                            updateTradeItem(trade.id, item.id, (p) => ({
                                              ...p,
                                              laborMaxPerUnit: val,
                                            }));
                                          }}
                                          className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-right text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                        />
                                      </div>
                                    </div>

                                    {/* Material / Brand Variants Editor */}
                                    <div className="mt-3 border-t border-stone-200/80 pt-2.5 dark:border-stone-800">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-bold text-stone-700 dark:text-stone-300">
                                          Brand / Origin Variants ({item.variants?.length ?? 0})
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => addItemVariant(trade.id, item.id)}
                                          className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-stone-50 px-2 py-0.5 text-[11px] font-semibold text-stone-700 transition hover:border-[#0284C7] hover:text-[#0369A1] whitespace-nowrap shrink-0 cursor-pointer dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-[#FACC15]"
                                        >
                                          <Plus className="h-3 w-3" />
                                          <span>Add Variant</span>
                                        </button>
                                      </div>

                                      {Array.isArray(item.variants) && item.variants.length > 0 && (
                                        <div className="mt-2 space-y-2">
                                          {item.variants.map((variant) => (
                                            <div
                                              key={variant.id}
                                              className="grid grid-cols-1 gap-2 rounded-md border border-stone-200/90 bg-stone-50/70 p-2 sm:grid-cols-12 dark:border-stone-800 dark:bg-stone-900/60"
                                            >
                                              <div className="sm:col-span-3">
                                                <input
                                                  type="text"
                                                  value={variant.labelEn}
                                                  placeholder="Label EN"
                                                  onChange={(e) =>
                                                    updateItemVariant(
                                                      trade.id,
                                                      item.id,
                                                      variant.id,
                                                      (v) => ({...v, labelEn: e.target.value}),
                                                    )
                                                  }
                                                  className="w-full rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-white"
                                                />
                                              </div>
                                              <div className="sm:col-span-3">
                                                <input
                                                  type="text"
                                                  value={variant.labelAm}
                                                  placeholder="Label AM"
                                                  onChange={(e) =>
                                                    updateItemVariant(
                                                      trade.id,
                                                      item.id,
                                                      variant.id,
                                                      (v) => ({...v, labelAm: e.target.value}),
                                                    )
                                                  }
                                                  className="w-full rounded border border-stone-300 bg-white px-2 py-1 text-[11px] text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-white"
                                                />
                                              </div>
                                              <div className="grid grid-cols-4 gap-1 sm:col-span-5">
                                                <input
                                                  type="number"
                                                  min={0}
                                                  title="Mat Min"
                                                  value={variant.materialMinOverride}
                                                  onChange={(e) => {
                                                    const val = Math.max(
                                                      0,
                                                      Number(e.target.value) || 0,
                                                    );
                                                    updateItemVariant(
                                                      trade.id,
                                                      item.id,
                                                      variant.id,
                                                      (v) => ({
                                                        ...v,
                                                        materialMinOverride: val,
                                                        materialMaxOverride: Math.max(
                                                          val,
                                                          v.materialMaxOverride,
                                                        ),
                                                      }),
                                                    );
                                                  }}
                                                  className="w-full rounded border border-stone-300 bg-white px-1 py-1 text-right text-[11px] font-semibold tabular-nums dark:border-stone-700 dark:bg-stone-950 dark:text-white"
                                                />
                                                <input
                                                  type="number"
                                                  min={variant.materialMinOverride}
                                                  title="Mat Max"
                                                  value={variant.materialMaxOverride}
                                                  onChange={(e) => {
                                                    const val = Math.max(
                                                      variant.materialMinOverride,
                                                      Number(e.target.value) ||
                                                        variant.materialMinOverride,
                                                    );
                                                    updateItemVariant(
                                                      trade.id,
                                                      item.id,
                                                      variant.id,
                                                      (v) => ({...v, materialMaxOverride: val}),
                                                    );
                                                  }}
                                                  className="w-full rounded border border-stone-300 bg-white px-1 py-1 text-right text-[11px] font-semibold tabular-nums dark:border-stone-700 dark:bg-stone-950 dark:text-white"
                                                />
                                                <input
                                                  type="number"
                                                  min={0}
                                                  title="Labor Min"
                                                  value={variant.laborMinOverride}
                                                  onChange={(e) => {
                                                    const val = Math.max(
                                                      0,
                                                      Number(e.target.value) || 0,
                                                    );
                                                    updateItemVariant(
                                                      trade.id,
                                                      item.id,
                                                      variant.id,
                                                      (v) => ({
                                                        ...v,
                                                        laborMinOverride: val,
                                                        laborMaxOverride: Math.max(
                                                          val,
                                                          v.laborMaxOverride,
                                                        ),
                                                      }),
                                                    );
                                                  }}
                                                  className="w-full rounded border border-stone-300 bg-white px-1 py-1 text-right text-[11px] font-semibold tabular-nums dark:border-stone-700 dark:bg-stone-950 dark:text-white"
                                                />
                                                <input
                                                  type="number"
                                                  min={variant.laborMinOverride}
                                                  title="Labor Max"
                                                  value={variant.laborMaxOverride}
                                                  onChange={(e) => {
                                                    const val = Math.max(
                                                      variant.laborMinOverride,
                                                      Number(e.target.value) ||
                                                        variant.laborMinOverride,
                                                    );
                                                    updateItemVariant(
                                                      trade.id,
                                                      item.id,
                                                      variant.id,
                                                      (v) => ({...v, laborMaxOverride: val}),
                                                    );
                                                  }}
                                                  className="w-full rounded border border-stone-300 bg-white px-1 py-1 text-right text-[11px] font-semibold tabular-nums dark:border-stone-700 dark:bg-stone-950 dark:text-white"
                                                />
                                              </div>
                                              <div className="flex items-center justify-end sm:col-span-1">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    removeItemVariant(trade.id, item.id, variant.id)
                                                  }
                                                  aria-label="Remove variant"
                                                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-stone-200 text-stone-500 hover:border-red-300 hover:text-red-600 dark:border-stone-700 dark:text-stone-400"
                                                >
                                                  <Trash2 className="h-3 w-3" />
                                                </button>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>

                                    {item.active && itemPreview && (
                                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] text-stone-600 tabular-nums dark:border-stone-800 dark:bg-stone-900/80 dark:text-stone-300">
                                        <span>
                                          Live ({safeArea} m² · ×{combinedMultiplier.toFixed(2)}):{' '}
                                          <strong className="text-stone-900 dark:text-white">
                                            {itemPreview.qty} {item.unitType}
                                          </strong>{' '}
                                          × ETB{' '}
                                          {formatEtb(
                                            itemPreview.materialUnitMin + itemPreview.laborUnitMin,
                                          )}
                                          –
                                          {formatEtb(
                                            itemPreview.materialUnitMax + itemPreview.laborUnitMax,
                                          )}
                                        </span>
                                        <span className="font-bold text-[#0369A1] dark:text-[#7DD3FC]">
                                          = ETB {formatEtb(itemPreview.minTotal)}–
                                          {formatEtb(itemPreview.maxTotal)}
                                        </span>
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            );
                          })
                          )}
                        </div>
                      )}
                    </div>

                    {/* Admin-Decided Labor Payment Type Selector */}
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50/70 px-3 py-2 dark:border-stone-800 dark:bg-stone-900/50">
                      <span className="text-xs font-bold text-stone-700 dark:text-stone-200">
                        {adminLang === 'en'
                          ? 'Trade Labor Fallback Mode'
                          : 'የስራ የእጅ ዋጋ ስሌት አይነት'}
                      </span>
                      <div className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5 dark:border-stone-700 dark:bg-stone-950">
                        {(
                          [
                            {value: 'per_day', label: 'Per Day (ETB/day)'},
                            {value: 'per_sqm', label: 'Per Area (ETB/m²)'},
                          ] as Array<{value: LaborBillingMode; label: string}>
                        ).map((modeOpt) => {
                          const isSelected = trade.laborBillingMode === modeOpt.value;
                          return (
                            <button
                              key={modeOpt.value}
                              type="button"
                              onClick={() =>
                                updateTrade(trade.id, (prev) => ({
                                  ...prev,
                                  laborBillingMode: modeOpt.value,
                                }))
                              }
                              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                                isSelected
                                  ? 'bg-[#0284C7] text-white dark:bg-[#FACC15] dark:text-stone-950'
                                  : 'text-stone-600 hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:text-stone-400 dark:hover:bg-transparent dark:hover:text-[#FACC15]'
                              }`}
                            >
                              {modeOpt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* A. Per-Day Labor Rates + Duration Days + Crew */}
                    <div
                      className={`mt-3 rounded-lg border p-3 transition ${
                        trade.laborBillingMode === 'per_day'
                          ? 'border-[#CA8A04]/55 bg-[#FEF3C7]/45 dark:border-[#38BDF8]/45 dark:bg-[#38BDF8]/[0.06]'
                          : 'border-stone-200 dark:border-stone-800'
                      }`}
                    >
                      <p className="mb-2 text-xs font-bold text-stone-700 dark:text-stone-200">
                        Schedule & Per-Day Rate (Daily Wage × Crew × Days)
                      </p>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                            Labor Min / Day
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={50}
                            value={trade.laborMinPerDay}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              updateTrade(trade.id, (prev) => ({
                                ...prev,
                                laborMinPerDay: val,
                                laborMaxPerDay: Math.max(val, prev.laborMaxPerDay),
                              }));
                            }}
                            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                            Labor Max / Day
                          </label>
                          <input
                            type="number"
                            min={trade.laborMinPerDay}
                            step={50}
                            value={trade.laborMaxPerDay}
                            onChange={(e) => {
                              const val = Math.max(
                                trade.laborMinPerDay,
                                Number(e.target.value) || trade.laborMinPerDay,
                              );
                              updateTrade(trade.id, (prev) => ({
                                ...prev,
                                laborMaxPerDay: val,
                              }));
                            }}
                            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                            Base Days (100 m²)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={365}
                            step={1}
                            value={trade.baseDays}
                            onChange={(e) =>
                              updateTrade(trade.id, (prev) => ({
                                ...prev,
                                baseDays: Math.max(1, Math.round(Number(e.target.value) || 1)),
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                            Crew Size (Workers)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={50}
                            step={1}
                            value={trade.crewSize}
                            onChange={(e) =>
                              updateTrade(trade.id, (prev) => ({
                                ...prev,
                                crewSize: Math.max(1, Math.round(Number(e.target.value) || 1)),
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                          />
                        </div>
                      </div>
                    </div>

                    {/* B. Per-Area (m²) Labor Rates */}
                    <div
                      className={`mt-3 rounded-lg border p-3 transition ${
                        trade.laborBillingMode === 'per_sqm'
                          ? 'border-[#0284C7]/60 bg-[#E0F2FE]/45 dark:border-[#FACC15]/40 dark:bg-[#FACC15]/[0.04]'
                          : 'border-stone-200 dark:border-stone-800'
                      }`}
                    >
                      <p className="mb-2 text-xs font-bold text-stone-700 dark:text-stone-200">
                        Per-Area Contract Rate Fallback (ETB / m²)
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                            Labor Min / m² (ETB)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={25}
                            value={trade.laborMinPerSqm}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              updateTrade(trade.id, (prev) => ({
                                ...prev,
                                laborMinPerSqm: val,
                                laborMaxPerSqm: Math.max(val, prev.laborMaxPerSqm),
                              }));
                            }}
                            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                            Labor Max / m² (ETB)
                          </label>
                          <input
                            type="number"
                            min={trade.laborMinPerSqm}
                            step={25}
                            value={trade.laborMaxPerSqm}
                            onChange={(e) => {
                              const val = Math.max(
                                trade.laborMinPerSqm,
                                Number(e.target.value) || trade.laborMinPerSqm,
                              );
                              updateTrade(trade.id, (prev) => ({
                                ...prev,
                                laborMaxPerSqm: val,
                              }));
                            }}
                            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Linked Database Materials Recipe */}
                    <div className="mt-4 rounded-lg border border-stone-200 bg-stone-50/70 p-3 dark:border-stone-800 dark:bg-stone-900/40">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-stone-800 dark:text-stone-100">
                          Linked Database Materials (Fallback Units per 1 m²)
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            updateTrade(trade.id, (prev) => ({
                              ...prev,
                              materials: [
                                ...prev.materials,
                                {
                                  materialId: materials[0]?.id ?? '',
                                  categoryFallback: materials[0]?.categoryId ?? 'cement',
                                  unitsPerSqm: 0.2,
                                },
                              ],
                            }))
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-[#CA8A04]/45 bg-[#FEF3C7]/75 px-2.5 py-1 text-xs font-semibold text-[#A16207] transition hover:border-[#CA8A04] hover:bg-[#CA8A04] hover:text-white whitespace-nowrap shrink-0 dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add Material</span>
                        </button>
                      </div>

                      {trade.materials.length === 0 ? (
                        <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
                          No database materials linked yet — itemized work lines supply pricing.
                        </p>
                      ) : (
                        <div className="mt-2.5 space-y-2">
                          {trade.materials.map((rec, rIdx) => {
                            const linePreview = liveMats.lines[rIdx];
                            return (
                              <div
                                key={`${trade.id}-mat-${rIdx}`}
                                className="rounded-lg border border-stone-200 bg-white p-2.5 dark:border-stone-800 dark:bg-stone-950"
                              >
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                                  <div className="sm:col-span-6">
                                    <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                      DB Material
                                    </label>
                                    <select
                                      value={rec.materialId}
                                      onChange={(e) => {
                                        const chosenId = e.target.value;
                                        const chosenMat = materials.find((m) => m.id === chosenId);
                                        updateTrade(trade.id, (prev) => ({
                                          ...prev,
                                          materials: prev.materials.map((item, itemIdx) =>
                                            itemIdx === rIdx
                                              ? {
                                                  ...item,
                                                  materialId: chosenId,
                                                  categoryFallback:
                                                    chosenMat?.categoryId ?? item.categoryFallback,
                                                }
                                              : item,
                                          ),
                                        }));
                                      }}
                                      className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                    >
                                      <option value="">
                                        — Use Category Average ({rec.categoryFallback}) —
                                      </option>
                                      {materials.map((m) => (
                                        <option key={m.id} value={m.id}>
                                          {materialPriceLabels.get(m.id) ?? m.name.en}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="sm:col-span-3">
                                    <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                      Fallback Category
                                    </label>
                                    <select
                                      value={rec.categoryFallback}
                                      onChange={(e) =>
                                        updateTrade(trade.id, (prev) => ({
                                          ...prev,
                                          materials: prev.materials.map((item, itemIdx) =>
                                            itemIdx === rIdx
                                              ? {
                                                  ...item,
                                                  categoryFallback:
                                                    e.target.value as SupplierCategory,
                                                }
                                              : item,
                                          ),
                                        }))
                                      }
                                      className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-xs text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                    >
                                      {CATEGORY_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                          {opt.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="sm:col-span-2">
                                    <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                                      Units / m²
                                    </label>
                                    <input
                                      type="number"
                                      min={0.001}
                                      step={0.01}
                                      value={rec.unitsPerSqm}
                                      onChange={(e) => {
                                        const val = Math.max(0.001, Number(e.target.value) || 0.01);
                                        updateTrade(trade.id, (prev) => ({
                                          ...prev,
                                          materials: prev.materials.map((item, itemIdx) =>
                                            itemIdx === rIdx ? {...item, unitsPerSqm: val} : item,
                                          ),
                                        }));
                                      }}
                                      className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-right text-xs font-semibold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                    />
                                  </div>

                                  <div className="flex items-end justify-end sm:col-span-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateTrade(trade.id, (prev) => ({
                                          ...prev,
                                          materials: prev.materials.filter(
                                            (_, itemIdx) => itemIdx !== rIdx,
                                          ),
                                        }))
                                      }
                                      aria-label="Remove material recipe row"
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-stone-200 text-stone-500 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-stone-700 dark:text-stone-400 dark:hover:border-red-900 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {linePreview && (
                                  <p className="mt-1.5 text-xs text-stone-500 tabular-nums dark:text-stone-400">
                                    DB rate:{' '}
                                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                                      ETB {formatEtb(linePreview.minUnitPrice)}–
                                      {formatEtb(linePreview.maxUnitPrice)}
                                    </span>{' '}
                                    /{linePreview.unitEn} × {rec.unitsPerSqm} ={' '}
                                    <span className="font-semibold text-[#0284C7] dark:text-[#FACC15]">
                                      ETB {formatEtb(linePreview.minCostPerSqm)}–
                                      {formatEtb(linePreview.maxCostPerSqm)} / m²
                                    </span>
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Live Calculated Trade Total Bar */}
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#38BDF8]/25 bg-[#141413] px-3.5 py-2.5 text-xs text-white dark:border-[#FACC15]/25 dark:bg-stone-900">
                      <span className="text-stone-300 tabular-nums">
                        {safeArea} m² Live →{' '}
                        <span className="text-[#7DD3FC]">
                          Mat: ETB {formatEtb(displayMatMin)}–{formatEtb(displayMatMax)}
                        </span>{' '}
                        ·{' '}
                        <span className="text-[#FDE047]">
                          Labor: ETB {formatEtb(displayLabMin)}–{formatEtb(displayLabMax)}
                        </span>
                        {previewRow && previewRow.quotedItemCount > 0 && (
                          <span className="text-stone-300">
                            {' '}
                            · +{previewRow.quotedItemCount} quality-quoted
                          </span>
                        )}
                      </span>
                      <span className="font-bold text-[#FACC15] tabular-nums dark:text-[#38BDF8]">
                        {!trade.active && (
                          <span className="mr-1.5 text-stone-400 font-medium">
                            (Hidden)
                          </span>
                        )}
                        {displayMatMin + displayLabMin > 0 || displayMatMax + displayLabMax > 0
                          ? `Total: ETB ${formatEtb(displayMatMin + displayLabMin)}–${formatEtb(
                              displayMatMax + displayLabMax,
                            )}`
                          : 'Quote by Spec'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Property & Finish Tier Multipliers */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Property Multipliers */}
            <div className="rounded-xl border border-[#0284C7]/30 bg-white p-5 dark:border-[#38BDF8]/30 dark:bg-stone-950">
              <h2 className="font-display text-base font-semibold tracking-tight text-[#0369A1] dark:text-[#7DD3FC]">
                {adminLang === 'en'
                  ? '2. Property Type Multipliers'
                  : '2. የንብረት አይነት ማባዣ'}
              </h2>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Scales material usage and duration days for villas or multi-story G+ buildings.
              </p>

              <div className="mt-4 space-y-3">
                {config.propertyMultipliers.map((pm) => (
                  <div
                    key={pm.id}
                    className="grid grid-cols-12 items-center gap-3 rounded-lg border border-stone-200 p-3 dark:border-stone-800"
                  >
                    <div className="col-span-8">
                      <p className="text-xs font-bold text-stone-900 dark:text-white">{pm.id}</p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {pm.labelEn} · {pm.labelAm}
                      </p>
                    </div>
                    <div className="col-span-4">
                      <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                        Multiplier (×)
                      </label>
                      <input
                        type="number"
                        min={0.5}
                        max={5}
                        step={0.02}
                        value={pm.multiplier}
                        onChange={(e) => {
                          const val = Math.max(0.5, Math.min(5, Number(e.target.value) || 1));
                          setDirty(true);
                          setConfig((prev) => ({
                            ...prev,
                            propertyMultipliers: prev.propertyMultipliers.map((item) =>
                              item.id === pm.id ? {...item, multiplier: val} : item,
                            ),
                          }));
                        }}
                        className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-right text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Finish Tier Multipliers */}
            <div className="rounded-xl border border-[#CA8A04]/35 bg-white p-5 dark:border-[#FACC15]/30 dark:bg-stone-950">
              <h2 className="font-display text-base font-semibold tracking-tight text-[#A16207] dark:text-[#FACC15]">
                {adminLang === 'en'
                  ? '3. Finish Specification Tier Multipliers'
                  : '3. የፊኒሺንግ ጥራት ደረጃ ማባዣ'}
              </h2>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Adjusts finish complexity, material consumption, and crew workdays across tiers.
              </p>

              <div className="mt-4 space-y-3">
                {config.tierMultipliers.map((tm) => (
                  <div
                    key={tm.id}
                    className="grid grid-cols-12 items-center gap-3 rounded-lg border border-stone-200 p-3 dark:border-stone-800"
                  >
                    <div className="col-span-8">
                      <p className="text-xs font-bold text-stone-900 dark:text-white">
                        {tm.labelEn}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">{tm.descEn}</p>
                    </div>
                    <div className="col-span-4">
                      <label className="block text-xs font-semibold text-stone-500 dark:text-stone-400">
                        Multiplier (×)
                      </label>
                      <input
                        type="number"
                        min={0.5}
                        max={5}
                        step={0.02}
                        value={tm.multiplier}
                        onChange={(e) => {
                          const val = Math.max(0.5, Math.min(5, Number(e.target.value) || 1));
                          setDirty(true);
                          setConfig((prev) => ({
                            ...prev,
                            tierMultipliers: prev.tierMultipliers.map((item) =>
                              item.id === tm.id ? {...item, multiplier: val} : item,
                            ),
                          }));
                        }}
                        className="mt-0.5 w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-right text-xs font-bold text-stone-900 tabular-nums dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
