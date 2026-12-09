import {useMemo, useState, type ReactNode} from 'react';
import {ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search} from 'lucide-react';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T extends {id: string}> {
  data: T[];
  columns: DataTableColumn<T>[];
  loading?: boolean;
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbarExtra?: ReactNode;
  rowClassName?: (row: T) => string;
  onRowClick?: (row: T) => void;
}

export function DataTable<T extends {id: string}>({
  data,
  columns,
  loading = false,
  searchPlaceholder = 'Search records...',
  searchFilter,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  pageSize = 10,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filters.',
  toolbarExtra,
  rowClassName,
  onRowClick,
}: DataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !searchFilter) return data;
    return data.filter((row) => searchFilter(row, q));
  }, [data, query, searchFilter]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return filtered;
    const getter = col.sortValue;
    return [...filtered].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      const cmp = String(av).localeCompare(String(bv));
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [columns, filtered, sortDir, sortKey]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [pageSize, safePage, sorted]);

  const toggleSort = (key: string) => {
    setPage(1);
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const pageIds = pageItems.map((r) => r.id);
  const allPageSelected =
    selectable && pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleAllPage = () => {
    if (!onSelectionChange) return;
    if (allPageSelected) {
      onSelectionChange(selectedIds.filter((id) => !pageIds.includes(id)));
    } else {
      const merged = Array.from(new Set([...selectedIds, ...pageIds]));
      onSelectionChange(merged);
    }
  };

  const toggleOne = (id: string) => {
    if (!onSelectionChange) return;
    if (selectedIds.includes(id)) {
      onSelectionChange(selectedIds.filter((item) => item !== id));
    } else {
      onSelectionChange([...selectedIds, id]);
    }
  };

  return (
    <div className="space-y-3">
      {(searchFilter || toolbarExtra) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {searchFilter ? (
            <div className="relative w-full sm:max-w-xs">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white py-2 pr-3 pl-9 text-base text-stone-900 shadow-xs transition focus:border-[#CA8A04] focus:outline-none focus:ring-2 focus:ring-[#CA8A04]/25 sm:min-h-[38px] sm:text-sm dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:focus:border-[#FACC15]"
              />
            </div>
          ) : (
            <div />
          )}
          {toolbarExtra && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{toolbarExtra}</div>}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs dark:border-stone-800 dark:bg-stone-950">
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50/80 text-xs font-semibold tracking-wider text-stone-600 uppercase dark:border-stone-800 dark:bg-stone-900/70 dark:text-stone-400">
                {selectable && (
                  <th className="w-10 px-3.5 py-3.5">
                    <input
                      type="checkbox"
                      aria-label="Select all rows on page"
                      checked={allPageSelected}
                      onChange={toggleAllPage}
                      className="h-4 w-4 rounded border-stone-300 accent-[#CA8A04] dark:border-stone-700 dark:accent-[#FACC15]"
                    />
                  </th>
                )}
                {columns.map((col) => (
                  <th key={col.key} className={`px-4 py-3.5 whitespace-nowrap ${col.className ?? ''}`}>
                    {col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1 font-semibold transition-colors hover:text-[#0369A1] dark:hover:text-white"
                      >
                        <span>{col.header}</span>
                        {sortKey === col.key ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 text-[#CA8A04] dark:text-[#FACC15]" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-[#CA8A04] dark:text-[#FACC15]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5 opacity-45" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
              {loading ? (
                Array.from({length: 5}).map((_, i) => (
                  <tr key={`skeleton-${i}`} className="animate-pulse">
                    {selectable && (
                      <td className="px-3 py-3.5">
                        <div className="h-4 w-4 rounded bg-stone-200 dark:bg-stone-800" />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td key={col.key} className="px-4 py-3.5">
                        <div className="h-4 w-24 rounded bg-stone-200 dark:bg-stone-800" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : pageItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + (selectable ? 1 : 0)}
                    className="px-6 py-12 text-center"
                  >
                    <p className="text-sm font-semibold text-stone-900 dark:text-white">
                      {emptyTitle}
                    </p>
                    <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      {emptyDescription}
                    </p>
                  </td>
                </tr>
              ) : (
                pageItems.map((row) => (
                  <tr
                    key={row.id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`transition-colors hover:bg-[#E0F2FE]/45 dark:hover:bg-stone-900/50 ${
                      onRowClick ? 'cursor-pointer' : ''
                    } ${rowClassName ? rowClassName(row) : ''}`}
                  >
                    {selectable && (
                      <td
                        className="px-3 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select row ${row.id}`}
                          checked={selectedIds.includes(row.id)}
                          onChange={() => toggleOne(row.id)}
                          className="h-4 w-4 rounded border-stone-300 accent-[#CA8A04] dark:border-stone-700 dark:accent-[#FACC15]"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-3.5 align-middle text-stone-800 dark:text-stone-200 ${col.className ?? ''}`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50/50 px-4 py-3 text-xs text-stone-600 dark:border-stone-800 dark:bg-stone-900/40 dark:text-stone-400">
          <span>
            Showing {sorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
            {Math.min(safePage * pageSize, sorted.length)} of {sorted.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-stone-300 bg-white transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] disabled:opacity-40 sm:h-8 sm:w-8 dark:border-stone-700 dark:bg-stone-900 dark:hover:bg-stone-800"
            >
              <ChevronLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
            <span className="px-2 font-medium tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-stone-300 bg-white transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] disabled:opacity-40 sm:h-8 sm:w-8 dark:border-stone-700 dark:bg-stone-900 dark:hover:bg-stone-800"
            >
              <ChevronRight className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
