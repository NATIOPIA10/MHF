import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {ArchiveRestore, Pencil, Plus, Trash2} from 'lucide-react';
import {useAppContext} from '../../context/AppContext';
import type {FaqActionType, FaqCategoryId} from '../../data/finishingData';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdminFaq, PublishStatus} from '../types';
import {
  BilingualField,
  ConfirmDelete,
  DataTable,
  type DataTableColumn,
  Drawer,
  mapStatusVariant,
  PageHeader,
  StatusBadge,
} from '../ui';

type FaqFormState = {
  category: FaqCategoryId;
  question: {en: string; am: string};
  answer: {en: string; am: string};
  highlight: {en: string; am: string};
  actionType: FaqActionType;
  sortOrder: number;
  status: PublishStatus;
};

const EMPTY_FORM: FaqFormState = {
  category: 'timelines',
  question: {en: '', am: ''},
  answer: {en: '', am: ''},
  highlight: {en: '', am: ''},
  actionType: 'none',
  sortOrder: 1,
  status: 'published',
};

const CATEGORY_LABELS: Record<FaqCategoryId, string> = {
  timelines: 'Project Timelines',
  materials: 'Material Sourcing',
  payment: 'Payment Terms',
};

const ACTION_LABELS: Record<FaqActionType, string> = {
  none: 'No action link',
  contact: 'Link to Request Estimate (#contact)',
  materials: 'Link to Materials Directory (/materials)',
};

