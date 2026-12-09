import {useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent} from 'react';
import {
  ArchiveRestore,
  ExternalLink,
  Film,
  Link2,
  Pencil,
  Plus,
  Star,
  Trash2,
  UploadCloud,
  Video,
} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import {
  captureVideoPosterFrame,
  useResolvedVideoSrc,
  validateVideoFileSignature,
} from '../api/localVideoStore';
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
  ImageUploader,
  isValidDirectVideoUrl,
  mapStatusVariant,
  PageHeader,
  parseAndValidateSocialUrl,
  StatusBadge,
} from '../ui';

type SourceMode = 'direct' | 'social';

type SocialFormState = {
  sourceMode: SourceMode;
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
  sourceMode: 'direct',
  platform: 'direct',
  url: '',
  videoId: '',
  thumbnailUrl: '',
  caption: {en: '', am: ''},
  featured: true,
  sortOrder: 1,
  status: 'published',
};

function DirectVideoPreview({
  src,
  poster,
  title,
}: {
  src: string;
  poster?: string;
  title: string;
}) {
  const resolvedSrc = useResolvedVideoSrc(src);
  if (!resolvedSrc) {
    return (
      <div className="flex h-44 items-center justify-center rounded-lg border border-stone-200 bg-stone-100 text-xs text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
        Loading video preview...
      </div>
    );
  }
  return (
    <video
      key={resolvedSrc}
      src={resolvedSrc}
      poster={poster || undefined}
      controls
      playsInline
      preload="metadata"
      aria-label={title || 'Uploaded video preview'}
      className="max-h-60 w-full rounded-lg border border-stone-200 bg-black object-contain dark:border-stone-800"
    />
  );
}

