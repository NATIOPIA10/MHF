import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {ArchiveRestore, Pencil, Plus, Trash2} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import type {SupplierCategory} from '../../data/finishingData';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdminSupplier, PublishStatus} from '../types';
import {
  BilingualField,
  ConfirmDelete,
  DataTable,
  type DataTableColumn,
  Drawer,
  ImageUploader,
  isSafeHttpUrl,
  isValidEmail,
  isValidEthiopianPhone,
  mapStatusVariant,
  PageHeader,
  StatusBadge,
} from '../ui';

type SupplierFormState = {
  name: {en: string; am: string};
  description: {en: string; am: string};
  category: SupplierCategory;
  linkType: 'supplier' | 'subcontractor' | 'partner';
  phone: string;
  email: string;
  website: string;
  address: {en: string; am: string};
  since: number;
  featured: boolean;
  logo: string;
  status: PublishStatus;
};

const EMPTY_FORM: SupplierFormState = {
  name: {en: '', am: ''},
  description: {en: '', am: ''},
  category: 'cement',
  linkType: 'supplier',
  phone: '',
  email: '',
  website: '',
  address: {en: '', am: ''},
  since: 0,
  featured: false,
  logo: '',
  status: 'published',
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'SP';
}

export default function AdminSuppliersPage() {
  const {refreshPublicData} = useAppContext();
  const {user, can} = useAdminAuth();
  const {showToast} = useToast();
  const canDelete = can('suppliers:delete');

  const [suppliers, setSuppliers] = useState<AdminSupplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleted, setShowDeleted] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SupplierFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{row: AdminSupplier; linkedCount: number} | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setSuppliers(await adminApi.suppliers.list(user, showDeleted));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load suppliers.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showDeleted, showToast, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDrawerOpen(true);
  };

  const openEdit = (row: AdminSupplier) => {
    setEditingId(row.id);
    setForm({
      name: {...row.name},
      description: {...row.description},
      category: row.category,
      linkType: row.linkType,
      phone: row.phone,
      email: row.email,
      website: row.website ?? '',
      address: {...row.address},
      since: row.since >= 1901 ? row.since : 0,
      featured: row.featured,
      logo: row.logo ?? '',
      status: row.status,
    });
    setDrawerOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.name.en.trim()) {
      showToast('English supplier name is required.', 'error');
      return;
    }
    if (form.phone.trim() && !isValidEthiopianPhone(form.phone)) {
      showToast('Enter a valid Ethiopian phone number.', 'error');
      return;
    }
    if (form.email.trim() && !isValidEmail(form.email)) {
      showToast('Enter a valid email address.', 'error');
      return;
    }
    if (form.website.trim() && !isSafeHttpUrl(form.website)) {
      showToast('Website URL must start with http:// or https://.', 'error');
      return;
    }
    if (form.since !== 0 && (form.since < 1901 || form.since > 2155)) {
      showToast('Partner Since Year must be between 1901 and 2155 (or leave blank).', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await adminApi.suppliers.update(user, editingId, {
          ...form,
          website: form.website.trim() || null,
          logo: form.logo || null,
        });
        showToast('Supplier updated.');
      } else {
        await adminApi.suppliers.create(user, {
          ...form,
          website: form.website.trim() || undefined,
          logo: form.logo || undefined,
        });
        showToast('Supplier created.');
      }
      setDrawerOpen(false);
      await load();
      await refreshPublicData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save supplier.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const requestDelete = async (row: AdminSupplier) => {
    if (!user) return;
    const linkedCount = await adminApi.suppliers.countLinkedPrices(user, row.id);
    setDeleteTarget({row, linkedCount});
  };

  const confirmDelete = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.suppliers.remove(user, deleteTarget.row.id);
      setDeleteTarget(null);
      await load();
      await refreshPublicData();
      showToast('Supplier moved to archive.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<AdminSupplier>[] = [
    {
      key: 'name',
      header: 'Supplier',
      sortValue: (r) => r.name.en,
      render: (r) => (
        <div className="flex items-center gap-3">
          {r.logo ? (
            <img src={r.logo} alt={r.name.en} className="h-9 w-9 rounded-full object-cover" />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#CA8A04]/35 bg-gradient-to-br from-[#E0F2FE] to-[#FEF3C7]/80 text-xs font-bold text-[#0369A1] dark:border-[#38BDF8]/35 dark:from-[#FACC15]/20 dark:to-[#38BDF8]/15 dark:text-[#FACC15]">
              {getInitials(r.name.en)}
            </div>
          )}
          <div>
            <p className="font-semibold">{r.name.en}</p>
            <p className="text-xs text-stone-500 tabular-nums dark:text-stone-400">
              {[r.phone, r.since >= 1901 ? `Since ${r.since}` : ''].filter(Boolean).join(' · ') ||
                r.category}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortValue: (r) => r.category,
      render: (r) => <StatusBadge label={r.category} variant="gold" />,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status,
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge label={r.status} variant={mapStatusVariant(r.status)} />
          {r.featured && <StatusBadge label="Featured" variant="blue" />}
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
            onClick={() => openEdit(r)}
            aria-label={`Edit ${r.name.en}`}
            className="rounded-lg p-1.5 text-stone-600 transition-colors hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {canDelete &&
            (r.deletedAt ? (
              <button
                type="button"
                onClick={async () => {
                  if (!user) return;
                  try {
                    await adminApi.suppliers.restore(user, r.id);
                    await load();
                    await refreshPublicData();
                    showToast('Supplier restored.');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Restore failed.', 'error');
                  }
                }}
                aria-label={`Restore ${r.name.en}`}
                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400"
              >
                <ArchiveRestore className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void requestDelete(r)}
                aria-label={`Delete ${r.name.en}`}
                className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            ))}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Material Suppliers"
        subtitle="Manage supplier companies linked to building material prices. Deleting suppliers is restricted to Owner."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
          >
            <Plus className="h-4 w-4" />
            <span>Add Supplier</span>
          </button>
        }
      />

      <DataTable
        data={suppliers}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search supplier name, phone, category..."
        searchFilter={(r, q) =>
          [r.name.en, r.name.am, r.phone, r.category, r.address.en].join(' ').toLowerCase().includes(q)
        }
        toolbarExtra={
          canDelete ? (
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
              <input
                type="checkbox"
                checked={showDeleted}
                onChange={(e) => setShowDeleted(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#0284C7] dark:accent-[#FACC15]"
              />
              <span>Show archived</span>
            </label>
          ) : undefined
        }
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Supplier' : 'New Supplier'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-700 dark:text-stone-200 dark:hover:border-[#FACC15] dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="supplier-form"
              disabled={saving}
              className="rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] disabled:opacity-50 dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {saving ? 'Saving...' : 'Save Supplier'}
            </button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={(e) => void handleSave(e)} noValidate className="space-y-4">
          <BilingualField
            label="Supplier Name"
            value={form.name}
            onChange={(name) => setForm({...form, name})}
            requiredEn
          />
          <BilingualField
            label="Description"
            value={form.description}
            onChange={(description) => setForm({...form, description})}
            multiline
            rows={2}
          />
          <BilingualField
            label="Location / Address"
            value={form.address}
            onChange={(address) => setForm({...form, address})}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sup-cat" className="mb-1 block text-xs font-semibold">
                Category
              </label>
              <select
                id="sup-cat"
                value={form.category}
                onChange={(e) =>
                  setForm({...form, category: e.target.value as SupplierCategory})
                }
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="cement">Cement & Mortar</option>
                <option value="tiles">Tiles & Stone</option>
                <option value="paint">Paint & Coatings</option>
                <option value="gypsum">Gypsum & Ceilings</option>
                <option value="electrical">Electrical & Lighting</option>
                <option value="plumbing">Plumbing & Sanitary</option>
                <option value="wood">Wood & Laminates</option>
                <option value="hardware">Hardware & Fasteners</option>
              </select>
            </div>
            <div>
              <label htmlFor="sup-status" className="mb-1 block text-xs font-semibold">
                Status
              </label>
              <select
                id="sup-status"
                value={form.status}
                onChange={(e) => setForm({...form, status: e.target.value as PublishStatus})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <div>
              <label htmlFor="sup-phone" className="mb-1 block text-xs font-semibold">
                Phone (optional)
              </label>
              <input
                id="sup-phone"
                type="tel"
                placeholder="+251 9..."
                value={form.phone}
                onChange={(e) => setForm({...form, phone: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="sup-email" className="mb-1 block text-xs font-semibold">
                Email (optional)
              </label>
              <input
                id="sup-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({...form, email: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="sup-web" className="mb-1 block text-xs font-semibold">
                Website URL (optional)
              </label>
              <input
                id="sup-web"
                type="url"
                placeholder="https://example.com"
                value={form.website}
                onChange={(e) => setForm({...form, website: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="sup-since" className="mb-1 block text-xs font-semibold">
                Partner Since Year (optional)
              </label>
              <input
                id="sup-since"
                type="number"
                placeholder="e.g. 2020"
                value={form.since > 0 ? form.since : ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    since: e.target.value ? Number.parseInt(e.target.value, 10) || 0 : 0,
                  })
                }
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="flex items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium dark:border-stone-700">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({...form, featured: e.target.checked})}
                  className="h-4 w-4 accent-[#0284C7] dark:accent-[#FACC15]"
                />
                <span>Featured in Linked Companies</span>
              </label>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                When unchecked, this supplier stays linked to material prices only and is hidden from
                the Linked Companies page and homepage bottom strip.
              </p>
            </div>
          </div>

          <ImageUploader
            label="Supplier Logo (optional — initials used if blank)"
            images={form.logo ? [form.logo] : []}
            maxImages={1}
            onChange={(imgs) => setForm({...form, logo: imgs[0] ?? ''})}
          />
        </form>
      </Drawer>

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        itemLabel={deleteTarget?.row.name.en ?? ''}
        warningText={
          deleteTarget && deleteTarget.linkedCount > 0
            ? `Warning: This supplier is linked to ${deleteTarget.linkedCount} active material price rows.`
            : undefined
        }
        loading={deleting}
      />
    </div>
  );
}
