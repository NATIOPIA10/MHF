import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {Pencil, Plus, Trash2} from 'lucide-react';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import {useToast} from '../context/ToastContext';
import type {AdminRole, PublicAdminUser} from '../types';
import {
  ConfirmDelete,
  DataTable,
  type DataTableColumn,
  isValidEmail,
  mapStatusVariant,
  Modal,
  PageHeader,
  StatusBadge,
} from '../ui';

export default function AdminUsersPage() {
  const {user, backendKind} = useAdminAuth();
  const {showToast} = useToast();

  const [users, setUsers] = useState<PublicAdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PublicAdminUser | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('editor');
  const [active, setActive] = useState(true);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PublicAdminUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setUsers(await adminApi.users.list(user));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setEmail('');
    setRole('editor');
    setActive(true);
    setPassword('');
    setModalOpen(true);
  };

  const openEdit = (row: PublicAdminUser) => {
    setEditing(row);
    setName(row.name);
    setEmail(row.email);
    setRole(row.role);
    setActive(row.active);
    setPassword('');
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim() || !isValidEmail(email)) {
      showToast('Enter valid name and email address.', 'error');
      return;
    }
    if (!editing && password.length < 8) {
      showToast('Initial password must be at least 8 characters.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await adminApi.users.update(user, editing.id, {
          name,
          email,
          role,
          active,
          newPassword: password || undefined,
        });
        showToast('Admin user updated.');
      } else {
        await adminApi.users.create(user, {
          name,
          email,
          role,
          active,
          password,
        });
        showToast('Admin user created.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save user.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<PublicAdminUser>[] = [
    {
      key: 'name',
      header: 'User',
      sortValue: (r) => r.name,
      render: (r) => (
        <div>
          <p className="font-semibold">{r.name}</p>
          <p className="text-xs text-stone-500 dark:text-stone-400">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortValue: (r) => r.role,
      render: (r) => (
        <StatusBadge label={r.role.toUpperCase()} variant={r.role === 'owner' ? 'gold' : 'blue'} />
      ),
    },
    {
      key: 'active',
      header: 'Status',
      render: (r) => (
        <StatusBadge
          label={r.active ? 'Active' : 'Inactive'}
          variant={mapStatusVariant(r.active ? 'active' : 'inactive')}
        />
      ),
    },
    {
      key: 'lastLoginAt',
      header: 'Last Login',
      render: (r) => (
        <span className="text-xs text-stone-500 tabular-nums dark:text-stone-400">
          {r.lastLoginAt ? new Date(r.lastLoginAt).toLocaleString() : 'Never'}
        </span>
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
            aria-label={`Edit ${r.name}`}
            className="rounded-lg p-1.5 text-stone-600 transition-colors hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {r.id !== user?.id && (
            <button
              type="button"
              onClick={() => setDeleteTarget(r)}
              aria-label={`Deactivate ${r.name}`}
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
        title="Admin Users & Roles"
        subtitle={
          backendKind === 'php'
            ? 'Manage Owner and Editor accounts stored in MySQL (Owner only).'
            : 'Manage Owner and Editor accounts (Owner only). Passwords are hashed locally with SHA-256 in demo mode.'
        }
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
          >
            <Plus className="h-4 w-4" />
            <span>Add User</span>
          </button>
        }
      />

      <DataTable
        data={users}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search name or email..."
        searchFilter={(r, q) =>
          [r.name, r.email, r.role].join(' ').toLowerCase().includes(q)
        }
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Admin User' : 'New Admin User'}
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-700 dark:text-stone-200 dark:hover:border-[#FACC15] dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-user-form"
              disabled={saving}
              className="rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0369A1] disabled:opacity-50 dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              {saving ? 'Saving...' : 'Save User'}
            </button>
          </>
        }
      >
        <form id="admin-user-form" onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
          <div>
            <label htmlFor="usr-name" className="mb-1 block text-xs font-semibold">
              Full Name
            </label>
            <input
              id="usr-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="usr-email" className="mb-1 block text-xs font-semibold">
              Email
            </label>
            <input
              id="usr-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <div>
            <label htmlFor="usr-role" className="mb-1 block text-xs font-semibold">
              Role
            </label>
            <select
              id="usr-role"
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="editor">Editor</option>
              <option value="owner">Owner</option>
            </select>
          </div>
          <div>
            <label htmlFor="usr-pass" className="mb-1 block text-xs font-semibold">
              {editing ? 'Reset Password (leave blank to keep current)' : 'Initial Password'}
            </label>
            <input
              id="usr-pass"
              type="password"
              required={!editing}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={editing ? '••••••••' : 'Minimum 8 characters'}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 accent-[#0284C7] dark:accent-[#FACC15]"
            />
            <span>Account active</span>
          </label>
        </form>
      </Modal>

      <ConfirmDelete
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!user || !deleteTarget) return;
          setDeleting(true);
          try {
            await adminApi.users.remove(user, deleteTarget.id);
            setDeleteTarget(null);
            await load();
            showToast('User account deactivated.');
          } finally {
            setDeleting(false);
          }
        }}
        itemLabel={deleteTarget?.name ?? ''}
        loading={deleting}
      />
    </div>
  );
}
