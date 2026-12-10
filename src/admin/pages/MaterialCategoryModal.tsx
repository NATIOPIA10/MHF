import {useState, type FormEvent} from 'react';
import {ArrowDown, ArrowUp, Check, Plus} from 'lucide-react';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdminMaterialCategory} from '../types';
import {Modal} from '../ui';

interface MaterialCategoryModalProps {
  open: boolean;
  onClose: () => void;
  categories: AdminMaterialCategory[];
  onRefresh: () => Promise<void>;
}

export function MaterialCategoryModal({
  open,
  onClose,
  categories,
  onRefresh,
}: MaterialCategoryModalProps) {
  const {user} = useAdminAuth();
  const {showToast} = useToast();

  const [newSlug, setNewSlug] = useState('');
  const [newEn, setNewEn] = useState('');
  const [newAm, setNewAm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editEn, setEditEn] = useState('');
  const [editAm, setEditAm] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !newEn.trim()) return;
    setBusy(true);
    try {
      const slug = (newSlug.trim() || newEn.trim())
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      await adminApi.materialCategories.create(user, {
        slug,
        name: {en: newEn.trim(), am: newAm.trim()},
        icon: 'Boxes',
        sortOrder: categories.length + 1,
      });
      setNewSlug('');
      setNewEn('');
      setNewAm('');
      await onRefresh();
      showToast('Category added.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add category.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRename = async (cat: AdminMaterialCategory) => {
    if (!user || !editEn.trim()) return;
    setBusy(true);
    try {
      await adminApi.materialCategories.update(user, cat.id, {
        name: {en: editEn.trim(), am: editAm.trim()},
      });
      setEditingId(null);
      await onRefresh();
      showToast('Category renamed.');
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (idx: number, delta: -1 | 1) => {
    if (!user) return;
    const target = idx + delta;
    if (target < 0 || target >= categories.length) return;
    const ordered = [...categories];
    const [moved] = ordered.splice(idx, 1);
    ordered.splice(target, 0, moved);
    await adminApi.materialCategories.reorder(
      user,
      ordered.map((c) => c.id),
    );
    await onRefresh();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Material Categories"
      subtitle="Add, rename, or reorder categories displayed on the Materials catalog."
      size="lg"
    >
      <div className="space-y-4">
        <form
          onSubmit={(e) => void handleAdd(e)}
          className="grid grid-cols-1 gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 sm:grid-cols-4 dark:border-stone-800 dark:bg-stone-900"
        >
          <input
            type="text"
            placeholder="Slug (e.g. waterproofing)"
            aria-label="Category slug"
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-950"
          />
          <input
            type="text"
            required
            placeholder="Name (EN)"
            aria-label="Category name English"
            value={newEn}
            onChange={(e) => setNewEn(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-950"
          />
          <input
            type="text"
            placeholder="Name (AM)"
            aria-label="Category name Amharic"
            value={newAm}
            onChange={(e) => setNewAm(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-950"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] disabled:opacity-50 dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
        </form>

        <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 dark:divide-stone-800 dark:border-stone-800">
          {categories.map((cat, idx) => (
            <li key={cat.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
              {editingId === cat.id ? (
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={editEn}
                    onChange={(e) => setEditEn(e.target.value)}
                    aria-label="Edit English category name"
                    className="rounded border border-stone-300 bg-white px-2 py-1 text-xs dark:border-stone-700 dark:bg-stone-900"
                  />
                  <input
                    type="text"
                    value={editAm}
                    onChange={(e) => setEditAm(e.target.value)}
                    aria-label="Edit Amharic category name"
                    className="rounded border border-stone-300 bg-white px-2 py-1 text-xs dark:border-stone-700 dark:bg-stone-900"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveRename(cat)}
                    className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    <Check className="h-3 w-3" /> Save
                  </button>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-semibold text-stone-900 dark:text-white">
                    {cat.sortOrder}. {cat.name.en}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {cat.name.am || '—'} · slug: {cat.slug}
                  </p>
                </div>
              )}

              <div className="flex items-center gap-1">
                {editingId !== cat.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(cat.id);
                      setEditEn(cat.name.en);
                      setEditAm(cat.name.am);
                    }}
                    className="rounded border border-[#CA8A04]/45 bg-[#FEF3C7]/75 px-2.5 py-1 text-xs font-semibold text-[#A16207] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE] hover:text-[#0369A1] dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC] dark:hover:border-[#FACC15] dark:hover:bg-[#FACC15]/15 dark:hover:text-[#FACC15]"
                  >
                    Rename
                  </button>
                )}
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => void handleMove(idx, -1)}
                  aria-label={`Move ${cat.name.en} up`}
                  className="rounded p-1 text-stone-600 transition-colors hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] disabled:opacity-30 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === categories.length - 1}
                  onClick={() => void handleMove(idx, 1)}
                  aria-label={`Move ${cat.name.en} down`}
                  className="rounded p-1 text-stone-600 transition-colors hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] disabled:opacity-30 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
