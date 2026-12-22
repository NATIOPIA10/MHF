import {useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  FolderUp,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {
  MediaAuditSummary,
  MediaUploadFilePayload,
  NotificationLogEntry,
  SiteSettings,
  SystemBackupEnvelope,
  SystemResetMode,
} from '../types';
import {
  BilingualField,
  ImageUploader,
  isSafeHttpUrl,
  isValidEmail,
  isValidEthiopianPhone,
  Modal,
  PageHeader,
  StatusBadge,
} from '../ui';

export default function AdminSettingsPage() {
  const {refreshPublicData} = useAppContext();
  const {user, isPhpBackend, backendKind, refreshBadges} = useAdminAuth();
  const dbLabel = 'MySQL';
  const {showToast} = useToast();

  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [notifLog, setNotifLog] = useState<NotificationLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [lastBackupSummary, setLastBackupSummary] = useState<{
    fileName: string;
    exportedAt: string;
    totalRecords: number;
  } | null>(null);
  const [pendingRestore, setPendingRestore] = useState<SystemBackupEnvelope | null>(null);
  const [restoring, setRestoring] = useState(false);

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetMode, setResetMode] = useState<SystemResetMode>('clean_slate');
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetting, setResetting] = useState(false);

  const mediaFilesInputRef = useRef<HTMLInputElement | null>(null);
  const [mediaAudit, setMediaAudit] = useState<MediaAuditSummary | null>(null);
  const [loadingMediaAudit, setLoadingMediaAudit] = useState(false);
  const [uploadingMediaFiles, setUploadingMediaFiles] = useState(false);
  const [mediaUploadStatus, setMediaUploadStatus] = useState<string | null>(null);
  const [showMissingMediaList, setShowMissingMediaList] = useState(false);

  const refreshMediaAudit = useCallback(async () => {
    if (!user) return;
    setLoadingMediaAudit(true);
    try {
      setMediaAudit(await adminApi.system.getMediaAudit(user));
    } catch {
      // Non-fatal if audit endpoint is unavailable
    } finally {
      setLoadingMediaAudit(false);
    }
  }, [user]);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [s, n] = await Promise.all([
        adminApi.settings.get(user),
        adminApi.notifications.list(user),
      ]);
      setSettings(s);
      setNotifLog(n);
      void refreshMediaAudit();
    } finally {
      setLoading(false);
    }
  }, [refreshMediaAudit, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !settings) return;
    if (settings.phone.trim() && !isValidEthiopianPhone(settings.phone)) {
      showToast('Enter a valid office phone number.', 'error');
      return;
    }
    if (
      (settings.email.trim() && !isValidEmail(settings.email)) ||
      (settings.notifications.alertRecipientEmail.trim() &&
        !isValidEmail(settings.notifications.alertRecipientEmail))
    ) {
      showToast('Enter valid email addresses.', 'error');
      return;
    }
    for (const s of settings.socialLinks) {
      if (s.enabled && !isSafeHttpUrl(s.url)) {
        showToast(`Invalid URL for enabled social platform ${s.id}.`, 'error');
        return;
      }
    }
    setSaving(true);
    try {
      const updated = await adminApi.settings.update(user, {
        ...settings,
        logo: settings.logo ?? '',
        pageVisibility: {
          properties: settings.pageVisibility?.properties !== false,
          materials: settings.pageVisibility?.materials !== false,
          partners: settings.pageVisibility?.partners !== false,
        },
      });
      setSettings(updated);
      await refreshPublicData();
      showToast('Site settings saved to database.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save site settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!user) return;
    setSendingTest(true);
    try {
      const entry = await adminApi.notifications.sendTestEmail(user);
      setNotifLog((prev) => [entry, ...prev]);
      showToast(
        isPhpBackend
          ? `Test alert logged in ${dbLabel} Notification Log.`
          : 'Simulated test email added to Notification Log.',
      );
    } finally {
      setSendingTest(false);
    }
  };

  const handleExportBackup = async () => {
    if (!user) return;
    setExportingBackup(true);
    try {
      const backup = await adminApi.system.exportBackup(user);
      const jsonText = JSON.stringify(backup, null, 2);
      const blob = new Blob([jsonText], {type: 'application/json;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const fileName = `mhf-backup-${backup.source}-${dateStamp}.json`;
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      const totalRecords = Object.values(backup.counts || {}).reduce(
        (sum, n) => sum + (Number.isFinite(n) ? Number(n) : 0),
        0,
      );
      setLastBackupSummary({
        fileName,
        exportedAt: backup.exportedAt,
        totalRecords,
      });
      showToast(`Backup downloaded (${fileName}).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to export backup.', 'error');
    } finally {
      setExportingBackup(false);
    }
  };

  const handleSelectBackupFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
      showToast('Backup file exceeds the 50 MB safety limit.', 'error');
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as SystemBackupEnvelope;
      if (!parsed || parsed.format !== 'mhf-backup-v1') {
        showToast('Unsupported file format. Choose an mhf-backup-v1 JSON backup.', 'error');
        return;
      }
      const isCompatible =
        backendKind === 'php' ? parsed.source === 'mysql' : parsed.source === 'preview';
      if (!isCompatible) {
        showToast(
          backendKind !== 'none'
            ? `That backup (${parsed.source}) does not match your active ${dbLabel} database.`
            : `That backup was exported from ${parsed.source} and cannot be restored into browser preview storage.`,
          'error',
        );
        return;
      }
      setPendingRestore(parsed);
    } catch {
      showToast('Unable to read backup JSON file. Make sure it is a valid MHF backup.', 'error');
    }
  };

  const handleConfirmRestore = async () => {
    if (!user || !pendingRestore) return;
    setRestoring(true);
    try {
      await adminApi.system.restoreBackup(user, pendingRestore);
      setPendingRestore(null);
      await Promise.all([load(), refreshBadges(), refreshPublicData()]);
      showToast('All data restored successfully from backup.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to restore backup.', 'error');
    } finally {
      setRestoring(false);
    }
  };

  const handleOpenResetModal = () => {
    setResetMode(isPhpBackend ? 'clean_slate' : 'company_baseline');
    setResetConfirmText('');
    setResetModalOpen(true);
  };

  const handleConfirmReset = async () => {
    if (!user) return;
    if (resetConfirmText.trim().toUpperCase() !== 'RESET') {
      showToast('Please type RESET to confirm.', 'error');
      return;
    }
    setResetting(true);
    try {
      await adminApi.system.resetAllData(user, resetMode, resetConfirmText);
      setResetModalOpen(false);
      setResetConfirmText('');
      await Promise.all([load(), refreshBadges(), refreshPublicData()]);
      showToast(
        resetMode === 'clean_slate'
          ? 'All business and site data cleared. Admin accounts preserved.'
          : isPhpBackend
            ? 'Database reset to clean MHF company baseline. Admin accounts preserved.'
            : 'Browser preview data reset to initial seed.',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reset data.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleUploadMediaFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!user || selected.length === 0) return;

    const validFiles = selected.filter((f) => f.size > 0 && f.size <= 16 * 1024 * 1024);
    if (validFiles.length === 0) {
      showToast('No valid files selected (files must be under 16 MB each).', 'error');
      return;
    }

    const readBase64 = (file: File) =>
      new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result ?? '');
          const idx = res.indexOf('base64,');
          resolve(idx >= 0 ? res.slice(idx + 7) : res);
        };
        reader.onerror = () => reject(new Error(`Unable to read "${file.name}".`));
        reader.readAsDataURL(file);
      });

    setUploadingMediaFiles(true);
    setMediaUploadStatus(`Preparing ${validFiles.length} file(s)...`);
    let totalSaved = 0;
    let totalMatched = 0;

    try {
      let batch: MediaUploadFilePayload[] = [];
      let batchBytes = 0;

      const flushBatch = async (processedCount: number) => {
        if (batch.length === 0) return;
        setMediaUploadStatus(`Uploading ${processedCount} of ${validFiles.length} file(s)...`);
        const summary = await adminApi.system.uploadMediaFiles(user, batch);
        totalSaved += summary.uploadedCount;
        totalMatched += summary.matchedMissingCount;
        batch = [];
        batchBytes = 0;
      };

      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];
        const b64 = await readBase64(file);
        batch.push({
          filename: file.name,
          mimeType: file.type || undefined,
          dataBase64: b64,
        });
        batchBytes += file.size;

        if (batch.length >= 4 || batchBytes >= 4 * 1024 * 1024 || i === validFiles.length - 1) {
          await flushBatch(i + 1);
        }
      }

      await Promise.all([refreshMediaAudit(), refreshPublicData()]);
      const skipped = selected.length - validFiles.length;
      const summaryText = `Uploaded ${totalSaved} media file(s)${
        totalMatched > 0 ? ` (${totalMatched} matched database records)` : ''
      }${skipped > 0 ? ` · ${skipped} oversized skipped` : ''}.`;
      setMediaUploadStatus(summaryText);
      showToast(summaryText);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to upload media files.';
      setMediaUploadStatus(msg);
      showToast(msg, 'error');
    } finally {
      setUploadingMediaFiles(false);
    }
  };

  if (loading || !settings) {
    return <p className="text-sm text-stone-500">Loading site settings...</p>;
  }

  const restoreTotalCount = pendingRestore
    ? Object.values(pendingRestore.counts || {}).reduce(
        (sum, n) => sum + (Number.isFinite(n) ? Number(n) : 0),
        0,
      )
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Site Settings & Notifications"
        subtitle={
          isPhpBackend
            ? `Owner-only configuration stored in ${dbLabel} for company contact details, bilingual hero, social links, team profile, alerts, backup, and reset.`
            : 'Owner-only configuration for company contact details, bilingual hero, team profile, alerts, backup, and reset.'
        }
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <button
              type="button"
              disabled={exportingBackup}
              onClick={() => void handleExportBackup()}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#0284C7]/45 bg-white px-3.5 py-2 text-xs font-semibold text-[#0369A1] shadow-xs transition hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white disabled:opacity-50 sm:min-h-[36px] sm:flex-initial dark:border-[#38BDF8]/40 dark:bg-stone-900 dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exportingBackup ? 'Exporting...' : 'Download Backup'}</span>
            </button>
            <button
              type="button"
              onClick={handleOpenResetModal}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 sm:min-h-[36px] sm:flex-initial dark:border-red-900/60 dark:bg-stone-900 dark:text-red-400 dark:hover:bg-red-950/30"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset All Data</span>
            </button>
          </div>
        }
      />

      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        {/* Contact & Hero */}
        <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-stone-950">
          <h2 className="font-display text-base font-bold">Contact & Bilingual Hero</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="set-phone" className="mb-1 block text-xs font-semibold">
                Office Phone
              </label>
              <input
                id="set-phone"
                type="tel"
                value={settings.phone}
                onChange={(e) => setSettings({...settings, phone: e.target.value})}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="set-email" className="mb-1 block text-xs font-semibold">
                Public Contact Email
              </label>
              <input
                id="set-email"
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({...settings, email: e.target.value})}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
          </div>

          <BilingualField
            label="Office Address"
            value={settings.address}
            onChange={(address) => setSettings({...settings, address})}
          />
          <BilingualField
            label="Working Hours"
            value={settings.workingHours}
            onChange={(workingHours) => setSettings({...settings, workingHours})}
          />
          <BilingualField
            label="Hero Headline"
            value={settings.heroHeadline}
            onChange={(heroHeadline) => setSettings({...settings, heroHeadline})}
          />
          <BilingualField
            label="Hero Subtitle"
            value={settings.heroSubtitle}
            onChange={(heroSubtitle) => setSettings({...settings, heroSubtitle})}
            multiline
            rows={2}
          />
          <ImageUploader
            label="Brand Logo (optional)"
            images={settings.logo ? [settings.logo] : []}
            maxImages={1}
            onChange={(imgs) => setSettings({...settings, logo: imgs[0] ?? undefined})}
          />
        </section>

        {/* Company Profile */}
        <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-950">
          <h2 className="font-display text-base font-bold">Company Profile & Team</h2>
          <BilingualField
            label="Company Story"
            value={settings.companyProfile.story}
            onChange={(story) =>
              setSettings({...settings, companyProfile: {...settings.companyProfile, story}})
            }
            multiline
            rows={2}
          />
          <BilingualField
            label="Mission"
            value={settings.companyProfile.mission}
            onChange={(mission) =>
              setSettings({...settings, companyProfile: {...settings.companyProfile, mission}})
            }
          />
          <BilingualField
            label="Vision"
            value={settings.companyProfile.vision}
            onChange={(vision) =>
              setSettings({...settings, companyProfile: {...settings.companyProfile, vision}})
            }
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="set-license" className="mb-1 block text-xs font-semibold">
                Business License Name
              </label>
              <input
                id="set-license"
                type="text"
                value={settings.licenseName ?? ''}
                onChange={(e) => setSettings({...settings, licenseName: e.target.value})}
                placeholder="TILAHUN BUILDING CONTRACTOR"
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="set-est" className="mb-1 block text-xs font-semibold">
                Established (E.C.)
              </label>
              <input
                id="set-est"
                type="text"
                value={settings.establishedEc ?? ''}
                onChange={(e) => setSettings({...settings, establishedEc: e.target.value})}
                placeholder="2010 E.C."
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="set-exp" className="mb-1 block text-xs font-semibold">
                Years of Experience
              </label>
              <input
                id="set-exp"
                type="number"
                min={1}
                value={settings.companyProfile.yearsExperience}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    companyProfile: {
                      ...settings.companyProfile,
                      yearsExperience: Number(e.target.value) || 1,
                    },
                  })
                }
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Core Values (High Quality &amp; Punctuality)
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Displayed alongside Vision &amp; Mission in the Company Profile section.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {(['quality', 'punctuality'] as const).map((valId) => {
                const defaultTitle =
                  valId === 'quality'
                    ? {en: 'High Quality', am: 'ከፍተኛ ጥራት'}
                    : {en: 'Punctuality', am: 'ሰዓት አክባሪነት'};
                const defaultDesc =
                  valId === 'quality'
                    ? {
                        en: 'We deliver all our work with great care, ensuring that high quality standards are maintained.',
                        am: 'ሁሉንም ሥራዎቻችንን ከፍተኛ የጥራት ደረጃቸውን በጠበቀ መልኩ እና በጥንቃቄ እናከናውናለን።',
                      }
                    : {
                        en: 'We deliver the work entrusted to us with high quality and within the agreed-upon timeframe.',
                        am: 'የተረከብነውን ሥራ በጥራት እና በተስማማንበት የጊዜ ሰሌዳ ውስጥ አጠናቀን እናስረክባለን።',
                      };
                const existing = settings.companyProfile.values?.find((v) => v.id === valId) ?? {
                  id: valId,
                  title: defaultTitle,
                  description: defaultDesc,
                };
                const updateVal = (patch: Partial<typeof existing>) => {
                  const baseList = settings.companyProfile.values?.length
                    ? settings.companyProfile.values
                    : [
                        {
                          id: 'quality' as const,
                          title: {en: 'High Quality', am: 'ከፍተኛ ጥራት'},
                          description: {
                            en: 'We deliver all our work with great care, ensuring that high quality standards are maintained.',
                            am: 'ሁሉንም ሥራዎቻችንን ከፍተኛ የጥራት ደረጃቸውን በጠበቀ መልኩ እና በጥንቃቄ እናከናውናለን።',
                          },
                        },
                        {
                          id: 'punctuality' as const,
                          title: {en: 'Punctuality', am: 'ሰዓት አክባሪነት'},
                          description: {
                            en: 'We deliver the work entrusted to us with high quality and within the agreed-upon timeframe.',
                            am: 'የተረከብነውን ሥራ በጥራት እና በተስማማንበት የጊዜ ሰሌዳ ውስጥ አጠናቀን እናስረክባለን።',
                          },
                        },
                      ];
                  const nextValues = baseList.map((item) =>
                    item.id === valId ? {...item, ...patch} : item,
                  );
                  setSettings({
                    ...settings,
                    companyProfile: {...settings.companyProfile, values: nextValues},
                  });
                };
                return (
                  <div
                    key={valId}
                    className="space-y-3 rounded-lg border border-stone-200 p-4 dark:border-stone-800"
                  >
                    <BilingualField
                      label={valId === 'quality' ? 'Pillar 01 Title' : 'Pillar 02 Title'}
                      value={existing.title}
                      onChange={(title) => updateVal({title})}
                    />
                    <BilingualField
                      label={valId === 'quality' ? 'Pillar 01 Description' : 'Pillar 02 Description'}
                      value={existing.description}
                      onChange={(description) => updateVal({description})}
                      multiline
                      rows={2}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 border-t border-stone-200 pt-4 dark:border-stone-800">
            <div>
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Track Record &amp; Project Execution Coverage
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Displayed in the Company Profile section below Vision &amp; Mission. Separate list items with commas.
              </p>
            </div>

            <BilingualField
              label="Track Record & Key Projects Summary"
              value={
                settings.companyProfile.trackRecord ?? {
                  en: 'Successfully completed and handed over apartments, real estate developments, villas, condominiums, and large-scale G+3, G+4, and G+5 buildings—alongside numerous individual residential homes over the past 8 years.',
                  am: 'አፓርትመንቶችን፣ የሪል እስቴት ልማቶችን፣ ቪላዎችን፣ ኮንዶሚኒየሞችን እና ትላልቅ G+3፣ G+4 እና G+5 ህንፃዎችን እንዲሁም ባለፉት 8 ዓመታት በርካታ የግል መኖሪያ ቤቶችን በከፍተኛ ጥራት አጠናቀን አስረክበናል።',
                }
              }
              onChange={(trackRecord) =>
                setSettings({
                  ...settings,
                  companyProfile: {...settings.companyProfile, trackRecord},
                })
              }
              multiline
              rows={2}
            />

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              <div>
                <label htmlFor="set-real-estate" className="mb-1 block text-xs font-semibold">
                  Notable Real Estate Developments
                </label>
                <textarea
                  id="set-real-estate"
                  rows={3}
                  value={
                    settings.companyProfile.realEstateProjects ??
                    'Trakon Real Estate, Noh Real Estate, Reality Real Estate, Palm Real Estate, Hosea Real Estate'
                  }
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      companyProfile: {
                        ...settings.companyProfile,
                        realEstateProjects: e.target.value,
                      },
                    })
                  }
                  placeholder="Trakon Real Estate, Noh Real Estate..."
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:text-xs dark:border-stone-700 dark:bg-stone-900"
                />
              </div>

              <div>
                <label htmlFor="set-addis-areas" className="mb-1 block text-xs font-semibold">
                  Addis Ababa &amp; Surroundings
                </label>
                <textarea
                  id="set-addis-areas"
                  rows={3}
                  value={
                    settings.companyProfile.addisAreas ??
                    'Lebu, Jemo, Likanda, Bulbula, Bole, Gerji, Ayat, Haile Garment, Enkulal Fabrika, Piazza, Arat Kilo, Alem Bank, Legetafo'
                  }
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      companyProfile: {...settings.companyProfile, addisAreas: e.target.value},
                    })
                  }
                  placeholder="Lebu, Jemo, Bole, Gerji..."
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:text-xs dark:border-stone-700 dark:bg-stone-900"
                />
              </div>

              <div>
                <label htmlFor="set-regional-cities" className="mb-1 block text-xs font-semibold">
                  Regional Cities
                </label>
                <textarea
                  id="set-regional-cities"
                  rows={3}
                  value={
                    settings.companyProfile.regionalCities ??
                    'Adama, Ambo, Welenchiti, Harar, Dire Dawa'
                  }
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      companyProfile: {...settings.companyProfile, regionalCities: e.target.value},
                    })
                  }
                  placeholder="Adama, Ambo, Welenchiti..."
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:text-xs dark:border-stone-700 dark:bg-stone-900"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Leadership &amp; General Manager Portrait
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  The first published member is displayed as General Manager across the public website.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const isFirst = settings.companyProfile.team.length === 0;
                  const newMember = {
                    id: `new-${Date.now()}`,
                    name: {
                      en: isFirst ? 'Engineer Tilahun Geremew' : '',
                      am: isFirst ? 'ኢንጂነር ጥላሁን ገረመው' : '',
                    },
                    role: {
                      en: isFirst ? 'General Manager' : '',
                      am: isFirst ? 'ዋና ስራ አስኪያጅ' : '',
                    },
                    photo: undefined,
                  };
                  setSettings({
                    ...settings,
                    companyProfile: {
                      ...settings.companyProfile,
                      team: [...settings.companyProfile.team, newMember],
                    },
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:hover:border-stone-600 dark:hover:bg-stone-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>
                  {settings.companyProfile.team.length === 0
                    ? 'Add General Manager'
                    : 'Add Team Member'}
                </span>
              </button>
            </div>

            {settings.companyProfile.team.length === 0 ? (
              <p className="rounded-lg border border-dashed border-stone-300 p-4 text-xs text-stone-500 dark:border-stone-700 dark:text-stone-400">
                No leadership member added yet. Click &ldquo;Add General Manager&rdquo; to add Engineer Tilahun Geremew and upload his portrait.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {settings.companyProfile.team.map((member, idx) => (
                  <div
                    key={member.id}
                    className="space-y-3 rounded-lg border border-stone-200 p-4 dark:border-stone-800"
                  >
                    <div>
                      <label
                        htmlFor={`team-name-${member.id}`}
                        className="mb-1 block text-xs font-semibold"
                      >
                        {idx === 0 ? 'General Manager Name' : `Team Member #${idx + 1} Name`}
                      </label>
                      <input
                        id={`team-name-${member.id}`}
                        type="text"
                        value={member.name.en}
                        onChange={(e) => {
                          const team = [...settings.companyProfile.team];
                          team[idx] = {
                            ...member,
                            name: {en: e.target.value, am: e.target.value},
                          };
                          setSettings({
                            ...settings,
                            companyProfile: {...settings.companyProfile, team},
                          });
                        }}
                        placeholder="Engineer Tilahun Geremew"
                        className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
                      />
                    </div>

                    <BilingualField
                      label={idx === 0 ? 'Role Title' : `Team Member #${idx + 1} Role`}
                      value={member.role}
                      onChange={(role) => {
                        const team = [...settings.companyProfile.team];
                        team[idx] = {...member, role};
                        setSettings({
                          ...settings,
                          companyProfile: {...settings.companyProfile, team},
                        });
                      }}
                    />

                    <ImageUploader
                      label={idx === 0 ? 'General Manager Portrait Photo' : 'Portrait Photo'}
                      images={member.photo ? [member.photo] : []}
                      maxImages={1}
                      onChange={(imgs) => {
                        const team = [...settings.companyProfile.team];
                        team[idx] = {...member, photo: imgs[0] ?? undefined};
                        setSettings({
                          ...settings,
                          companyProfile: {...settings.companyProfile, team},
                        });
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Public Page Visibility */}
        <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-stone-950">
          <div>
            <h2 className="font-display text-base font-bold">Public Page Visibility</h2>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              Turn individual public pages on or off—for example, pause{' '}
              <strong className="font-semibold text-stone-700 dark:text-stone-200">
                Houses for Sale
              </strong>{' '}
              when you temporarily stop selling properties. Disabled pages are hidden from menus,
              footer links, and direct visitors; your admin portal stays accessible so you can keep
              preparing items.
            </p>
          </div>
          <div className="divide-y divide-stone-200 overflow-hidden rounded-lg border border-stone-200 dark:divide-stone-800 dark:border-stone-800">
            {(
              [
                {
                  key: 'properties',
                  label: 'Houses for Sale',
                  route: '/properties',
                  desc: 'Public property listings and individual house detail pages.',
                },
                {
                  key: 'materials',
                  label: 'Building Materials',
                  route: '/materials',
                  desc: 'Public material catalog, supplier price comparisons, and directory CTAs.',
                },
                {
                  key: 'partners',
                  label: 'Linked Partners',
                  route: '/partners',
                  desc: 'Public linked companies and partner directory page.',
                },
              ] as const
            ).map((page) => {
              const currentVisibility = {
                properties: settings.pageVisibility?.properties !== false,
                materials: settings.pageVisibility?.materials !== false,
                partners: settings.pageVisibility?.partners !== false,
              };
              const enabled = currentVisibility[page.key];

              return (
                <div
                  key={page.key}
                  className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {enabled ? (
                        <Eye className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <EyeOff className="h-4 w-4 text-stone-400 dark:text-stone-500" aria-hidden="true" />
                      )}
                      <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {page.label}
                      </span>
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                        {page.route}
                      </span>
                      <StatusBadge
                        label={enabled ? 'Live' : 'Hidden'}
                        variant={enabled ? 'green' : 'amber'}
                      />
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400">{page.desc}</p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={`${page.label} public page ${enabled ? 'enabled' : 'disabled'}`}
                    onClick={() =>
                      setSettings({
                        ...settings,
                        pageVisibility: {
                          ...currentVisibility,
                          [page.key]: !enabled,
                        },
                      })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] ${
                      enabled
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-stone-300 dark:bg-stone-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                        enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            Click <strong>Save Settings</strong> at the bottom or top of this page to apply page
            visibility changes to the live website.
          </p>
        </section>

        {/* Social Platform Links */}
        <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-stone-950">
          <h2 className="font-display text-base font-bold">Public Social Links</h2>
          <div className="space-y-2.5">
            {settings.socialLinks.map((soc, idx) => (
              <div key={soc.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label className="inline-flex min-h-[36px] w-32 items-center gap-2 text-xs font-semibold capitalize">
                  <input
                    type="checkbox"
                    checked={soc.enabled}
                    onChange={(e) => {
                      const next = [...settings.socialLinks];
                      next[idx] = {...soc, enabled: e.target.checked};
                      setSettings({...settings, socialLinks: next});
                    }}
                    className="h-4 w-4 accent-[#CA8A04]"
                  />
                  <span>{soc.id}</span>
                </label>
                <input
                  type="url"
                  aria-label={`${soc.id} URL`}
                  value={soc.url}
                  onChange={(e) => {
                    const next = [...settings.socialLinks];
                    next[idx] = {...soc, url: e.target.value};
                    setSettings({...settings, socialLinks: next});
                  }}
                  className="min-h-[42px] flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-base sm:min-h-[34px] sm:text-xs dark:border-stone-700 dark:bg-stone-900"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Email Notification Settings */}
        <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-stone-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold">Email Inquiry Alerts</h2>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                {isPhpBackend
                  ? 'Inquiry alert recipient & database notification log.'
                  : 'Simulated. Real emails will be sent by the PHP backend over SMTP.'}
              </p>
            </div>
            <button
              type="button"
              disabled={sendingTest}
              onClick={() => void handleSendTest()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] sm:min-h-[32px] dark:border-stone-700 dark:hover:border-stone-600 dark:hover:bg-stone-800"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sendingTest ? 'Sending...' : 'Send test email'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="set-notif-email" className="mb-1 block text-xs font-semibold">
                Alert Recipient Email
              </label>
              <input
                id="set-notif-email"
                type="email"
                value={settings.notifications.alertRecipientEmail}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    notifications: {...settings.notifications, alertRecipientEmail: e.target.value},
                  })
                }
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="set-notif-from" className="mb-1 block text-xs font-semibold">
                From Mailbox Name
              </label>
              <input
                id="set-notif-from"
                type="text"
                value={settings.notifications.fromMailboxName}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    notifications: {...settings.notifications, fromMailboxName: e.target.value},
                  })
                }
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
          </div>

          <div className="space-y-2 border-t border-stone-200 pt-3 dark:border-stone-800">
            <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Notification Log ({notifLog.length})
            </p>
            <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 dark:divide-stone-800 dark:border-stone-800">
              {notifLog.slice(0, 8).map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-stone-400" />
                    <span className="font-semibold">{entry.subject}</span>
                    <span className="text-stone-500">→ {entry.to}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={entry.status} variant="green" />
                    <span className="text-xs text-stone-400 tabular-nums">
                      {new Date(entry.sentAt).toLocaleString()}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#CA8A04] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0284C7] sm:min-h-[42px] sm:w-auto dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Owner-only Data Backup, Restore & Reset */}
      <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-stone-950">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#0284C7] dark:text-[#38BDF8]" />
              <h2 className="font-display text-lg font-semibold tracking-tight">Data Backup, Restore &amp; Reset</h2>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {isPhpBackend
                ? `Download a full ${dbLabel} snapshot (.json), restore from a saved backup, or wipe/reset site and operational data safely while preserving admin user accounts.`
                : 'Export a local preview snapshot (.json), restore from a saved backup, or reset all browser preview records while keeping admin logins.'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#0284C7]/25 bg-[#E0F2FE]/60 px-2.5 py-1 text-xs font-semibold text-[#0369A1] dark:border-[#38BDF8]/25 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Passwords &amp; sessions excluded</span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Backup */}
          <div className="flex flex-col justify-between gap-3 rounded-lg border border-stone-200 p-4 dark:border-stone-800">
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-[#0369A1] dark:text-[#7DD3FC]">
                1. Download Full Backup
              </h3>
              <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                Exports inquiries, projects, materials, supplier prices, linked companies, properties, promotions, social posts, FAQs, estimator rates, settings, and logs.
              </p>
              {lastBackupSummary && (
                <p className="rounded-md bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                  Exported {lastBackupSummary.totalRecords} records to{' '}
                  <span className="font-semibold">{lastBackupSummary.fileName}</span>.
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={exportingBackup}
              onClick={() => void handleExportBackup()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#0284C7]/45 bg-[#E0F2FE]/55 px-4 py-2 text-xs font-semibold text-[#0369A1] transition hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white disabled:opacity-50 sm:min-h-[38px] dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exportingBackup ? 'Preparing Backup...' : 'Download Backup (.json)'}</span>
            </button>
          </div>

          {/* Restore */}
          <div className="flex flex-col justify-between gap-3 rounded-lg border border-stone-200 p-4 dark:border-stone-800">
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                2. Restore From Backup
              </h3>
              <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                Upload a previously exported <code className="font-mono text-xs">.json</code> backup file. Restores atomically inside a transaction while keeping active admin accounts intact.
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleSelectBackupFile(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={restoring}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] disabled:opacity-50 sm:min-h-[38px] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:hover:border-stone-600 dark:hover:bg-stone-800"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Select Backup File (.json)</span>
              </button>
            </div>
          </div>

          {/* Reset */}
          <div className="flex flex-col justify-between gap-3 rounded-lg border border-red-200 bg-red-50/40 p-4 dark:border-red-900/50 dark:bg-red-950/15">
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-red-700 dark:text-red-400">
                3. Reset All Data
              </h3>
              <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                Clear all business &amp; site data for a clean start or restore the official MHF baseline. Admin accounts stay active so you never lose portal access.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenResetModal}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 sm:min-h-[38px] dark:border-red-800 dark:bg-stone-950 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset All Data...</span>
            </button>
          </div>
        </div>

        {/* Media Files Audit & Direct Batch Recovery */}
        <div className="space-y-3 rounded-lg border border-stone-200 bg-stone-50/60 p-4 dark:border-stone-800 dark:bg-stone-900/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <FolderUp className="h-4 w-4 text-[#CA8A04] dark:text-[#FACC15]" />
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  Media Files Recovery (<code className="font-mono text-xs">/uploads</code>)
                </h3>
                {mediaAudit && (
                  <StatusBadge
                    label={
                      mediaAudit.missingCount > 0
                        ? `${mediaAudit.missingCount} missing of ${mediaAudit.totalUploads}`
                        : mediaAudit.totalUploads > 0
                          ? `All ${mediaAudit.presentCount} files ready`
                          : 'No upload files in DB'
                    }
                    variant={mediaAudit.missingCount > 0 ? 'amber' : 'green'}
                  />
                )}
              </div>
              <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                If restored projects, properties, or materials show &ldquo;File missing&rdquo;, select all files from your local{' '}
                <code className="font-mono text-[11px]">uploads</code> folder (for example <code className="font-mono text-[11px]">public/uploads</code> or your Laragon <code className="font-mono text-[11px]">www/.../uploads</code> folder, <code className="font-mono text-[11px]">Ctrl+A</code>) to upload and persist them directly into MySQL.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={loadingMediaAudit || uploadingMediaFiles}
                onClick={() => void refreshMediaAudit()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-[#0284C7] hover:text-[#0369A1] disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingMediaAudit ? 'animate-spin' : ''}`} />
                <span>Check Files</span>
              </button>
              <input
                ref={mediaFilesInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                onChange={(e) => void handleUploadMediaFiles(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingMediaFiles}
                onClick={() => mediaFilesInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#CA8A04] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0284C7] disabled:opacity-50 dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingMediaFiles ? 'Uploading...' : 'Upload Media Files from PC'}</span>
              </button>
            </div>
          </div>

          {mediaUploadStatus && (
            <div className="flex items-center gap-2 rounded-md border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-200">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{mediaUploadStatus}</span>
            </div>
          )}

          {mediaAudit && mediaAudit.missingCount > 0 && (
            <div className="space-y-2 border-t border-stone-200 pt-2.5 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setShowMissingMediaList((prev) => !prev)}
                className="text-xs font-semibold text-[#0369A1] hover:underline dark:text-[#7DD3FC]"
              >
                {showMissingMediaList
                  ? 'Hide missing filenames'
                  : `Show ${mediaAudit.missingCount} missing filename(s)`}
              </button>
              {showMissingMediaList && (
                <ul className="max-h-40 divide-y divide-stone-200 overflow-y-auto rounded-md border border-stone-200 bg-white text-xs dark:divide-stone-800 dark:border-stone-800 dark:bg-stone-950">
                  {mediaAudit.missingFiles.map((mf) => (
                    <li key={mf.filename} className="flex items-center justify-between gap-2 px-3 py-1.5">
                      <code className="truncate font-mono text-[11px] text-stone-800 dark:text-stone-200">
                        {mf.filename}
                      </code>
                      <span className="shrink-0 text-[11px] text-amber-700 dark:text-amber-300">
                        Missing
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Restore Confirmation Modal */}
      <Modal
        open={pendingRestore !== null}
        onClose={() => !restoring && setPendingRestore(null)}
        title="Confirm Backup Restore"
        subtitle="Review backup contents before replacing current data"
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPendingRestore(null)}
              disabled={restoring}
              className="min-h-[42px] rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] disabled:opacity-50 sm:min-h-[36px] dark:border-stone-700 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:bg-stone-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmRestore()}
              disabled={restoring}
              className="min-h-[42px] rounded-lg bg-[#CA8A04] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] disabled:opacity-50 sm:min-h-[36px] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {restoring ? 'Restoring...' : 'Restore Backup'}
            </button>
          </>
        }
      >
        {pendingRestore && (
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              Restoring this backup replaces current content and operational records with the snapshot below. Admin login accounts and passwords remain unchanged.
            </div>
            <div className="space-y-1 text-xs text-stone-600 dark:text-stone-300">
              <p>
                <span className="font-semibold">Exported at:</span>{' '}
                {new Date(pendingRestore.exportedAt).toLocaleString()}
              </p>
              <p>
                <span className="font-semibold">Exported by:</span>{' '}
                {pendingRestore.exportedBy?.name} ({pendingRestore.exportedBy?.email})
              </p>
              <p>
                <span className="font-semibold">Total records:</span> {restoreTotalCount}
                {Array.isArray(pendingRestore.mediaBlobs) && pendingRestore.mediaBlobs.length > 0
                  ? ` · ${pendingRestore.mediaBlobs.length} embedded media file(s)`
                  : ''}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-stone-200 p-3 text-xs sm:grid-cols-3 dark:border-stone-800">
              {Object.entries(pendingRestore.counts || {})
                .filter(([, count]) => Number(count) > 0)
                .map(([key, count]) => (
                  <div key={key} className="flex items-center justify-between gap-2">
                    <span className="truncate text-stone-500 dark:text-stone-400">
                      {key.replace(/_/g, ' ')}
                    </span>
                    <span className="font-semibold tabular-nums">{count}</span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Reset All Data Modal */}
      <Modal
        open={resetModalOpen}
        onClose={() => !resetting && setResetModalOpen(false)}
        title="Reset All Data"
        subtitle={
          isPhpBackend
            ? `Clear or reset ${dbLabel} business data (admin accounts are preserved)`
            : 'Clear or reset browser preview data (admin accounts are preserved)'
        }
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              disabled={resetting}
              className="min-h-[42px] rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] disabled:opacity-50 sm:min-h-[36px] dark:border-stone-700 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:bg-stone-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmReset()}
              disabled={resetting || resetConfirmText.trim().toUpperCase() !== 'RESET'}
              className="min-h-[42px] rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[36px]"
            >
              {resetting ? 'Resetting...' : 'Reset All Data'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50/70 p-3 text-xs text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <div className="space-y-1.5">
              <p className="font-semibold">
                This permanently removes your existing inquiries, properties, projects, materials, prices, suppliers, promotions, social posts, and logs.
              </p>
              <button
                type="button"
                disabled={exportingBackup}
                onClick={() => void handleExportBackup()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-semibold text-red-800 hover:bg-red-50 sm:min-h-[30px] dark:border-red-800 dark:bg-stone-900 dark:text-red-300"
              >
                <Download className="h-3 w-3" />
                <span>{exportingBackup ? 'Downloading...' : 'Download Backup First'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">
              Choose reset mode:
            </p>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-stone-200 p-3 transition-colors hover:border-[#0284C7]/60 hover:bg-[#E0F2FE]/45 dark:border-stone-800 dark:hover:border-stone-700 dark:hover:bg-stone-900/60">
              <input
                type="radio"
                name="reset-mode"
                value="clean_slate"
                checked={resetMode === 'clean_slate'}
                onChange={() => setResetMode('clean_slate')}
                className="mt-0.5 h-4 w-4 accent-red-600"
              />
              <div>
                <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                  Clean Empty Reset
                </p>
                <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                  Clears all inquiries, properties, projects, materials, prices, suppliers, linked partners, promotions, social posts, FAQs, and resets site settings to blank defaults. Keeps admin logins &amp; standard material categories.
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-stone-200 p-3 transition-colors hover:border-[#0284C7]/60 hover:bg-[#E0F2FE]/45 dark:border-stone-800 dark:hover:border-stone-700 dark:hover:bg-stone-900/60">
              <input
                type="radio"
                name="reset-mode"
                value="company_baseline"
                checked={resetMode === 'company_baseline'}
                onChange={() => setResetMode('company_baseline')}
                className="mt-0.5 h-4 w-4 accent-red-600"
              />
              <div>
                <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                  {isPhpBackend ? 'Reset to MHF Company Baseline' : 'Restore Initial Demo Seed'}
                </p>
                <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                  {isPhpBackend
                    ? 'Clears inquiries, properties, projects, materials, prices, promotions, and logs, while restoring official MHF company profile, 6 finishing services, and 5 linked real estate partners.'
                    : 'Restores the complete initial preview dataset (projects, materials, suppliers, linked companies, properties, FAQs, estimator rates, and sample inquiries).'}
                </p>
              </div>
            </label>
          </div>

          <div>
            <label htmlFor="reset-confirm-input" className="mb-1 block text-xs font-semibold">
              Type <span className="font-mono font-bold text-red-600 dark:text-red-400">RESET</span> to confirm
            </label>
            <input
              id="reset-confirm-input"
              type="text"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="RESET"
              autoComplete="off"
              className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base font-mono uppercase sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}

