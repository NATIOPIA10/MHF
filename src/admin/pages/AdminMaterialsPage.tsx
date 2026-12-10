import {useCallback, useEffect, useMemo, useState, type FormEvent} from 'react';
import {ArchiveRestore, FolderCog, Pencil, Plus, Trash2} from 'lucide-react';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdminMaterial, AdminMaterialCategory, PublishStatus} from '../types';
import {
  BilingualField,
  ConfirmDelete,
  DataTable,
  type DataTableColumn,
  Drawer,
  ImageUploader,
  mapStatusVariant,
  PageHeader,
  StatusBadge,
} from '../ui';
import {MaterialCategoryModal} from './MaterialCategoryModal';

type MaterialFormState = {
  categoryId: string;
  name: {en: string; am: string};
  brand: string;
  spec: {en: string; am: string};
  unit: {en: string; am: string};
  description: {en: string; am: string};
  image: string;
  imageInitials: string;
  status: PublishStatus;
};

const EMPTY_FORM: MaterialFormState = {
  categoryId: 'cement',
  name: {en: '', am: ''},
  brand: '',
  spec: {en: '', am: ''},
  unit: {en: 'bag', am: 'ከረጢት'},
  description: {en: '', am: ''},
  image: '',
  imageInitials: 'MT',
  status: 'published',
};

