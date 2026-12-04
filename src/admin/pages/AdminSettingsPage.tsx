import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {Mail, RotateCcw, Save, Send} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {NotificationLogEntry, SiteSettings} from '../types';
import {
  BilingualField,
  ConfirmDialog,
  ImageUploader,
  isSafeHttpUrl,
  isValidEmail,
  isValidEthiopianPhone,
  PageHeader,
  StatusBadge,
} from '../ui';

export default function AdminSettingsPage() {
  const {refreshPublicData} = useAppContext();
  const {user, isPhpBackend, refreshBadges} = useAdminAuth();
  const {showToast} = useToast();

  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [notifLog, setNotifLog] = useState<NotificationLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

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
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !settings) return;
    if (!isValidEthiopianPhone(settings.phone)) {
      showToast('Enter a valid office phone number.', 'error');
      return;
    }
    if (!isValidEmail(settings.email) || !isValidEmail(settings.notifications.alertRecipientEmail)) {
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
      const updated = await adminApi.settings.update(user, settings);
      setSettings(updated);
      await refreshPublicData();
      showToast('Site settings saved to database.');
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
          ? 'Test alert logged in MySQL Notification Log.'
          : 'Simulated test email added to Notification Log.',
      );
    } finally {
      setSendingTest(false);
    }
  };

  const handleResetDemo = async () => {
    if (!user) return;
    setResetting(true);
    try {
      await adminApi.resetDemoData(user);
      setResetConfirmOpen(false);
      await load();
      await refreshBadges();
      showToast('All demo browser data reset to initial seed.');
    } finally {
      setResetting(false);
    }
  };

  if (loading || !settings) {
    return <p className="text-sm text-stone-500">Loading site settings...</p>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Site Settings & Notifications"
        subtitle={
          isPhpBackend
            ? 'Owner-only configuration stored in MySQL for company contact details, bilingual hero, social links, team profile, and alerts.'
            : 'Owner-only configuration for company contact details, bilingual hero, team profile, simulated email alerts, and demo reset.'
        }
        actions={
          !isPhpBackend ? (
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-stone-900 dark:text-red-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Demo Data</span>
            </button>
          ) : undefined
        }
      />

      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        {/* Contact & Hero */}
        <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-950">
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
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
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
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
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
          <div className="max-w-xs">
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
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {settings.companyProfile.team.map((member, idx) => (
              <div
                key={member.id}
                className="rounded-lg border border-stone-200 p-3 dark:border-stone-800"
              >
                <p className="text-xs font-bold">{member.name.en}</p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  {member.role.en} · {member.role.am}
                </p>
                <input
                  type="text"
                  aria-label={`Team member ${idx + 1} English role`}
                  value={member.role.en}
                  onChange={(e) => {
                    const team = [...settings.companyProfile.team];
                    team[idx] = {...member, role: {...member.role, en: e.target.value}};
                    setSettings({
                      ...settings,
                      companyProfile: {...settings.companyProfile, team},
                    });
                  }}
                  className="mt-2 w-full rounded border border-stone-300 bg-white px-2.5 py-1 text-xs dark:border-stone-700 dark:bg-stone-900"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Social Platform Links */}
        <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-950">
          <h2 className="font-display text-base font-bold">Public Social Links</h2>
          <div className="space-y-2.5">
            {settings.socialLinks.map((soc, idx) => (
              <div key={soc.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label className="inline-flex w-32 items-center gap-2 text-xs font-semibold capitalize">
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
                  className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-900"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Email Notification Settings */}
        <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-950">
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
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
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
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
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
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
                    <span className="text-[11px] text-stone-400 tabular-nums">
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
            className="inline-flex items-center gap-2 rounded-lg bg-[#CA8A04] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#A16207] dark:bg-[#FACC15] dark:text-stone-950"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleResetDemo}
        title="Reset All Demo Data"
        message="This restores all projects, inquiries, materials, prices, properties, ads, social posts, and settings back to the initial prototype seed. Any local browser edits will be lost."
        confirmLabel="Reset Demo Data"
        destructive
        loading={resetting}
      />
    </div>
  );
}
