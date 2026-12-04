import type {AdminMaterial, AdminSupplierPrice, CsvImportPreviewRow} from '../types';

/** Neutralize spreadsheet formula prefixes (=, +, -, @) to prevent CSV formula injection. */
export function neutralizeFormulaCell(cell: string): string {
  const trimmed = cell.trim();
  if (/^[=+\-@]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

/** Browser-only RFC-4180-style CSV parser handling quotes, escaped quotes (""), and commas. */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          currentCell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(neutralizeFormulaCell(currentCell));
      currentCell = '';
    } else if (ch === '\n') {
      currentRow.push(neutralizeFormulaCell(currentCell));
      if (currentRow.some((c) => c.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(neutralizeFormulaCell(currentCell));
    if (currentRow.some((c) => c.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

export function buildPriceImportPreview(
  csvText: string,
  supplierId: string,
  materials: AdminMaterial[],
  existingPrices: AdminSupplierPrice[],
): CsvImportPreviewRow[] {
  const parsed = parseCsvRows(csvText);
  if (parsed.length === 0) return [];

  const header = parsed[0].map((h) => h.toLowerCase().trim());
  const idIdx = header.indexOf('material_id');
  const nameIdx = header.indexOf('material_name');
  const priceIdx = header.indexOf('price_etb');
  const stockIdx = header.indexOf('in_stock');
  const minIdx = header.indexOf('min_order');

  const hasHeader = priceIdx !== -1 && (idIdx !== -1 || nameIdx !== -1);
  const startIndex = hasHeader ? 1 : 0;

  const activeMaterials = materials.filter((m) => !m.deletedAt);
  const byId = new Map(activeMaterials.map((m) => [m.id.toLowerCase(), m]));
  const byEnName = new Map(activeMaterials.map((m) => [m.name.en.toLowerCase().trim(), m]));

  const preview: CsvImportPreviewRow[] = [];

  for (let i = startIndex; i < parsed.length; i += 1) {
    const row = parsed[i];
    const rowNumber = i + 1;
    const rawIdentifier =
      (hasHeader
        ? (idIdx >= 0 ? row[idIdx] : '') || (nameIdx >= 0 ? row[nameIdx] : '')
        : row[0]) ?? '';
    const rawPrice = (hasHeader ? row[priceIdx] : row[1]) ?? '';
    const rawStock = (hasHeader && stockIdx >= 0 ? row[stockIdx] : row[2]) ?? 'true';
    const rawMin = (hasHeader && minIdx >= 0 ? row[minIdx] : row[3]) ?? '1';

    if (/^'[=+\-@]/.test(rawIdentifier) || /^'[=+\-@]/.test(rawPrice)) {
      preview.push({
        rowNumber,
        rawIdentifier,
        matchStatus: 'invalid',
        reason: 'Formula prefix (=, +, -, @) was neutralized; review raw value.',
      });
      continue;
    }

    const cleanIdent = rawIdentifier.trim().toLowerCase();
    const matchedMaterial = byId.get(cleanIdent) ?? byEnName.get(cleanIdent);
    if (!matchedMaterial) {
      preview.push({
        rowNumber,
        rawIdentifier: rawIdentifier || '(blank)',
        matchStatus: 'unmatched',
        reason: 'No matching material ID or English material name found.',
      });
      continue;
    }

    const numericPrice = Number(rawPrice.replace(/,/g, '').trim());
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      preview.push({
        rowNumber,
        rawIdentifier,
        materialId: matchedMaterial.id,
        materialName: matchedMaterial.name.en,
        matchStatus: 'invalid',
        reason: `Invalid price_etb "${rawPrice}". Must be a positive number.`,
      });
      continue;
    }

    const stockNormalized = rawStock.trim().toLowerCase();
    const isValidStock =
      stockNormalized === '' ||
      ['true', '1', 'yes', 'y', 'false', '0', 'no', 'n'].includes(stockNormalized);
    if (!isValidStock) {
      preview.push({
        rowNumber,
        rawIdentifier,
        materialId: matchedMaterial.id,
        materialName: matchedMaterial.name.en,
        matchStatus: 'invalid',
        reason: `Invalid in_stock "${rawStock}". Use true/false or yes/no.`,
      });
      continue;
    }

    const inStock =
      stockNormalized === '' || ['true', '1', 'yes', 'y'].includes(stockNormalized);

    const parsedMin = rawMin.trim() === '' ? 1 : Number(rawMin.trim());
    if (!Number.isFinite(parsedMin) || parsedMin < 1) {
      preview.push({
        rowNumber,
        rawIdentifier,
        materialId: matchedMaterial.id,
        materialName: matchedMaterial.name.en,
        matchStatus: 'invalid',
        reason: `Invalid min_order "${rawMin}". Must be >= 1.`,
      });
      continue;
    }

    const existing = existingPrices.find(
      (p) => !p.deletedAt && p.supplierId === supplierId && p.materialId === matchedMaterial.id,
    );
    const oldPriceETB = existing ? existing.priceETB : null;
    const changePercent =
      oldPriceETB && oldPriceETB > 0
        ? Number((((numericPrice - oldPriceETB) / oldPriceETB) * 100).toFixed(1))
        : null;

    preview.push({
      rowNumber,
      rawIdentifier,
      materialId: matchedMaterial.id,
      materialName: matchedMaterial.name.en,
      oldPriceETB,
      newPriceETB: Math.round(numericPrice),
      changePercent,
      inStock,
      minOrder: Math.round(parsedMin),
      matchStatus: 'matched',
    });
  }

  return preview;
}

export function buildSampleCsvTemplate(materials: AdminMaterial[]): string {
  const sampleRows = materials
    .filter((m) => !m.deletedAt)
    .slice(0, 4)
    .map((m, idx) => `"${m.id}","${m.name.en.replace(/"/g, '""')}",${1250 + idx * 450},true,10`);
  return ['material_id,material_name,price_etb,in_stock,min_order', ...sampleRows].join('\n');
}
