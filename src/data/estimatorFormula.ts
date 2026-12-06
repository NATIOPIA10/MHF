import type {
  EstimatorConfig,
  EstimatorMaterialRecipe,
  EstimatorPropertyType,
  EstimatorTradeConfig,
  FinishTierId,
  LaborBillingMode,
  SupplierCategory,
} from './finishingData';
import type {Material, SupplierPrice} from './materialsData';

export type EstimatorSupplyMode = 'turnkey' | 'labor';
export type EstimatorLaborPreference = 'trade_default' | 'per_day' | 'per_sqm';

export interface ResolvedMaterialRecipeLine {
  recipe: EstimatorMaterialRecipe;
  labelEn: string;
  labelAm: string;
  unitEn: string;
  unitAm: string;
  minUnitPrice: number;
  maxUnitPrice: number;
  minCostPerSqm: number;
  maxCostPerSqm: number;
  source: 'material' | 'category' | 'none';
  supplierCount: number;
}

export interface EstimatorTradeBreakdown {
  trade: EstimatorTradeConfig;
  effectiveLaborMode: LaborBillingMode;
  durationDays: number;
  crewSize: number;
  manDays: number;
  materialMinPerSqm: number;
  materialMaxPerSqm: number;
  materialsTotalMin: number;
  materialsTotalMax: number;
  laborTotalMin: number;
  laborTotalMax: number;
  minTotal: number;
  maxTotal: number;
  lines: ResolvedMaterialRecipeLine[];
}

export interface EstimatorCalculationResult {
  safeArea: number;
  propMultiplier: number;
  tierMultiplier: number;
  breakdown: EstimatorTradeBreakdown[];
  materialsSubtotalMin: number;
  materialsSubtotalMax: number;
  laborSubtotalMin: number;
  laborSubtotalMax: number;
  totalMin: number;
  totalMax: number;
  perSqmMin: number;
  perSqmMax: number;
  minDays: number;
  maxDays: number;
}

const CATEGORY_FALLBACK_LABELS: Record<SupplierCategory, {en: string; am: string}> = {
  cement: {en: 'Cement & Mortars (Category Avg)', am: 'ሲሚንቶና ማጣበቂያ (አማካይ)'},
  tiles: {en: 'Tiles & Flooring (Category Avg)', am: 'ሴራሚክና ንጣፍ (አማካይ)'},
  paint: {en: 'Paints & Coatings (Category Avg)', am: 'ቀለምና ማስዋቢያ (አማካይ)'},
  gypsum: {en: 'Gypsum & Profiles (Category Avg)', am: 'ጂፕሰምና ፕሮፋይል (አማካይ)'},
  electrical: {en: 'Electrical & Lighting (Category Avg)', am: 'ኤሌክትሪክና መብራት (አማካይ)'},
  plumbing: {en: 'Plumbing & Sanitary (Category Avg)', am: 'ቧንቧና ሳኒተሪ (አማካይ)'},
  wood: {en: 'Timber & Joinery (Category Avg)', am: 'እንጨትና ቬኒር (አማካይ)'},
  hardware: {en: 'Hardware & Fittings (Category Avg)', am: 'ሃርድዌርና እጀታዎች (አማካይ)'},
};

export function roundEtbToThousand(value: number): number {
  return Math.round(value / 1000) * 1000;
}

export function formatEtb(value: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(value));
}

