import {useState, type FormEvent} from 'react';
import {ArchiveRestore, Mail, Phone, Send, Trash2} from 'lucide-react';
import {formatPrice} from '../../utils/formatters';
import type {Inquiry, InquiryStatus} from '../types';
import {ConfirmDelete, Drawer, mapStatusVariant, StatusBadge} from '../ui';

const STATUS_FLOW: InquiryStatus[] = ['new', 'contacted', 'quoted', 'won', 'closed'];

interface InquiryDetailDrawerProps {
  inquiry: Inquiry | null;
  onClose: () => void;
  canPermanentDelete: boolean;
  onStatusChange: (id: string, status: InquiryStatus) => Promise<void>;
  onToggleRead: (id: string, read: boolean) => Promise<void>;
  onAddNote: (id: string, text: string) => Promise<void>;
  onArchive: (id: string) => Promise<void>;
  onRestore: (id: string) => Promise<void>;
  onHardDelete: (id: string) => Promise<void>;
}

export function InquiryDetailDrawer({
  inquiry,
  onClose,
  canPermanentDelete,
  onStatusChange,
  onToggleRead,
  onAddNote,
  onArchive,
  onRestore,
  onHardDelete,
}: InquiryDetailDrawerProps) {
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [confirmMode, setConfirmMode] = useState<'archive' | 'permanent' | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  if (!inquiry) return null;

  const handleNoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSavingNote(true);
    try {
      await onAddNote(inquiry.id, noteText.trim());
      setNoteText('');
    } finally {
      setSavingNote(false);
    }
  };

  const handleConfirmDelete = async () => {
    setConfirmBusy(true);
    try {
      if (confirmMode === 'permanent') {
        await onHardDelete(inquiry.id);
      } else {
        await onArchive(inquiry.id);
      }
      setConfirmMode(null);
      onClose();
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <>
      <Drawer
        open={Boolean(inquiry)}
        onClose={onClose}
        title={inquiry.customerName}
        subtitle={`Inquiry #${inquiry.id} · ${new Date(inquiry.createdAt).toLocaleString()}`}
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {inquiry.deletedAt ? (
                <button
                  type="button"
                  onClick={() => void onRestore(inquiry.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-400 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 sm:min-h-[34px] dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                >
                  <ArchiveRestore className="h-3.5 w-3.5" />
                  <span>Restore</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmMode('archive')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] sm:min-h-[34px] dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Archive</span>
                </button>
              )}

              {canPermanentDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmMode('permanent')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 sm:min-h-[34px] dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Permanently</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg bg-[#141413] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0284C7] sm:min-h-[34px] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              Done
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          {/* Status + Read controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-900/60">
            <div className="flex items-center gap-2">
              <StatusBadge label={inquiry.type.replace('_', ' ')} variant="neutral" />
              <StatusBadge label={inquiry.status} variant={mapStatusVariant(inquiry.status)} />
              {!inquiry.read && <StatusBadge label="Unread" variant="gold" />}
            </div>

            <button
              type="button"
              onClick={() => void onToggleRead(inquiry.id, !inquiry.read)}
              className="min-h-[38px] rounded-lg border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] sm:min-h-[30px] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Mark as {inquiry.read ? 'unread' : 'read'}
            </button>
          </div>

          {/* Pipeline Status Flow */}
          <div>
            <p className="mb-2 text-xs font-semibold text-stone-700 dark:text-stone-300">
              Pipeline Stage
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STATUS_FLOW.map((stage) => (
                <button
                  key={stage}
                  type="button"
                  onClick={() => void onStatusChange(inquiry.id, stage)}
                  className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition sm:min-h-[32px] ${
                    inquiry.status === stage
                      ? 'border-[#CA8A04] bg-[#CA8A04] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-stone-950'
                      : 'border-stone-300 bg-white text-stone-700 hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800'
                  }`}
                >
                  {stage}
                </button>
              ))}
            </div>
          </div>

          {/* Contact details */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-stone-200 p-4 sm:grid-cols-2 dark:border-stone-800">
            <div>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Phone</p>
              <a
                href={`tel:${inquiry.phone}`}
                className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#CA8A04] transition-colors hover:text-[#0284C7] hover:underline dark:text-[#FACC15] dark:hover:text-[#FACC15]"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>{inquiry.phone}</span>
              </a>
            </div>
            <div>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Email</p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-stone-800 dark:text-stone-200">
                <Mail className="h-3.5 w-3.5 text-stone-400" />
                <span>{inquiry.email || 'Not provided'}</span>
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                Site Location
              </p>
              <p className="mt-0.5 text-sm font-medium text-stone-900 dark:text-stone-100">
                {inquiry.siteLocation || 'Not specified'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                Property Type &amp; Footprint
              </p>
              <p className="mt-0.5 text-sm font-medium text-stone-900 dark:text-stone-100">
                {inquiry.propertyType || '—'}
                {inquiry.propertyCategory ? ` · ${inquiry.propertyCategory}` : ''}
                {inquiry.areaSqm ? ` (${inquiry.areaSqm} m²)` : ''}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                Desired Style
              </p>
              <p className="mt-0.5 text-sm font-medium text-stone-900 dark:text-stone-100">
                {inquiry.desiredStyle || '—'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                Scope of Work Required
              </p>
              <p className="mt-0.5 text-sm text-stone-800 dark:text-stone-200">
                {inquiry.trades.length > 0 ? inquiry.trades.join(', ') : '—'}
              </p>
            </div>
          </div>

          {/* Attached Material / Property Context */}
          {(inquiry.materialName || inquiry.propertyTitle) && (
            <div className="rounded-xl border border-amber-300/60 bg-amber-50/70 p-4 text-xs dark:border-amber-800/50 dark:bg-amber-950/30">
              <p className="font-bold text-amber-950 dark:text-amber-200">
                Attached Reference
              </p>
              {inquiry.materialName && (
                <div className="mt-1.5 space-y-1 text-stone-800 dark:text-stone-200">
                  <p>
                    <span className="font-semibold">Material:</span> {inquiry.materialName}
                  </p>
                  {inquiry.supplierName && (
                    <p>
                      <span className="font-semibold">Supplier:</span> {inquiry.supplierName}
                    </p>
                  )}
                  {typeof inquiry.quotedPriceETB === 'number' && (
                    <p>
                      <span className="font-semibold">Quoted Snapshot:</span>{' '}
                      {formatPrice(inquiry.quotedPriceETB, 'en')}
                    </p>
                  )}
                </div>
              )}
              {inquiry.propertyTitle && (
                <p className="mt-1.5 text-stone-800 dark:text-stone-200">
                  <span className="font-semibold">Property:</span> {inquiry.propertyTitle}
                </p>
              )}
            </div>
          )}

          {/* Customer Message */}
          <div>
            <p className="mb-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
              Customer Message
            </p>
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-sm leading-relaxed text-stone-800 dark:border-stone-800 dark:bg-stone-900/50 dark:text-stone-200">
              {inquiry.message}
            </div>
          </div>

          {/* Internal Notes */}
          <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
            <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Internal Team Notes ({inquiry.notes.length})
            </p>
            {inquiry.notes.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                No internal notes yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {inquiry.notes.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-lg border border-stone-200 bg-white p-3 text-xs dark:border-stone-800 dark:bg-stone-900"
                  >
                    <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                      <span className="font-semibold text-stone-800 dark:text-stone-200">
                        {note.authorName}
                      </span>
                      <span>{new Date(note.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 text-stone-700 dark:text-stone-300">{note.text}</p>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={(e) => void handleNoteSubmit(e)} className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="inquiry-internal-note" className="sr-only">
                Add internal note
              </label>
              <input
                id="inquiry-internal-note"
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Write a follow-up note..."
                className="min-h-[44px] flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 focus:border-[#CA8A04] focus:outline-none sm:min-h-[38px] sm:text-xs dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              />
              <button
                type="submit"
                disabled={savingNote || !noteText.trim()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#CA8A04] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] disabled:opacity-45 sm:min-h-[38px] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Add note</span>
              </button>
            </form>
          </div>
        </div>
      </Drawer>

      <ConfirmDelete
        open={confirmMode !== null}
        onClose={() => setConfirmMode(null)}
        onConfirm={handleConfirmDelete}
        itemLabel={inquiry.customerName}
        permanent={confirmMode === 'permanent'}
        loading={confirmBusy}
      />
    </>
  );
}
