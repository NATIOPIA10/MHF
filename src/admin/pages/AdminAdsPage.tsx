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
  isSafeAdLinkUrl,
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

const QUICK_LINK_PRESETS = [
  {label: 'Materials Page', url: '/materials'},
  {label: 'Properties Page', url: '/properties'},
  {label: 'Quote Form (#contact)', url: '#contact'},
  {label: 'Services (#services)', url: '#services'},
] as const;

function localDateIso(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createEmptyForm(): AdFormState {
  return {
    title: {en: '', am: ''},
    body: {en: '', am: ''},
    image: '',
    linkUrl: '/materials',
    placement: 'home_banner',
    startDate: localDateIso(0),
    endDate: localDateIso(14),
    active: true,
  };
}

export default function AdminAdsPage() {
  const {refreshPublicData} = useAppContext();
  const {user, refreshBadges} = useAdminAuth();
  const {showToast} = useToast();
  const [ads, setAds] = useState<AdminAd[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleted, setShowDeleted] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AdFormState>(createEmptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminAd | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setAds(await adminApi.ads.list(user, showDeleted));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load promotions.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showDeleted, showToast, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setFormError(null);
    setForm(createEmptyForm());
    setDrawerOpen(true);
  };

  const openEdit = (row: AdminAd) => {
    setEditingId(row.id);
    setFormError(null);
    setForm({
      title: {en: row.title?.en ?? '', am: row.title?.am ?? ''},
      body: {en: row.body?.en ?? '', am: row.body?.am ?? ''},
      image: row.image ?? '',
      linkUrl: row.linkUrl || '/materials',
      placement: row.placement,
      startDate: row.startDate,
      endDate: row.endDate,
      active: row.active,
    });
    setDrawerOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);

    const titleEn = form.title.en.trim();
    const linkUrl = form.linkUrl.trim();
    const imageClean = form.image.trim();

    if (!titleEn) {
      const msg = 'English headline is required.';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!isSafeAdLinkUrl(linkUrl)) {
      const msg = 'Target link URL must be a /route (e.g. /materials), #anchor (e.g. #contact), or https:// URL.';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!form.startDate || !form.endDate) {
      const msg = 'Both start date and end date are required.';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }
    if (form.endDate < form.startDate) {
      const msg = 'End date must be on or after start date.';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }

    setSaving(true);
    try {
      const basePayload = {
        title: {en: titleEn, am: form.title.am.trim()},
        body: {en: form.body.en.trim(), am: form.body.am.trim()},
        linkUrl,
        placement: form.placement,
        startDate: form.startDate,
        endDate: form.endDate,
        active: form.active,
      };
      if (editingId) {
        await adminApi.ads.update(user, editingId, {
          ...basePayload,
          image: imageClean || null,
        });
        showToast('Promotion updated.');
      } else {
        await adminApi.ads.create(user, {
          ...basePayload,
          image: imageClean || undefined,
        });
        showToast('Promotion created.');
      }
      setDrawerOpen(false);
      await Promise.all([load(), refreshBadges(), refreshPublicData()]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save promotion.';
      setFormError(msg);
      showToast(msg, 'error');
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
        <div className="flex items-center gap-3">
          {r.image ? (
            <img
              src={r.image}
              alt={r.title.en}
              className="h-10 w-14 shrink-0 rounded-md object-cover"
            />
          ) : (
            <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md bg-stone-200 text-xs font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              No img
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold">{r.title.en}</p>
            <p className="max-w-xs truncate text-xs text-stone-500 dark:text-stone-400">
              {r.body.en || r.linkUrl}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'placement',
      header: 'Placement',
      sortValue: (r) => r.placement,
      render: (r) => <StatusBadge label={r.placement.replace(/_/g, ' ')} variant="gold" />,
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
            onClick={() => openEdit(r)}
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
                  await adminApi.ads.restore(user, r.id);
                  await Promise.all([load(), refreshBadges(), refreshPublicData()]);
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
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0369A1] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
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
          [r.title.en, r.title.am, r.body.en, r.body.am, r.placement, r.linkUrl]
            .join(' ')
            .toLowerCase()
            .includes(q)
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

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Promotion' : 'New Promotion'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-700 dark:text-stone-200 dark:hover:border-[#FACC15] dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="ad-form"
              disabled={saving}
              className="rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0369A1] disabled:opacity-60 dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {saving ? 'Saving...' : 'Save Promo'}
            </button>
          </>
        }
      >
        <form id="ad-form" noValidate onSubmit={(e) => void handleSave(e)} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
            >
              {formError}
            </div>
          )}

          <BilingualField
            label="Headline"
            value={form.title}
            onChange={(title) => setForm({...form, title})}
            placeholderEn="e.g. Seasonal Gypsum & Ceiling Offer"
            placeholderAm="ለምሳሌ፡ የጂፕሰም እና ጣሪያ ልዩ ቅናሽ"
            requiredEn
          />
          <BilingualField
            label="Body Copy"
            value={form.body}
            onChange={(body) => setForm({...form, body})}
            placeholderEn="Short promotional message displayed on the banner..."
            placeholderAm="በማስታወቂያው ላይ የሚታይ አጭር መልዕክት..."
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
                value={form.linkUrl}
                placeholder="/materials, #contact, or https://..."
                onChange={(e) => setForm({...form, linkUrl: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {QUICK_LINK_PRESETS.map((preset, idx) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setForm({...form, linkUrl: preset.url})}
                    className={`rounded border px-2 py-0.5 text-xs font-medium transition ${
                      form.linkUrl.trim() === preset.url
                        ? idx % 2 === 1
                          ? 'border-[#CA8A04] bg-[#FEF3C7] text-[#A16207] dark:border-[#38BDF8] dark:bg-[#38BDF8]/15 dark:text-[#7DD3FC]'
                          : 'border-[#0284C7] bg-[#E0F2FE] text-[#0369A1] dark:border-[#FACC15] dark:bg-[#FACC15]/15 dark:text-[#FACC15]'
                        : 'border-stone-300 text-stone-600 hover:border-[#CA8A04] hover:bg-[#FEF3C7]/65 hover:text-[#A16207] dark:border-stone-700 dark:text-stone-400 dark:hover:border-[#38BDF8] dark:hover:text-[#7DD3FC]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="ad-start" className="mb-1 block text-xs font-semibold">
                Start Date
              </label>
              <input
                id="ad-start"
                type="date"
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
              className="h-4 w-4 accent-[#0284C7] dark:accent-[#FACC15]"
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
          <div className="overflow-hidden rounded-xl border border-[#CA8A04]/40 bg-gradient-to-r from-[#E0F2FE]/70 via-white to-[#FEF3C7]/60 dark:border-[#38BDF8]/35 dark:from-[#FACC15]/10 dark:via-stone-900 dark:to-[#38BDF8]/10">
            {form.image && (
              <div className="h-32 w-full overflow-hidden border-b border-[#0284C7]/25 bg-stone-900 dark:border-yellow-500/30">
                <img
                  src={form.image}
                  alt={form.title.en || 'Banner preview'}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wider text-[#0369A1] uppercase dark:text-[#FACC15]">
                  Banner Preview · {form.placement.replace(/_/g, ' ')}
                </span>
                <StatusBadge label={previewState} variant={mapStatusVariant(previewState)} />
              </div>
              <p className="mt-2 font-display text-base font-semibold text-stone-900 dark:text-white">
                {form.title.en || 'Promo Headline'}
              </p>
              <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">
                {form.body.en || 'Promotional copy will appear here.'}
              </p>
              <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#A16207] dark:text-[#38BDF8]">
                <span>{form.linkUrl || '/'}</span>
                <ExternalLink className="h-3 w-3" />
              </div>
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
            await Promise.all([load(), refreshBadges(), refreshPublicData()]);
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
