import {useCallback, useEffect, useMemo, useState} from 'react';
import {History, Save, Upload} from 'lucide-react';
import {daysAgo} from '../../utils/formatters';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdminMaterial, AdminSupplier, AdminSupplierPrice} from '../types';
import {DataTable, type DataTableColumn, PageHeader, StatusBadge} from '../ui';
import {CsvImportModal} from './CsvImportModal';
import {PriceHistoryModal} from './PriceHistoryModal';

interface PriceRowDraft {
  id: string;
  material: AdminMaterial;
  existingPrice?: AdminSupplierPrice;
  priceInput: string;
  inStock: boolean;
  minOrderInput: string;
}

export default function AdminPricesPage() {
  const {user, refreshBadges} = useAdminAuth();
  const {showToast} = useToast();

  const [suppliers, setSuppliers] = useState<AdminSupplier[]>([]);
  const [materials, setMaterials] = useState<AdminMaterial[]>([]);
  const [prices, setPrices] = useState<AdminSupplierPrice[]>([]);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [onlyPriced, setOnlyPriced] = useState(true);

  const [draftEdits, setDraftEdits] = useState<
    Record<string, {priceInput: string; inStock: boolean; minOrderInput: string}>
  >({});
  const [savingMatId, setSavingMatId] = useState<string | null>(null);

  const [csvOpen, setCsvOpen] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<{
    materialId: string;
    materialName: string;
  } | null>(null);

  const loadSuppliersAndMaterials = useCallback(async () => {
    if (!user) return;
    const [sups, mats] = await Promise.all([
      adminApi.suppliers.list(user),
      adminApi.materials.list(user),
    ]);
    setSuppliers(sups);
    setMaterials(mats);
    setSelectedSupplierId((prev) => prev || sups[0]?.id || '');
  }, [user]);

  const loadSupplierPrices = useCallback(async () => {
    if (!user || !selectedSupplierId) return;
    setLoading(true);
    try {
      const list = await adminApi.prices.listBySupplier(user, selectedSupplierId);
      setPrices(list);
      setDraftEdits({});
    } finally {
      setLoading(false);
    }
  }, [selectedSupplierId, user]);

  useEffect(() => {
    void loadSuppliersAndMaterials();
  }, [loadSuppliersAndMaterials]);

  useEffect(() => {
    void loadSupplierPrices();
  }, [loadSupplierPrices]);

  const priceByMaterialId = useMemo(
    () => new Map(prices.map((p) => [p.materialId, p])),
    [prices],
  );

  const rows: PriceRowDraft[] = useMemo(() => {
    return materials
      .filter((m) => (onlyPriced ? priceByMaterialId.has(m.id) : true))
      .map((mat) => {
        const existing = priceByMaterialId.get(mat.id);
        const edit = draftEdits[mat.id];
        return {
          id: mat.id,
          material: mat,
          existingPrice: existing,
          priceInput: edit ? edit.priceInput : existing ? String(existing.priceETB) : '',
          inStock: edit ? edit.inStock : existing?.inStock ?? true,
          minOrderInput: edit ? edit.minOrderInput : String(existing?.minOrder ?? 1),
        };
      });
  }, [draftEdits, materials, onlyPriced, priceByMaterialId]);

  const selectedSupplier = suppliers.find((s) => s.id === selectedSupplierId);

  const updateDraft = (
    matId: string,
    patch: Partial<{priceInput: string; inStock: boolean; minOrderInput: string}>,
    fallback: PriceRowDraft,
  ) => {
    setDraftEdits((prev) => {
      const cur = prev[matId] ?? {
        priceInput: fallback.priceInput,
        inStock: fallback.inStock,
        minOrderInput: fallback.minOrderInput,
      };
      return {...prev, [matId]: {...cur, ...patch}};
    });
  };

  const handleSaveRow = async (row: PriceRowDraft) => {
    if (!user || !selectedSupplierId) return;
    const priceNum = Number(row.priceInput);
    const minNum = Number(row.minOrderInput);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      showToast('Enter a valid positive price in ETB.', 'error');
      return;
    }
    if (!Number.isFinite(minNum) || minNum < 1) {
      showToast('Min order must be at least 1.', 'error');
      return;
    }
    setSavingMatId(row.material.id);
    try {
      await adminApi.prices.upsertPrice(user, {
        materialId: row.material.id,
        supplierId: selectedSupplierId,
        priceETB: priceNum,
        inStock: row.inStock,
        minOrder: minNum,
      });
      await loadSupplierPrices();
      await refreshBadges();
      showToast(`Saved ${row.material.name.en} price & recorded history.`);
    } finally {
      setSavingMatId(null);
    }
  };

  const columns: DataTableColumn<PriceRowDraft>[] = [
    {
      key: 'material',
      header: 'Material',
      sortValue: (r) => r.material.name.en,
      render: (r) => (
        <div>
          <p className="font-semibold">{r.material.name.en}</p>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {r.material.brand} · Unit: {r.material.unit.en}
          </p>
        </div>
      ),
    },
    {
      key: 'priceETB',
      header: 'Price (ETB)',
      sortValue: (r) => r.existingPrice?.priceETB ?? 0,
      render: (r) => (
        <input
          type="number"
          min={1}
          aria-label={`Price in ETB for ${r.material.name.en}`}
          value={r.priceInput}
          placeholder="Not quoted"
          onChange={(e) => updateDraft(r.material.id, {priceInput: e.target.value}, r)}
          className="w-28 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums dark:border-stone-700 dark:bg-stone-900"
        />
      ),
    },
    {
      key: 'minOrder',
      header: 'Min Order',
      render: (r) => (
        <input
          type="number"
          min={1}
          aria-label={`Minimum order for ${r.material.name.en}`}
          value={r.minOrderInput}
          onChange={(e) => updateDraft(r.material.id, {minOrderInput: e.target.value}, r)}
          className="w-20 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs tabular-nums dark:border-stone-700 dark:bg-stone-900"
        />
      ),
    },
    {
      key: 'inStock',
      header: 'Stock',
      render: (r) => (
        <label className="inline-flex items-center gap-1.5 text-xs font-medium">
          <input
            type="checkbox"
            checked={r.inStock}
            onChange={(e) => updateDraft(r.material.id, {inStock: e.target.checked}, r)}
            className="h-4 w-4 accent-[#CA8A04]"
          />
          <StatusBadge
            label={r.inStock ? 'In stock' : 'Out of stock'}
            variant={r.inStock ? 'green' : 'red'}
          />
        </label>
      ),
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      sortValue: (r) => r.existingPrice?.updatedAt ?? '',
      render: (r) => (
        <span className="text-xs text-stone-500 tabular-nums dark:text-stone-400">
          {r.existingPrice ? daysAgo(r.existingPrice.updatedAt, 'en') : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={savingMatId === r.material.id || !r.priceInput}
            onClick={() => void handleSaveRow(r)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#CA8A04] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#A16207] disabled:opacity-40 dark:bg-[#FACC15] dark:text-stone-950"
          >
            <Save className="h-3 w-3" />
            <span>{savingMatId === r.material.id ? '...' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setHistoryTarget({
                materialId: r.material.id,
                materialName: r.material.name.en,
              })
            }
            aria-label={`Price history for ${r.material.name.en}`}
            className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <History className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Supplier Price Sheets"
        subtitle="Edit material quotes inline by supplier, track price history, or bulk-import via CSV."
        actions={
          <button
            type="button"
            disabled={!selectedSupplierId}
            onClick={() => setCsvOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#CA8A04] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A16207] disabled:opacity-45 dark:bg-[#FACC15] dark:text-stone-950"
          >
            <Upload className="h-4 w-4" />
            <span>Import CSV Prices</span>
          </button>
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        loading={loading}
        pageSize={12}
        searchPlaceholder="Filter materials..."
        searchFilter={(r, q) =>
          [r.material.name.en, r.material.brand, r.material.id]
            .join(' ')
            .toLowerCase()
            .includes(q)
        }
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="price-supplier-select" className="text-xs font-semibold">
                Supplier:
              </label>
              <select
                id="price-supplier-select"
                value={selectedSupplierId}
                onChange={(e) => setSelectedSupplierId(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-stone-700 dark:bg-stone-900"
              >
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name.en}
                  </option>
                ))}
              </select>
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
              <input
                type="checkbox"
                checked={!onlyPriced}
                onChange={(e) => setOnlyPriced(!e.target.checked)}
                className="h-3.5 w-3.5 accent-[#CA8A04]"
              />
              <span>Show unquoted materials too</span>
            </label>
          </div>
        }
      />

      {selectedSupplier && (
        <CsvImportModal
          open={csvOpen}
          onClose={() => setCsvOpen(false)}
          supplierId={selectedSupplier.id}
          supplierName={selectedSupplier.name.en}
          materials={materials}
          onImported={loadSupplierPrices}
        />
      )}

      <PriceHistoryModal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        materialId={historyTarget?.materialId ?? null}
        materialName={historyTarget?.materialName ?? ''}
        supplierId={selectedSupplier?.id ?? null}
        supplierName={selectedSupplier?.name.en ?? ''}
      />
    </div>
  );
}
