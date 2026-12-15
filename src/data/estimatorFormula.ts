import type {
  EstimatorConfig,
  EstimatorItemVariant,
  EstimatorMaterialRecipe,
  EstimatorPricingMode,
  EstimatorPropertyType,
  EstimatorTradeConfig,
  EstimatorWorkItemConfig,
  EstimatorWorkUnit,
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

export interface ItemSelectionEntry {
  selected: boolean;
  qty: number;
  variantId?: string;
}

export type ItemSelectionMap = Record<string, ItemSelectionEntry>;

export interface ItemizedLineBreakdown {
  tradeId: string;
  tradeNumberCode: string;
  item: EstimatorWorkItemConfig;
  selected: boolean;
  qty: number;
  pricingMode: EstimatorPricingMode;
  variant?: EstimatorItemVariant;
  materialUnitMin: number;
  materialUnitMax: number;
  laborUnitMin: number;
  laborUnitMax: number;
  materialTotalMin: number;
  materialTotalMax: number;
  laborTotalMin: number;
  laborTotalMax: number;
  minTotal: number;
  maxTotal: number;
}

export interface ItemizedQuotedItem {
  tradeId: string;
  tradeNumberCode: string;
  tradeLabelEn: string;
  tradeLabelAm: string;
  item: EstimatorWorkItemConfig;
  qty: number;
}

export interface ItemizedTradeBreakdown {
  trade: EstimatorTradeConfig;
  numberCode: string;
  effectiveLaborMode: LaborBillingMode;
  durationDays: number;
  crewSize: number;
  manDays: number;
  materialsTotalMin: number;
  materialsTotalMax: number;
  laborTotalMin: number;
  laborTotalMax: number;
  minTotal: number;
  maxTotal: number;
  itemLines: ItemizedLineBreakdown[];
  quotedItemCount: number;
  pricedItemCount: number;
}

export interface ItemizedEstimatorResult {
  safeArea: number;
  propMultiplier: number;
  tierMultiplier: number;
  breakdown: ItemizedTradeBreakdown[];
  quotedItems: ItemizedQuotedItem[];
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

export function formatEstimatorUnitLabel(
  unit: EstimatorWorkUnit,
  lang: 'en' | 'am',
  compact = false,
): string {
  if (lang === 'am') {
    switch (unit) {
      case 'sqm':
        return compact ? 'm²' : 'ካሬ ሜትር (m²)';
      case 'meter':
        return compact ? 'm' : 'ሜትር (m)';
      case 'point':
        return compact ? 'ነጥብ' : 'ነጥብ (point)';
      case 'set':
        return compact ? 'ሴት' : 'ሴት (set)';
      case 'quote':
        return compact ? 'በጥናት' : 'በጥናት (Quote)';
    }
  }
  switch (unit) {
    case 'sqm':
      return compact ? 'm²' : 'Sqm (m²)';
    case 'meter':
      return compact ? 'm' : 'Meter (m)';
    case 'point':
      return compact ? 'point' : 'Point';
    case 'set':
      return compact ? 'set' : 'Set';
    case 'quote':
      return compact ? 'quote' : 'By Spec';
  }
}

export function computeDefaultItemQty(
  item: EstimatorWorkItemConfig,
  areaSqm: number,
): number {
  if (item.unitType === 'quote') return Math.max(1, item.minQty || 1);
  const safeArea = Math.max(20, Math.min(2500, Number.isFinite(areaSqm) ? areaSqm : 120));
  const raw = (Math.max(0, item.defaultQtyPer100Sqm) * safeArea) / 100;
  return Math.max(Math.max(1, item.minQty || 1), Math.round(raw));
}

export function computeEffectiveItemRates(
  item: EstimatorWorkItemConfig,
  variantId?: string,
): {
  variant?: EstimatorItemVariant;
  materialMin: number;
  materialMax: number;
  laborMin: number;
  laborMax: number;
} {
  const variants = Array.isArray(item.variants) ? item.variants : [];
  const variant =
    variants.length > 0
      ? variants.find((v) => v.id === variantId) ?? variants[0]
      : undefined;

  return {
    variant,
    materialMin: variant ? Math.max(0, variant.materialMinOverride) : Math.max(0, item.materialMinPerUnit),
    materialMax: variant ? Math.max(0, variant.materialMaxOverride) : Math.max(0, item.materialMaxPerUnit),
    laborMin: variant ? Math.max(0, variant.laborMinOverride) : Math.max(0, item.laborMinPerUnit),
    laborMax: variant ? Math.max(0, variant.laborMaxOverride) : Math.max(0, item.laborMaxPerUnit),
  };
}

export function buildInitialItemSelections(
  config: EstimatorConfig,
  areaSqm: number,
  selectedTradeIds?: string[],
  existing?: ItemSelectionMap,
): ItemSelectionMap {
  const next: ItemSelectionMap = {};
  const allowedSet = selectedTradeIds ? new Set(selectedTradeIds) : null;

  for (const trade of config.trades) {
    if (trade.active === false) continue;
    const tradeItems = (trade.items ?? []).filter((it) => it.active !== false);
    const isTradeSelected = allowedSet ? allowedSet.has(trade.id) : true;
    for (const item of tradeItems) {
      const prev = existing?.[item.id];
      const defaultVariantId = item.variants?.[0]?.id;
      const hasValidVariant =
        prev?.variantId && item.variants?.some((v) => v.id === prev.variantId);
      next[item.id] = {
        selected: prev ? prev.selected : isTradeSelected,
        qty:
          prev && Number.isFinite(prev.qty) && prev.qty >= item.minQty
            ? Math.round(prev.qty)
            : computeDefaultItemQty(item, areaSqm),
        variantId: hasValidVariant ? prev!.variantId : defaultVariantId,
      };
    }
  }
  return next;
}

export function resyncItemQuantitiesForArea(
  config: EstimatorConfig,
  prev: ItemSelectionMap,
  areaSqm: number,
): ItemSelectionMap {
  const next: ItemSelectionMap = {...prev};
  for (const trade of config.trades) {
    for (const item of trade.items ?? []) {
      const current = next[item.id];
      const defaultVariantId = item.variants?.[0]?.id;
      next[item.id] = {
        selected: current ? current.selected : trade.active !== false && item.active !== false,
        qty: computeDefaultItemQty(item, areaSqm),
        variantId:
          current?.variantId && item.variants?.some((v) => v.id === current.variantId)
            ? current.variantId
            : defaultVariantId,
      };
    }
  }
  return next;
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

export function calculateItemizedEstimatorTotals({
  config,
  materials,
  prices,
  propertyType,
  areaSqm,
  finishTier,
  supplyMode,
  laborPreference = 'trade_default',
  selectedTrades,
  itemSelections,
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
  itemSelections: ItemSelectionMap;
}): ItemizedEstimatorResult {
  const safeArea = Math.max(20, Math.min(2500, Number.isFinite(areaSqm) ? areaSqm : 120));
  const propMultiplier =
    config.propertyMultipliers.find((p) => p.id === propertyType)?.multiplier ?? 1.0;
  const tierMultiplier =
    config.tierMultipliers.find((t) => t.id === finishTier)?.multiplier ?? 1.0;

  const activeTrades = config.trades
    .filter((t) => t.active !== false && selectedTrades.includes(t.id))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const quotedItems: ItemizedQuotedItem[] = [];

  const breakdown: ItemizedTradeBreakdown[] = activeTrades.map((trade, idx) => {
    const numberCode = trade.numberCode?.trim() || String(trade.sortOrder || idx + 1).padStart(2, '0');
    const activeItems = (trade.items ?? [])
      .filter((it) => it.active !== false)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const safeBaseDays = Math.max(1, Number(trade.baseDays) || 8);
    const crewSize = Math.max(1, Math.round(Number(trade.crewSize) || 1));
    const durationDays = Math.max(1, Math.round(safeBaseDays * (safeArea / 100) * propMultiplier));
    const manDays = durationDays * crewSize;

    // Fallback to legacy trade-level pricing when a custom trade has zero itemized sub-lines
    if (activeItems.length === 0) {
      const combinedMultiplier = propMultiplier * tierMultiplier;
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
        numberCode,
        effectiveLaborMode: laborCalc.effectiveLaborMode,
        durationDays: laborCalc.durationDays,
        crewSize: laborCalc.crewSize,
        manDays: laborCalc.manDays,
        materialsTotalMin,
        materialsTotalMax,
        laborTotalMin: laborCalc.laborTotalMin,
        laborTotalMax: laborCalc.laborTotalMax,
        minTotal: materialsTotalMin + laborCalc.laborTotalMin,
        maxTotal: materialsTotalMax + laborCalc.laborTotalMax,
        itemLines: [],
        quotedItemCount: 0,
        pricedItemCount: 1,
      };
    }

    let materialsTotalMin = 0;
    let materialsTotalMax = 0;
    let laborTotalMin = 0;
    let laborTotalMax = 0;
    let quotedItemCount = 0;
    let pricedItemCount = 0;

    const itemLines: ItemizedLineBreakdown[] = activeItems.map((item) => {
      const sel = itemSelections[item.id];
      const isSelected = sel ? sel.selected : true;
      const qty =
        sel && Number.isFinite(sel.qty) && sel.qty >= item.minQty
          ? Math.round(sel.qty)
          : computeDefaultItemQty(item, safeArea);
      const effective = computeEffectiveItemRates(item, sel?.variantId);

      // Variant items already encode brand/origin quality directly; non-variant etb_range
      // items gently reflect tier only when not explicitly overridden, keeping Admin ETB
      // ranges faithful by default and scaled cleanly by property complexity.
      const rateScale =
        item.pricingMode === 'quality_quote'
          ? 0
          : item.variants && item.variants.length > 0
            ? propMultiplier
            : propMultiplier * (tierMultiplier > 1 ? 1 + (tierMultiplier - 1) * 0.35 : 1);

      if (!isSelected) {
        return {
          tradeId: trade.id,
          tradeNumberCode: numberCode,
          item,
          selected: false,
          qty,
          pricingMode: item.pricingMode,
          variant: effective.variant,
          materialUnitMin: effective.materialMin,
          materialUnitMax: effective.materialMax,
          laborUnitMin: effective.laborMin,
          laborUnitMax: effective.laborMax,
          materialTotalMin: 0,
          materialTotalMax: 0,
          laborTotalMin: 0,
          laborTotalMax: 0,
          minTotal: 0,
          maxTotal: 0,
        };
      }

      if (item.pricingMode === 'quality_quote' || item.unitType === 'quote') {
        quotedItemCount += 1;
        quotedItems.push({
          tradeId: trade.id,
          tradeNumberCode: numberCode,
          tradeLabelEn: trade.labelEn,
          tradeLabelAm: trade.labelAm,
          item,
          qty,
        });
        return {
          tradeId: trade.id,
          tradeNumberCode: numberCode,
          item,
          selected: true,
          qty,
          pricingMode: 'quality_quote',
          variant: effective.variant,
          materialUnitMin: 0,
          materialUnitMax: 0,
          laborUnitMin: 0,
          laborUnitMax: 0,
          materialTotalMin: 0,
          materialTotalMax: 0,
          laborTotalMin: 0,
          laborTotalMax: 0,
          minTotal: 0,
          maxTotal: 0,
        };
      }

      pricedItemCount += 1;
      const lineMatMin =
        supplyMode === 'turnkey' ? Math.round(qty * effective.materialMin * rateScale) : 0;
      const lineMatMax =
        supplyMode === 'turnkey' ? Math.round(qty * effective.materialMax * rateScale) : 0;
      const lineLabMin = Math.round(qty * effective.laborMin * rateScale);
      const lineLabMax = Math.round(qty * effective.laborMax * rateScale);

      materialsTotalMin += lineMatMin;
      materialsTotalMax += lineMatMax;
      laborTotalMin += lineLabMin;
      laborTotalMax += lineLabMax;

      return {
        tradeId: trade.id,
        tradeNumberCode: numberCode,
        item,
        selected: true,
        qty,
        pricingMode: 'etb_range',
        variant: effective.variant,
        materialUnitMin: effective.materialMin,
        materialUnitMax: effective.materialMax,
        laborUnitMin: effective.laborMin,
        laborUnitMax: effective.laborMax,
        materialTotalMin: lineMatMin,
        materialTotalMax: lineMatMax,
        laborTotalMin: lineLabMin,
        laborTotalMax: lineLabMax,
        minTotal: lineMatMin + lineLabMin,
        maxTotal: lineMatMax + lineLabMax,
      };
    });

    const activeRatio =
      activeItems.length > 0 ? Math.max(0.25, (pricedItemCount + quotedItemCount) / activeItems.length) : 1;
    const scaledDays =
      pricedItemCount + quotedItemCount === 0
        ? 0
        : Math.max(1, Math.round(durationDays * activeRatio));

    return {
      trade,
      numberCode,
      effectiveLaborMode: laborPreference === 'trade_default' ? trade.laborBillingMode : laborPreference,
      durationDays: scaledDays,
      crewSize,
      manDays: scaledDays * crewSize,
      materialsTotalMin,
      materialsTotalMax,
      laborTotalMin,
      laborTotalMax,
      minTotal: materialsTotalMin + laborTotalMin,
      maxTotal: materialsTotalMax + laborTotalMax,
      itemLines,
      quotedItemCount,
      pricedItemCount,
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

  const activeDayTrades = breakdown.filter((b) => b.durationDays > 0);
  const rawDays = activeDayTrades.reduce((sum, item) => sum + item.durationDays, 0);
  const maxTradeDays = activeDayTrades.reduce((mx, item) => Math.max(mx, item.durationDays), 0);
  const minDays =
    activeDayTrades.length === 0 ? 0 : Math.max(maxTradeDays, Math.round(rawDays * 0.55));
  const maxDays =
    activeDayTrades.length === 0 ? 0 : Math.max(minDays + 3, Math.round(rawDays * 0.85));

  return {
    safeArea,
    propMultiplier,
    tierMultiplier,
    breakdown,
    quotedItems,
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

export function formatItemizedEstimateQuoteMessage({
  result,
  lang,
  propertyLabel,
  finishTierLabel,
  supplyMode,
}: {
  result: ItemizedEstimatorResult;
  lang: 'en' | 'am';
  propertyLabel: string;
  finishTierLabel: string;
  supplyMode: EstimatorSupplyMode;
}): string {
  const lines: string[] = [];
  if (lang === 'am') {
    lines.push(
      `የወጪ ግምት: ${propertyLabel} · ${result.safeArea} ካ.ሜ · ${finishTierLabel} · ${
        supplyMode === 'turnkey' ? 'ሙሉ (እቃና የእጅ ዋጋ)' : 'የእጅ ዋጋ ብቻ'
      }`,
    );
    lines.push(
      `ጠቅላላ ግምት (ዋጋ የተሰላባቸው): ${formatEtb(roundEtbToThousand(result.totalMin))} – ${formatEtb(
        roundEtbToThousand(result.totalMax),
      )} ብር (${result.minDays}–${result.maxDays} ቀናት)`,
    );
  } else {
    lines.push(
      `Itemized Cost Estimate: ${propertyLabel} · ${result.safeArea} m² · ${finishTierLabel} · ${
        supplyMode === 'turnkey' ? 'Material + Labor (Turnkey)' : 'Labor Only'
      }`,
    );
    lines.push(
      `Estimated Range (Quantified Items): ${formatEtb(
        roundEtbToThousand(result.totalMin),
      )} – ${formatEtb(roundEtbToThousand(result.totalMax))} ETB (${result.minDays}–${
        result.maxDays
      } days)`,
    );
  }

  for (const tb of result.breakdown) {
    const selectedLines = tb.itemLines.filter((l) => l.selected);
    if (selectedLines.length === 0 && tb.minTotal === 0) continue;
    const tradeName = lang === 'am' ? tb.trade.labelAm : tb.trade.labelEn;
    lines.push(`\n[${tb.numberCode}] ${tradeName}:`);
    if (selectedLines.length === 0) {
      lines.push(
        `  • ${formatEtb(roundEtbToThousand(tb.minTotal))} – ${formatEtb(
          roundEtbToThousand(tb.maxTotal),
        )} ETB`,
      );
      continue;
    }
    for (const line of selectedLines) {
      const code = line.item.sectionCode ? `${line.item.sectionCode} ` : '';
      const name = lang === 'am' ? line.item.labelAm : line.item.labelEn;
      const variantText = line.variant
        ? ` [${lang === 'am' ? line.variant.labelAm : line.variant.labelEn}]`
        : '';
      const unitText = formatEstimatorUnitLabel(line.item.unitType, lang, true);
      if (line.pricingMode === 'quality_quote') {
        const qLabel =
          lang === 'am' ? 'በእቃ ጥራት የሚወሰን (Quote)' : 'Depends on Material Quality · Quote';
        lines.push(`  • ${code}${name}: ${line.qty} ${unitText} — ${qLabel}`);
      } else {
        lines.push(
          `  • ${code}${name}${variantText}: ${line.qty} ${unitText} → ${formatEtb(
            roundEtbToThousand(line.minTotal),
          )}–${formatEtb(roundEtbToThousand(line.maxTotal))} ETB`,
        );
      }
    }
  }

  if (result.quotedItems.length > 0) {
    lines.push(
      lang === 'am'
        ? `\n* በእቃ ጥራት የሚወሰኑ (${result.quotedItems.length}): ከናሙና ምርጫ በኋላ የቦታ ልኬት ዋጋ ይቀርባል።`
        : `\n* Material-Quality Quoted Items (${result.quotedItems.length}): Priced cleanly after fixture & finish brand selection.`,
    );
  }

  return lines.join('\n');
}

