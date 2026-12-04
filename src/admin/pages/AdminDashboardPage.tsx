import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Home,
  Megaphone,
  MessageSquareText,
} from 'lucide-react';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import type {DashboardSummary} from '../types';
import {mapStatusVariant, PageHeader, StatusBadge} from '../ui';

export default function AdminDashboardPage() {
  const {user, adminLang, can} = useAdminAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    void adminApi.dashboard
      .getSummary(user, 14)
      .then((res) => {
        if (active) setSummary(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const maxWeekly = Math.max(1, ...(summary?.weeklyInquiries.map((w) => w.count) ?? [1]));

  return (
    <div className="space-y-6">
      <PageHeader
        title={adminLang === 'en' ? 'Operations Dashboard' : 'የስራ ዳሽቦርድ'}
        subtitle={
          adminLang === 'en'
            ? 'Live overview of customer inquiries, property inventory, supplier price freshness, and active promotions.'
            : 'የደንበኛ ጥያቄዎች፣ የቤቶች ዝርዝር፣ የዋጋ መረጃ እና የማስታወቂያዎች አጠቃላይ እይታ።'
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Link
          to="/admin/inquiries"
          className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs transition hover:border-[#CA8A04] dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#FACC15]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
            <span>{adminLang === 'en' ? 'New Inquiries' : 'አዲስ ጥያቄዎች'}</span>
            <MessageSquareText className="h-4 w-4 text-[#CA8A04] dark:text-[#FACC15]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-stone-900 dark:text-white">
            {loading ? '—' : summary?.newInquiriesCount ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            {summary?.unreadInquiriesCount ?? 0} unread in inbox
          </p>
        </Link>

        <Link
          to="/admin/inquiries"
          className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs transition hover:border-amber-500 dark:border-stone-800 dark:bg-stone-950"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
            <span>{adminLang === 'en' ? 'Unanswered >24h' : 'ከ24 ሰዓት በላይ ያልተመለሱ'}</span>
            <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {loading ? '—' : summary?.unansweredOver24hCount ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            Needs prompt follow-up
          </p>
        </Link>

        <Link
          to="/admin/properties"
          className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs transition hover:border-[#CA8A04] dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#FACC15]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
            <span>{adminLang === 'en' ? 'Active Listings' : 'ንቁ ቤቶች'}</span>
            <Home className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-stone-900 dark:text-white">
            {loading ? '—' : summary?.activeListingsCount ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            Available & reserved properties
          </p>
        </Link>

        <Link
          to="/admin/stale-prices"
          className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs transition hover:border-red-500 dark:border-stone-800 dark:bg-stone-950"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
            <span>{adminLang === 'en' ? 'Stale Prices (14d+)' : 'ያረጁ ዋጋዎች'}</span>
            <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-red-700 dark:text-red-400">
            {loading ? '—' : summary?.stalePricesCount ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            Supplier quotes needing review
          </p>
        </Link>

        <Link
          to="/admin/ads"
          className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs transition hover:border-[#CA8A04] dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#FACC15]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
            <span>{adminLang === 'en' ? 'Live Promos / Ads' : 'ንቁ ማስታወቂያዎች'}</span>
            <Megaphone className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold tabular-nums text-stone-900 dark:text-white">
            {loading ? '—' : summary?.activeAdsCount ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            Active within schedule window
          </p>
        </Link>
      </div>

      {/* Chart + Latest Inquiries */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Plain SVG Weekly Inquiries Bar Chart */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-stone-800 dark:bg-stone-950">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-stone-900 dark:text-white">
                {adminLang === 'en' ? 'Inquiries per Week' : 'ሳምንታዊ ጥያቄዎች'}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Recent inquiry activity
              </p>
            </div>
          </div>

          <div className="w-full">
            <svg
              viewBox="0 0 360 190"
              role="img"
              aria-label="Bar chart of customer inquiries per week"
              className="h-48 w-full overflow-visible"
            >
              {[0, 0.5, 1].map((ratio) => {
                const y = 150 - ratio * 120;
                return (
                  <line
                    key={ratio}
                    x1={20}
                    x2={348}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.12}
                    strokeDasharray="3 3"
                  />
                );
              })}

              {(summary?.weeklyInquiries ?? []).map((pt, idx, arr) => {
                const count = Math.max(1, arr.length);
                const slot = 320 / count;
                const barWidth = Math.min(34, Math.max(20, Math.floor(slot * 0.62)));
                const x = 24 + idx * slot + (slot - barWidth) / 2;
                const height = Math.max(4, Math.round((pt.count / maxWeekly) * 120));
                const y = 150 - height;
                return (
                  <g key={`${pt.label}-${idx}`}>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={height}
                      rx={6}
                      className="fill-[#CA8A04] dark:fill-[#FACC15]"
                    />
                    <text
                      x={x + barWidth / 2}
                      y={y - 6}
                      textAnchor="middle"
                      className="fill-stone-700 text-[11px] font-bold dark:fill-stone-200"
                    >
                      {pt.count}
                    </text>
                    <text
                      x={x + barWidth / 2}
                      y={170}
                      textAnchor="middle"
                      className="fill-stone-500 text-[10px] font-medium dark:fill-stone-400"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Latest Inquiries */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-stone-800 dark:bg-stone-950">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-stone-900 dark:text-white">
                {adminLang === 'en' ? 'Latest Inquiries' : 'የቅርብ ጊዜ ጥያቄዎች'}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Most recent customer leads across quotes, materials, and properties
              </p>
            </div>
            <Link
              to="/admin/inquiries"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#CA8A04] hover:underline dark:text-[#FACC15]"
            >
              <span>Open inbox</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-stone-200 dark:divide-stone-800">
            {(summary?.latestInquiries ?? []).map((inq) => (
              <Link
                key={inq.id}
                to="/admin/inquiries"
                className="flex items-center justify-between gap-3 py-3 transition hover:bg-stone-50 dark:hover:bg-stone-900/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {!inq.read && (
                      <span
                        title="Unread"
                        className="h-2 w-2 shrink-0 rounded-full bg-[#CA8A04] dark:bg-[#FACC15]"
                      />
                    )}
                    <p
                      className={`truncate text-sm ${
                        !inq.read
                          ? 'font-bold text-stone-950 dark:text-white'
                          : 'font-medium text-stone-800 dark:text-stone-200'
                      }`}
                    >
                      {inq.customerName}
                    </p>
                    <StatusBadge label={inq.type.replace('_', ' ')} variant="neutral" />
                  </div>
                  <p className="mt-0.5 truncate text-xs text-stone-500 dark:text-stone-400">
                    {inq.message}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusBadge label={inq.status} variant={mapStatusVariant(inq.status)} />
                  <span className="text-[10px] text-stone-400 tabular-nums">
                    {inq.createdAt.slice(0, 10)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Activity */}
      <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-950">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-stone-900 dark:text-white">
            {adminLang === 'en' ? 'Recent Activity' : 'የቅርብ ጊዜ እንቅስቃሴዎች'}
          </h2>
          {can('activity:view') && (
            <Link
              to="/admin/activity"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#CA8A04] hover:underline dark:text-[#FACC15]"
            >
              <span>Full log</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
        <ul className="divide-y divide-stone-200 text-xs dark:divide-stone-800">
          {(summary?.recentActivity ?? []).map((act) => (
            <li key={act.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="flex items-center gap-2">
                <StatusBadge label={act.module} variant="neutral" />
                <span className="font-semibold text-stone-900 dark:text-stone-100">
                  {act.actorName}
                </span>
                <span className="text-stone-600 dark:text-stone-300">{act.summary}</span>
              </div>
              <span className="text-[11px] text-stone-400 tabular-nums">
                {new Date(act.createdAt).toLocaleString()}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
