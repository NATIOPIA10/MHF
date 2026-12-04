import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {ArchiveRestore, ExternalLink, Pencil, Plus, Trash2} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import {computeAdState} from '../api/mockAdminOpsApi';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdPlacement, AdminAd} from '../types';
import {
  BilingualField,
  ConfirmDelete,
  DataTable,
  type DataTableColumn,
  Drawer,
  ImageUploader,
  isSafeHttpOrRelativeUrl,
  mapStatusVariant,
  PageHeader,
  StatusBadge,
} from '../ui';

type AdFormState = {
  title: {en: string; am: string};
  body: {en: string; am: string};
  image: string;
  linkUrl: string;
  placement: AdPlacement;
  startDate: string;
  endDate: string;
  active: boolean;
};

const todayIso = () => new Date().toISOString().slice(0, 10);

const EMPTY_FORM: AdFormState = {
  title: {en: '', am: ''},
  body: {en: '', am: ''},
  image: '',
  linkUrl: '/materials',
  placement: 'home_banner',
  startDate: todayIso(),
  endDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  active: true,
};

export default function AdminAdsPage() {
  const {refreshPublicData} = useAppContext();
  const {user} = useAdminAuth();
  const {showToast} = useToast();
  const [ads, setAds] = useState<AdminAd[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleted, setShowDeleted] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AdFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminAd | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setAds(await adminApi.ads.list(user, showDeleted));
    } finally {
      setLoading(false);
    }
  }, [showDeleted, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.title.en.trim()) {
      showToast('English headline is required.', 'error');
      return;
    }
    if (!isSafeHttpOrRelativeUrl(form.linkUrl)) {
      showToast('Link URL must be a relative path (/...) or http(s):// URL.', 'error');
      return;
    }
    if (form.endDate < form.startDate) {
      showToast('End date must be on or after start date.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {...form, image: form.image || undefined};
      if (editingId) {
        await adminApi.ads.update(user, editingId, payload);
        showToast('Promotion updated.');
      } else {
        await adminApi.ads.create(user, payload);
        showToast('Promotion created.');
      }
      setDrawerOpen(false);
      await load();
      await refreshPublicData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save promotion.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const previewState = computeAdState(form);

  const columns: DataTableColumn<AdminAd>[] = [
    {
      key: 'title',
      header: 'Campaign',
      sortValue: (r) => r.title.en,
      render: (r) => (
        <div>
          <p className="font-semibold">{r.title.en}</p>
          <p className="max-w-xs truncate text-xs text-stone-500 dark:text-stone-400">
            {r.body.en}
          </p>
        </div>
      ),
    },
    {
      key: 'placement',
      header: 'Placement',
      sortValue: (r) => r.placement,
      render: (r) => <StatusBadge label={r.placement.replace('_', ' ')} variant="neutral" />,
    },
    {
      key: 'dates',
      header: 'Schedule',
      render: (r) => (
        <span className="text-xs text-stone-600 tabular-nums dark:text-stone-400">
          {r.startDate} → {r.endDate}
        </span>
      ),
    },
    {
      key: 'state',
      header: 'Status',
      render: (r) => {
        const state = computeAdState(r);
        return (
          <div className="flex items-center gap-1.5">
            <StatusBadge label={state} variant={mapStatusVariant(state)} />
            {r.deletedAt && <StatusBadge label="Archived" variant="red" />}
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setEditingId(r.id);
              setForm({
                title: {...r.title},
                body: {...r.body},
                image: r.image ?? '',
                linkUrl: r.linkUrl,
                placement: r.placement,
                startDate: r.startDate,
                endDate: r.endDate,
                active: r.active,
              });
              setDrawerOpen(true);
            }}
            aria-label={`Edit ${r.title.en}`}
            className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {r.deletedAt ? (
            <button
              type="button"
              onClick={async () => {
                if (!user) return;
                try {
                  await adminApi.ads.restore(user, r.id);
                  await load();
                  await refreshPublicData();
                  showToast('Promotion restored.');
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Restore failed.', 'error');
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
        title="Ads & Promotional Banners"
        subtitle="Schedule promotional banners with computed Live / Scheduled / Expired / Paused state and live card preview."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(EMPTY_FORM);
              setDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#CA8A04] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A16207] dark:bg-[#FACC15] dark:text-stone-950"
          >
            <Plus className="h-4 w-4" />
            <span>Create Promo</span>
          </button>
        }
      />

      <DataTable
        data={ads}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search promos..."
        searchFilter={(r, q) =>
          [r.title.en, r.body.en, r.placement].join(' ').toLowerCase().includes(q)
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
        title={editingId ? 'Edit Promotion' : 'New Promotion'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:text-stone-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="ad-form"
              disabled={saving}
              className="rounded-lg bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white dark:bg-[#FACC15] dark:text-stone-950"
            >
              {saving ? 'Saving...' : 'Save Promo'}
            </button>
          </>
        }
      >
        <form id="ad-form" onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <BilingualField
            label="Headline"
            value={form.title}
            onChange={(title) => setForm({...form, title})}
            requiredEn
          />
          <BilingualField
            label="Body Copy"
            value={form.body}
            onChange={(body) => setForm({...form, body})}
            multiline
            rows={2}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ad-place" className="mb-1 block text-xs font-semibold">
                Placement
              </label>
              <select
                id="ad-place"
                value={form.placement}
                onChange={(e) => setForm({...form, placement: e.target.value as AdPlacement})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="home_banner">Home Banner</option>
                <option value="materials_page">Materials Page</option>
                <option value="between_sections">Between Sections</option>
              </select>
            </div>
            <div>
              <label htmlFor="ad-link" className="mb-1 block text-xs font-semibold">
                Target Link URL
              </label>
              <input
                id="ad-link"
                type="text"
                required
                value={form.linkUrl}
                onChange={(e) => setForm({...form, linkUrl: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="ad-start" className="mb-1 block text-xs font-semibold">
                Start Date
              </label>
              <input
                id="ad-start"
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({...form, startDate: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="ad-end" className="mb-1 block text-xs font-semibold">
                End Date
              </label>
              <input
                id="ad-end"
                type="date"
                required
                value={form.endDate}
                onChange={(e) => setForm({...form, endDate: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({...form, active: e.target.checked})}
              className="h-4 w-4 accent-[#CA8A04]"
            />
            <span>Active (uncheck to pause regardless of dates)</span>
          </label>

          <ImageUploader
            label="Promo Banner Image (optional)"
            images={form.image ? [form.image] : []}
            maxImages={1}
            onChange={(imgs) => setForm({...form, image: imgs[0] ?? ''})}
          />

          {/* Live Preview Card */}
          <div className="rounded-xl border border-amber-400/40 bg-gradient-to-r from-amber-50 to-white p-4 dark:border-yellow-500/30 dark:from-yellow-500/10 dark:to-stone-900">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold tracking-wider text-[#92400E] uppercase dark:text-[#FACC15]">
                Banner Preview · {form.placement.replace('_', ' ')}
              </span>
              <StatusBadge label={previewState} variant={mapStatusVariant(previewState)} />
            </div>
            <p className="mt-2 font-display text-base font-bold text-stone-900 dark:text-white">
              {form.title.en || 'Promo Headline'}
            </p>
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">
              {form.body.en || 'Promotional copy will appear here.'}
            </p>
            <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#CA8A04] dark:text-[#FACC15]">
              <span>{form.linkUrl || '/'}</span>
              <ExternalLink className="h-3 w-3" />
            </div>
          </div>
        </form>
      </Drawer>

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!user || !deleteTarget) return;
          setDeleting(true);
          try {
            await adminApi.ads.remove(user, deleteTarget.id);
            setDeleteTarget(null);
            await load();
            await refreshPublicData();
            showToast('Promotion archived.');
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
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
