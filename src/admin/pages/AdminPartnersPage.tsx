import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {ArchiveRestore, Pencil, Plus, Trash2} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdminPartner, PublishStatus} from '../types';
import {
  BilingualField,
  ConfirmDelete,
  DataTable,
  type DataTableColumn,
  Drawer,
  ImageUploader,
  isSafeHttpUrl,
  isValidEmail,
  isValidEthiopianPhone,
  mapStatusVariant,
  PageHeader,
  StatusBadge,
} from '../ui';

type PartnerFormState = {
  name: {en: string; am: string};
  description: {en: string; am: string};
  specialty: string;
  linkType: 'partner' | 'subcontractor' | 'consultant';
  phone: string;
  email: string;
  website: string;
  address: {en: string; am: string};
  since: number;
  featured: boolean;
  logo: string;
  status: PublishStatus;
};

const EMPTY_FORM: PartnerFormState = {
  name: {en: '', am: ''},
  description: {en: '', am: ''},
  specialty: '',
  linkType: 'partner',
  phone: '',
  email: '',
  website: '',
  address: {en: '', am: ''},
  since: 0,
  featured: true,
  logo: '',
  status: 'published',
};

export default function AdminPartnersPage() {
  const {refreshPublicData} = useAppContext();
  const {user} = useAdminAuth();
  const {showToast} = useToast();
  const [partners, setPartners] = useState<AdminPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleted, setShowDeleted] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PartnerFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminPartner | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setPartners(await adminApi.partners.list(user, showDeleted));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load partners.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showDeleted, showToast, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDrawerOpen(true);
  };

  const openEdit = (row: AdminPartner) => {
    setEditingId(row.id);
    setForm({
      name: {...row.name},
      description: {...row.description},
      specialty: row.specialty,
      linkType: row.linkType,
      phone: row.phone,
      email: row.email,
      website: row.website ?? '',
      address: {...row.address},
      since: row.since >= 1901 ? row.since : 0,
      featured: row.featured,
      logo: row.logo ?? '',
      status: row.status,
    });
    setDrawerOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.name.en.trim() || !form.specialty.trim()) {
      showToast('Partner English name and specialty are required.', 'error');
      return;
    }
    if (form.phone.trim() && !isValidEthiopianPhone(form.phone)) {
      showToast('Enter a valid Ethiopian phone number.', 'error');
      return;
    }
    if (form.email.trim() && !isValidEmail(form.email)) {
      showToast('Enter a valid email address.', 'error');
      return;
    }
    if (form.website.trim() && !isSafeHttpUrl(form.website)) {
      showToast('Website URL must start with http:// or https://.', 'error');
      return;
    }
    if (form.since !== 0 && (form.since < 1901 || form.since > 2155)) {
      showToast('Partner Since Year must be between 1901 and 2155 (or leave blank).', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await adminApi.partners.update(user, editingId, {
          ...form,
          website: form.website.trim() || null,
          logo: form.logo || null,
        });
        showToast('Partner updated.');
      } else {
        await adminApi.partners.create(user, {
          ...form,
          website: form.website.trim() || undefined,
          logo: form.logo || undefined,
        });
        showToast('Partner added.');
      }
      setDrawerOpen(false);
      await load();
      await refreshPublicData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save partner.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<AdminPartner>[] = [
    {
      key: 'name',
      header: 'Partner',
      sortValue: (r) => r.name.en,
      render: (r) => (
        <div className="flex items-center gap-3">
          {r.logo ? (
            <img src={r.logo} alt={r.name.en} className="h-9 w-9 rounded-full object-cover" />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#CA8A04]/35 bg-gradient-to-br from-[#E0F2FE] to-[#FEF3C7]/80 text-xs font-bold text-[#0369A1] dark:border-[#38BDF8]/35 dark:from-[#FACC15]/20 dark:to-[#38BDF8]/15 dark:text-[#FACC15]">
              {r.name.en.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <p className="font-semibold">{r.name.en}</p>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {r.specialty}
              {r.since >= 1901 ? ` · Since ${r.since}` : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'linkType',
      header: 'Role',
      sortValue: (r) => r.linkType,
      render: (r) => <StatusBadge label={r.linkType} variant="gold" />,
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
                  await adminApi.partners.restore(user, r.id);
                  await load();
                  await refreshPublicData();
                  showToast('Partner restored.');
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Restore failed.', 'error');
                }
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
        title="Partner Companies & Consultants"
        subtitle="Manage architectural studios, engineering consultants, and finishing subcontractors."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0369A1] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
          >
            <Plus className="h-4 w-4" />
            <span>Add Partner</span>
          </button>
        }
      />

      <DataTable
        data={partners}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search partner name, specialty..."
        searchFilter={(r, q) =>
          [r.name.en, r.name.am, r.specialty, r.phone].join(' ').toLowerCase().includes(q)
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
        title={editingId ? 'Edit Partner' : 'New Partner'}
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
              form="partner-form"
              disabled={saving}
              className="rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0369A1] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {saving ? 'Saving...' : 'Save Partner'}
            </button>
          </>
        }
      >
        <form id="partner-form" onSubmit={(e) => void handleSave(e)} noValidate className="space-y-4">
          <BilingualField
            label="Partner Name"
            value={form.name}
            onChange={(name) => setForm({...form, name})}
            requiredEn
          />
          <BilingualField
            label="Overview / Description"
            value={form.description}
            onChange={(description) => setForm({...form, description})}
            multiline
            rows={2}
          />
          <BilingualField
            label="Office Address"
            value={form.address}
            onChange={(address) => setForm({...form, address})}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ptr-spec" className="mb-1 block text-xs font-semibold">
                Specialty <span className="text-red-500">*</span>
              </label>
              <input
                id="ptr-spec"
                type="text"
                value={form.specialty}
                onChange={(e) => setForm({...form, specialty: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="ptr-type" className="mb-1 block text-xs font-semibold">
                Relationship Type
              </label>
              <select
                id="ptr-type"
                value={form.linkType}
                onChange={(e) =>
                  setForm({...form, linkType: e.target.value as PartnerFormState['linkType']})
                }
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="partner">Partner</option>
                <option value="subcontractor">Subcontractor</option>
                <option value="consultant">Consultant</option>
              </select>
            </div>
            <div>
              <label htmlFor="ptr-phone" className="mb-1 block text-xs font-semibold">
                Phone (optional)
              </label>
              <input
                id="ptr-phone"
                type="tel"
                placeholder="+251 9..."
                value={form.phone}
                onChange={(e) => setForm({...form, phone: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="ptr-email" className="mb-1 block text-xs font-semibold">
                Email (optional)
              </label>
              <input
                id="ptr-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({...form, email: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="ptr-web" className="mb-1 block text-xs font-semibold">
                Website URL (optional)
              </label>
              <input
                id="ptr-web"
                type="url"
                placeholder="https://example.com"
                value={form.website}
                onChange={(e) => setForm({...form, website: e.target.value})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="ptr-since" className="mb-1 block text-xs font-semibold">
                Partner Since Year (optional)
              </label>
              <input
                id="ptr-since"
                type="number"
                placeholder="e.g. 2020"
                value={form.since > 0 ? form.since : ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    since: e.target.value ? Number.parseInt(e.target.value, 10) || 0 : 0,
                  })
                }
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="ptr-status" className="mb-1 block text-xs font-semibold">
                Status
              </label>
              <select
                id="ptr-status"
                value={form.status}
                onChange={(e) => setForm({...form, status: e.target.value as PublishStatus})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <label className="flex items-center gap-2 self-end rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium dark:border-stone-700">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm({...form, featured: e.target.checked})}
                className="h-4 w-4 accent-[#0284C7] dark:accent-[#FACC15]"
              />
              <span>Featured in Linked Companies</span>
            </label>
          </div>

          <ImageUploader
            label="Partner Logo"
            images={form.logo ? [form.logo] : []}
            maxImages={1}
            onChange={(imgs) => setForm({...form, logo: imgs[0] ?? ''})}
          />
        </form>
      </Drawer>

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!user || !deleteTarget) return;
          setDeleting(true);
          try {
            await adminApi.partners.remove(user, deleteTarget.id);
            setDeleteTarget(null);
            await load();
            await refreshPublicData();
            showToast('Partner archived.');
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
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