export default function AdminMaterialsPage() {
  const {user} = useAdminAuth();
  const {showToast} = useToast();

  const [materials, setMaterials] = useState<AdminMaterial[]>([]);
  const [categories, setCategories] = useState<AdminMaterialCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleted, setShowDeleted] = useState(false);
  const [catFilter, setCatFilter] = useState('all');

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MaterialFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminMaterial | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [mats, cats] = await Promise.all([
        adminApi.materials.list(user, showDeleted),
        adminApi.materialCategories.list(user),
      ]);
      setMaterials(mats);
      setCategories(cats);
    } finally {
      setLoading(false);
    }
  }, [showDeleted, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const catNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name.en])),
    [categories],
  );

  const filtered = useMemo(() => {
    if (catFilter === 'all') return materials;
    return materials.filter((m) => m.categoryId === catFilter);
  }, [catFilter, materials]);

  const openCreate = () => {
    setEditingId(null);
    setForm({...EMPTY_FORM, categoryId: categories[0]?.id ?? 'cement'});
    setDrawerOpen(true);
  };

  const openEdit = (row: AdminMaterial) => {
    setEditingId(row.id);
    setForm({
      categoryId: row.categoryId,
      name: {...row.name},
      brand: row.brand,
      spec: {...row.spec},
      unit: {...row.unit},
      description: {...row.description},
      image: row.image ?? '',
      imageInitials: row.imageInitials,
      status: row.status,
    });
    setDrawerOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.name.en.trim() || !form.brand.trim()) {
      showToast('English material name and brand are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        image: form.image || undefined,
        imageInitials: form.imageInitials.trim().slice(0, 3).toUpperCase() || 'MT',
      };
      if (editingId) {
        await adminApi.materials.update(user, editingId, payload);
        showToast('Material updated.');
      } else {
        await adminApi.materials.create(user, payload);
        showToast('Material added.');
      }
      setDrawerOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save material.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<AdminMaterial>[] = [
    {
      key: 'name',
      header: 'Material',
      sortValue: (r) => r.name.en,
      render: (r) => (
        <div className="flex items-center gap-3">
          {r.image ? (
            <img src={r.image} alt={r.name.en} className="h-9 w-9 rounded-lg object-cover" />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#0284C7]/25 bg-gradient-to-br from-[#E0F2FE] to-[#FEF3C7]/75 text-xs font-bold text-[#0369A1] dark:border-[#FACC15]/30 dark:from-[#FACC15]/15 dark:to-[#38BDF8]/15 dark:text-[#FACC15]">
              {r.imageInitials}
            </div>
          )}
          <div>
            <p className="font-semibold">{r.name.en}</p>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {r.brand} · {r.spec.en}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortValue: (r) => catNameById.get(r.categoryId) ?? r.categoryId,
      render: (r) => (
        <StatusBadge label={catNameById.get(r.categoryId) ?? r.categoryId} variant="gold" />
      ),
    },
    {
      key: 'unit',
      header: 'Unit',
      render: (r) => <span className="text-xs">{r.unit.en}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status,
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <StatusBadge label={r.status} variant={mapStatusVariant(r.status)} />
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
          {r.deletedAt ? (
            <button
              type="button"
              onClick={async () => {
                if (!user) return;
                await adminApi.materials.restore(user, r.id);
                await load();
                showToast('Material restored.');
              }}
              aria-label={`Restore ${r.name.en}`}
              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400"
            >
              <ArchiveRestore className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setDeleteTarget(r)}
              aria-label={`Delete ${r.name.en}`}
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
        title="Building Materials & Categories"
        subtitle="Manage catalog items, brands, units, and bilingual specifications."
        actions={
          <>
            <button
              type="button"
              onClick={() => setCatModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CA8A04]/45 bg-[#FEF3C7]/75 px-3.5 py-2 text-xs font-semibold text-[#A16207] transition-colors hover:border-[#CA8A04] hover:bg-[#CA8A04] hover:text-white dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
            >
              <FolderCog className="h-4 w-4" />
              <span>Manage Categories</span>
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              <Plus className="h-4 w-4" />
              <span>Add Material</span>
            </button>
          </>
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search material, brand, spec..."
        searchFilter={(r, q) =>
          [r.name.en, r.name.am, r.brand, r.spec.en].join(' ').toLowerCase().includes(q)
        }
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by category"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name.en}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
              <input
                type="checkbox"
                checked={showDeleted}
                onChange={(e) => setShowDeleted(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#0284C7] dark:accent-[#FACC15]"
              />
              <span>Show archived</span>
            </label>
          </div>
        }
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Material' : 'New Material'}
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
              form="material-form"
              disabled={saving}
              className="rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] disabled:opacity-50 dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {saving ? 'Saving...' : 'Save Material'}
            </button>
          </>
        }
      >
        <form id="material-form" onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="mat-cat" className="mb-1 block text-xs font-semibold">
                Category
              </label>
              <select
                id="mat-cat"
                value={form.categoryId}
                onChange={(e) => setForm({...form, categoryId: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mat-brand" className="mb-1 block text-xs font-semibold">
                Brand
              </label>
              <input
                id="mat-brand"
                type="text"
                required
                value={form.brand}
                onChange={(e) => setForm({...form, brand: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="mat-status" className="mb-1 block text-xs font-semibold">
                Status
              </label>
              <select
                id="mat-status"
                value={form.status}
                onChange={(e) => setForm({...form, status: e.target.value as PublishStatus})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <BilingualField
            label="Material Name"
            value={form.name}
            onChange={(name) => setForm({...form, name})}
            requiredEn
          />
          <BilingualField
            label="Specification (e.g. 50 kg bag, 60x60 cm)"
            value={form.spec}
            onChange={(spec) => setForm({...form, spec})}
          />
          <BilingualField
            label="Unit Label"
            value={form.unit}
            onChange={(unit) => setForm({...form, unit})}
          />
          <BilingualField
            label="Description"
            value={form.description}
            onChange={(description) => setForm({...form, description})}
            multiline
            rows={2}
          />

          <div className="max-w-xs">
            <label htmlFor="mat-initials" className="mb-1 block text-xs font-semibold">
              Placeholder Tile Initials (2–3 chars)
            </label>
            <input
              id="mat-initials"
              type="text"
              maxLength={3}
              value={form.imageInitials}
              onChange={(e) => setForm({...form, imageInitials: e.target.value})}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm uppercase dark:border-stone-700 dark:bg-stone-900"
            />
          </div>

          <ImageUploader
            label="Product Photo (optional)"
            images={form.image ? [form.image] : []}
            maxImages={1}
            onChange={(imgs) => setForm({...form, image: imgs[0] ?? ''})}
          />
        </form>
      </Drawer>

      <MaterialCategoryModal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        categories={categories}
        onRefresh={load}
      />

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!user || !deleteTarget) return;
          setDeleting(true);
          try {
            await adminApi.materials.remove(user, deleteTarget.id);
            setDeleteTarget(null);
            await load();
            showToast('Material archived.');
          } finally {
            setDeleting(false);
          }
        }}
        itemLabel={deleteTarget?.name.en ?? ''}
        loading={deleting}
      />
    </div>
  );
}
