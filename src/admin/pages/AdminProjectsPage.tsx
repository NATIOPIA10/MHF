import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {ArchiveRestore, Check, Layers, Pencil, Plus, Star, Trash2} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import {
  parseProjectTrades,
  PROJECT_TRADE_OPTIONS,
  serializeProjectTrades,
  type ProjectSingleTrade,
} from '../../data/finishingData';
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

const ALL_PROJECT_TRADES: ProjectSingleTrade[] = PROJECT_TRADE_OPTIONS.map((o) => o.slug);

type ProjectFormState = {
  title: {en: string; am: string};
  description: {en: string; am: string};
  selectedTrades: ProjectSingleTrade[];
  location: string;
  areaSqm: number;
  year: string;
  status: PublishStatus;
  workStatus: 'completed' | 'ongoing';
  progressPct: string;
  currentPhase: {en: string; am: string};
  featured: boolean;
  showOnBanner: boolean;
  images: string[];
  coverIndex: number;
  galleryOrder: number;
};

const EMPTY_FORM: ProjectFormState = {
  title: {en: '', am: ''},
  description: {en: '', am: ''},
  selectedTrades: [...ALL_PROJECT_TRADES],
  location: 'Bole, Addis Ababa',
  areaSqm: 150,
  year: String(new Date().getFullYear()),
  status: 'draft',
  workStatus: 'completed',
  progressPct: '',
  currentPhase: {en: '', am: ''},
  featured: false,
  showOnBanner: true,
  images: [],
  coverIndex: 0,
  galleryOrder: 1,
};