export function resolveMaterialRecipeLine(
  recipe: EstimatorMaterialRecipe,
  materials: Material[],
  prices: SupplierPrice[],
): ResolvedMaterialRecipeLine {
  const safeUnits = Math.max(0, Number(recipe.unitsPerSqm) || 0);
  const directMat = recipe.materialId
    ? materials.find((m) => m.id === recipe.materialId)
    : undefined;

  if (directMat) {
    const allDirectPrices = prices.filter((p) => p.materialId === directMat.id && p.priceETB > 0);
    const inStockDirect = allDirectPrices.filter((p) => p.inStock);
    const effectiveDirect = inStockDirect.length > 0 ? inStockDirect : allDirectPrices;

    if (effectiveDirect.length > 0) {
      const vals = effectiveDirect.map((p) => p.priceETB);
      const minUnitPrice = Math.min(...vals);
      const maxUnitPrice = Math.max(...vals);
      return {
        recipe,
        labelEn: directMat.name.en || recipe.labelEn || directMat.id,
        labelAm: directMat.name.am || directMat.name.en || recipe.labelAm || '',
        unitEn: directMat.unit.en || 'unit',
        unitAm: directMat.unit.am || directMat.unit.en || 'ክፍል',
        minUnitPrice,
        maxUnitPrice,
        minCostPerSqm: minUnitPrice * safeUnits,
        maxCostPerSqm: maxUnitPrice * safeUnits,
        source: 'material',
        supplierCount: effectiveDirect.length,
      };
    }
  }

  const catMats = materials.filter((m) => m.categoryId === recipe.categoryFallback);
  const catIds = new Set(catMats.map((m) => m.id));
  const allCatPrices = prices.filter((p) => catIds.has(p.materialId) && p.priceETB > 0);
  const inStockCat = allCatPrices.filter((p) => p.inStock);
  const effectiveCat = inStockCat.length > 0 ? inStockCat : allCatPrices;

  if (effectiveCat.length > 0) {
    const byMat = new Map<string, number[]>();
    for (const row of effectiveCat) {
      const list = byMat.get(row.materialId) ?? [];
      list.push(row.priceETB);
      byMat.set(row.materialId, list);
    }
    let sumMin = 0;
    let sumMax = 0;
    for (const vals of byMat.values()) {
      sumMin += Math.min(...vals);
      sumMax += Math.max(...vals);
    }
    const count = Math.max(1, byMat.size);
    const minUnitPrice = Math.round(sumMin / count);
    const maxUnitPrice = Math.round(sumMax / count);
    const fallbackLabel = CATEGORY_FALLBACK_LABELS[recipe.categoryFallback];

    return {
      recipe,
      labelEn: directMat?.name.en || recipe.labelEn || fallbackLabel.en,
      labelAm: directMat?.name.am || recipe.labelAm || fallbackLabel.am,
      unitEn: directMat?.unit.en || 'unit',
      unitAm: directMat?.unit.am || 'ክፍል',
      minUnitPrice,
      maxUnitPrice,
      minCostPerSqm: minUnitPrice * safeUnits,
      maxCostPerSqm: maxUnitPrice * safeUnits,
      source: 'category',
      supplierCount: effectiveCat.length,
    };
  }

  const fallbackLabel = CATEGORY_FALLBACK_LABELS[recipe.categoryFallback];
  return {
    recipe,
    labelEn: directMat?.name.en || recipe.labelEn || fallbackLabel.en,
    labelAm: directMat?.name.am || recipe.labelAm || fallbackLabel.am,
    unitEn: directMat?.unit.en || 'unit',
    unitAm: directMat?.unit.am || 'ክፍል',
    minUnitPrice: 0,
    maxUnitPrice: 0,
    minCostPerSqm: 0,
    maxCostPerSqm: 0,
    source: 'none',
    supplierCount: 0,
  };
}

export function computeTradeMaterialRatesPerSqm(
  trade: EstimatorTradeConfig,
  materials: Material[],
  prices: SupplierPrice[],
): {
  materialMinPerSqm: number;
  materialMaxPerSqm: number;
  lines: ResolvedMaterialRecipeLine[];
} {
  const lines = trade.materials.map((rec) => resolveMaterialRecipeLine(rec, materials, prices));
  const materialMinPerSqm = lines.reduce((sum, l) => sum + l.minCostPerSqm, 0);
  const materialMaxPerSqm = lines.reduce((sum, l) => sum + l.maxCostPerSqm, 0);
  return {materialMinPerSqm, materialMaxPerSqm, lines};
}

export function computeSingleTradeLaborRange({
  trade,
  safeArea,
  combinedMultiplier,
  laborPreference = 'trade_default',
}: {
  trade: EstimatorTradeConfig;
  safeArea: number;
  combinedMultiplier: number;
  laborPreference?: EstimatorLaborPreference;
}): {
  effectiveLaborMode: LaborBillingMode;
  durationDays: number;
  crewSize: number;
  manDays: number;
  laborTotalMin: number;
  laborTotalMax: number;
} {
  const effectiveLaborMode: LaborBillingMode =
    laborPreference === 'trade_default' ? trade.laborBillingMode : laborPreference;

  const safeBaseDays = Math.max(1, Number(trade.baseDays) || 10);
  const crewSize = Math.max(1, Math.round(Number(trade.crewSize) || 1));
  const durationDays = Math.max(
    1,
    Math.round(safeBaseDays * (safeArea / 100) * combinedMultiplier),
  );
  const manDays = durationDays * crewSize;

  if (effectiveLaborMode === 'per_sqm') {
    const laborTotalMin = Math.round(trade.laborMinPerSqm * combinedMultiplier * safeArea);
    const laborTotalMax = Math.round(trade.laborMaxPerSqm * combinedMultiplier * safeArea);
    return {
      effectiveLaborMode,
      durationDays,
      crewSize,
      manDays,
      laborTotalMin,
      laborTotalMax,
    };
  }

  return {
    effectiveLaborMode,
    durationDays,
    crewSize,
    manDays,
    laborTotalMin: Math.round(manDays * trade.laborMinPerDay),
    laborTotalMax: Math.round(manDays * trade.laborMaxPerDay),
  };
}

