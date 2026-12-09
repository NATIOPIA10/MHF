import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {ArchiveRestore, Pencil, Plus, Star, Trash2} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import type {ServiceCategory} from '../../data/finishingData';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdminProject, PublishStatus} from '../types';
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

type ProjectFormState = {
  title: {en: string; am: string};
  description: {en: string; am: string};
  trade: Exclude<ServiceCategory, 'all'> | 'plumbing';
  location: string;
  areaSqm: number;
  year: string;
  status: PublishStatus;
  featured: boolean;
  images: string[];
  coverIndex: number;
  galleryOrder: number;
};

const EMPTY_FORM: ProjectFormState = {
  title: {en: '', am: ''},
  description: {en: '', am: ''},
  trade: 'gypsum',
  location: 'Bole, Addis Ababa',
  areaSqm: 150,
  year: String(new Date().getFullYear()),
  status: 'draft',
  featured: false,
  images: [],
  coverIndex: 0,
  galleryOrder: 1,
};

export default function AdminProjectsPage() {
  const {refreshPublicData} = useAppContext();
  const {user} = useAdminAuth();
  const {showToast} = useToast();
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleted, setShowDeleted] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProjectFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminProject | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setProjects(await adminApi.projects.list(user, showDeleted));
    } finally {
      setLoading(false);
    }
  }, [showDeleted, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm({...EMPTY_FORM, galleryOrder: projects.length + 1});
    setDrawerOpen(true);
  };

  const openEdit = (row: AdminProject) => {
    setEditingId(row.id);
    setForm({
      title: {...row.title},
      description: {...row.description},
      trade: row.trade,
      location: row.location,
      areaSqm: row.areaSqm,
      year: row.year,
      status: row.status,
      featured: row.featured,
      images: [...row.images],
      coverIndex: row.coverIndex,
      galleryOrder: row.galleryOrder,
    });
    setDrawerOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.title.en.trim() || !form.location.trim()) {
      showToast('English title and location are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await adminApi.projects.update(user, editingId, form);
        showToast('Project updated.');
      } else {
        await adminApi.projects.create(user, form);
        showToast('Project created.');
      }
      setDrawerOpen(false);
      await load();
      await refreshPublicData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save project.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.projects.remove(user, deleteTarget.id);
      setDeleteTarget(null);
      await load();
      await refreshPublicData();
      showToast('Project moved to archive.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to archive project.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (row: AdminProject) => {
    if (!user) return;
    try {
      await adminApi.projects.restore(user, row.id);
      await load();
      await refreshPublicData();
      showToast('Project restored.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to restore project.', 'error');
    }
  };

  const columns: DataTableColumn<AdminProject>[] = [
    {
      key: 'title',
      header: 'Project',
      sortValue: (r) => r.title.en,
      render: (r) => (
        <div className="flex items-center gap-3">
          {r.images[r.coverIndex] ? (
            <img
              src={r.images[r.coverIndex]}
              alt={r.title.en}
              className="h-10 w-14 shrink-0 rounded-md object-cover"
            />
          ) : (
            <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md bg-stone-200 text-xs font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              No img
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate font-semibold">{r.title.en}</p>
              {r.featured && <Star className="h-3.5 w-3.5 shrink-0 fill-[#CA8A04] text-[#CA8A04] dark:fill-[#FACC15] dark:text-[#FACC15]" />}
            </div>
            <p className="truncate text-xs text-stone-500 dark:text-stone-400">
              {r.location} · {r.areaSqm} m² · {r.year}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'trade',
      header: 'Trade',
      sortValue: (r) => r.trade,
      render: (r) => <StatusBadge label={r.trade} variant="neutral" />,
    },
    {
      key: 'galleryOrder',
      header: 'Order',
      sortValue: (r) => r.galleryOrder,
      render: (r) => <span className="tabular-nums">#{r.galleryOrder}</span>,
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
            aria-label={`Edit ${r.title.en}`}
            className="rounded-lg p-1.5 text-stone-600 transition hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {r.deletedAt ? (
            <button
              type="button"
              onClick={() => void handleRestore(r)}
              aria-label={`Restore ${r.title.en}`}
              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
            >
              <ArchiveRestore className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setDeleteTarget(r)}
              aria-label={`Delete ${r.title.en}`}
              className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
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
        title="Finishing Projects"
        subtitle="Manage portfolio projects, bilingual summaries, gallery order, and up to 8 images per project."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#CA8A04] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
          >
            <Plus className="h-4 w-4" />
            <span>Add Project</span>
          </button>
        }
      />

      <DataTable
        data={projects}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search project title, trade, location..."
        searchFilter={(r, q) =>
          [r.title.en, r.title.am, r.location, r.trade].join(' ').toLowerCase().includes(q)
        }
        toolbarExtra={
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
            <input
              type="checkbox"
              checked={showDeleted}
              onChange={(e) => setShowDeleted(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#CA8A04]"
            />
            <span>Show archived</span>
          </label>
        }
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Project' : 'New Finishing Project'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="project-form"
              disabled={saving}
              className="rounded-lg bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {saving ? 'Saving...' : 'Save Project'}
            </button>
          </>
        }
      >
        <form id="project-form" onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <BilingualField
            label="Project Title"
            value={form.title}
            onChange={(title) => setForm({...form, title})}
            requiredEn
          />
          <BilingualField
            label="Project Description"
            value={form.description}
            onChange={(description) => setForm({...form, description})}
            multiline
            rows={3}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="prj-trade" className="mb-1 block text-xs font-semibold">
                Trade Category
              </label>
              <select
                id="prj-trade"
                value={form.trade}
                onChange={(e) =>
                  setForm({...form, trade: e.target.value as ProjectFormState['trade']})
                }
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="gypsum">Gypsum & Ceilings</option>
                <option value="ceramic">Ceramic & Stone</option>
                <option value="furniture">Custom Furniture</option>
                <option value="paint-electrical">Paint & Electrical</option>
                <option value="plumbing">Plumbing</option>
              </select>
            </div>
            <div>
              <label htmlFor="prj-status" className="mb-1 block text-xs font-semibold">
                Publish Status
              </label>
              <select
                id="prj-status"
                value={form.status}
                onChange={(e) =>
                  setForm({...form, status: e.target.value as PublishStatus})
                }
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <div>
              <label htmlFor="prj-location" className="mb-1 block text-xs font-semibold">
                Location
              </label>
              <input
                id="prj-location"
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({...form, location: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="prj-area" className="mb-1 block text-xs font-semibold">
                  Area m²
                </label>
                <input
                  id="prj-area"
                  type="number"
                  min={1}
                  value={form.areaSqm}
                  onChange={(e) => setForm({...form, areaSqm: Number(e.target.value) || 0})}
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>
              <div>
                <label htmlFor="prj-year" className="mb-1 block text-xs font-semibold">
                  Year
                </label>
                <input
                  id="prj-year"
                  type="text"
                  value={form.year}
                  onChange={(e) => setForm({...form, year: e.target.value})}
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>
              <div>
                <label htmlFor="prj-order" className="mb-1 block text-xs font-semibold">
                  Order
                </label>
                <input
                  id="prj-order"
                  type="number"
                  min={1}
                  value={form.galleryOrder}
                  onChange={(e) => setForm({...form, galleryOrder: Number(e.target.value) || 1})}
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
                />
              </div>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm({...form, featured: e.target.checked})}
              className="h-4 w-4 accent-[#CA8A04]"
            />
            <span>Featured on homepage gallery</span>
          </label>

          <ImageUploader
            label="Project Gallery Images (up to 8)"
            images={form.images}
            maxImages={8}
            coverIndex={form.coverIndex}
            onChange={(images) => setForm({...form, images})}
            onCoverChange={(coverIndex) => setForm({...form, coverIndex})}
          />
        </form>
      </Drawer>

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        itemLabel={deleteTarget?.title.en ?? ''}
        loading={deleting}
      />
    </div>
  );
}