export default function AdminSocialPage() {
  const {refreshPublicData} = useAppContext();
  const {user} = useAdminAuth();
  const {showToast} = useToast();
  const [posts, setPosts] = useState<AdminSocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleted, setShowDeleted] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SocialFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [draggingVideo, setDraggingVideo] = useState(false);
  const [uploadedFileMeta, setUploadedFileMeta] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminSocialPost | null>(null);
  const [deleting, setDeleting] = useState(false);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const formScrollTopRef = useRef<HTMLDivElement | null>(null);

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

  const handleModeSwitch = (nextMode: SourceMode) => {
    setFormError(null);
    setUrlError(null);
    setVideoError(null);
    if (nextMode === 'direct') {
      setForm((f) => ({
        ...f,
        sourceMode: 'direct',
        platform: 'direct',
        url: f.platform === 'direct' ? f.url : '',
        videoId: '',
      }));
    } else {
      setForm((f) => ({
        ...f,
        sourceMode: 'social',
        platform: f.platform === 'direct' ? 'tiktok' : f.platform,
        url: f.platform === 'direct' ? '' : f.url,
      }));
    }
  };

  const handleVideoFile = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !user) return;
    const file = fileList[0];
    setFormError(null);
    setVideoError(null);
    setUploadingVideo(true);
    try {
      await validateVideoFileSignature(file);
      const [uploaded, capturedPoster] = await Promise.all([
        adminApi.socialPosts.uploadVideo(user, file),
        captureVideoPosterFrame(file),
      ]);
      const mb = (file.size / (1024 * 1024)).toFixed(2);
      setUploadedFileMeta(`${file.name} (${mb} MB)`);
      setForm((f) => ({
        ...f,
        sourceMode: 'direct',
        platform: 'direct',
        url: uploaded.url,
        videoId: '',
        thumbnailUrl: f.thumbnailUrl || capturedPoster || '',
      }));
      showToast('Video uploaded. Add a caption and click Save Video.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to upload video file.';
      setVideoError(msg);
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setUploadingVideo(false);
      if (videoInputRef.current) videoInputRef.current.value = '';
    }
  };

  const handleVideoDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingVideo(false);
    void handleVideoFile(e.dataTransfer.files);
  };

  const handleUrlChange = (nextUrl: string) => {
    setFormError(null);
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
        thumbnailUrl: check.thumbnailUrl ?? f.thumbnailUrl,
      }));
    } else {
      setUrlError(check.error ?? 'Invalid social URL.');
      setForm((f) => ({...f, url: nextUrl}));
    }
  };

  const showSaveError = (msg: string) => {
    setFormError(msg);
    showToast(msg, 'error');
    formScrollTopRef.current?.scrollIntoView({behavior: 'smooth', block: 'nearest'});
  };

  const handleSave = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!user || saving || uploadingVideo) return;
    setFormError(null);

    let finalPlatform: SocialPostPlatform;
    const finalUrl = form.url.trim();
    let finalVideoId: string | undefined = form.videoId || undefined;
    let finalThumbnail: string | undefined = form.thumbnailUrl || undefined;

    if (form.sourceMode === 'direct') {
      if (!finalUrl || !isValidDirectVideoUrl(finalUrl)) {
        const msg = 'Please upload a valid MP4, WebM, or MOV video file first (up to 300 MB).';
        setVideoError(msg);
        showSaveError(msg);
        return;
      }
      finalPlatform = 'direct';
      finalVideoId = undefined;
    } else {
      const check = parseAndValidateSocialUrl(form.url);
      if (!check.valid || !check.platform) {
        const msg = check.error ?? 'Enter a valid TikTok, YouTube, or Facebook URL.';
        setUrlError(msg);
        showSaveError(msg);
        return;
      }
      finalPlatform = check.platform;
      finalVideoId = check.videoId;
      finalThumbnail = check.thumbnailUrl || form.thumbnailUrl || undefined;
    }

    const enCaption = form.caption.en.trim() || form.caption.am.trim();
    const amCaption = form.caption.am.trim();
    if (!enCaption) {
      showSaveError('Please enter a caption for this video.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        platform: finalPlatform,
        url: finalUrl,
        videoId: finalVideoId,
        thumbnailUrl: finalThumbnail,
        caption: {en: enCaption, am: amCaption},
        featured: form.featured,
        sortOrder: form.sortOrder,
        status: form.status,
      };
      if (editingId) {
        await adminApi.socialPosts.update(user, editingId, payload);
        showToast('Video post updated.');
      } else {
        await adminApi.socialPosts.create(user, payload);
        showToast('Video post saved and published.');
      }
      setDrawerOpen(false);
      await Promise.all([load(), refreshPublicData()]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save video post.';
      showSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<AdminSocialPost>[] = [
    {
      key: 'platform',
      header: 'Source',
      sortValue: (r) => r.platform,
      render: (r) =>
        r.platform === 'direct' ? (
          <StatusBadge label="SITE VIDEO" variant="blue" />
        ) : (
          <StatusBadge label={r.platform.toUpperCase()} variant="gold" />
        ),
    },
    {
      key: 'caption',
      header: 'Video / Post',
      sortValue: (r) => r.caption.en,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          {r.thumbnailUrl ? (
            <img
              src={r.thumbnailUrl}
              alt={r.caption.en}
              className="h-9 w-14 rounded object-cover"
            />
          ) : (
            <span className="inline-flex h-9 w-14 shrink-0 items-center justify-center rounded bg-stone-200 text-stone-600 dark:bg-stone-800 dark:text-stone-300">
              <Film className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="max-w-xs truncate font-semibold">{r.caption.en}</p>
              {r.featured && <Star className="h-3.5 w-3.5 fill-[#CA8A04] text-[#CA8A04]" />}
            </div>
            {r.platform === 'direct' ? (
              <span className="inline-flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                <Video className="h-3 w-3 text-[#0284C7] dark:text-[#38BDF8]" />
                <span>Uploaded video · Plays directly on site</span>
              </span>
            ) : (
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-stone-500 transition-colors hover:text-[#0284C7] dark:text-stone-400 dark:hover:text-[#FACC15]"
              >
                <span className="max-w-[220px] truncate">{r.url}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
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
              const isDirect = r.platform === 'direct';
              setEditingId(r.id);
              setFormError(null);
              setUrlError(null);
              setVideoError(null);
              setUploadedFileMeta(null);
              setForm({
                sourceMode: isDirect ? 'direct' : 'social',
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
                await Promise.all([load(), refreshPublicData()]);
                showToast('Video post restored.');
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
        title="Videos & Social Reels"
        subtitle="Upload finishing videos directly to your website (MP4, WebM, MOV) or link videos from TikTok, YouTube, or Facebook."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setFormError(null);
              setUrlError(null);
              setVideoError(null);
              setUploadedFileMeta(null);
              setForm({...EMPTY_FORM, sortOrder: posts.length + 1});
              setDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#CA8A04] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
          >
            <Plus className="h-4 w-4" />
            <span>Add Video</span>
          </button>
        }
      />

      <DataTable
        data={posts}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search caption or source..."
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
        title={editingId ? 'Edit Video / Reel' : 'Add Video / Reel'}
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
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || uploadingVideo}
              className="rounded-lg bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] disabled:opacity-50 cursor-pointer dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {saving ? 'Saving...' : 'Save Video'}
            </button>
          </>
        }
      >
        <form id="social-form" noValidate onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div ref={formScrollTopRef} />
          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
            >
              {formError}
            </div>
          )}
          {/* Mode Switcher: Upload Video Directly vs Social Link */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300">
              Video Source
            </span>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-stone-200 bg-stone-100/70 p-1 dark:border-stone-800 dark:bg-stone-900/60">
              <button
                type="button"
                onClick={() => handleModeSwitch('direct')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  form.sourceMode === 'direct'
                    ? 'bg-white text-[#141413] shadow-sm dark:bg-[#FACC15] dark:text-stone-950'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white'
                }`}
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Upload Video</span>
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('social')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  form.sourceMode === 'social'
                    ? 'bg-white text-[#141413] shadow-sm dark:bg-[#FACC15] dark:text-stone-950'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Social Media Link</span>
              </button>
            </div>
          </div>

          {form.sourceMode === 'direct' ? (
            <div className="space-y-3">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingVideo(true);
                }}
                onDragLeave={() => setDraggingVideo(false)}
                onDrop={handleVideoDrop}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
                  draggingVideo
                    ? 'border-[#CA8A04] bg-amber-50/70 dark:border-[#FACC15] dark:bg-yellow-500/10'
                    : 'border-stone-300 bg-stone-50/60 dark:border-stone-700 dark:bg-stone-900/40'
                }`}
              >
                <Video className="h-6 w-6 text-[#CA8A04] dark:text-[#FACC15]" />
                <p className="mt-2 text-xs font-medium text-stone-700 dark:text-stone-300">
                  {uploadingVideo
                    ? 'Uploading & verifying video...'
                    : 'Drag & drop an MP4, WebM, or MOV video (up to 300 MB)'}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                  Plays directly in the website showcase without needing TikTok or YouTube
                </p>
                <button
                  type="button"
                  disabled={uploadingVideo}
                  onClick={() => videoInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] disabled:opacity-45 cursor-pointer dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-stone-800"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>{form.url ? 'Replace video file' : 'Choose video file'}</span>
                </button>
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v"
                  onChange={(e) => void handleVideoFile(e.target.files)}
                  className="sr-only"
                  aria-label="Upload video file"
                />
              </div>

              {videoError && (
                <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
                  {videoError}
                </p>
              )}

              {uploadedFileMeta && (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
                  Uploaded: {uploadedFileMeta}
                </p>
              )}

              {form.url && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Video Preview
                  </p>
                  <DirectVideoPreview
                    src={form.url}
                    poster={form.thumbnailUrl}
                    title={form.caption.en}
                  />
                </div>
              )}

              <ImageUploader
                label="Cover / Poster Image (Optional)"
                images={form.thumbnailUrl ? [form.thumbnailUrl] : []}
                maxImages={1}
                onChange={(imgs) => setForm((f) => ({...f, thumbnailUrl: imgs[0] ?? ''}))}
                helperText="Auto-captured from your video on upload; replace anytime with a custom photo."
              />
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="soc-url" className="mb-1 block text-xs font-semibold">
                  Post URL (TikTok, YouTube, or Facebook)
                </label>
                <input
                  id="soc-url"
                  type="url"
                  required
                  placeholder="https://www.tiktok.com/@modernfinishing2026/video/..."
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
                  <p className="mb-1 text-xs font-semibold">Thumbnail Preview</p>
                  <img
                    src={form.thumbnailUrl}
                    alt="Video thumbnail preview"
                    className="h-36 w-64 rounded-lg border border-stone-200 object-cover dark:border-stone-800"
                  />
                </div>
              )}
            </>
          )}

          <BilingualField
            label="Video Caption"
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
            <span>Feature in site video showcase</span>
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
            await Promise.all([load(), refreshPublicData()]);
            showToast('Video post archived.');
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
