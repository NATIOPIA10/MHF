import {useCallback, useEffect, useMemo, useState, type FormEvent} from 'react';
import {Plus} from 'lucide-react';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {Inquiry, InquiryStatus, InquiryType} from '../types';
import {
  DataTable,
  type DataTableColumn,
  isValidEthiopianPhone,
  mapStatusVariant,
  Modal,
  PageHeader,
  StatusBadge,
} from '../ui';
import {InquiryDetailDrawer} from './InquiryDetailDrawer';

export default function AdminInquiriesPage() {
  const {user, can, refreshBadges} = useAdminAuth();
  const {showToast} = useToast();

  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [selectedInquiryId, setSelectedInquiryId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newType, setNewType] = useState<InquiryType>('quote');
  const [newSiteLocation, setNewSiteLocation] = useState('');
  const [newPropertyType, setNewPropertyType] = useState('Villa');
  const [newPropertyCategory, setNewPropertyCategory] = useState('Residential');
  const [newAreaSqm, setNewAreaSqm] = useState('');
  const [newDesiredStyle, setNewDesiredStyle] = useState('Medium / Standard');
  const [newMessage, setNewMessage] = useState('');
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await adminApi.inquiries.list(user, showArchived);
      setInquiries(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load inquiries', 'error');
    } finally {
      setLoading(false);
    }
  }, [showArchived, showToast, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return inquiries.filter((inq) => {
      if (typeFilter !== 'all' && inq.type !== typeFilter) return false;
      if (statusFilter !== 'all' && inq.status !== statusFilter) return false;
      if (dateFrom && inq.createdAt.slice(0, 10) < dateFrom) return false;
      return true;
    });
  }, [dateFrom, inquiries, statusFilter, typeFilter]);

  const selectedInquiry = useMemo(
    () => inquiries.find((i) => i.id === selectedInquiryId) ?? null,
    [inquiries, selectedInquiryId],
  );

  const syncItem = (updated: Inquiry) => {
    setInquiries((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
  };

  const handleOpenRow = async (row: Inquiry) => {
    setSelectedInquiryId(row.id);
    if (!row.read && user) {
      const updated = await adminApi.inquiries.markRead(user, row.id, true);
      syncItem(updated);
      await refreshBadges();
    }
  };

  const handleCreateTestInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!newCustomer.trim() || !isValidEthiopianPhone(newPhone) || !newMessage.trim()) {
      showToast('Provide valid customer name, phone number, and message.', 'error');
      return;
    }
    setCreating(true);
    try {
      const created = await adminApi.inquiries.create(user, {
        type: newType,
        status: 'new',
        read: false,
        customerName: newCustomer.trim(),
        phone: newPhone.trim(),
        email: '',
        siteLocation: newSiteLocation.trim() || undefined,
        trades: [],
        propertyType: newPropertyType,
        propertyCategory: newPropertyCategory,
        areaSqm: newAreaSqm.trim() || undefined,
        desiredStyle: newDesiredStyle,
        message: newMessage.trim(),
      });
      setInquiries((prev) => [created, ...prev]);
      await refreshBadges();
      setCreateOpen(false);
      setNewCustomer('');
      setNewPhone('');
      setNewSiteLocation('');
      setNewPropertyType('Villa');
      setNewPropertyCategory('Residential');
      setNewAreaSqm('');
      setNewDesiredStyle('Medium / Standard');
      setNewMessage('');
      showToast('Inquiry added & simulated email notification logged.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create inquiry', 'error');
    } finally {
      setCreating(false);
    }
  };

  const columns: DataTableColumn<Inquiry>[] = [
    {
      key: 'customerName',
      header: 'Customer',
      sortValue: (r) => r.customerName,
      render: (r) => (
        <div className="flex items-center gap-2">
          {!r.read && (
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#CA8A04] dark:bg-[#FACC15]" />
          )}
          <div>
            <p className={!r.read ? 'font-bold text-stone-950 dark:text-white' : 'font-medium'}>
              {r.customerName}
            </p>
            <p className="text-xs text-stone-500 tabular-nums dark:text-stone-400">{r.phone}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      sortValue: (r) => r.type,
      render: (r) => <StatusBadge label={r.type.replace('_', ' ')} variant="neutral" />,
    },
    {
      key: 'summary',
      header: 'Project / Summary',
      render: (r) => {
        const metaParts = [
          r.siteLocation,
          r.propertyType ? `${r.propertyType}${r.propertyCategory ? ` (${r.propertyCategory})` : ''}` : '',
          r.areaSqm ? `${r.areaSqm} m²` : '',
          r.desiredStyle,
        ].filter(Boolean);
        return (
          <div className="max-w-xs">
            {metaParts.length > 0 && (
              <p className="truncate text-[11px] font-semibold text-stone-900 dark:text-stone-100">
                {metaParts.join(' · ')}
              </p>
            )}
            <p className="truncate text-xs text-stone-600 dark:text-stone-300">{r.message}</p>
            {(r.materialName || r.propertyTitle) && (
              <p className="mt-0.5 truncate text-xs font-medium text-[#CA8A04] dark:text-[#FACC15]">
                {r.materialName ?? r.propertyTitle}
              </p>
            )}
          </div>
        );
      },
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
      key: 'createdAt',
      header: 'Received',
      sortValue: (r) => r.createdAt,
      render: (r) => (
        <span className="text-xs text-stone-500 tabular-nums dark:text-stone-400">
          {r.createdAt.slice(0, 10)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customer Inquiries"
        subtitle="Manage quote requests, supplier price inquiries, and property viewings."
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#CA8A04] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] sm:min-h-[36px] sm:w-auto dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
          >
            <Plus className="h-4 w-4" />
            <span>Log Inquiry</span>
          </button>
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search customer, phone, location, style..."
        searchFilter={(r, q) =>
          [
            r.customerName,
            r.phone,
            r.siteLocation ?? '',
            r.propertyType,
            r.propertyCategory ?? '',
            r.desiredStyle ?? '',
            r.message,
            r.materialName ?? '',
            r.propertyTitle ?? '',
          ]
            .join(' ')
            .toLowerCase()
            .includes(q)
        }
        rowClassName={(r) => (!r.read ? 'bg-amber-50/40 dark:bg-yellow-500/[0.04]' : '')}
        onRowClick={(row) => void handleOpenRow(row)}
        toolbarExtra={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <select
              aria-label="Filter by inquiry type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="min-h-[42px] rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-base sm:min-h-[36px] sm:text-xs dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="all">All types</option>
              <option value="quote">Quote</option>
              <option value="material_price">Material price</option>
              <option value="property">Property</option>
              <option value="general">General</option>
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[42px] rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-base sm:min-h-[36px] sm:text-xs dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="all">All statuses</option>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="quoted">Quoted</option>
              <option value="won">Won</option>
              <option value="closed">Closed</option>
            </select>

            <input
              type="date"
              aria-label="Filter from date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="min-h-[42px] rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-base sm:min-h-[36px] sm:text-xs dark:border-stone-700 dark:bg-stone-900"
            />

            <label className="inline-flex min-h-[42px] items-center gap-2 px-1 text-xs font-medium text-stone-700 sm:min-h-[36px] dark:text-stone-300">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="h-4 w-4 accent-[#CA8A04]"
              />
              <span>Show archived</span>
            </label>
          </div>
        }
      />

      <InquiryDetailDrawer
        inquiry={selectedInquiry}
        onClose={() => setSelectedInquiryId(null)}
        canPermanentDelete={can('inquiries:delete_permanent')}
        onStatusChange={async (id, status: InquiryStatus) => {
          if (!user) return;
          const updated = await adminApi.inquiries.updateStatus(user, id, status);
          syncItem(updated);
          await refreshBadges();
          showToast(`Status updated to "${status}".`);
        }}
        onToggleRead={async (id, read) => {
          if (!user) return;
          const updated = await adminApi.inquiries.markRead(user, id, read);
          syncItem(updated);
          await refreshBadges();
        }}
        onAddNote={async (id, text) => {
          if (!user) return;
          const updated = await adminApi.inquiries.addNote(user, id, text);
          syncItem(updated);
          showToast('Internal note saved.');
        }}
        onArchive={async (id) => {
          if (!user) return;
          await adminApi.inquiries.remove(user, id);
          await loadData();
          await refreshBadges();
          showToast('Inquiry moved to archive.');
        }}
        onRestore={async (id) => {
          if (!user) return;
          const updated = await adminApi.inquiries.restore(user, id);
          syncItem(updated);
          await refreshBadges();
          showToast('Inquiry restored.');
        }}
        onHardDelete={async (id) => {
          if (!user) return;
          await adminApi.inquiries.hardDelete(user, id);
          await loadData();
          await refreshBadges();
          showToast('Inquiry permanently deleted.');
        }}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log Phone / Walk-in Inquiry"
        subtitle="Also triggers a simulated email notification in Settings."
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="min-h-[42px] rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] sm:min-h-[36px] dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="create-inquiry-form"
              disabled={creating}
              className="min-h-[42px] rounded-lg bg-[#CA8A04] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] sm:min-h-[36px] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {creating ? 'Saving...' : 'Save Inquiry'}
            </button>
          </>
        }
      >
        <form id="create-inquiry-form" onSubmit={(e) => void handleCreateTestInquiry(e)} className="space-y-3">
          <div>
            <label htmlFor="inq-cust" className="mb-1 block text-xs font-semibold">
              Customer Name
            </label>
            <input
              id="inq-cust"
              type="text"
              required
              value={newCustomer}
              onChange={(e) => setNewCustomer(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="inq-phone" className="mb-1 block text-xs font-semibold">
              Phone Number
            </label>
            <input
              id="inq-phone"
              type="tel"
              required
              placeholder="0911 23 45 67"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="inq-type" className="mb-1 block text-xs font-semibold">
              Inquiry Type
            </label>
            <select
              id="inq-type"
              value={newType}
              onChange={(e) => setNewType(e.target.value as InquiryType)}
              className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="quote">Project Quote</option>
              <option value="material_price">Material Price</option>
              <option value="property">Property</option>
              <option value="general">General</option>
            </select>
          </div>
          <div>
            <label htmlFor="inq-location" className="mb-1 block text-xs font-semibold">
              Site Location
            </label>
            <input
              id="inq-location"
              type="text"
              placeholder="e.g. Addis Ababa — Lebu, Adama, Dire Dawa"
              value={newSiteLocation}
              onChange={(e) => setNewSiteLocation(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="inq-ptype" className="mb-1 block text-xs font-semibold">
                Property Type
              </label>
              <select
                id="inq-ptype"
                value={newPropertyType}
                onChange={(e) => setNewPropertyType(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="Condominium">Condominium</option>
                <option value="Apartment">Apartment</option>
                <option value="Villa">Villa</option>
                <option value="G+1 / G+2">G+1 / G+2</option>
                <option value="G+3+">G+3+</option>
                <option value="Commercial">Commercial</option>
                <option value="Renovation">Renovation</option>
              </select>
            </div>
            <div>
              <label htmlFor="inq-pcat" className="mb-1 block text-xs font-semibold">
                Usage
              </label>
              <select
                id="inq-pcat"
                value={newPropertyCategory}
                onChange={(e) => setNewPropertyCategory(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="Residential">Residential</option>
                <option value="Commercial">Commercial</option>
                <option value="Mixed-Use">Mixed-Use</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="inq-area" className="mb-1 block text-xs font-semibold">
                Footprint Area (m²)
              </label>
              <input
                id="inq-area"
                type="text"
                inputMode="decimal"
                placeholder="e.g. 140"
                value={newAreaSqm}
                onChange={(e) => setNewAreaSqm(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label htmlFor="inq-style" className="mb-1 block text-xs font-semibold">
                Desired Style
              </label>
              <select
                id="inq-style"
                value={newDesiredStyle}
                onChange={(e) => setNewDesiredStyle(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="Medium / Standard">Medium / Standard</option>
                <option value="Classic">Classic</option>
                <option value="Luxury">Luxury</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="inq-msg" className="mb-1 block text-xs font-semibold">
              Scope of Work / Message
            </label>
            <textarea
              id="inq-msg"
              rows={3}
              required
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
