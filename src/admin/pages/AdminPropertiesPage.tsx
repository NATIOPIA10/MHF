import {useCallback, useEffect, useState} from 'react';
import {ArchiveRestore, Pencil, Plus, Trash2} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import type {PropertyStatus} from '../../data/propertiesData';
import {formatPrice} from '../../utils/formatters';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdminProperty} from '../types';
import {
  ConfirmDelete,
  DataTable,
  type DataTableColumn,
  PageHeader,
  StatusBadge,
} from '../ui';
import {PropertyFormDrawer} from './PropertyFormDrawer';

export default function AdminPropertiesPage() {
  const {user, refreshBadges} = useAdminAuth();
  const {refreshPublicData} = useAppContext();
  const {showToast} = useToast();
  const [properties, setProperties] = useState<AdminProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleted, setShowDeleted] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProperty | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminProperty | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setProperties(await adminApi.properties.list(user, showDeleted));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load properties.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showDeleted, showToast, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleQuickStatus = async (id: string, status: PropertyStatus) => {
    if (!user) return;
    try {
      const updated = await adminApi.properties.quickSetStatus(user, id, status);
      setProperties((prev) => prev.map((p) => (p.id === id ? updated : p)));
      await Promise.all([refreshBadges(), refreshPublicData()]);
      showToast(`Property marked as ${status}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update status.', 'error');
    }
  };

  const columns: DataTableColumn<AdminProperty>[] = [
    {
      key: 'title',
      header: 'Property',
      sortValue: (r) => r.title.en,
      render: (r) => {
        const displaySqm = r.areaSqm > 0 ? r.areaSqm : (r.plotSqm ?? 0);
        const metricText =
          r.type === 'land'
            ? `Land${displaySqm > 0 ? ` · ${displaySqm} m²` : ''}`
            : `${r.bedrooms} bd · ${displaySqm} m²`;
        return (
          <div className="flex items-center gap-3">
            {r.images[0] ? (
              <img src={r.images[0]} alt={r.title.en} className="h-10 w-14 rounded-md object-cover" />
            ) : (
              <div className="flex h-10 w-14 items-center justify-center rounded-md bg-stone-200 text-xs font-semibold dark:bg-stone-800">
                No img
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-semibold">{r.title.en}</p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {r.area} · {metricText} {r.finishedByMHF ? '· Finished by MHF' : ''}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'type',
      header: 'Type',
      sortValue: (r) => r.type,
      render: (r) => <StatusBadge label={r.type} variant="gold" />,
    },
    {
      key: 'priceETB',
      header: 'Price (ETB)',
      sortValue: (r) => r.priceETB,
      render: (r) => (
        <span className="font-semibold text-[#0369A1] tabular-nums dark:text-[#FACC15]">
          {formatPrice(r.priceETB, 'en')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Quick Status',
      sortValue: (r) => r.status,
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <select
            aria-label={`Change status for ${r.title.en}`}
            value={r.status}
            onChange={(e) => void handleQuickStatus(r.id, e.target.value as PropertyStatus)}
            className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-semibold capitalize dark:border-stone-700 dark:bg-stone-900"
          >
            <option value="available">Available</option>
            <option value="reserved">Reserved</option>
            <option value="sold">Sold</option>
          </select>
          {r.deletedAt && <StatusBadge label="Archived" variant="red" />}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setEditing(r);
              setDrawerOpen(true);
            }}
            aria-label={`Edit ${r.title.en}`}
            className="rounded-lg p-1.5 text-stone-600 transition hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {r.deletedAt ? (
            <button
              type="button"
              onClick={async () => {
                if (!user) return;
                try {
                  await adminApi.properties.restore(user, r.id);
                  await Promise.all([load(), refreshBadges(), refreshPublicData()]);
                  showToast('Property restored.');
                } catch (err) {
                  showToast(
                    err instanceof Error ? err.message : 'Unable to restore property.',
                    'error',
                  );
                }
              }}
              aria-label={`Restore ${r.title.en}`}
              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400"
            >
              <ArchiveRestore className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setDeleteTarget(r)}
              aria-label={`Delete ${r.title.en}`}
              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Houses for Sale"
        subtitle="Manage property listings, quick inline Available/Reserved/Sold status, and up to 12 photos."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0369A1] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
          >
            <Plus className="h-4 w-4" />
            <span>Add Property</span>
          </button>
        }
      />

      <DataTable
        data={properties}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search property title, area, type..."
        searchFilter={(r, q) =>
          [r.title.en, r.title.am, r.area, r.type].join(' ').toLowerCase().includes(q)
        }
        toolbarExtra={
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
            <input
              type="checkbox"
              checked={showDeleted}
              onChange={(e) => setShowDeleted(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#0284C7] dark:accent-[#FACC15]"
            />
            <span>Show archived</span>
          </label>
        }
      />

      <PropertyFormDrawer
        open={drawerOpen}
        editing={editing}
        onClose={() => setDrawerOpen(false)}
        onSave={async (payload) => {
          if (!user) return;
          if (editing) {
            await adminApi.properties.update(user, editing.id, payload);
            showToast('Property listing updated.');
          } else {
            await adminApi.properties.create(user, payload);
            showToast('Property listing created.');
          }
          await Promise.all([load(), refreshBadges(), refreshPublicData()]);
        }}
      />

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!user || !deleteTarget) return;
          setDeleting(true);
          try {
            await adminApi.properties.remove(user, deleteTarget.id);
            setDeleteTarget(null);
            await Promise.all([load(), refreshBadges(), refreshPublicData()]);
            showToast('Property archived.');
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Unable to archive property.', 'error');
          } finally {
            setDeleting(false);
          }
        }}
        itemLabel={deleteTarget?.title.en ?? ''}
        loading={deleting}
      />
    </div>
  );
}