function ProjectThumb({
  images,
  coverIndex,
  title,
}: {
  images: string[];
  coverIndex: number;
  title: string;
}) {
  const ordered = images.length
    ? [images[coverIndex] ?? images[0], ...images.filter((_, idx) => idx !== coverIndex)].filter(Boolean)
    : [];
  const [candidateIdx, setCandidateIdx] = useState(0);

  useEffect(() => {
    setCandidateIdx(0);
  }, [images, coverIndex]);

  if (ordered.length === 0) {
    return (
      <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md bg-stone-200 text-xs font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
        No img
      </div>
    );
  }

  const activeSrc = ordered[candidateIdx];
  if (!activeSrc) {
    return (
      <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md border border-amber-200 bg-amber-50 text-[10px] font-semibold text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
        Missing
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={title}
      onError={() => setCandidateIdx((prev) => prev + 1)}
      className="h-10 w-14 shrink-0 rounded-md object-cover"
    />
  );
}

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
  const [tradeError, setTradeError] = useState<string | null>(null);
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
    setTradeError(null);
    setForm({
      ...EMPTY_FORM,
      currentPhase: {en: '', am: ''},
      selectedTrades: [...ALL_PROJECT_TRADES],
      galleryOrder: projects.length + 1,
    });
    setDrawerOpen(true);
  };

  const openEdit = (row: AdminProject) => {
    const parsed = parseProjectTrades(row.trade);
    setEditingId(row.id);
    setTradeError(null);
    setForm({
      title: {...row.title},
      description: {...row.description},
      selectedTrades: parsed.isAll ? [...ALL_PROJECT_TRADES] : [...parsed.slugs],
      location: row.location,
      areaSqm: row.areaSqm,
      year: row.year,
      status: row.status,
      workStatus: row.workStatus === 'ongoing' ? 'ongoing' : 'completed',
      progressPct:
        typeof row.progressPct === 'number' && Number.isFinite(row.progressPct)
          ? String(row.progressPct)
          : '',
      currentPhase: {
        en: row.currentPhase?.en ?? '',
        am: row.currentPhase?.am ?? '',
      },
      featured: row.featured,
      showOnBanner: row.showOnBanner !== false,
      images: [...row.images],
      coverIndex: row.coverIndex,
      galleryOrder: row.galleryOrder,
    });
    setDrawerOpen(true);
  };

  const toggleTrade = (slug: ProjectSingleTrade) => {
    setTradeError(null);
    setForm((prev) => {
      const exists = prev.selectedTrades.includes(slug);
      const next = exists
        ? prev.selectedTrades.filter((s) => s !== slug)
        : [...prev.selectedTrades, slug];
      return {...prev, selectedTrades: next};
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.title.en.trim() || !form.location.trim()) {
      showToast('English title and location are required.', 'error');
      return;
    }
    if (form.selectedTrades.length === 0) {
      const msg = 'Select at least one finishing service or choose All Services.';
      setTradeError(msg);
      showToast(msg, 'error');
      return;
    }

    const rawPct = form.progressPct.trim();
    const parsedPct =
      form.workStatus === 'ongoing' && rawPct !== '' && Number.isFinite(Number(rawPct))
        ? Math.max(0, Math.min(100, Math.round(Number(rawPct))))
        : null;

    const payload = {
      title: form.title,
      description: form.description,
      trade: serializeProjectTrades(form.selectedTrades),
      location: form.location,
      areaSqm: form.areaSqm,
      year: form.year,
      status: form.status,
      workStatus: form.workStatus,
      progressPct: parsedPct,
      currentPhase:
        form.workStatus === 'ongoing'
          ? {
              en: form.currentPhase.en.trim(),
              am: form.currentPhase.am.trim(),
            }
          : {en: '', am: ''},
      featured: form.featured,
      showOnBanner: form.showOnBanner,
      images: form.images,
      coverIndex: form.coverIndex,
      galleryOrder: form.galleryOrder,
    };

    setSaving(true);
    try {
      if (editingId) {
        await adminApi.projects.update(user, editingId, payload);
        showToast('Project updated.');
      } else {
        await adminApi.projects.create(user, payload);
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

  const allSelected = form.selectedTrades.length === ALL_PROJECT_TRADES.length;

  const columns: DataTableColumn<AdminProject>[] = [
    {
      key: 'title',
      header: 'Project',
      sortValue: (r) => r.title.en,
      render: (r) => (
        <div className="flex items-center gap-3">
          <ProjectThumb images={r.images} coverIndex={r.coverIndex} title={r.title.en} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate font-semibold">{r.title.en}</p>
              {r.featured && (
                <Star className="h-3.5 w-3.5 shrink-0 fill-[#CA8A04] text-[#CA8A04] dark:fill-[#FACC15] dark:text-[#FACC15]" />
              )}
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
      header: 'Services / Trade',
      sortValue: (r) => parseProjectTrades(r.trade).labelEn,
      render: (r) => {
        const parsed = parseProjectTrades(r.trade);
        if (parsed.isAll) {
          return <StatusBadge label="All Services" variant="gold" />;
        }
        if (parsed.slugs.length > 1) {
          return (
            <div className="flex flex-col gap-0.5">
              <StatusBadge label={`${parsed.slugs.length} Services`} variant="blue" />
              <span className="max-w-[200px] truncate text-[11px] text-stone-500 dark:text-stone-400">
                {parsed.tradesEn.join(' · ')}
              </span>
            </div>
          );
        }
        return <StatusBadge label={parsed.labelEn} variant="neutral" />;
      },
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
      sortValue: (r) => `${r.status}-${r.workStatus ?? 'completed'}`,
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge label={r.status} variant={mapStatusVariant(r.status)} />
          {r.workStatus === 'ongoing' && (
            <StatusBadge
              label={
                typeof r.progressPct === 'number'
                  ? `In Progress · ${r.progressPct}%`
                  : 'In Progress'
              }
              variant="blue"
            />
          )}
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
        searchFilter={(r, q) => {
          const parsed = parseProjectTrades(r.trade);
          return [
            r.title.en,
            r.title.am,
            r.location,
            r.trade,
            parsed.labelEn,
            ...parsed.tradesEn,
          ]
            .join(' ')
            .toLowerCase()
            .includes(q);
        }}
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
              className="rounded-lg bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] disabled:opacity-50 cursor-pointer dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {saving ? 'Saving...' : 'Save Project'}
            </button>
          </>
        }
      >
        <form id="project-form" noValidate onSubmit={(e) => void handleSave(e)} className="space-y-4">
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

          {/* Trade Category: supports All Services (Turnkey), Some Services (multi-select), or a Single Trade */}
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-stone-800 dark:bg-stone-900/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-stone-800 dark:text-stone-100">
                  Trade Category / Services Included
                </span>
                <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                  Choose All Services for a full turnkey project, or select the specific services completed.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setTradeError(null);
                    setForm((prev) => ({
                      ...prev,
                      selectedTrades: [...ALL_PROJECT_TRADES],
                    }));
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    allSelected
                      ? 'border-[#CA8A04] bg-[#CA8A04] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-stone-950'
                      : 'border-stone-300 bg-white text-stone-700 hover:border-[#0284C7] hover:text-[#0369A1] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>All Services</span>
                </button>
                {form.selectedTrades.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTradeError(null);
                      setForm((prev) => ({...prev, selectedTrades: []}));
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 transition hover:border-stone-400 hover:text-stone-900 cursor-pointer dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:text-white"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PROJECT_TRADE_OPTIONS.map((opt) => {
                const checked = form.selectedTrades.includes(opt.slug);
                return (
                  <button
                    key={opt.slug}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleTrade(opt.slug)}
                    className={`flex min-h-[42px] items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                      checked
                        ? 'border-[#CA8A04]/70 bg-amber-50/75 text-stone-900 dark:border-[#FACC15]/60 dark:bg-[#FACC15]/12 dark:text-white'
                        : 'border-stone-200 bg-white text-stone-600 hover:border-[#0284C7]/60 hover:text-stone-900 dark:border-stone-800 dark:bg-stone-900/70 dark:text-stone-300 dark:hover:border-stone-700'
                    }`}
                  >
                    <span className="truncate">{opt.labelEn}</span>
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? 'border-[#CA8A04] bg-[#CA8A04] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-stone-950'
                          : 'border-stone-300 bg-white dark:border-stone-600 dark:bg-stone-900'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3 stroke-[2.75]" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-stone-600 dark:text-stone-300">
                {allSelected
                  ? 'Selected: All Services (Full Finishing)'
                  : form.selectedTrades.length > 1
                    ? `Selected: ${form.selectedTrades.length} services (Some Services)`
                    : form.selectedTrades.length === 1
                      ? `Selected: ${PROJECT_TRADE_OPTIONS.find((o) => o.slug === form.selectedTrades[0])?.labelEn}`
                      : 'No services selected'}
              </span>
            </div>

            {tradeError && (
              <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">
                {tradeError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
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

          <div className="rounded-xl border border-sky-200/80 bg-sky-50/55 p-3.5 dark:border-sky-500/25 dark:bg-sky-950/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                  Project Stage &amp; Home Banner
                </span>
                <p className="mt-0.5 text-[11px] text-stone-600 dark:text-stone-400">
                  Mark active site work as Current / In Progress to feature it inside the top Home Banner.
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5 dark:border-stone-700 dark:bg-stone-900">
                <button
                  type="button"
                  onClick={() => setForm({...form, workStatus: 'completed'})}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    form.workStatus === 'completed'
                      ? 'bg-stone-900 text-white dark:bg-[#FACC15] dark:text-stone-950'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-300'
                  }`}
                >
                  Completed
                </button>
                <button
                  type="button"
                  onClick={() => setForm({...form, workStatus: 'ongoing'})}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    form.workStatus === 'ongoing'
                      ? 'bg-[#0284C7] text-white dark:bg-[#38BDF8] dark:text-stone-950'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-300'
                  }`}
                >
                  Current / In Progress
                </button>
              </div>
            </div>

            {form.workStatus === 'ongoing' && (
              <div className="mt-3.5 space-y-3 border-t border-sky-200/70 pt-3 dark:border-sky-500/20">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="prj-progress" className="mb-1 block text-xs font-semibold">
                      Completion Progress % (optional)
                    </label>
                    <input
                      id="prj-progress"
                      type="number"
                      min={0}
                      max={100}
                      placeholder="e.g. 65"
                      value={form.progressPct}
                      onChange={(e) => setForm({...form, progressPct: e.target.value})}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-stone-700 dark:bg-stone-900"
                    />
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-800 dark:text-stone-100">
                      <input
                        type="checkbox"
                        checked={form.showOnBanner}
                        onChange={(e) => setForm({...form, showOnBanner: e.target.checked})}
                        className="h-4 w-4 accent-[#0284C7]"
                      />
                      <span>Feature in Home Page Banner</span>
                    </label>
                  </div>
                </div>

                <BilingualField
                  label="Current Work Phase / Milestone (optional)"
                  value={form.currentPhase}
                  onChange={(currentPhase) => setForm({...form, currentPhase})}
                />
              </div>
            )}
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
