import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {Mail, Plus, RotateCcw, Save, Send} from 'lucide-react';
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
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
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
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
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
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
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
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-stone-700 dark:bg-stone-900"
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
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-stone-700 dark:bg-stone-900"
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
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs dark:border-stone-700 dark:bg-stone-900"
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-stone-800"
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
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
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
