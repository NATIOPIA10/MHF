import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import {useAppContext} from '../context/AppContext';
import {
  calculateEstimatorTotals,
  computeSingleTradeLaborRange,
  computeTradeMaterialRatesPerSqm,
  formatEtb,
  type EstimatorSupplyMode,
} from '../data/estimatorFormula';
import type {EstimatorPropertyType, FinishTierId} from '../data/finishingData';

const AREA_PRESETS = [75, 120, 200, 350];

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
  const [selectedTrades, setSelectedTrades] = useState<string[]>([
    'Cornice & Gypsum Works',
    'Painting & Decorative Works',
    'Floor & Wall Tiling',
    'Electrical & Lighting',
  ]);
  const [showMaterialBreakdown, setShowMaterialBreakdown] = useState(false);

  // Sync selected trades if Admin toggles active trades in database
  useEffect(() => {
    const activeIds = new Set(activeTrades.map((t) => t.id));
    setSelectedTrades((prev) => {
      const filtered = prev.filter((id) => activeIds.has(id));
      if (filtered.length > 0 || activeTrades.length === 0) {
        return filtered.length === prev.length ? prev : filtered;
      }
      return activeTrades.slice(0, 4).map((t) => t.id);
    });
  }, [activeTrades]);

  const toggleTrade = (tradeId: string) => {
    setSelectedTrades((prev) =>
      prev.includes(tradeId) ? prev.filter((item) => item !== tradeId) : [...prev, tradeId],
    );
  };

  const handleReset = () => {
    setPropertyType('Apartment');
    setAreaSqm(120);
    setFinishTier('modern');
    setSupplyMode('turnkey');
    const defaults = [
      'Cornice & Gypsum Works',
      'Painting & Decorative Works',
      'Floor & Wall Tiling',
      'Electrical & Lighting',
    ];
    const activeIds = new Set(activeTrades.map((t) => t.id));
    const validDefaults = defaults.filter((id) => activeIds.has(id));
    setSelectedTrades(
      validDefaults.length > 0 ? validDefaults : activeTrades.slice(0, 4).map((t) => t.id),
    );
  };

  const calculation = useMemo(
    () =>
      calculateEstimatorTotals({
        config: estimatorConfig,
        materials,
        prices,
        propertyType,
        areaSqm,
        finishTier,
        supplyMode,
        selectedTrades,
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
    ],
  );

  const activeLaborSummaryMode = useMemo<'per_day' | 'per_sqm' | 'mixed'>(() => {
    if (calculation.breakdown.length === 0) return 'mixed';
    const hasPerDay = calculation.breakdown.some((b) => b.effectiveLaborMode === 'per_day');
    const hasPerSqm = calculation.breakdown.some((b) => b.effectiveLaborMode === 'per_sqm');
    if (hasPerDay && !hasPerSqm) return 'per_day';
    if (hasPerSqm && !hasPerDay) return 'per_sqm';
    return 'mixed';
  }, [calculation.breakdown]);

  // Preview rate per m² on left trade buttons matching current propertyType, finishTier, area & Admin-assigned labor mode
  const tradeButtonPreviews = useMemo(() => {
    const safeArea = calculation.safeArea;
    const combinedFactor = calculation.propMultiplier * calculation.tierMultiplier;
    const map = new Map<
      string,
      {minPerSqm: number; maxPerSqm: number; days: number; mode: 'per_day' | 'per_sqm'}
    >();
    for (const trade of activeTrades) {
      const matRates = computeTradeMaterialRatesPerSqm(trade, materials, prices);
      const laborCalc = computeSingleTradeLaborRange({
        trade,
        safeArea,
        combinedMultiplier: combinedFactor,
      });
      const matMin =
        supplyMode === 'turnkey' ? matRates.materialMinPerSqm * combinedFactor * safeArea : 0;
      const matMax =
        supplyMode === 'turnkey' ? matRates.materialMaxPerSqm * combinedFactor * safeArea : 0;

      map.set(trade.id, {
        minPerSqm: Math.round((matMin + laborCalc.laborTotalMin) / safeArea),
        maxPerSqm: Math.round((matMax + laborCalc.laborTotalMax) / safeArea),
        days: laborCalc.durationDays,
        mode: laborCalc.effectiveLaborMode,
      });
    }
    return map;
  }, [
    activeTrades,
    calculation.propMultiplier,
    calculation.safeArea,
    calculation.tierMultiplier,
    materials,
    prices,
    supplyMode,
  ]);

  const handleSendToQuote = () => {
    if (calculation.breakdown.length === 0) return;

    const tierMeta = estimatorConfig.tierMultipliers.find((t) => t.id === finishTier);
    const propMeta = estimatorConfig.propertyMultipliers.find((p) => p.id === propertyType);
    const tradeNames = calculation.breakdown
      .map((item) => (lang === 'en' ? item.trade.labelEn : item.trade.labelAm))
      .join(', ');

    const laborBasisLabel =
      activeLaborSummaryMode === 'per_day'
        ? lang === 'en'
          ? 'Per-Day Rate'
          : 'በቀን ክፍያ'
        : activeLaborSummaryMode === 'per_sqm'
          ? lang === 'en'
            ? 'Per-m² Rate'
            : 'በካሬ ሜትር ክፍያ'
          : lang === 'en'
            ? 'Per Day & Per m²'
            : 'በቀን እና በካሬ';

    const supplyLabel =
      supplyMode === 'turnkey'
        ? lang === 'en'
          ? `Materials (DB Prices) + Labor (${laborBasisLabel})`
          : `ቁሳቁስ (የዳታቤዝ ዋጋ) እና የእጅ ዋጋ (${laborBasisLabel})`
        : lang === 'en'
          ? `Labor Only (${laborBasisLabel})`
          : `የእጅ ዋጋ ብቻ (${laborBasisLabel})`;

    const splitLineEn =
      supplyMode === 'turnkey'
        ? `• Split: Materials ETB ${formatEtb(calculation.materialsSubtotalMin)}–${formatEtb(calculation.materialsSubtotalMax)} + Labor ETB ${formatEtb(calculation.laborSubtotalMin)}–${formatEtb(calculation.laborSubtotalMax)}\n`
        : '';
    const splitLineAm =
      supplyMode === 'turnkey'
        ? `• ዝርዝር፡ ቁሳቁስ ETB ${formatEtb(calculation.materialsSubtotalMin)}–${formatEtb(calculation.materialsSubtotalMax)} + የእጅ ዋጋ ETB ${formatEtb(calculation.laborSubtotalMin)}–${formatEtb(calculation.laborSubtotalMax)}\n`
        : '';

    const message =
      lang === 'en'
        ? `Finishing Budget Estimator Summary:\n• Property: ${propMeta?.labelEn ?? propertyType} (${calculation.safeArea} m²)\n• Finish Tier: ${tierMeta?.labelEn ?? finishTier} · ${supplyLabel}\n• Trades: ${tradeNames}\n${splitLineEn}• Indicative Total: ETB ${formatEtb(calculation.totalMin)} – ${formatEtb(calculation.totalMax)} (approx. ${calculation.minDays}–${calculation.maxDays} days)\n\nPlease schedule a site inspection and itemized BoQ.`
        : `የፊኒሺንግ ወጪ ግምት ማጠቃለያ፡\n• የቤት አይነት፡ ${propMeta?.labelAm ?? propertyType} (${calculation.safeArea} ካሬ ሜትር)\n• የጥራት ደረጃ፡ ${tierMeta?.labelAm ?? finishTier} · ${supplyLabel}\n• የተመረጡ ስራዎች፡ ${tradeNames}\n${splitLineAm}• ግምታዊ ጠቅላላ ወጪ፡ ETB ${formatEtb(calculation.totalMin)} – ${formatEtb(calculation.totalMax)} (ግምታዊ ${calculation.minDays}–${calculation.maxDays} ቀናት)\n\nእባክዎ የቦታ ጉብኝት እና ዝርዝር የBoQ ዋጋ ያዘጋጁልኝ።`;

    requestQuote({
      propertyType,
      areaSqm: String(calculation.safeArea),
      trades: selectedTrades,
      message,
    });

    const el = document.getElementById('contact');
    el?.scrollIntoView({behavior: 'smooth'});
  };

  return (
    <section
      id="estimator"
      className="w-full border-b border-stone-200 px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20 dark:border-stone-800"
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left Column: Configurator */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-white/60 bg-[#FAF9F6]/72 p-5 shadow-sm backdrop-blur-md sm:p-6 dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:shadow-none dark:backdrop-blur-none">
            <p className="text-xs font-semibold tracking-wide text-[#0284C7] dark:text-[#38BDF8]">
              {lang === 'en'
                ? 'Database-Driven Interactive Estimator'
                : 'ቀጥታ ከዳታቤዝ የሚሰላ የወጪ ማስያ'}
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
              {lang === 'en'
                ? 'Estimate your finishing budget in ETB.'
                : 'የቤትዎን የፊኒሺንግ ወጪ በብር ይገምቱ።'}
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-300">
              {lang === 'en'
                ? 'Material costs pull live ETB prices from our supplier catalog while labor supports both Per-Day daily crew rates and Per-Area (m²) contract rates.'
                : 'የቁሳቁስ ወጪ ቀጥታ ከአቅራቢዎች ዳታቤዝ ወቅታዊ ዋጋ ሲነበብ የእጅ ዋጋው ደግሞ በቀን ክፍያ (Per Day) ወይም በካሬ ሜትር (Per m²) ተመን ይሰላል።'}
            </p>
          </div>

          <div className="mt-8 space-y-6 rounded-2xl border border-stone-900/12 bg-white/80 p-5 shadow-sm backdrop-blur-md sm:p-7 dark:border-white/12 dark:bg-white/[0.04]">
            {/* 1. Property Type */}
            <div>
              <span className="block text-xs font-semibold text-stone-700 dark:text-stone-200">
                {lang === 'en' ? '1. Property Type' : '1. የንብረት / ቤት አይነት'}
              </span>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 sm:gap-2">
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
                    onChange={(e) =>
                      setAreaSqm(Math.max(20, Math.min(2500, Number(e.target.value) || 20)))
                    }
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
                onChange={(e) => setAreaSqm(Number(e.target.value))}
                className="mt-3 h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-stone-200 accent-[#CA8A04] sm:h-2 dark:bg-stone-800 dark:accent-[#FACC15]"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {AREA_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAreaSqm(preset)}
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
                        <p className="text-xs font-semibold whitespace-nowrap">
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
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-1">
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

            {/* 5. Trade Selection */}
            <div className="border-t border-stone-200 pt-5 dark:border-stone-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-200">
                  {lang === 'en' ? '5. Select Finishing Trades' : '5. የሚከናወኑ የስራ ዘርፎችን ይምረጡ'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedTrades(
                      selectedTrades.length === activeTrades.length
                        ? []
                        : activeTrades.map((t) => t.id),
                    )
                  }
                  className="min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-semibold text-[#0284C7] transition-colors hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] cursor-pointer dark:text-[#38BDF8] dark:hover:bg-white/[0.08] dark:hover:text-white"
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

              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {activeTrades.map((trade) => {
                  const checked = selectedTrades.includes(trade.id);
                  const preview = tradeButtonPreviews.get(trade.id);
                  return (
                    <button
                      key={trade.id}
                      type="button"
                      aria-pressed={checked}
                      onClick={() => toggleTrade(trade.id)}
                      className={`flex min-h-[54px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                        checked
                          ? 'border-[#CA8A04] bg-amber-50/75 text-[#141413] dark:border-[#FACC15] dark:bg-[#FACC15]/12 dark:text-white'
                          : 'border-stone-900/12 bg-white text-stone-600 hover:border-[#0284C7]/65 hover:bg-[#E0F2FE]/55 hover:text-[#0369A1] dark:border-white/12 dark:bg-white/[0.02] dark:text-stone-300 dark:hover:border-white/30 dark:hover:bg-white/[0.06] dark:hover:text-stone-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold sm:text-sm">
                          {lang === 'en' ? trade.labelEn : trade.labelAm}
                        </p>
                        {preview && (
                          <p className="mt-0.5 text-[11px] font-medium text-stone-500 tabular-nums dark:text-stone-400">
                            {lang === 'en'
                              ? `ETB ${formatEtb(preview.minPerSqm)}–${formatEtb(preview.maxPerSqm)} / m² · ${
                                  preview.mode === 'per_day' ? 'Per Day' : 'Per m²'
                                } · ${preview.days}d`
                              : `ETB ${formatEtb(preview.minPerSqm)}–${formatEtb(preview.maxPerSqm)} / ካሬ · ${
                                  preview.mode === 'per_day' ? 'በቀን' : 'በካሬ'
                                } · ${preview.days} ቀን`}
                          </p>
                        )}
                      </div>
                      <span
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          checked
                            ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                            : 'border-stone-300 dark:border-stone-600'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>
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
          <div className="rounded-2xl border border-[#FACC15]/40 bg-[#141413] p-5 text-white shadow-[0_24px_60px_rgba(0,0,0,0.30)] sm:p-7 lg:sticky lg:top-24 lg:self-start dark:border-[#FACC15]/40 dark:bg-[#111316]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#7DD3FC]">
                  {lang === 'en'
                    ? 'Live Database Cost Estimate'
                    : 'ቀጥታ ከዳታቤዝ የተሰላ ግምት'}
                </p>
                <p className="mt-1 text-xs text-stone-400">
                  {lang === 'en'
                    ? `${propertyType} · ${calculation.safeArea} m² · ${
                        estimatorConfig.tierMultipliers.find((t) => t.id === finishTier)?.labelEn ??
                        finishTier
                      } · ${supplyMode === 'turnkey' ? 'Materials + Labor' : 'Labor Only'}`
                    : `${
                        estimatorConfig.propertyMultipliers.find((p) => p.id === propertyType)
                          ?.labelAm ?? propertyType
                      } · ${calculation.safeArea} ካሬ ሜትር`}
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
                    ? 'Choose trades on the left to calculate an estimated ETB budget range and daily timeline.'
                    : 'ግምታዊ ወጪውን እና የቀናት ብዛቱን ለማየት ከግራ በኩል የስራ ዘርፎችን ይምረጡ።'}
                </p>
              </div>
            ) : (
              <>
                <div className="mt-5 border-t border-b border-white/15 py-4 sm:mt-6 sm:py-5">
                  <p className="font-display text-xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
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
                        {lang === 'en' ? 'Materials (DB Prices)' : 'ቁሳቁስ (የዳታቤዝ ዋጋ)'}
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
                        {activeLaborSummaryMode === 'per_day'
                          ? lang === 'en'
                            ? 'Labor (Per-Day Rate)'
                            : 'የእጅ ዋጋ (በቀን ተመን)'
                          : activeLaborSummaryMode === 'per_sqm'
                            ? lang === 'en'
                              ? 'Labor (Per-m² Rate)'
                              : 'የእጅ ዋጋ (በካሬ ተመን)'
                            : lang === 'en'
                              ? 'Labor (Per Day & Per m²)'
                              : 'የእጅ ዋጋ (በቀን እና በካሬ)'}
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-[#FACC15] tabular-nums">
                        ETB {formatEtb(calculation.laborSubtotalMin)} –{' '}
                        {formatEtb(calculation.laborSubtotalMax)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Breakdown by selected trade */}
                <div className="mt-4 divide-y divide-white/10">
                  {calculation.breakdown.map((item) => {
                    const sharePct =
                      calculation.totalMax > 0
                        ? Math.max(8, Math.round((item.maxTotal / calculation.totalMax) * 100))
                        : 0;
                    const laborFormulaEn =
                      item.effectiveLaborMode === 'per_sqm'
                        ? `Labor (Per m²: ${formatEtb(item.trade.laborMinPerSqm)}–${formatEtb(item.trade.laborMaxPerSqm)}/m² × ${calculation.safeArea} m²)`
                        : `Labor (Per Day: ${item.durationDays}d × ${item.crewSize} crew @ ${formatEtb(item.trade.laborMinPerDay)}–${formatEtb(item.trade.laborMaxPerDay)}/day)`;
                    const laborFormulaAm =
                      item.effectiveLaborMode === 'per_sqm'
                        ? `እጅ ዋጋ (በካሬ: ${formatEtb(item.trade.laborMinPerSqm)}–${formatEtb(item.trade.laborMaxPerSqm)} × ${calculation.safeArea} ካሬ)`
                        : `እጅ ዋጋ (በቀን: ${item.durationDays} ቀን × ${item.crewSize} ባለሙያ @ ${formatEtb(item.trade.laborMinPerDay)}–${formatEtb(item.trade.laborMaxPerDay)}/ቀን)`;
                    return (
                      <div key={item.trade.id} className="py-3">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="font-medium text-stone-200">
                            {lang === 'en' ? item.trade.labelEn : item.trade.labelAm}
                          </span>
                          <span className="font-semibold text-white tabular-nums">
                            {formatEtb(item.minTotal)} – {formatEtb(item.maxTotal)}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-stone-400 tabular-nums">
                          {supplyMode === 'turnkey'
                            ? lang === 'en'
                              ? `Mat: ${formatEtb(item.materialsTotalMin)}–${formatEtb(item.materialsTotalMax)} · ${laborFormulaEn}: ${formatEtb(item.laborTotalMin)}–${formatEtb(item.laborTotalMax)}`
                              : `ቁሳቁስ: ${formatEtb(item.materialsTotalMin)}–${formatEtb(item.materialsTotalMax)} · ${laborFormulaAm}: ${formatEtb(item.laborTotalMin)}–${formatEtb(item.laborTotalMax)}`
                            : lang === 'en'
                              ? `${laborFormulaEn} = ${formatEtb(item.laborTotalMin)}–${formatEtb(item.laborTotalMax)}`
                              : `${laborFormulaAm} = ${formatEtb(item.laborTotalMin)}–${formatEtb(item.laborTotalMax)}`}
                        </p>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#FACC15] to-[#38BDF8]"
                            style={{width: `${sharePct}%`}}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Expandable Database Price Basis */}
                {supplyMode === 'turnkey' && (
                  <div className="mt-3 border-t border-white/10 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowMaterialBreakdown((prev) => !prev)}
                      className="flex min-h-[42px] w-full items-center justify-between gap-2 py-2 text-left text-xs font-semibold text-[#7DD3FC] transition-colors hover:text-[#38BDF8] cursor-pointer"
                    >
                      <span>
                        {lang === 'en'
                          ? 'View live DB material rates used in formula'
                          : 'በስሌቱ የተካተቱ የዳታቤዝ ቁሳቁስ ዋጋዎችን ይመልከቱ'}
                      </span>
                      {showMaterialBreakdown ? (
                        <ChevronUp className="h-4 w-4 shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0" />
                      )}
                    </button>

                    {showMaterialBreakdown && (
                      <div className="mt-3 max-h-56 space-y-2.5 overflow-y-auto rounded-xl border border-white/10 bg-black/25 p-3">
                        {calculation.breakdown.map((item) => (
                          <div key={`${item.trade.id}-lines`}>
                            <p className="text-[11px] font-semibold text-[#FACC15]">
                              {lang === 'en' ? item.trade.labelEn : item.trade.labelAm}
                            </p>
                            <ul className="mt-1 space-y-1">
                              {item.lines.map((line, idx) => (
                                <li
                                  key={`${item.trade.id}-${line.recipe.materialId}-${idx}`}
                                  className="flex items-center justify-between gap-2 text-[11px] text-stone-300 tabular-nums"
                                >
                                  <span className="truncate">
                                    {lang === 'en' ? line.labelEn : line.labelAm} (
                                    {line.recipe.unitsPerSqm}/{line.unitEn})
                                  </span>
                                  <span className="shrink-0 font-medium text-white">
                                    ETB {formatEtb(line.minUnitPrice)}
                                    {line.maxUnitPrice !== line.minUnitPrice
                                      ? `–${formatEtb(line.maxUnitPrice)}`
                                      : ''}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-6 space-y-2.5">
                  <button
                    type="button"
                    onClick={handleSendToQuote}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 py-3 text-sm font-semibold text-[#141413] transition-colors hover:bg-[#38BDF8] hover:text-[#0B0B0A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] whitespace-nowrap shrink-0 dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
                  >
                    <span>
                      {lang === 'en'
                        ? 'Send Estimate to Quote Form'
                        : 'ይህንን ግምት ወደ ዋጋ መጠየቂያ ይላኩ'}
                    </span>
                    <ArrowDownRight className="h-4 w-4" />
                  </button>

                  <Link
                    to="/materials"
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#38BDF8]/45 bg-[#38BDF8]/10 px-4 py-2 text-xs font-semibold text-[#7DD3FC] transition-colors hover:border-[#38BDF8] hover:bg-[#38BDF8] hover:text-[#0B0B0A] whitespace-nowrap shrink-0"
                  >
                    <span>
                      {lang === 'en'
                        ? 'Check live supplier material prices'
                        : 'የአቅራቢዎችን ወቅታዊ የቁሳቁስ ዋጋ ይመልከቱ'}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <p className="mt-4 text-[11px] leading-relaxed text-stone-400">
                  {lang === 'en'
                    ? '* Calculated live from database supplier material prices and admin-configured labor rates (Per Day: ETB/day × crew × estimated days; Per Area: ETB/m² × area × multipliers). Exact unit rates are locked after on-site measurement and an itemized BoQ.'
                    : '* ከዳታቤዝ የአቅራቢ ቁሳቁስ ዋጋዎች እና በአድሚን ከተመደቡ የእጅ ዋጋ ተመኖች (በቀን ወይም በካሬ ሜትር) በቀጥታ የተሰላ። ትክክለኛው ዋጋ ከቦታ ልኬት እና ከዝርዝር የBoQ ሰነድ በኋላ ይረጋገጣል።'}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
