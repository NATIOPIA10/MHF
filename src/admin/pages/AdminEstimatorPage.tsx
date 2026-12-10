import {useCallback, useEffect, useMemo, useState} from 'react';
import {Calculator, Clock, Layers, Plus, RotateCcw, Ruler, Save, Trash2} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import {
  calculateEstimatorTotals,
  computeSingleTradeLaborRange,
  computeTradeMaterialRatesPerSqm,
  formatEtb,
} from '../../data/estimatorFormula';
import {
  DEFAULT_ESTIMATOR_CONFIG,
  type EstimatorConfig,
  type EstimatorPropertyType,
  type EstimatorTradeConfig,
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

  const livePreviewTotals = useMemo(
    () =>
      calculateEstimatorTotals({
        config,
        materials,
        prices,
        propertyType: previewProperty,
        areaSqm: previewArea,
        finishTier: previewTier,
        supplyMode: 'turnkey',
        selectedTrades: config.trades.filter((t) => t.active).map((t) => t.id),
      }),
    [config, materials, prices, previewArea, previewProperty, previewTier],
  );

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
        ? `Applied ETB ${formatEtb(safeMin)}–${formatEtb(safeMax)} / day to all trades. Click Save to persist.`
        : `በቀን ETB ${formatEtb(safeMin)}–${formatEtb(safeMax)} ለሁሉም ስራዎች ተተግብሯል። ለማስቀመጥ "Save" ይጫኑ።`,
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
          ? 'Daily labor base rates & DB material formulas saved.'
          : 'የየቀኑ የእጅ ዋጋ ተመኖች እና የቁሳቁስ ስሌት ተቀምጠዋል።',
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
    setConfig((prev) => ({
      ...JSON.parse(JSON.stringify(DEFAULT_ESTIMATOR_CONFIG)),
      trades: DEFAULT_ESTIMATOR_CONFIG.trades.map((defTrade) => {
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
  };

  return (
    <div>
      <PageHeader
        title={
          adminLang === 'en'
            ? 'Estimator Labor (Per Day & Per m²) & Material Formula'
            : 'የወጪ ማስያ የእጅ ዋጋ (በቀን እና በካሬ) እና ቁሳቁስ ቀመር'
        }
        subtitle={
          adminLang === 'en'
            ? 'Decide each trade’s labor payment type (Per Day vs Per m²), configure rates and crew days, and map live database materials.'
            : 'ለእያንዳንዱ ስራ የእጅ ዋጋ ክፍያ አይነት (በቀን ወይም በካሬ)፣ ተመኖችን፣ የሰራተኛ ቀናትን እና የዳታቤዝ ቁሳቁሶችን ይወስኑ።'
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
              <span>{adminLang === 'en' ? 'Restore Default Rates' : 'ነባሪ ተመኖችን መልስ'}</span>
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
                    ? 'Dual Labor Payment Formula (Per Day & Per m²) + Live DB Materials'
                    : 'ሁለት አይነት የእጅ ዋጋ ስሌት (በቀን እና በካሬ) + ቀጥታ የዳታቤዝ ቁሳቁስ'}
                </h2>
                <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
                  {adminLang === 'en'
                    ? 'Every quote combines live supplier database prices with your chosen labor payment method per trade.'
                    : 'እያንዳንዱ ግምት ቀጥታ የአቅራቢዎችን የቁሳቁስ ዋጋ እና በአድሚን የተመረጠውን የእጅ ዋጋ ስሌት ያዋህዳል።'}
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
            {/* 1. Live DB Materials */}
            <div className="p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0369A1] dark:text-[#7DD3FC]">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0284C7] text-white dark:bg-[#38BDF8] dark:text-[#0B0B0A]">
                  <Layers className="h-3.5 w-3.5" />
                </span>
                <span>
                  {adminLang === 'en' ? '1. Live DB Materials' : '1. ቀጥታ የዳታቤዝ ቁሳቁስ'}
                </span>
              </div>
              <div className="mt-2.5 rounded-lg border border-[#0284C7]/25 bg-[#E0F2FE]/55 px-3 py-2 font-mono text-xs font-semibold text-[#0369A1] tabular-nums dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC]">
                Σ(Units/m² × DB Price) × Multipliers × Area
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                {adminLang === 'en'
                  ? 'Reads live in-stock supplier catalog ETB prices (or category average fallback).'
                  : 'ወቅታዊ የአቅራቢዎችን የብር ዋጋ በቀጥታ ከዳታቤዝ ያነባል።'}
              </p>
            </div>

            {/* 2. Per-Day Labor */}
            <div className="p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#A16207] dark:text-[#FACC15]">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FEF3C7] text-[#A16207] ring-1 ring-[#CA8A04]/40 dark:bg-[#FACC15] dark:text-[#0B0B0A] dark:ring-0">
                  <Clock className="h-3.5 w-3.5" />
                </span>
                <span>
                  {adminLang === 'en' ? '2. Labor — Per Day' : '2. የእጅ ዋጋ — በቀን'}
                </span>
              </div>
              <div className="mt-2.5 rounded-lg border border-[#CA8A04]/30 bg-[#FEF3C7]/65 px-3 py-2 font-mono text-xs font-semibold text-[#A16207] tabular-nums dark:border-[#FACC15]/30 dark:bg-[#FACC15]/10 dark:text-[#FACC15]">
                Workdays × Crew Size × ETB/day
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                {adminLang === 'en'
                  ? 'Workdays = Base Days × (Area ÷ 100) × Multipliers, multiplied by crew and daily wage.'
                  : 'የስራ ቀናት በስፋትና በጥራት ደረጃ ተባዝቶ በየቀኑ ክፍያ ይሰላል።'}
              </p>
            </div>

            {/* 3. Per-m² Labor */}
            <div className="p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-stone-900 dark:text-white">
                <span className="flex h-6 w-6 items-center justify-center rounded-md border border-[#CA8A04]/50 bg-[#141413] text-[#38BDF8] dark:border-[#38BDF8]/50 dark:text-[#FACC15]">
                  <Ruler className="h-3.5 w-3.5" />
                </span>
                <span>
                  {adminLang === 'en' ? '3. Labor — Per Area (m²)' : '3. የእጅ ዋጋ — በካሬ (m²)'}
                </span>
              </div>
              <div className="mt-2.5 rounded-lg border border-stone-200/80 bg-gradient-to-r from-[#E0F2FE]/35 to-[#FEF3C7]/35 px-3 py-2 font-mono text-xs font-semibold text-stone-800 tabular-nums dark:border-stone-800 dark:from-[#FACC15]/[0.08] dark:to-[#38BDF8]/[0.08] dark:text-stone-200">
                ETB/m² × Multipliers × Area
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                {adminLang === 'en'
                  ? 'Contract workmanship priced per m², scaled by property type and finish tier.'
                  : 'በካሬ ሜትር ቋሚ ውል የተመደበ የእጅ ዋጋ በንብረትና ጥራት ደረጃ ተባዝቶ ይሰላል።'}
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
              Apply a standard daily labor min/max rate across all 6 trades at once, or customize per trade below.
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
              className="rounded-lg border border-[#0284C7] bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white transition hover:border-[#0369A1] hover:bg-[#0369A1] disabled:opacity-50 dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:border-yellow-300 dark:hover:bg-yellow-300"
            >
              {adminLang === 'en' ? 'Apply to All Trades' : 'ለሁሉም ስራዎች ተግብር'}
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-stone-200 bg-white p-10 text-center text-xs font-semibold text-stone-500 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-400">
          Loading daily labor base rates & material prices...
        </div>
      ) : (
        <div className="space-y-8">
          {/* Section 1: Trade Labor Rates + DB Material Recipes + Live Calculation Controls */}
          <div className="space-y-4">
            <div className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-950">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold tracking-tight text-stone-900 sm:text-lg dark:text-white">
                    {adminLang === 'en'
                      ? '1. Finishing Trades: Per-Day & Per-m² Labor Rates + Material Formulas'
                      : '1. የስራ ዘርፎች፡ በቀን እና በካሬ የእጅ ዋጋ እና የቁሳቁስ ስሌት'}
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    {adminLang === 'en'
                      ? 'Test live real-data calculations below across any floor area, property type, and finish tier.'
                      : 'በማንኛውም ስፋት፣ የንብረት አይነት እና የጥራት ደረጃ ቀጥታ የዳታቤዝ ስሌቱን ከታች ይመልከቱ።'}
                  </p>
                </div>

                {/* Live Combined Total Readout across all visible trades */}
                <div className="rounded-xl border border-[#CA8A04]/55 bg-[#141413] px-4 py-2.5 text-white shadow-sm dark:border-[#38BDF8]/50">
                  <p className="text-xs font-semibold tracking-wider text-stone-300 uppercase">
                    {adminLang === 'en'
                      ? `Live Combined Total (${livePreviewTotals.safeArea} m² · ×${(
                          livePreviewTotals.propMultiplier * livePreviewTotals.tierMultiplier
                        ).toFixed(2)})`
                      : `ጠቅላላ የዳታቤዝ ስሌት (${livePreviewTotals.safeArea} ካሬ)`}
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
              {config.trades.map((trade) => {
                const combinedMultiplier =
                  livePreviewTotals.propMultiplier * livePreviewTotals.tierMultiplier;
                const safeArea = livePreviewTotals.safeArea;
                const liveMats = computeTradeMaterialRatesPerSqm(trade, materials, prices);
                const refMatMin = Math.round(
                  liveMats.materialMinPerSqm * combinedMultiplier * safeArea,
                );
                const refMatMax = Math.round(
                  liveMats.materialMaxPerSqm * combinedMultiplier * safeArea,
                );
                const liveLabor = computeSingleTradeLaborRange({
                  trade,
                  safeArea,
                  combinedMultiplier,
                });
                const refLaborMin = liveLabor.laborTotalMin;
                const refLaborMax = liveLabor.laborTotalMax;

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
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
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
                          <div>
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

                    {/* Admin-Decided Labor Payment Type Selector */}
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50/70 px-3 py-2 dark:border-stone-800 dark:bg-stone-900/50">
                      <span className="text-xs font-bold text-stone-700 dark:text-stone-200">
                        {adminLang === 'en'
                          ? 'Labor Payment Type (Admin Sets)'
                          : 'የእጅ ዋጋ ክፍያ አይነት (በአድሚን የሚወሰን)'}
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
                        Per-Day Rate Settings (Daily Wage × Crew × Days)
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
                        Per-Area Contract Rate Settings (ETB / m²)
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
                          Linked Database Materials (Units per 1 m²)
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
                          className="inline-flex items-center gap-1 rounded-md border border-[#CA8A04]/45 bg-[#FEF3C7]/75 px-2.5 py-1 text-xs font-semibold text-[#A16207] transition hover:border-[#CA8A04] hover:bg-[#CA8A04] hover:text-white dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add Material</span>
                        </button>
                      </div>

                      {trade.materials.length === 0 ? (
                        <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
                          No database materials linked yet — only Daily Labor Rate applies.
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
                                          materials: prev.materials.map((item, idx) =>
                                            idx === rIdx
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
                                          materials: prev.materials.map((item, idx) =>
                                            idx === rIdx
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
                                          materials: prev.materials.map((item, idx) =>
                                            idx === rIdx ? {...item, unitsPerSqm: val} : item,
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
                                          materials: prev.materials.filter((_, idx) => idx !== rIdx),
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
                          Mat: ETB {formatEtb(refMatMin)}–{formatEtb(refMatMax)}
                        </span>{' '}
                        ·{' '}
                        <span className="text-[#FDE047]">
                          {liveLabor.effectiveLaborMode === 'per_sqm'
                            ? `Labor (Per m²: ${formatEtb(trade.laborMinPerSqm)}–${formatEtb(trade.laborMaxPerSqm)}/m² × ${combinedMultiplier.toFixed(2)}): ETB ${formatEtb(refLaborMin)}–${formatEtb(refLaborMax)}`
                            : `Labor (${liveLabor.durationDays}d × ${liveLabor.crewSize} crew × ${formatEtb(trade.laborMinPerDay)}–${formatEtb(trade.laborMaxPerDay)}/day): ETB ${formatEtb(refLaborMin)}–${formatEtb(refLaborMax)}`}
                        </span>
                      </span>
                      <span className="font-bold text-[#FACC15] tabular-nums dark:text-[#38BDF8]">
                        Total: ETB {formatEtb(refMatMin + refLaborMin)}–
                        {formatEtb(refMatMax + refLaborMax)}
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
