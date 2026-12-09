import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {ArchiveRestore, ExternalLink, Pencil, Plus, Star, Trash2} from 'lucide-react';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdminSocialPost, PublishStatus, SocialPostPlatform} from '../types';
import {
  BilingualField,
  ConfirmDelete,
  DataTable,
  type DataTableColumn,
  Drawer,
  mapStatusVariant,
  PageHeader,
  parseAndValidateSocialUrl,
  StatusBadge,
} from '../ui';

type SocialFormState = {
  platform: SocialPostPlatform;
  url: string;
  videoId: string;
  thumbnailUrl: string;
  caption: {en: string; am: string};
  featured: boolean;
  sortOrder: number;
  status: PublishStatus;
};

const EMPTY_FORM: SocialFormState = {
  platform: 'tiktok',
  url: '',
  videoId: '',
  thumbnailUrl: '',
  caption: {en: '', am: ''},
  featured: true,
  sortOrder: 1,
  status: 'published',
};

export default function AdminSocialPage() {
  const {user} = useAdminAuth();
  const {showToast} = useToast();
  const [posts, setPosts] = useState<AdminSocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleted, setShowDeleted] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SocialFormState>(EMPTY_FORM);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminSocialPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setPosts(await adminApi.socialPosts.list(user, showDeleted));
    } finally {
      setLoading(false);
    }
  }, [showDeleted, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUrlChange = (nextUrl: string) => {
    const check = parseAndValidateSocialUrl(nextUrl);
    if (!nextUrl.trim()) {
      setUrlError(null);
      setForm((f) => ({...f, url: nextUrl, videoId: '', thumbnailUrl: ''}));
      return;
    }
    if (check.valid && check.platform) {
      setUrlError(null);
      setForm((f) => ({
        ...f,
        url: nextUrl,
        platform: check.platform!,
        videoId: check.videoId ?? '',
        thumbnailUrl: check.thumbnailUrl ?? '',
      }));
    } else {
      setUrlError(check.error ?? 'Invalid social URL.');
      setForm((f) => ({...f, url: nextUrl}));
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const check = parseAndValidateSocialUrl(form.url);
    if (!check.valid || !check.platform) {
      setUrlError(check.error ?? 'Enter a valid TikTok, YouTube, or Facebook URL.');
      return;
    }
    if (!form.caption.en.trim()) {
      showToast('English caption is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        platform: check.platform,
        url: form.url.trim(),
        videoId: check.videoId,
        thumbnailUrl: check.thumbnailUrl,
        caption: form.caption,
        featured: form.featured,
        sortOrder: form.sortOrder,
        status: form.status,
      };
      if (editingId) {
        await adminApi.socialPosts.update(user, editingId, payload);
        showToast('Social post updated.');
      } else {
        await adminApi.socialPosts.create(user, payload);
        showToast('Social post added.');
      }
      setDrawerOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<AdminSocialPost>[] = [
    {
      key: 'platform',
      header: 'Platform',
      sortValue: (r) => r.platform,
      render: (r) => <StatusBadge label={r.platform.toUpperCase()} variant="gold" />,
    },
    {
      key: 'caption',
      header: 'Post',
      sortValue: (r) => r.caption.en,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          {r.thumbnailUrl && (
            <img
              src={r.thumbnailUrl}
              alt={r.caption.en}
              className="h-9 w-14 rounded object-cover"
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="max-w-xs truncate font-semibold">{r.caption.en}</p>
              {r.featured && <Star className="h-3.5 w-3.5 fill-[#CA8A04] text-[#CA8A04]" />}
            </div>
            <a
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-stone-500 transition-colors hover:text-[#0284C7] dark:text-stone-400 dark:hover:text-[#FACC15]"
            >
              <span className="max-w-[220px] truncate">{r.url}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      ),
    },
    {
      key: 'sortOrder',
      header: 'Order',
      sortValue: (r) => r.sortOrder,
      render: (r) => <span className="tabular-nums">#{r.sortOrder}</span>,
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
            onClick={() => {
              setEditingId(r.id);
              setUrlError(null);
              setForm({
                platform: r.platform,
                url: r.url,
                videoId: r.videoId ?? '',
                thumbnailUrl: r.thumbnailUrl ?? '',
                caption: {...r.caption},
                featured: r.featured,
                sortOrder: r.sortOrder,
                status: r.status,
              });
              setDrawerOpen(true);
            }}
            aria-label={`Edit ${r.caption.en}`}
            className="rounded-lg p-1.5 text-stone-600 transition hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {r.deletedAt ? (
            <button
              type="button"
              onClick={async () => {
                if (!user) return;
                await adminApi.socialPosts.restore(user, r.id);
                await load();
                showToast('Social post restored.');
              }}
              aria-label={`Restore ${r.caption.en}`}
              className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400"
            >
              <ArchiveRestore className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setDeleteTarget(r)}
              aria-label={`Delete ${r.caption.en}`}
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
        title="Social Media & Reels"
        subtitle="Paste a TikTok, YouTube, or Facebook URL — hostnames are validated against strict allowlists and YouTube video IDs auto-generate thumbnails."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setUrlError(null);
              setForm({...EMPTY_FORM, sortOrder: posts.length + 1});
              setDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#CA8A04] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
          >
            <Plus className="h-4 w-4" />
            <span>Add Post</span>
          </button>
        }
      />

      <DataTable
        data={posts}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search caption or platform..."
        searchFilter={(r, q) =>
          [r.caption.en, r.caption.am, r.platform, r.url].join(' ').toLowerCase().includes(q)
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
        title={editingId ? 'Edit Social Post' : 'New Social Post'}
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
              form="social-form"
              disabled={saving || Boolean(urlError)}
              className="rounded-lg bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] disabled:opacity-50 dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {saving ? 'Saving...' : 'Save Post'}
            </button>
          </>
        }
      >
        <form id="social-form" onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label htmlFor="soc-url" className="mb-1 block text-xs font-semibold">
              Post URL (TikTok, YouTube, or Facebook)
            </label>
            <input
              id="soc-url"
              type="url"
              required
              placeholder="https://www.youtube.com/watch?v=..."
              value={form.url}
              onChange={(e) => handleUrlChange(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
            {urlError ? (
              <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{urlError}</p>
            ) : (
              form.url && (
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <span>Detected platform:</span>
                  <StatusBadge label={form.platform.toUpperCase()} variant="gold" />
                  {form.videoId && (
                    <span className="text-stone-500 dark:text-stone-400">
                      Video ID: {form.videoId}
                    </span>
                  )}
                </div>
              )
            )}
          </div>

          {form.thumbnailUrl && (
            <div>
              <p className="mb-1 text-xs font-semibold">Auto-Extracted Thumbnail</p>
              <img
                src={form.thumbnailUrl}
                alt="YouTube thumbnail preview"
                className="h-36 w-64 rounded-lg border border-stone-200 object-cover dark:border-stone-800"
              />
            </div>
          )}

          <BilingualField
            label="Post Caption"
            value={form.caption}
            onChange={(caption) => setForm({...form, caption})}
            requiredEn
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="soc-order" className="mb-1 block text-xs font-semibold">
                Display Order
              </label>
              <input
                id="soc-order"
                type="number"
                min={1}
                value={form.sortOrder}
                onChange={(e) => setForm({...form, sortOrder: Number(e.target.value) || 1})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="soc-status" className="mb-1 block text-xs font-semibold">
                Status
              </label>
              <select
                id="soc-status"
                value={form.status}
                onChange={(e) => setForm({...form, status: e.target.value as PublishStatus})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm({...form, featured: e.target.checked})}
              className="h-4 w-4 accent-[#CA8A04]"
            />
            <span>Feature in Reels showcase</span>
          </label>
        </form>
      </Drawer>

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!user || !deleteTarget) return;
          setDeleting(true);
          try {
            await adminApi.socialPosts.remove(user, deleteTarget.id);
            setDeleteTarget(null);
            await load();
            showToast('Social post archived.');
          } finally {
            setDeleting(false);
          }
        }}
        itemLabel={deleteTarget?.caption.en ?? ''}
        loading={deleting}
      />
    </div>
  );
}