export function calculateEstimatorTotals({
  config,
  materials,
  prices,
  propertyType,
  areaSqm,
  finishTier,
  supplyMode,
  laborPreference = 'trade_default',
  selectedTrades,
}: {
  config: EstimatorConfig;
  materials: Material[];
  prices: SupplierPrice[];
  propertyType: EstimatorPropertyType;
  areaSqm: number;
  finishTier: FinishTierId;
  supplyMode: EstimatorSupplyMode;
  laborPreference?: EstimatorLaborPreference;
  selectedTrades: string[];
}): EstimatorCalculationResult {
  const safeArea = Math.max(20, Math.min(2500, Number.isFinite(areaSqm) ? areaSqm : 120));
  const propMultiplier =
    config.propertyMultipliers.find((p) => p.id === propertyType)?.multiplier ?? 1.0;
  const tierMultiplier =
    config.tierMultipliers.find((t) => t.id === finishTier)?.multiplier ?? 1.0;
  const combinedMultiplier = propMultiplier * tierMultiplier;

  const activeTrades = config.trades
    .filter((t) => t.active !== false && selectedTrades.includes(t.id))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const breakdown: EstimatorTradeBreakdown[] = activeTrades.map((trade) => {
    const matRates = computeTradeMaterialRatesPerSqm(trade, materials, prices);
    const laborCalc = computeSingleTradeLaborRange({
      trade,
      safeArea,
      combinedMultiplier,
      laborPreference,
    });

    const materialsTotalMin =
      supplyMode === 'turnkey'
        ? Math.round(matRates.materialMinPerSqm * combinedMultiplier * safeArea)
        : 0;
    const materialsTotalMax =
      supplyMode === 'turnkey'
        ? Math.round(matRates.materialMaxPerSqm * combinedMultiplier * safeArea)
        : 0;

    return {
      trade,
      effectiveLaborMode: laborCalc.effectiveLaborMode,
      durationDays: laborCalc.durationDays,
      crewSize: laborCalc.crewSize,
      manDays: laborCalc.manDays,
      materialMinPerSqm: matRates.materialMinPerSqm,
      materialMaxPerSqm: matRates.materialMaxPerSqm,
      materialsTotalMin,
      materialsTotalMax,
      laborTotalMin: laborCalc.laborTotalMin,
      laborTotalMax: laborCalc.laborTotalMax,
      minTotal: materialsTotalMin + laborCalc.laborTotalMin,
      maxTotal: materialsTotalMax + laborCalc.laborTotalMax,
      lines: matRates.lines,
    };
  });

  const materialsSubtotalMin = breakdown.reduce((sum, item) => sum + item.materialsTotalMin, 0);
  const materialsSubtotalMax = breakdown.reduce((sum, item) => sum + item.materialsTotalMax, 0);
  const laborSubtotalMin = breakdown.reduce((sum, item) => sum + item.laborTotalMin, 0);
  const laborSubtotalMax = breakdown.reduce((sum, item) => sum + item.laborTotalMax, 0);
  const totalMin = materialsSubtotalMin + laborSubtotalMin;
  const totalMax = materialsSubtotalMax + laborSubtotalMax;
  const perSqmMin = safeArea > 0 ? Math.round(totalMin / safeArea) : 0;
  const perSqmMax = safeArea > 0 ? Math.round(totalMax / safeArea) : 0;

  const rawDays = breakdown.reduce((sum, item) => sum + item.durationDays, 0);
  const maxTradeDays = breakdown.reduce((mx, item) => Math.max(mx, item.durationDays), 0);
  const minDays =
    breakdown.length === 0 ? 0 : Math.max(maxTradeDays, Math.round(rawDays * 0.55));
  const maxDays =
    breakdown.length === 0 ? 0 : Math.max(minDays + 3, Math.round(rawDays * 0.85));

  return {
    safeArea,
    propMultiplier,
    tierMultiplier,
    breakdown,
    materialsSubtotalMin,
    materialsSubtotalMax,
    laborSubtotalMin,
    laborSubtotalMax,
    totalMin,
    totalMax,
    perSqmMin,
    perSqmMax,
    minDays,
    maxDays,
  };
}
