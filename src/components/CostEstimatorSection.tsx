import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import {useAppContext} from '../context/AppContext';
import {
  buildInitialItemSelections,
  calculateItemizedEstimatorTotals,
  computeDefaultItemQty,
  computeEffectiveItemRates,
  formatEstimatorUnitLabel,
  formatEtb,
  formatItemizedEstimateQuoteMessage,
  resyncItemQuantitiesForArea,
  type EstimatorSupplyMode,
  type ItemSelectionMap,
} from '../data/estimatorFormula';
import type {EstimatorPropertyType, FinishTierId} from '../data/finishingData';

const AREA_PRESETS = [75, 120, 200, 350];
const DEFAULT_TRADE_IDS = [
  'gypsum-board',
  'ceramic-skirting',
  'electrical-fitting',
  'internal-painting',
];

interface CostEstimatorSectionProps {
  lang: 'en' | 'am';
}

export function CostEstimatorSection({lang}: CostEstimatorSectionProps) {
  const {publicData, requestQuote} = useAppContext();
  const {estimatorConfig, materials, prices} = publicData;

  const activeTrades = useMemo(
    () =>
      estimatorConfig.trades
        .filter((tr) => tr.active !== false)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [estimatorConfig.trades],
  );

  const [propertyType, setPropertyType] = useState<EstimatorPropertyType>('Apartment');
  const [areaSqm, setAreaSqm] = useState<number>(120);
  const [finishTier, setFinishTier] = useState<FinishTierId>('modern');
  const [supplyMode, setSupplyMode] = useState<EstimatorSupplyMode>('turnkey');
  const [selectedTrades, setSelectedTrades] = useState<string[]>(DEFAULT_TRADE_IDS);
  const [itemSelections, setItemSelections] = useState<ItemSelectionMap>(() =>
    buildInitialItemSelections(estimatorConfig, 120, DEFAULT_TRADE_IDS),
  );
  const [hasCustomItemQty, setHasCustomItemQty] = useState(false);
  const [lastSyncedArea, setLastSyncedArea] = useState<number>(120);
  const [expandedTrades, setExpandedTrades] = useState<Record<string, boolean>>({});
  const [showMaterialBreakdown, setShowMaterialBreakdown] = useState(false);

  // Keep selectedTrades & itemSelections in sync if Admin edits/toggles trades & items
  useEffect(() => {
    const activeIds = new Set(activeTrades.map((t) => t.id));
    let nextSelected: string[] = [];
    setSelectedTrades((prev) => {
      const filtered = prev.filter((id) => activeIds.has(id));
      if (filtered.length > 0 || activeTrades.length === 0) {
        nextSelected = filtered;
        return filtered.length === prev.length ? prev : filtered;
      }
      const validDefaults = DEFAULT_TRADE_IDS.filter((id) => activeIds.has(id));
      nextSelected =
        validDefaults.length > 0 ? validDefaults : activeTrades.slice(0, 4).map((t) => t.id);
      return nextSelected;
    });

    setItemSelections((prev) =>
      buildInitialItemSelections(
        estimatorConfig,
        areaSqm,
        nextSelected.length > 0 ? nextSelected : undefined,
        prev,
      ),
    );
  }, [activeTrades, estimatorConfig]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyAreaChange = (nextAreaRaw: number) => {
    const nextArea = Math.max(20, Math.min(2500, Math.round(nextAreaRaw) || 20));
    setAreaSqm(nextArea);
    if (!hasCustomItemQty) {
      setItemSelections((prev) => resyncItemQuantitiesForArea(estimatorConfig, prev, nextArea));
      setLastSyncedArea(nextArea);
    }
  };

  const handleResyncToArea = () => {
    setItemSelections((prev) => resyncItemQuantitiesForArea(estimatorConfig, prev, areaSqm));
    setHasCustomItemQty(false);
    setLastSyncedArea(areaSqm);
  };

  const toggleTrade = (tradeId: string) => {
    const tradeObj = activeTrades.find((t) => t.id === tradeId);
    const willSelect = !selectedTrades.includes(tradeId);
    setSelectedTrades((prev) =>
      willSelect ? [...prev, tradeId] : prev.filter((item) => item !== tradeId),
    );

    if (tradeObj?.items && tradeObj.items.length > 0) {
      setItemSelections((prev) => {
        const next = {...prev};
        for (const item of tradeObj.items!) {
          if (item.active === false) continue;
          const existing = next[item.id];
          next[item.id] = existing
            ? {...existing, selected: willSelect}
            : {
                selected: willSelect,
                qty: computeDefaultItemQty(item, areaSqm),
                variantId: item.variants?.[0]?.id,
              };
        }
        return next;
      });
    }

    if (willSelect) {
      setExpandedTrades((prev) => ({...prev, [tradeId]: true}));
    }
  };

  const toggleSelectAllTrades = () => {
    const selectingAll = selectedTrades.length !== activeTrades.length;
    const nextTrades = selectingAll ? activeTrades.map((t) => t.id) : [];
    setSelectedTrades(nextTrades);
    setItemSelections((prev) => {
      const next = {...prev};
      for (const trade of activeTrades) {
        for (const item of trade.items ?? []) {
          if (item.active === false) continue;
          const cur = next[item.id];
          if (cur) {
            next[item.id] = {...cur, selected: selectingAll};
          }
        }
      }
      return next;
    });
  };

  const updateItemEntry = (
    itemId: string,
    patch: Partial<{selected: boolean; qty: number; variantId: string}>,
    isQtyEdit = false,
  ) => {
    if (isQtyEdit) {
      setHasCustomItemQty(true);
    }
    setItemSelections((prev) => {
      const current = prev[itemId] ?? {selected: true, qty: 1};
      return {
        ...prev,
        [itemId]: {
          ...current,
          ...patch,
        },
      };
    });
  };

  const handleReset = () => {
    setPropertyType('Apartment');
    setAreaSqm(120);
    setFinishTier('modern');
    setSupplyMode('turnkey');
    const activeIds = new Set(activeTrades.map((t) => t.id));
    const validDefaults = DEFAULT_TRADE_IDS.filter((id) => activeIds.has(id));
    const nextSelected =
      validDefaults.length > 0 ? validDefaults : activeTrades.slice(0, 4).map((t) => t.id);
    setSelectedTrades(nextSelected);
    setItemSelections(buildInitialItemSelections(estimatorConfig, 120, nextSelected));
    setHasCustomItemQty(false);
    setLastSyncedArea(120);
    setExpandedTrades({});
  };

  const calculation = useMemo(
    () =>
      calculateItemizedEstimatorTotals({
        config: estimatorConfig,
        materials,
        prices,
        propertyType,
        areaSqm,
        finishTier,
        supplyMode,
        selectedTrades,
        itemSelections,
      }),
    [
      estimatorConfig,
      materials,
      prices,
      propertyType,
      areaSqm,
      finishTier,
      supplyMode,
      selectedTrades,
      itemSelections,
    ],
  );

  // Keep a lookup map of each trade's itemized calculation for inline previews
  const breakdownByTradeId = useMemo(() => {
    const map = new Map<string, (typeof calculation.breakdown)[number]>();
    for (const row of calculation.breakdown) {
      map.set(row.trade.id, row);
    }
    return map;
  }, [calculation.breakdown]);

  const combinedMultiplier = calculation.propMultiplier * calculation.tierMultiplier;

  const handleSendToQuote = () => {
    if (calculation.breakdown.length === 0) return;

    const tierMeta = estimatorConfig.tierMultipliers.find((t) => t.id === finishTier);
    const propMeta = estimatorConfig.propertyMultipliers.find((p) => p.id === propertyType);
    const propertyLabel =
      (lang === 'en' ? propMeta?.labelEn : propMeta?.labelAm) ?? propertyType;
    const finishTierLabel =
      (lang === 'en' ? tierMeta?.labelEn : tierMeta?.labelAm) ?? finishTier;

    const message = formatItemizedEstimateQuoteMessage({
      result: calculation,
      lang,
      propertyLabel,
      finishTierLabel,
      supplyMode,
    });

    const mappedStyle =
      finishTier === 'executive'
        ? 'Luxury'
        : finishTier === 'modern'
          ? 'Classic'
          : 'Medium / Standard';
    const mappedCategory = propertyType === 'Commercial' ? 'Commercial' : 'Residential';

    requestQuote({
      propertyType,
      propertyCategory: mappedCategory,
      areaSqm: String(calculation.safeArea),
      desiredStyle: mappedStyle,
      trades: selectedTrades,
      message,
    });

    const el = document.getElementById('contact');
    el?.scrollIntoView({behavior: 'smooth'});
  };

  const needsAreaResync = hasCustomItemQty && lastSyncedArea !== areaSqm;

  return (
    <section
      id="estimator"
      className="w-full border-b border-stone-200 px-3.5 py-12 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20 dark:border-stone-800"
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left Column: Configurator */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-white/60 bg-[#FAF9F6]/72 p-5 shadow-sm backdrop-blur-md sm:p-6 dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:shadow-none dark:backdrop-blur-none">
            <p className="text-xs font-semibold tracking-wide text-[#0284C7] dark:text-[#38BDF8]">
              {lang === 'en'
                ? 'Itemized Multi-Unit Cost Estimator'
                : 'ዝርዝር የፊኒሺንግ ወጪ ማስያ'}
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
              {lang === 'en'
                ? 'Estimate your finishing budget in ETB.'
                : 'የቤትዎን የፊኒሺንግ ወጪ በብር ይገምቱ።'}
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-300">
              {lang === 'en'
                ? 'Choose your property type, floor area, finish tier, and customize individual work lines by square meter (m²), linear meter (m), or electrical point with material origin options.'
                : 'የንብረት አይነት፣ ስፋት እና የጥራት ደረጃ ይምረጡ፤ እንዲሁም እያንዳንዱን የስራ ዝርዝር በካሬ (m²)፣ በሜትር (m) ወይም በነጥብ (point) ከእቃ ምርጫ ጋር ያስተካክሉ።'}
            </p>
          </div>

          <div className="mt-8 space-y-6 rounded-2xl border border-stone-900/12 bg-white/80 p-4 shadow-sm backdrop-blur-md sm:p-7 dark:border-white/12 dark:bg-white/[0.04]">
            {/* 1. Property Type */}
            <div>
              <span className="block text-xs font-semibold text-stone-700 dark:text-stone-200">
                {lang === 'en' ? '1. Property Type' : '1. የንብረት / ቤት አይነት'}
              </span>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-2">
                {estimatorConfig.propertyMultipliers.map((opt) => {
                  const active = propertyType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPropertyType(opt.id)}
                      className={`min-h-[44px] rounded-xl border px-2.5 py-2 text-center text-xs font-semibold leading-tight transition-colors sm:px-3.5 sm:py-2.5 sm:text-left sm:text-sm ${
                        active
                          ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                          : 'border-stone-900/12 bg-white text-stone-700 hover:border-[#0284C7]/65 hover:bg-[#E0F2FE]/60 hover:text-[#0369A1] dark:border-white/12 dark:bg-white/[0.03] dark:text-stone-200 dark:hover:border-white/30 dark:hover:bg-white/[0.06] dark:hover:text-white'
                      }`}
                    >
                      {lang === 'en' ? opt.labelEn : opt.labelAm}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Floor Area (m2) */}
            <div className="border-t border-stone-200 pt-5 dark:border-stone-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="estimator-area-range"
                  className="text-xs font-semibold text-stone-700 dark:text-stone-200"
                >
                  {lang === 'en' ? '2. Interior Floor Area (m²)' : '2. የውስጥ ስፋት (ካሬ ሜትር)'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="estimator-area-number"
                    type="number"
                    min={20}
                    max={2500}
                    aria-label={lang === 'en' ? 'Floor area in square meters' : 'ስፋት በካሬ ሜትር'}
                    value={areaSqm}
                    onChange={(e) => applyAreaChange(Number(e.target.value))}
                    className="min-h-[42px] w-24 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-right font-display text-base font-semibold text-[#141413] tabular-nums sm:min-h-0 sm:text-sm dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                  />
                  <span className="text-xs font-medium text-stone-500 dark:text-stone-400">m²</span>
                </div>
              </div>

              <input
                id="estimator-area-range"
                type="range"
                min={35}
                max={600}
                step={5}
                value={Math.min(600, Math.max(35, areaSqm))}
                onChange={(e) => applyAreaChange(Number(e.target.value))}
                className="mt-3 h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-stone-200 accent-[#CA8A04] sm:h-2 dark:bg-stone-800 dark:accent-[#FACC15]"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {AREA_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => applyAreaChange(preset)}
                      className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 sm:min-h-[34px] sm:px-2.5 sm:py-1 ${
                        areaSqm === preset
                          ? 'border-[#CA8A04] bg-amber-50 text-[#A16207] dark:border-[#FACC15] dark:bg-[#FACC15]/15 dark:text-[#FACC15]'
                          : 'border-stone-200 text-stone-600 hover:border-[#0284C7]/65 hover:bg-[#E0F2FE]/60 hover:text-[#0369A1] dark:border-stone-700 dark:text-stone-300 dark:hover:border-stone-500 dark:hover:bg-transparent dark:hover:text-stone-200'
                      }`}
                    >
                      {preset} m²
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleResyncToArea}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-left text-xs font-semibold transition-colors whitespace-normal sm:min-h-[34px] sm:whitespace-nowrap sm:shrink-0 cursor-pointer ${
                    needsAreaResync
                      ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0369A1] dark:border-[#38BDF8] dark:bg-[#38BDF8]/15 dark:text-[#7DD3FC]'
                      : 'border-stone-200 text-stone-600 hover:border-[#0284C7]/65 hover:text-[#0369A1] dark:border-stone-700 dark:text-stone-300 dark:hover:border-stone-500 dark:hover:text-white'
                  }`}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>
                    {lang === 'en' ? 'Re-sync Quantities to Area' : 'ብዛቶችን ከስፋቱ ጋር አስተካክል'}
                  </span>
                </button>
              </div>
            </div>

            {/* 3. Finish Tier & Supply Model */}
            <div className="grid grid-cols-1 gap-5 border-t border-stone-200 pt-5 sm:grid-cols-12 dark:border-stone-800">
              <div className="sm:col-span-7">
                <span className="block text-xs font-semibold text-stone-700 dark:text-stone-200">
                  {lang === 'en' ? '3. Finish Specification Tier' : '3. የፊኒሺንግ ጥራት ደረጃ'}
                </span>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {estimatorConfig.tierMultipliers.map((tier) => {
                    const active = finishTier === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setFinishTier(tier.id)}
                        className={`min-h-[54px] rounded-xl border px-3 py-2 text-left transition-colors ${
                          active
                            ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                            : 'border-stone-900/12 bg-white text-stone-800 hover:border-[#0284C7]/65 hover:bg-[#E0F2FE]/55 dark:border-white/12 dark:bg-white/[0.03] dark:text-stone-100 dark:hover:border-white/30 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <p className="text-xs font-semibold whitespace-normal sm:whitespace-nowrap">
                          {lang === 'en' ? tier.labelEn : tier.labelAm}
                        </p>
                        <p
                          className={`mt-0.5 text-[11px] leading-snug ${
                            active
                              ? 'text-stone-300 dark:text-[#141413]/80'
                              : 'text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          {lang === 'en' ? tier.descEn : tier.descAm}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-5">
                <span className="block text-xs font-semibold text-stone-700 dark:text-stone-200">
                  {lang === 'en' ? '4. Supply Scope' : '4. የቁሳቁስ አቅርቦት'}
                </span>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-1">
                  <button
                    type="button"
                    onClick={() => setSupplyMode('turnkey')}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      supplyMode === 'turnkey'
                        ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                        : 'border-stone-900/12 bg-white text-stone-700 hover:border-[#0284C7]/65 hover:bg-[#E0F2FE]/60 hover:text-[#0369A1] dark:border-white/12 dark:bg-white/[0.03] dark:text-stone-200 dark:hover:border-white/30 dark:hover:bg-white/[0.06] dark:hover:text-white'
                    }`}
                  >
                    {lang === 'en' ? 'Materials + Labor' : 'ቁሳቁስ እና የእጅ ዋጋ'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSupplyMode('labor')}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      supplyMode === 'labor'
                        ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                        : 'border-stone-900/12 bg-white text-stone-700 hover:border-[#0284C7]/65 hover:bg-[#E0F2FE]/60 hover:text-[#0369A1] dark:border-white/12 dark:bg-white/[0.03] dark:text-stone-200 dark:hover:border-white/30 dark:hover:bg-white/[0.06] dark:hover:text-white'
                    }`}
                  >
                    {lang === 'en' ? 'Labor Only (Client Supplies)' : 'የእጅ ዋጋ ብቻ'}
                  </button>
                </div>
              </div>
            </div>

            {/* 5. Trade & Itemized Scope Selection (01–10) */}
            <div className="border-t border-stone-200 pt-5 dark:border-stone-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                  {lang === 'en'
                    ? `5. Finishing Trades & Itemized Work Scope (01–${String(activeTrades.length).padStart(2, '0')})`
                    : `5. የስራ ዘርፎች እና ዝርዝር መለኪያዎች (01–${String(activeTrades.length).padStart(2, '0')})`}
                </span>
                <button
                  type="button"
                  onClick={toggleSelectAllTrades}
                  className="min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-semibold text-[#0284C7] transition-colors hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] whitespace-nowrap shrink-0 cursor-pointer dark:text-[#38BDF8] dark:hover:bg-white/[0.08] dark:hover:text-white"
                >
                  {selectedTrades.length === activeTrades.length
                    ? lang === 'en'
                      ? 'Clear all'
                      : 'ሁሉንም አጥፋ'
                    : lang === 'en'
                      ? `Select all ${activeTrades.length} trades`
                      : `ሁሉንም ${activeTrades.length} ስራዎች ምረጥ`}
                </button>
              </div>

              <div className="mt-3 space-y-2.5">
                {activeTrades.map((trade, tIdx) => {
                  const isTradeChecked = selectedTrades.includes(trade.id);
                  const numberCode =
                    trade.numberCode?.trim() || String(trade.sortOrder || tIdx + 1).padStart(2, '0');
                  const tradeBreakdown = breakdownByTradeId.get(trade.id);
                  const activeItems = (trade.items ?? [])
                    .filter((it) => it.active !== false)
                    .sort((a, b) => a.sortOrder - b.sortOrder);
                  const isExpanded =
                    expandedTrades[trade.id] !== undefined
                      ? expandedTrades[trade.id]
                      : isTradeChecked;

                  return (
                    <div
                      key={trade.id}
                      className={`rounded-xl border transition-colors ${
                        isTradeChecked
                          ? 'border-[#CA8A04]/70 bg-amber-50/40 dark:border-[#FACC15]/55 dark:bg-[#FACC15]/[0.06]'
                          : 'border-stone-900/12 bg-white dark:border-white/12 dark:bg-white/[0.02]'
                      }`}
                    >
                      {/* Trade Header Row */}
                      <div className="flex items-center justify-between gap-2 p-3 sm:px-4">
                        <button
                          type="button"
                          aria-pressed={isTradeChecked}
                          onClick={() => toggleTrade(trade.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                        >
                          <span
                            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                              isTradeChecked
                                ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                                : 'border-stone-300 bg-white dark:border-stone-600 dark:bg-stone-900'
                            }`}
                          >
                            {isTradeChecked && <Check className="h-3.5 w-3.5" />}
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="text-xs leading-snug font-semibold text-[#141413] sm:truncate sm:text-sm sm:leading-normal dark:text-white">
                              <span className="mr-1.5 font-display text-[#A16207] tabular-nums dark:text-[#FACC15]">
                                {numberCode}.
                              </span>
                              {lang === 'en' ? trade.labelEn : trade.labelAm}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-stone-500 tabular-nums dark:text-stone-400">
                              {isTradeChecked && tradeBreakdown
                                ? tradeBreakdown.minTotal > 0 || tradeBreakdown.maxTotal > 0
                                  ? `ETB ${formatEtb(tradeBreakdown.minTotal)}–${formatEtb(tradeBreakdown.maxTotal)}${
                                      tradeBreakdown.quotedItemCount > 0
                                        ? lang === 'en'
                                          ? ` · +${tradeBreakdown.quotedItemCount} quote item`
                                          : ` · +${tradeBreakdown.quotedItemCount} በጥናት`
                                        : ''
                                    }`
                                  : lang === 'en'
                                    ? 'Depends on Material Quality · Quote'
                                    : 'በእቃ ጥራት የሚወሰን · በጥናት'
                                : activeItems.length > 0
                                  ? lang === 'en'
                                    ? `${activeItems.length} specification item${activeItems.length > 1 ? 's' : ''}`
                                    : `${activeItems.length} ዝርዝር ስራዎች`
                                  : lang === 'en'
                                    ? 'Click to include in estimate'
                                    : 'በግምቱ ውስጥ ለማካተት ይጫኑ'}
                            </p>
                          </div>
                        </button>

                        {isTradeChecked && activeItems.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTrades((prev) => ({
                                ...prev,
                                [trade.id]: !isExpanded,
                              }))
                            }
                            aria-label={
                              isExpanded
                                ? lang === 'en'
                                  ? 'Collapse trade items'
                                  : 'ዝርዝሩን ደብቅ'
                                : lang === 'en'
                                  ? 'Expand trade items'
                                  : 'ዝርዝሩን ክፈት'
                            }
                            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-stone-200 text-stone-600 transition-colors hover:border-[#0284C7] hover:text-[#0369A1] cursor-pointer sm:h-8 sm:w-8 dark:border-stone-700 dark:text-stone-300 dark:hover:border-[#FACC15] dark:hover:text-[#FACC15]"
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>
                        )}
                      </div>

                      {/* Itemized Lines for Selected Trade */}
                      {isTradeChecked && isExpanded && activeItems.length > 0 && (
                        <div className="divide-y divide-stone-200/80 border-t border-stone-200/80 px-3 sm:px-4 dark:divide-stone-800 dark:border-stone-800">
                          {activeItems.map((item) => {
                            const sel = itemSelections[item.id] ?? {
                              selected: true,
                              qty: computeDefaultItemQty(item, areaSqm),
                              variantId: item.variants?.[0]?.id,
                            };
                            const lineCalc = tradeBreakdown?.itemLines.find(
                              (l) => l.item.id === item.id,
                            );
                            const effective = computeEffectiveItemRates(item, sel.variantId);
                            const unitShort = formatEstimatorUnitLabel(item.unitType, lang, true);
                            const isQuote =
                              item.pricingMode === 'quality_quote' || item.unitType === 'quote';
                            const unitMin = lineCalc
                              ? lineCalc.materialUnitMin + lineCalc.laborUnitMin
                              : (supplyMode === 'turnkey'
                                  ? Math.round(effective.materialMin * combinedMultiplier)
                                  : 0) + Math.round(effective.laborMin * combinedMultiplier);
                            const unitMax = lineCalc
                              ? lineCalc.materialUnitMax + lineCalc.laborUnitMax
                              : (supplyMode === 'turnkey'
                                  ? Math.round(effective.materialMax * combinedMultiplier)
                                  : 0) + Math.round(effective.laborMax * combinedMultiplier);

                            return (
                              <div key={item.id} className="py-3">
                                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                                  {/* Item checkbox & title */}
                                  <div className="min-w-0 flex-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateItemEntry(item.id, {selected: !sel.selected})
                                      }
                                      className="flex items-start gap-2.5 text-left cursor-pointer"
                                    >
                                      <span
                                        className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                          sel.selected
                                            ? 'border-[#0284C7] bg-[#0284C7] text-white dark:border-[#38BDF8] dark:bg-[#38BDF8] dark:text-[#0B0B0A]'
                                            : 'border-stone-300 bg-white dark:border-stone-600 dark:bg-stone-900'
                                        }`}
                                      >
                                        {sel.selected && <Check className="h-3 w-3" />}
                                      </span>
                                      <span
                                        className={`text-xs font-semibold leading-snug ${
                                          sel.selected
                                            ? 'text-[#141413] dark:text-stone-100'
                                            : 'text-stone-400 line-through dark:text-stone-500'
                                        }`}
                                      >
                                        {item.sectionCode && (
                                          <span className="mr-1.5 font-display text-[#A16207] tabular-nums dark:text-[#FACC15]">
                                            {item.sectionCode}
                                          </span>
                                        )}
                                        {lang === 'en' ? item.labelEn : item.labelAm}
                                      </span>
                                    </button>

                                    {isQuote ? (
                                      <div className="mt-1 pl-6.5">
                                        <p className="text-[11px] font-semibold text-[#A16207] dark:text-[#FACC15]">
                                          {lang === 'en'
                                            ? 'Depends on Material Quality · Quote'
                                            : 'በእቃ ጥራት የሚወሰን · በጥናት'}
                                        </p>
                                        {(item.qualityNotesEn || item.qualityNotesAm) && (
                                          <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                                            {lang === 'en'
                                              ? item.qualityNotesEn
                                              : item.qualityNotesAm}
                                          </p>
                                        )}
                                      </div>
                                    ) : (
                                      <p className="mt-1 pl-6.5 text-[11px] text-stone-500 tabular-nums dark:text-stone-400">
                                        {formatEtb(unitMin)}–{formatEtb(unitMax)} ETB / {unitShort}
                                        {sel.selected && lineCalc && (
                                          <span className="font-semibold text-[#0369A1] dark:text-[#7DD3FC]">
                                            {' '}
                                            · {formatEtb(lineCalc.minTotal)}–
                                            {formatEtb(lineCalc.maxTotal)} ETB
                                          </span>
                                        )}
                                      </p>
                                    )}

                                    {/* Rectangular Variant Buttons (NO pills) */}
                                    {sel.selected &&
                                      Array.isArray(item.variants) &&
                                      item.variants.length > 0 && (
                                        <div className="mt-2 flex flex-wrap gap-1.5 pl-6.5">
                                          {item.variants.map((variant) => {
                                            const activeVariant =
                                              (effective.variant?.id ?? item.variants![0].id) ===
                                              variant.id;
                                            return (
                                              <button
                                                key={variant.id}
                                                type="button"
                                                onClick={() =>
                                                  updateItemEntry(item.id, {
                                                    variantId: variant.id,
                                                  })
                                                }
                                                className={`min-h-[40px] rounded-lg border px-2.5 py-1 text-left text-[11px] font-semibold transition-colors whitespace-normal sm:min-h-[32px] sm:whitespace-nowrap sm:shrink-0 cursor-pointer ${
                                                  activeVariant
                                                    ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                                                    : 'border-stone-200 bg-white text-stone-700 hover:border-[#0284C7] hover:text-[#0369A1] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-stone-500 dark:hover:text-white'
                                                }`}
                                              >
                                                {lang === 'en' ? variant.labelEn : variant.labelAm}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      )}
                                  </div>

                                  {/* Unit Stepper */}
                                  {sel.selected && item.unitType !== 'quote' && (
                                    <div className="flex items-center gap-1 self-end pl-6.5 sm:self-start sm:pl-0">
                                      <button
                                        type="button"
                                        aria-label={
                                          lang === 'en' ? 'Decrease quantity' : 'ብዛት ቀንስ'
                                        }
                                        onClick={() =>
                                          updateItemEntry(
                                            item.id,
                                            {qty: Math.max(item.minQty || 1, sel.qty - 1)},
                                            true,
                                          )
                                        }
                                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 transition-colors hover:border-[#0284C7] hover:text-[#0369A1] cursor-pointer sm:h-8 sm:w-8 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-[#FACC15]"
                                      >
                                        <Minus className="h-3.5 w-3.5" />
                                      </button>
                                      <input
                                        type="number"
                                        min={item.minQty || 1}
                                        max={10000}
                                        aria-label={lang === 'en' ? item.labelEn : item.labelAm}
                                        value={sel.qty}
                                        onChange={(e) =>
                                          updateItemEntry(
                                            item.id,
                                            {
                                              qty: Math.max(
                                                item.minQty || 1,
                                                Math.round(Number(e.target.value) || item.minQty || 1),
                                              ),
                                            },
                                            true,
                                          )
                                        }
                                        className="h-10 w-16 rounded-lg border border-stone-300 bg-white px-1.5 text-center text-sm font-semibold text-[#141413] tabular-nums sm:h-8 sm:text-xs dark:border-stone-700 dark:bg-stone-900 dark:text-white"
                                      />
                                      <button
                                        type="button"
                                        aria-label={
                                          lang === 'en' ? 'Increase quantity' : 'ብዛት ጨምር'
                                        }
                                        onClick={() =>
                                          updateItemEntry(
                                            item.id,
                                            {qty: Math.min(10000, sel.qty + 1)},
                                            true,
                                          )
                                        }
                                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-700 transition-colors hover:border-[#0284C7] hover:text-[#0369A1] cursor-pointer sm:h-8 sm:w-8 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-[#FACC15]"
                                      >
                                        <Plus className="h-3.5 w-3.5" />
                                      </button>
                                      <span className="ml-1 min-w-[2.5rem] text-[11px] font-medium text-stone-500 dark:text-stone-400">
                                        {unitShort}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Mobile instant estimate preview & jump bar */}
            {calculation.breakdown.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CA8A04]/35 bg-[#141413] px-4 py-3 text-white lg:hidden dark:border-[#FACC15]/35 dark:bg-[#111316]">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#7DD3FC]">
                    {lang === 'en'
                      ? `Live Estimate · ${calculation.minDays}–${calculation.maxDays} days`
                      : `ግምታዊ ወጪ · ${calculation.minDays}–${calculation.maxDays} ቀናት`}
                  </p>
                  <p className="mt-0.5 font-display text-base font-bold text-white tabular-nums">
                    ETB {formatEtb(calculation.totalMin)} – {formatEtb(calculation.totalMax)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('estimator-summary')?.scrollIntoView({behavior: 'smooth'})
                  }
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-[#FACC15] px-3.5 py-2 text-xs font-semibold text-[#141413] transition-colors hover:bg-yellow-300 cursor-pointer"
                >
                  <span>{lang === 'en' ? 'Breakdown' : 'ዝርዝር'}</span>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Estimate Summary */}
        <div id="estimator-summary" className="lg:col-span-5">
          <div className="rounded-2xl border border-[#FACC15]/40 bg-[#141413] p-4 text-white shadow-[0_24px_60px_rgba(0,0,0,0.30)] sm:p-7 lg:sticky lg:top-24 lg:self-start dark:border-[#FACC15]/40 dark:bg-[#111316]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#7DD3FC]">
                  {lang === 'en'
                    ? 'Estimated Project Cost'
                    : 'ግምታዊ የፕሮጀክት ወጪ'}
                </p>
                <p className="mt-1 text-xs text-stone-400">
                  {lang === 'en'
                    ? `${propertyType} · ${calculation.safeArea} m² · ${
                        estimatorConfig.tierMultipliers.find((t) => t.id === finishTier)?.labelEn ??
                        finishTier
                      } (×${combinedMultiplier.toFixed(2)}) · ${
                        supplyMode === 'turnkey' ? 'Materials + Labor' : 'Labor Only'
                      }`
                    : `${
                        estimatorConfig.propertyMultipliers.find((p) => p.id === propertyType)
                          ?.labelAm ?? propertyType
                      } · ${calculation.safeArea} ካሬ ሜትር (×${combinedMultiplier.toFixed(2)})`}
                </p>
              </div>
              <button
                type="button"
                onClick={handleReset}
                title={lang === 'en' ? 'Reset estimator' : 'ዳግም አስጀምር'}
                aria-label={lang === 'en' ? 'Reset estimator' : 'ዳግም አስጀምር'}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 text-stone-300 transition-colors hover:border-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer dark:hover:border-white/40 dark:hover:text-white"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            {calculation.breakdown.length === 0 ? (
              <div className="mt-8 rounded-xl border border-dashed border-white/20 p-6 text-center">
                <Calculator className="mx-auto h-7 w-7 text-[#FACC15]" />
                <p className="mt-3 font-display text-base font-semibold text-white">
                  {lang === 'en'
                    ? 'Select at least one finishing trade'
                    : 'ቢያንስ አንድ የፊኒሺንግ ስራ ይምረጡ'}
                </p>
                <p className="mt-1 text-xs text-stone-400">
                  {lang === 'en'
                    ? 'Choose trades and units on the left to calculate an estimated ETB budget range and timeline.'
                    : 'ግምታዊ ወጪውን እና የቀናት ብዛቱን ለማየት ከግራ በኩል የስራ ዘርፎችን ይምረጡ።'}
                </p>
              </div>
            ) : (
              <>
                <div className="mt-5 border-t border-b border-white/15 py-4 sm:mt-6 sm:py-5">
                  <p className="font-display text-[20px] leading-tight break-words font-bold tracking-tight text-white tabular-nums sm:text-3xl sm:leading-normal">
                    ETB {formatEtb(calculation.totalMin)} – {formatEtb(calculation.totalMax)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-300 tabular-nums">
                    <span>
                      {lang === 'en'
                        ? `ETB ${formatEtb(calculation.perSqmMin)} – ${formatEtb(calculation.perSqmMax)} / m²`
                        : `ETB ${formatEtb(calculation.perSqmMin)} – ${formatEtb(calculation.perSqmMax)} / ካሬ ሜትር`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#7DD3FC]">
                      {lang === 'en'
                        ? `Est. ${calculation.minDays}–${calculation.maxDays} days`
                        : `ግምታዊ ${calculation.minDays}–${calculation.maxDays} ቀናት`}
                    </span>
                  </div>

                  {/* Materials vs Labor Separation */}
                  <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/[0.10] px-3 py-2.5">
                      <p className="text-[11px] font-semibold text-[#7DD3FC]">
                        {lang === 'en' ? 'Materials Subtotal' : 'የቁሳቁስ ድምር'}
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-white tabular-nums">
                        {supplyMode === 'turnkey'
                          ? `ETB ${formatEtb(calculation.materialsSubtotalMin)} – ${formatEtb(calculation.materialsSubtotalMax)}`
                          : lang === 'en'
                            ? 'Client Supplied (ETB 0)'
                            : 'በደንበኛው የሚቀርብ (0)'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#FACC15]/25 bg-[#FACC15]/[0.06] px-3 py-2">
                      <p className="text-[11px] font-medium text-stone-300">
                        {lang === 'en' ? 'Workmanship / Labor' : 'የእጅ ዋጋ ድምር'}
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-[#FACC15] tabular-nums">
                        ETB {formatEtb(calculation.laborSubtotalMin)} –{' '}
                        {formatEtb(calculation.laborSubtotalMax)}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2.5 text-[11px] text-stone-400 tabular-nums">
                    {lang === 'en'
                      ? `Formula: Σ [Qty × (Mat + Labor) × ${calculation.propMultiplier.toFixed(2)} × ${calculation.tierMultiplier.toFixed(2)}] = Materials + Labor`
                      : `ስሌት፡ የቁሳቁስ ድምር + የእጅ ዋጋ ድምር = ግምታዊ የፕሮጀክት ወጪ (×${combinedMultiplier.toFixed(2)})`}
                  </p>
                </div>

                {/* Breakdown by selected trade */}
                <div className="mt-4 divide-y divide-white/10">
                  {calculation.breakdown.map((item) => {
                    const sharePct =
                      calculation.totalMax > 0 && item.maxTotal > 0
                        ? Math.max(8, Math.round((item.maxTotal / calculation.totalMax) * 100))
                        : 0;
                    const activeLines = item.itemLines.filter((l) => l.selected);

                    return (
                      <div key={item.trade.id} className="py-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs sm:flex-nowrap sm:items-center">
                          <span className="font-medium text-stone-200">
                            <span className="mr-1.5 text-[#FACC15] tabular-nums">
                              {item.numberCode}.
                            </span>
                            {lang === 'en' ? item.trade.labelEn : item.trade.labelAm}
                          </span>
                          <span className="shrink-0 font-semibold text-white tabular-nums">
                            {item.minTotal > 0 || item.maxTotal > 0
                              ? `${formatEtb(item.minTotal)} – ${formatEtb(item.maxTotal)}`
                              : lang === 'en'
                                ? 'Quote by Spec'
                                : 'በጥናት'}
                          </span>
                        </div>
                        {activeLines.length > 0 && (
                          <p className="mt-1 text-[11px] text-stone-400 tabular-nums">
                            {activeLines
                              .map((line) => {
                                const code = line.item.sectionCode
                                  ? `${line.item.sectionCode} `
                                  : '';
                                const u = formatEstimatorUnitLabel(line.item.unitType, lang, true);
                                const vText = line.variant
                                  ? ` (${lang === 'en' ? line.variant.labelEn : line.variant.labelAm})`
                                  : '';
                                return line.pricingMode === 'quality_quote'
                                  ? `${code}${lang === 'en' ? line.item.labelEn : line.item.labelAm}: ${
                                      lang === 'en' ? 'Quote' : 'በጥናት'
                                    }`
                                  : `${code}${lang === 'en' ? line.item.labelEn : line.item.labelAm}${vText}: ${line.qty} ${u}`;
                              })
                              .join(' · ')}
                          </p>
                        )}
                        {sharePct > 0 && (
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#FACC15] to-[#38BDF8]"
                              style={{width: `${sharePct}%`}}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Quoted After Material Selection Section (for 4.3, 5.2, 10) */}
                {calculation.quotedItems.length > 0 && (
                  <div className="mt-4 rounded-xl border border-[#FACC15]/35 bg-[#FACC15]/[0.08] p-3.5">
                    <p className="text-xs font-semibold text-[#FACC15]">
                      {lang === 'en'
                        ? 'Quoted After Material Selection'
                        : 'ከእቃ ጥራት ምርጫ በኋላ የሚወሰኑ'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-300">
                      {lang === 'en'
                        ? 'Excluded from total ETB above until fixture & material quality are confirmed on site:'
                        : 'የእቃዎቹ ጥራትና ብራንድ እስኪመረጥ ድረስ ከላይ ባለው ድምር ውስጥ አልተካተቱም፡'}
                    </p>
                    <ul className="mt-2 space-y-1 text-[11px] text-stone-200">
                      {calculation.quotedItems.map((q) => (
                        <li
                          key={q.item.id}
                          className="flex items-start justify-between gap-2 tabular-nums"
                        >
                          <span>
                            {q.item.sectionCode ? `${q.item.sectionCode} ` : ''}
                            {lang === 'en' ? q.item.labelEn : q.item.labelAm}
                          </span>
                          <span className="shrink-0 font-semibold text-[#FACC15]">
                            {q.item.unitType !== 'quote'
                              ? `${q.qty} ${formatEstimatorUnitLabel(q.item.unitType, lang, true)} · `
                              : ''}
                            {lang === 'en' ? 'Quote' : 'በጥናት'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Expandable Itemized Rate Basis */}
                <div className="mt-3 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowMaterialBreakdown((prev) => !prev)}
                    className="flex min-h-[42px] w-full items-center justify-between gap-2 py-2 text-left text-xs font-semibold text-[#7DD3FC] transition-colors hover:text-[#38BDF8] cursor-pointer"
                  >
                    <span>
                      {lang === 'en'
                        ? 'View itemized unit rates & breakdown'
                        : 'የእያንዳንዱን ስራ ነጠላ ዋጋ እና ዝርዝር ይመልከቱ'}
                    </span>
                    {showMaterialBreakdown ? (
                      <ChevronUp className="h-4 w-4 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0" />
                    )}
                  </button>

                  {showMaterialBreakdown && (
                    <div className="mt-3 max-h-60 space-y-2.5 overflow-y-auto rounded-xl border border-white/10 bg-black/25 p-3">
                      {calculation.breakdown.map((tb) => (
                        <div key={`${tb.trade.id}-lines`}>
                          <p className="text-[11px] font-semibold text-[#FACC15]">
                            {tb.numberCode}. {lang === 'en' ? tb.trade.labelEn : tb.trade.labelAm}
                          </p>
                          <ul className="mt-1 space-y-1">
                            {tb.itemLines
                              .filter((l) => l.selected)
                              .map((line) => (
                                <li
                                  key={line.item.id}
                                  className="flex items-start justify-between gap-2 text-[11px] text-stone-300 tabular-nums sm:items-center"
                                >
                                  <span className="line-clamp-2 sm:truncate">
                                    {line.item.sectionCode ? `${line.item.sectionCode} ` : ''}
                                    {lang === 'en' ? line.item.labelEn : line.item.labelAm}
                                    {line.variant
                                      ? ` (${lang === 'en' ? line.variant.labelEn : line.variant.labelAm})`
                                      : ''}
                                  </span>
                                  <span className="shrink-0 font-medium text-white">
                                    {line.pricingMode === 'quality_quote'
                                      ? lang === 'en'
                                        ? 'Quote by Spec'
                                        : 'በጥናት'
                                      : `${formatEtb(line.minTotal)}–${formatEtb(line.maxTotal)}`}
                                  </span>
                                </li>
                              ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 space-y-2.5">
                  <button
                    type="button"
                    onClick={handleSendToQuote}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 py-3 text-center text-sm leading-snug font-semibold text-[#141413] transition-colors hover:bg-[#38BDF8] hover:text-[#0B0B0A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] whitespace-normal sm:min-h-[46px] sm:leading-normal sm:whitespace-nowrap sm:shrink-0 dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
                  >
                    <span>
                      {lang === 'en'
                        ? 'Send Estimate to Quote Form'
                        : 'ይህንን ግምት ወደ ዋጋ መጠየቂያ ይላኩ'}
                    </span>
                    <ArrowDownRight className="h-4 w-4 shrink-0" />
                  </button>

                  {publicData.pageVisibility.materials && (
                    <Link
                      to="/materials"
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#38BDF8]/45 bg-[#38BDF8]/10 px-4 py-2 text-center text-xs leading-snug font-semibold text-[#7DD3FC] transition-colors hover:border-[#38BDF8] hover:bg-[#38BDF8] hover:text-[#0B0B0A] whitespace-normal sm:min-h-[42px] sm:leading-normal sm:whitespace-nowrap sm:shrink-0"
                    >
                      <span>
                        {lang === 'en'
                          ? 'Check live supplier material prices'
                          : 'የአቅራቢዎችን ወቅታዊ የቁሳቁስ ዋጋ ይመልከቱ'}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                    </Link>
                  )}
                </div>

                <p className="mt-4 text-[11px] leading-relaxed text-stone-400">
                  {lang === 'en'
                    ? '* Quantified lines (01–09 except 4.3 & 5.2) calculate from Admin ETB ranges across your unit quantities. Items marked "Depends on Material Quality" are priced after physical sample selection and site inspection.'
                    : '* ዋጋ የተመደበላቸው ስራዎች በመረጡት ብዛት መሰረት የተሰሉ ሲሆኑ "በእቃ ጥራት የሚወሰን" የተባሉት ከቦታ ጉብኝት እና ከናሙና ምርጫ በኋላ በBoQ ይወሰናሉ።'}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
