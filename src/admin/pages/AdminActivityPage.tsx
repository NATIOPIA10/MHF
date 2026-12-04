import {useEffect, useMemo, useState} from 'react';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import type {ActivityLogEntry} from '../types';
import {DataTable, type DataTableColumn, PageHeader, StatusBadge} from '../ui';

export default function AdminActivityPage() {
  const {user} = useAdminAuth();
  const [entries, setEntries] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [actorFilter, setActorFilter] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    void adminApi.activity
      .list(user)
      .then((res) => {
        if (active) setEntries(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const actors = useMemo(
    () => Array.from(new Set(entries.map((e) => e.actorName))),
    [entries],
  );
  const modules = useMemo(
    () => Array.from(new Set(entries.map((e) => e.module))).sort(),
    [entries],
  );

  const filtered = useMemo(() => {
    return entries.filter((entry) => {
      if (actorFilter !== 'all' && entry.actorName !== actorFilter) return false;
      if (moduleFilter !== 'all' && entry.module !== moduleFilter) return false;
      if (dateFrom && entry.createdAt.slice(0, 10) < dateFrom) return false;
      return true;
    });
  }, [actorFilter, dateFrom, entries, moduleFilter]);

  const columns: DataTableColumn<ActivityLogEntry>[] = [
    {
      key: 'createdAt',
      header: 'Timestamp',
      sortValue: (r) => r.createdAt,
      render: (r) => (
        <span className="text-xs text-stone-500 tabular-nums dark:text-stone-400">
          {new Date(r.createdAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'actorName',
      header: 'User',
      sortValue: (r) => r.actorName,
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <span className="font-semibold">{r.actorName}</span>
          <StatusBadge label={r.actorRole} variant={r.actorRole === 'owner' ? 'gold' : 'blue'} />
        </div>
      ),
    },
    {
      key: 'module',
      header: 'Module',
      sortValue: (r) => r.module,
      render: (r) => <StatusBadge label={r.module} variant="neutral" />,
    },
    {
      key: 'action',
      header: 'Action',
      sortValue: (r) => r.action,
      render: (r) => <span className="text-xs font-semibold capitalize">{r.action.replace('_', ' ')}</span>,
    },
    {
      key: 'summary',
      header: 'Summary',
      render: (r) => <span className="text-xs text-stone-700 dark:text-stone-300">{r.summary}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Activity Audit Log"
        subtitle="Read-only record of admin logins, content edits, price imports, and settings updates (Owner only)."
      />

      <DataTable
        data={filtered}
        columns={columns}
        loading={loading}
        pageSize={15}
        searchPlaceholder="Search action or summary..."
        searchFilter={(r, q) =>
          [r.actorName, r.module, r.action, r.summary].join(' ').toLowerCase().includes(q)
        }
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by user"
              value={actorFilter}
              onChange={(e) => setActorFilter(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="all">All users</option>
              {actors.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by module"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-900"
            >
              <option value="all">All modules</option>
              {modules.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Filter activity from date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-900"
            />
          </div>
        }
      />
    </div>
  );
}