export default function AdminFaqsPage() {
  const {refreshPublicData} = useAppContext();
  const {user} = useAdminAuth();
  const {showToast} = useToast();
  const [faqs, setFaqs] = useState<AdminFaq[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleted, setShowDeleted] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'all' | FaqCategoryId>('all');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FaqFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminFaq | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setFaqs(await adminApi.faqs.list(user, showDeleted));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load FAQ items.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showDeleted, showToast, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredFaqs =
    categoryFilter === 'all' ? faqs : faqs.filter((item) => item.category === categoryFilter);

  const handleOpenCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      sortOrder: faqs.filter((f) => !f.deletedAt).length + 1,
    });
    setDrawerOpen(true);
  };

  const handleOpenEdit = (row: AdminFaq) => {
    setEditingId(row.id);
    setForm({
      category: row.category,
      question: {...row.question},
      answer: {...row.answer},
      highlight: {...row.highlight},
      actionType: row.actionType,
      sortOrder: row.sortOrder,
      status: row.status,
    });
    setDrawerOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.question.en.trim() || !form.answer.en.trim()) {
      showToast('English question and answer are required.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        category: form.category,
        question: {
          en: form.question.en.trim(),
          am: form.question.am.trim() || form.question.en.trim(),
        },
        answer: {
          en: form.answer.en.trim(),
          am: form.answer.am.trim() || form.answer.en.trim(),
        },
        highlight: {
          en: form.highlight.en.trim(),
          am: form.highlight.am.trim() || form.highlight.en.trim(),
        },
        actionType: form.actionType,
        sortOrder: Number.isFinite(form.sortOrder) ? form.sortOrder : 1,
        status: form.status,
      };

      if (editingId) {
        await adminApi.faqs.update(user, editingId, payload);
        showToast('FAQ updated.');
      } else {
        await adminApi.faqs.create(user, payload);
        showToast('FAQ added.');
      }
      setDrawerOpen(false);
      await load();
      await refreshPublicData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save FAQ.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    try {
      await adminApi.faqs.remove(user, deleteTarget.id);
      setDeleteTarget(null);
      showToast('FAQ archived.');
      await load();
      await refreshPublicData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to archive FAQ.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (row: AdminFaq) => {
    if (!user) return;
    try {
      await adminApi.faqs.restore(user, row.id);
      showToast('FAQ restored.');
      await load();
      await refreshPublicData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to restore FAQ.', 'error');
    }
  };

  const columns: DataTableColumn<AdminFaq>[] = [
    {
      key: 'sortOrder',
      header: '#',
      sortValue: (r) => r.sortOrder,
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-stone-500 tabular-nums">
          {String(r.sortOrder).padStart(2, '0')}
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Topic',
      sortValue: (r) => r.category,
      render: (r) => (
        <StatusBadge
          label={CATEGORY_LABELS[r.category]}
          variant={r.category === 'materials' ? 'gold' : 'blue'}
        />
      ),
    },
    {
      key: 'question',
      header: 'Question & Answer',
      sortValue: (r) => r.question.en,
      render: (r) => (
        <div className="max-w-lg">
          <p className="font-semibold text-stone-900 dark:text-stone-100">{r.question.en}</p>
          <p className="mt-0.5 line-clamp-2 text-xs text-stone-500 dark:text-stone-400">
            {r.answer.en}
          </p>
          {r.question.am && (
            <p className="mt-0.5 truncate text-xs text-stone-500 dark:text-stone-400">
              {r.question.am}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => (r.deletedAt ? 'deleted' : r.status),
      render: (r) =>
        r.deletedAt ? (
          <StatusBadge label="Archived" variant="red" />
        ) : (
          <StatusBadge label={r.status} variant={mapStatusVariant(r.status)} />
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (r) => (
        <div className="flex justify-end gap-1.5">
          {!r.deletedAt ? (
            <>
              <button
                type="button"
                onClick={() => handleOpenEdit(r)}
                aria-label={`Edit ${r.question.en}`}
                className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(r)}
                aria-label={`Archive ${r.question.en}`}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void handleRestore(r)}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-700 transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-700 dark:text-stone-200 dark:hover:border-[#FACC15] dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
            >
              <ArchiveRestore className="h-3.5 w-3.5" />
              <span>Restore</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Frequently Asked Questions"
        subtitle="Manage bilingual customer FAQs covering project timelines, material sourcing, and payment terms shown on the home page."
        actions={
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300"
          >
            <Plus className="h-4 w-4" />
            <span>Add FAQ</span>
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'timelines', 'materials', 'payment'] as const).map((cat, idx) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                categoryFilter === cat
                  ? idx % 2 === 1
                    ? 'border-[#CA8A04] bg-[#FEF3C7] text-[#A16207] dark:border-[#38BDF8] dark:bg-[#38BDF8] dark:text-[#0B0B0A]'
                    : 'border-[#0284C7] bg-[#0284C7] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                  : idx % 2 === 1
                    ? 'border-[#CA8A04]/35 bg-white text-stone-700 hover:border-[#CA8A04] hover:bg-[#FEF3C7]/75 hover:text-[#A16207] dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-[#38BDF8] dark:hover:text-[#7DD3FC]'
                    : 'border-stone-200 bg-white text-stone-700 hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-[#FACC15] dark:hover:bg-stone-800 dark:hover:text-[#FACC15]'
              }`}
            >
              {cat === 'all' ? 'All Topics' : CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-600 dark:text-stone-400">
          <input
            type="checkbox"
            checked={showDeleted}
            onChange={(e) => setShowDeleted(e.target.checked)}
            className="h-4 w-4 rounded border-stone-300 accent-[#0284C7] dark:accent-[#FACC15]"
          />
          <span>Show archived FAQs</span>
        </label>
      </div>

      <DataTable
        data={filteredFaqs}
        columns={columns}
        loading={loading}
        searchFilter={(row, q) =>
          row.question.en.toLowerCase().includes(q) ||
          row.question.am.toLowerCase().includes(q) ||
          row.answer.en.toLowerCase().includes(q)
        }
        searchPlaceholder="Search FAQ questions or answers..."
        emptyTitle="No FAQ items found"
        emptyDescription="Add a customer question or switch topic filters."
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit FAQ Item' : 'Add FAQ Item'}
        subtitle="Displayed in the public FAQ accordion immediately before the Contact section."
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="faq-category" className="mb-1 block text-xs font-semibold">
                Topic Category
              </label>
              <select
                id="faq-category"
                value={form.category}
                onChange={(e) => setForm({...form, category: e.target.value as FaqCategoryId})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="timelines">Project Timelines</option>
                <option value="materials">Material Sourcing</option>
                <option value="payment">Payment Terms</option>
              </select>
            </div>

            <div>
              <label htmlFor="faq-action" className="mb-1 block text-xs font-semibold">
                Optional Action Link
              </label>
              <select
                id="faq-action"
                value={form.actionType}
                onChange={(e) => setForm({...form, actionType: e.target.value as FaqActionType})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                {Object.entries(ACTION_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <BilingualField
            label="Question"
            value={form.question}
            onChange={(question) => setForm({...form, question})}
            requiredEn
            placeholderEn="e.g. How long does an apartment or villa finishing project take?"
            placeholderAm="ለምሳሌ፡ የአፓርትመንት ወይም የቪላ ፊኒሺንግ ምን ያህል ጊዜ ይወስዳል?"
          />

          <BilingualField
            label="Detailed Answer"
            value={form.answer}
            onChange={(answer) => setForm({...form, answer})}
            requiredEn
            multiline
            rows={4}
            placeholderEn="Write a clear, helpful explanation..."
            placeholderAm="ግልጽ እና አጋዥ መልስ ይጻፉ..."
          />

          <BilingualField
            label="Key Summary Highlights (separated with · )"
            value={form.highlight}
            onChange={(highlight) => setForm({...form, highlight})}
            placeholderEn="Written trade schedule · Dedicated supervision"
            placeholderAm="በጽሑፍ የጸደቀ መርሐግብር · የቅርብ ክትትል"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="faq-sort" className="mb-1 block text-xs font-semibold">
                Display Order
              </label>
              <input
                id="faq-sort"
                type="number"
                min={1}
                value={form.sortOrder}
                onChange={(e) => setForm({...form, sortOrder: Number(e.target.value) || 1})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              />
            </div>

            <div>
              <label htmlFor="faq-status" className="mb-1 block text-xs font-semibold">
                Publish Status
              </label>
              <select
                id="faq-status"
                value={form.status}
                onChange={(e) => setForm({...form, status: e.target.value as PublishStatus})}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
              >
                <option value="published">Published (Visible on site)</option>
                <option value="draft">Draft (Hidden)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-stone-200 pt-4 dark:border-stone-800">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-700 dark:text-stone-300 dark:hover:border-[#FACC15] dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] disabled:opacity-50 dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create FAQ'}
            </button>
          </div>
        </form>
      </Drawer>

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        itemLabel={deleteTarget?.question.en ?? 'FAQ item'}
        warningText="Archived FAQs are hidden from the public FAQ section."
        loading={deleting}
      />
    </div>
  );
}
