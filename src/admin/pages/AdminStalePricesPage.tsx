import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {CheckCircle2, Pencil} from 'lucide-react';
import {formatPrice} from '../../utils/formatters';
import type {StalePriceItem} from '../api/AdminApi';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import {DataTable, type DataTableColumn, Modal, PageHeader, StatusBadge} from '../ui';

interface StaleRow extends StalePriceItem {
  id: string;
}

export default function AdminStalePricesPage() {
  const {user, refreshBadges} = useAdminAuth();
  const {showToast} = useToast();

  const [daysThreshold, setDaysThreshold] = useState(14);
  const [items, setItems] = useState<StaleRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState<StaleRow | null>(null);
  const [newPrice, setNewPrice] = useState('');
  const [inStock, setInStock] = useState(true);
  const [minOrder, setMinOrder] = useState('1');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await adminApi.prices.listStale(user, daysThreshold);
      setItems(list.map((entry) => ({...entry, id: entry.price.id})));
    } finally {
      setLoading(false);
    }
  }, [daysThreshold, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const openQuickUpdate = (row: StaleRow) => {
    setEditing(row);
    setNewPrice(String(row.price.priceETB));
    setInStock(row.price.inStock);
    setMinOrder(String(row.price.minOrder));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !editing) return;
    const priceNum = Number(newPrice);
    const minNum = Number(minOrder);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      showToast('Enter a valid positive price.', 'error');
      return;
    }
    setSaving(true);
    try {
      await adminApi.prices.upsertPrice(user, {
        materialId: editing.material.id,
        supplierId: editing.supplier.id,
        priceETB: priceNum,
        inStock,
        minOrder: Math.max(1, minNum || 1),
      });
      setEditing(null);
      await load();
      await refreshBadges();
      showToast('Price verified & updated.');
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<StaleRow>[] = [
    {
      key: 'material',
      header: 'Material',
      sortValue: (r) => r.material.name.en,
      render: (r) => (
        <div>
          <p className="font-semibold">{r.material.name.en}</p>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {r.material.brand} · {r.material.unit.en}
          </p>
        </div>
      ),
    },
    {
      key: 'supplier',
      header: 'Supplier',
      sortValue: (r) => r.supplier.name.en,
      render: (r) => (
        <div>
          <p className="font-medium">{r.supplier.name.en}</p>
          <p className="text-xs text-stone-500 tabular-nums dark:text-stone-400">
            {r.supplier.phone}
          </p>
        </div>
      ),
    },
    {
      key: 'priceETB',
      header: 'Current Quote',
      sortValue: (r) => r.price.priceETB,
      render: (r) => (
        <span className="font-semibold text-[#0369A1] tabular-nums dark:text-[#FACC15]">
          {formatPrice(r.price.priceETB, 'en')}
        </span>
      ),
    },
    {
      key: 'ageDays',
      header: 'Age',
      sortValue: (r) => r.ageDays,
      render: (r) => (
        <StatusBadge
          label={`${r.ageDays} days old`}
          variant={r.ageDays >= 30 ? 'red' : 'amber'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      render: (r) => (
        <button
          type="button"
          onClick={() => openQuickUpdate(r)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
        >
          <Pencil className="h-3 w-3" />
          <span>Update price</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Stale Price Review Report"
        subtitle="Identify supplier quotes older than your freshness window and update them with one click."
      />

      <DataTable
        data={items}
        columns={columns}
        loading={loading}
        emptyTitle="All quotes are fresh"
        emptyDescription={`No supplier prices are ${daysThreshold}+ days old.`}
        searchPlaceholder="Search material or supplier..."
        searchFilter={(r, q) =>
          [r.material.name.en, r.supplier.name.en, r.material.brand]
            .join(' ')
            .toLowerCase()
            .includes(q)
        }
        toolbarExtra={
          <div className="flex items-center gap-2">
            <label htmlFor="stale-days-input" className="text-xs font-semibold">
              Older than (days):
            </label>
            <input
              id="stale-days-input"
              type="number"
              min={1}
              max={365}
              value={daysThreshold}
              onChange={(e) => setDaysThreshold(Math.max(1, Number(e.target.value) || 14))}
              className="w-20 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
        }
      />

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Update Supplier Quote"
        subtitle={
          editing ? `${editing.material.name.en} — ${editing.supplier.name.en}` : undefined
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-700 dark:text-stone-200 dark:hover:border-[#FACC15] dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="stale-update-form"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] disabled:opacity-50 dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Confirm Price'}</span>
            </button>
          </>
        }
      >
        <form id="stale-update-form" onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <div>
            <label htmlFor="stale-new-price" className="mb-1 block text-xs font-semibold">
              Price (ETB per {editing?.material.unit.en})
            </label>
            <input
              id="stale-new-price"
              type="number"
              min={1}
              required
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold tabular-nums dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="stale-min-order" className="mb-1 block text-xs font-semibold">
              Minimum Order
            </label>
            <input
              id="stale-min-order"
              type="number"
              min={1}
              required
              value={minOrder}
              onChange={(e) => setMinOrder(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
              className="h-4 w-4 accent-[#0284C7] dark:accent-[#FACC15]"
            />
            <span>Currently in stock</span>
          </label>
        </form>
      </Modal>
    </div>
  );
}
