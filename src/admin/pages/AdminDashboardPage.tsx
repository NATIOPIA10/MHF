import {useCallback, useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Boxes,
  Clock,
  FolderKanban,
  Handshake,
  Home,
  Megaphone,
  MessageSquareText,
  RefreshCw,
  Share2,
  TrendingUp,
} from 'lucide-react';
import {formatPrice} from '../../utils/formatters';
import {adminApi} from '../api/mockApi';
import {useAdminAuth} from '../context/AdminAuthContext';
import type {DashboardSummary} from '../types';
import {mapStatusVariant, PageHeader, StatusBadge} from '../ui';

type ChartRange = 'weekly' | 'daily';

export default function AdminDashboardPage() {
  const {user, adminLang, can, refreshBadges} = useAdminAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [chartRange, setChartRange] = useState<ChartRange>('weekly');

  const loadDashboard = useCallback(
    async (isManual = false) => {
      if (!user) return;
      if (isManual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);
      try {
        const res = await adminApi.dashboard.getSummary(user, 14);
        setSummary(res);
        if (isManual) {
          void refreshBadges();
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load dashboard metrics.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [refreshBadges, user],
  );

  useEffect(() => {
    void loadDashboard(false);
  }, [loadDashboard]);

  const series =
    chartRange === 'weekly'
      ? (summary?.weeklyInquiries ?? [])
      : (summary?.dailyInquiries ?? []);
  const maxSeries = Math.max(1, ...series.map((pt) => pt.count));
  const seriesTotal = series.reduce((sum, pt) => sum + pt.count, 0);

  const isEn = adminLang === 'en';
  const formatInt = (val: number | undefined) =>
    new Intl.NumberFormat('en-US').format(val ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEn ? 'Operations Dashboard' : 'የስራ ዳሽቦርድ'}
        subtitle={
          isEn
            ? 'Live overview of customer inquiries, property inventory, supplier price freshness, and website catalog.'
            : 'የደንበኛ ጥያቄዎች፣ የቤቶች ዝርዝር፣ የአቅራቢ ዋጋዎች እና የድረ-ገጽ ይዘት ቀጥታ መረጃ።'
        }
        actions={
          <div className="flex items-center gap-3">
            {summary?.generatedAt && !loading && (
              <span className="hidden text-xs text-stone-500 tabular-nums sm:inline dark:text-stone-400">
                {isEn ? 'Updated' : 'የታደሰው'}:{' '}
                {new Date(summary.generatedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
            <button
              type="button"
              onClick={() => void loadDashboard(true)}
              disabled={loading || refreshing}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 shadow-xs transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] disabled:opacity-50 sm:min-h-[36px] dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-[#FACC15] dark:hover:bg-stone-800 dark:hover:text-[#FACC15]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{isEn ? 'Refresh' : 'አድስ'}</span>
            </button>
          </div>
        }
      />

      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void loadDashboard(true)}
            className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
          >
            {isEn ? 'Retry' : 'እንደገና ሞክር'}
          </button>
        </div>
      )}

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <Link
          to="/admin/inquiries"
          className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs transition hover:border-[#0284C7] sm:p-4 dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#FACC15]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
            <span>{isEn ? 'New Inquiries' : 'አዲስ ጥያቄዎች'}</span>
            <MessageSquareText className="h-4 w-4 text-[#CA8A04] dark:text-[#FACC15]" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-stone-900 dark:text-white">
            {loading ? '—' : formatInt(summary?.newInquiriesCount)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            {isEn
              ? `${formatInt(summary?.unreadInquiriesCount)} unread · ${formatInt(summary?.totalInquiriesCount)} total`
              : `${formatInt(summary?.unreadInquiriesCount)} ያልተነበቡ · ${formatInt(summary?.totalInquiriesCount)} ጠቅላላ`}
          </p>
        </Link>

        <Link
          to="/admin/inquiries"
          className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs transition hover:border-amber-500 dark:border-stone-800 dark:bg-stone-950"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
            <span>{isEn ? 'Unanswered >24h' : 'ከ24 ሰዓት በላይ ያልተመለሱ'}</span>
            <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
            {loading ? '—' : formatInt(summary?.unansweredOver24hCount)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            {isEn ? 'Open leads needing follow-up' : 'ፈጣን ምላሽ የሚያስፈልጋቸው'}
          </p>
        </Link>

        <Link
          to="/admin/properties"
          className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs transition hover:border-[#0284C7] dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#38BDF8]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
            <span>{isEn ? 'Active Properties' : 'ንቁ ቤቶች'}</span>
            <Home className="h-4 w-4 text-[#0284C7] dark:text-[#38BDF8]" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-stone-900 dark:text-white">
            {loading ? '—' : formatInt(summary?.activeListingsCount)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            {isEn
              ? `${formatInt(summary?.availablePropertiesCount)} available · ${formatInt(summary?.reservedPropertiesCount)} reserved`
              : `${formatInt(summary?.availablePropertiesCount)} የሚሸጡ · ${formatInt(summary?.reservedPropertiesCount)} የተያዙ`}
          </p>
        </Link>

        <Link
          to="/admin/stale-prices"
          className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs transition hover:border-red-500 dark:border-stone-800 dark:bg-stone-950"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
            <span>{isEn ? 'Stale Prices (14d+)' : 'ያረጁ ዋጋዎች (14+ ቀን)'}</span>
            <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-red-700 dark:text-red-400">
            {loading ? '—' : formatInt(summary?.stalePricesCount)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            {isEn
              ? `Out of ${formatInt(summary?.activePricesCount)} supplier quotes`
              : `ከ${formatInt(summary?.activePricesCount)} የአቅራቢ ዋጋዎች`}
          </p>
        </Link>

        <Link
          to="/admin/ads"
          className="col-span-2 rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs transition hover:border-[#0284C7] sm:col-span-2 sm:p-4 xl:col-span-1 dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#FACC15]"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
            <span>{isEn ? 'Live Promos / Ads' : 'ንቁ ማስታወቂያዎች'}</span>
            <Megaphone className="h-4 w-4 text-[#CA8A04] dark:text-[#FACC15]" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-stone-900 dark:text-white">
            {loading ? '—' : formatInt(summary?.activeAdsCount)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            {isEn ? 'Active within schedule window' : 'በጊዜ ሰሌዳ ውስጥ ንቁ የሆኑ'}
          </p>
        </Link>
      </div>

      {/* Live Website Catalog & Company Snapshot */}
      <section aria-label={isEn ? 'Catalog and company summary' : 'የድረ-ገጽ ይዘት ማጠቃለያ'}>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
          <Link
            to="/admin/projects"
            className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs transition hover:border-[#0284C7] dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#FACC15]"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
              <span>{isEn ? 'Finishing Projects' : 'የፊኒሺንግ ፕሮጀክቶች'}</span>
              <FolderKanban className="h-3.5 w-3.5 text-[#CA8A04] dark:text-[#FACC15]" />
            </div>
            <p className="mt-1.5 font-display text-xl font-semibold tabular-nums text-stone-900 dark:text-white">
              {loading ? '—' : formatInt(summary?.publishedProjectsCount)}
            </p>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              {isEn
                ? `${formatInt(summary?.draftProjectsCount)} draft`
                : `${formatInt(summary?.draftProjectsCount)} ረቂቅ`}
            </p>
          </Link>

          <Link
            to="/admin/properties"
            className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs transition hover:border-[#0284C7] dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#FACC15]"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
              <span>{isEn ? 'Active Portfolio' : 'ንቁ የቤቶች ዋጋ'}</span>
              <TrendingUp className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-1.5 truncate font-display text-lg font-bold tabular-nums text-stone-900 dark:text-white">
              {loading
                ? '—'
                : formatPrice(summary?.activePropertyPortfolioETB ?? 0, adminLang)}
            </p>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              {isEn
                ? `${formatInt(summary?.soldPropertiesCount)} sold properties`
                : `${formatInt(summary?.soldPropertiesCount)} የተሸጡ ቤቶች`}
            </p>
          </Link>

          <Link
            to="/admin/materials"
            className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs transition hover:border-[#0284C7] dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#FACC15]"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
              <span>{isEn ? 'Materials Catalog' : 'የቁሳቁስ ዝርዝር'}</span>
              <Boxes className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="mt-1.5 font-display text-xl font-semibold tabular-nums text-stone-900 dark:text-white">
              {loading ? '—' : formatInt(summary?.publishedMaterialsCount)}
            </p>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              {isEn
                ? `${formatInt(summary?.activePricesCount)} live quotes`
                : `${formatInt(summary?.activePricesCount)} የዋጋ ተመኖች`}
            </p>
          </Link>

          <Link
            to="/admin/suppliers"
            className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs transition hover:border-[#0284C7] dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#38BDF8]"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
              <span>{isEn ? 'Suppliers & Partners' : 'አቅራቢዎች እና አጋሮች'}</span>
              <Handshake className="h-3.5 w-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
            </div>
            <p className="mt-1.5 font-display text-xl font-semibold tabular-nums text-stone-900 dark:text-white">
              {loading
                ? '—'
                : formatInt(
                    (summary?.publishedSuppliersCount ?? 0) +
                      (summary?.publishedPartnersCount ?? 0),
                  )}
            </p>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              {isEn
                ? `${formatInt(summary?.publishedSuppliersCount)} suppliers · ${formatInt(summary?.publishedPartnersCount)} partners`
                : `${formatInt(summary?.publishedSuppliersCount)} አቅራቢ · ${formatInt(summary?.publishedPartnersCount)} አጋር`}
            </p>
          </Link>

          <Link
            to="/admin/social"
            className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs transition hover:border-[#0284C7] dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#FACC15]"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
              <span>{isEn ? 'Social Reels' : 'ማህበራዊ ቪዲዮዎች'}</span>
              <Share2 className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            </div>
            <p className="mt-1.5 font-display text-xl font-semibold tabular-nums text-stone-900 dark:text-white">
              {loading ? '—' : formatInt(summary?.publishedSocialPostsCount)}
            </p>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              {isEn ? 'Published on homepage' : 'በዋናው ገጽ ላይ የታተሙ'}
            </p>
          </Link>

          {can('settings:manage') ? (
            <Link
              to="/admin/settings"
              className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs transition hover:border-[#0284C7] dark:border-stone-800 dark:bg-stone-950 dark:hover:border-[#FACC15]"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
                <span>{isEn ? 'Track Record' : 'የድርጅቱ ልምድ'}</span>
                <Award className="h-3.5 w-3.5 text-[#CA8A04] dark:text-[#FACC15]" />
              </div>
              <p className="mt-1.5 font-display text-xl font-semibold tabular-nums text-stone-900 dark:text-white">
                {loading ? '—' : `${summary?.companyStats.yearsExperience ?? 0}+ yrs`}
              </p>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                {isEn
                  ? `${formatInt(summary?.companyStats.projectsCompleted)} completed · ${formatInt(summary?.companyStats.happyClients)} clients`
                  : `${formatInt(summary?.companyStats.projectsCompleted)} የተጠናቀቁ · ${formatInt(summary?.companyStats.happyClients)} ደንበኞች`}
              </p>
            </Link>
          ) : (
            <div className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs dark:border-stone-800 dark:bg-stone-950">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-stone-400">
                <span>{isEn ? 'Track Record' : 'የድርጅቱ ልምድ'}</span>
                <Award className="h-3.5 w-3.5 text-[#CA8A04] dark:text-[#FACC15]" />
              </div>
              <p className="mt-1.5 font-display text-xl font-semibold tabular-nums text-stone-900 dark:text-white">
                {loading ? '—' : `${summary?.companyStats.yearsExperience ?? 0}+ yrs`}
              </p>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                {isEn
                  ? `${formatInt(summary?.companyStats.projectsCompleted)} completed · ${formatInt(summary?.companyStats.happyClients)} clients`
                  : `${formatInt(summary?.companyStats.projectsCompleted)} የተጠናቀቁ · ${formatInt(summary?.companyStats.happyClients)} ደንበኞች`}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Chart & Pipeline + Latest Inquiries */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Inquiries Trend + Pipeline Breakdown */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-stone-800 dark:bg-stone-950">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-tight text-stone-900 dark:text-white">
                {chartRange === 'weekly'
                  ? isEn
                    ? 'Inquiries per Week'
                    : 'ሳምንታዊ ጥያቄዎች'
                  : isEn
                    ? 'Inquiries Last 7 Days'
                    : 'የ7 ቀናት ጥያቄዎች'}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {isEn
                  ? `${formatInt(seriesTotal)} received in selected window`
                  : `በተመረጠው ጊዜ ውስጥ ${formatInt(seriesTotal)} ጥያቄዎች`}
              </p>
            </div>

            <div
              role="group"
              aria-label={isEn ? 'Chart timeframe' : 'የሰንጠረዥ ጊዜ'}
              className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-xs font-semibold dark:border-stone-800 dark:bg-stone-900"
            >
              <button
                type="button"
                onClick={() => setChartRange('weekly')}
                className={`min-h-[36px] rounded-md px-3 py-1 transition sm:min-h-[30px] sm:px-2.5 ${
                  chartRange === 'weekly'
                    ? 'bg-[#141413] text-white shadow-xs dark:bg-[#FACC15] dark:text-[#141413]'
                    : 'text-stone-600 hover:text-[#0369A1] dark:text-stone-400 dark:hover:text-white'
                }`}
              >
                {isEn ? '6 Weeks' : '6 ሳምንት'}
              </button>
              <button
                type="button"
                onClick={() => setChartRange('daily')}
                className={`min-h-[36px] rounded-md px-3 py-1 transition sm:min-h-[30px] sm:px-2.5 ${
                  chartRange === 'daily'
                    ? 'bg-[#141413] text-white shadow-xs dark:bg-[#FACC15] dark:text-[#141413]'
                    : 'text-stone-600 hover:text-[#0369A1] dark:text-stone-400 dark:hover:text-white'
                }`}
              >
                {isEn ? '7 Days' : '7 ቀናት'}
              </button>
            </div>
          </div>

          <div className="w-full">
            <svg
              viewBox="0 0 360 190"
              role="img"
              aria-label={
                chartRange === 'weekly'
                  ? 'Bar chart of customer inquiries per week'
                  : 'Bar chart of customer inquiries over the last 7 days'
              }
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

              {series.map((pt, idx, arr) => {
                const count = Math.max(1, arr.length);
                const slot = 320 / count;
                const barWidth = Math.min(34, Math.max(20, Math.floor(slot * 0.62)));
                const x = 24 + idx * slot + (slot - barWidth) / 2;
                const height = pt.count > 0 ? Math.max(6, Math.round((pt.count / maxSeries) * 120)) : 2;
                const y = 150 - height;
                return (
                  <g key={`${pt.label}-${idx}`}>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={height}
                      rx={pt.count > 0 ? 6 : 1}
                      className={
                        pt.count > 0
                          ? idx === arr.length - 1
                            ? 'fill-[#0284C7] dark:fill-[#38BDF8]'
                            : 'fill-[#CA8A04] dark:fill-[#FACC15]'
                          : 'fill-stone-200 dark:fill-stone-800'
                      }
                    />
                    <text
                      x={x + barWidth / 2}
                      y={y - 6}
                      textAnchor="middle"
                      className="fill-stone-700 text-xs font-semibold dark:fill-stone-200"
                    >
                      {pt.count}
                    </text>
                    <text
                      x={x + barWidth / 2}
                      y={170}
                      textAnchor="middle"
                      className="fill-stone-500 text-xs font-medium dark:fill-stone-400"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Pipeline by Status & Type */}
          <div className="mt-4 space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
            <div>
              <p className="mb-2 text-xs font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
                {isEn ? 'Pipeline Status' : 'የጥያቄዎች ሁኔታ'}
              </p>
              <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5 sm:gap-1.5">
                {(
                  [
                    ['new', isEn ? 'New' : 'አዲስ'],
                    ['contacted', isEn ? 'Contacted' : 'ተነጋግሯል'],
                    ['quoted', isEn ? 'Quoted' : 'ዋጋ ተሰጥቷል'],
                    ['won', isEn ? 'Won' : 'ተስማምቷል'],
                    ['closed', isEn ? 'Closed' : 'ተዘግቷል'],
                  ] as const
                ).map(([key, label]) => (
                  <div
                    key={key}
                    className={`rounded-lg border border-stone-200 bg-stone-50 px-2 py-2.5 sm:px-1.5 sm:py-2 dark:border-stone-800 dark:bg-stone-900 ${
                      key === 'closed' ? 'col-span-2 sm:col-span-1' : ''
                    }`}
                  >
                    <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                      {label}
                    </p>
                    <p className="mt-0.5 font-display text-sm font-semibold tabular-nums text-stone-900 dark:text-white">
                      {loading ? '—' : formatInt(summary?.inquiriesByStatus[key])}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span>
                {isEn ? 'By type:' : 'በአይነት:'}{' '}
                <strong className="text-stone-800 dark:text-stone-200">
                  {formatInt(summary?.inquiriesByType.quote)}
                </strong>{' '}
                {isEn ? 'quote' : 'ዋጋ'} ·{' '}
                <strong className="text-stone-800 dark:text-stone-200">
                  {formatInt(summary?.inquiriesByType.property)}
                </strong>{' '}
                {isEn ? 'property' : 'ቤት'} ·{' '}
                <strong className="text-stone-800 dark:text-stone-200">
                  {formatInt(summary?.inquiriesByType.material_price)}
                </strong>{' '}
                {isEn ? 'material' : 'ቁሳቁስ'} ·{' '}
                <strong className="text-stone-800 dark:text-stone-200">
                  {formatInt(summary?.inquiriesByType.general)}
                </strong>{' '}
                {isEn ? 'general' : 'አጠቃላይ'}
              </span>
            </div>
          </div>
        </section>

        {/* Latest Inquiries */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-stone-800 dark:bg-stone-950">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-tight text-stone-900 dark:text-white">
                {isEn ? 'Latest Inquiries' : 'የቅርብ ጊዜ ጥያቄዎች'}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {isEn
                  ? 'Most recent customer leads across quotes, materials, and properties'
                  : 'ከግምት ዋጋ፣ ከቁሳቁስ እና ከቤቶች የመጡ የቅርብ ጊዜ ጥያቄዎች'}
              </p>
            </div>
            <Link
              to="/admin/inquiries"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#CA8A04] transition-colors hover:text-[#0284C7] hover:underline dark:text-[#FACC15] dark:hover:text-[#FACC15]"
            >
              <span>{isEn ? 'Open inbox' : 'ሁሉንም ይመልከቱ'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!loading && (summary?.latestInquiries ?? []).length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-stone-200 px-4 py-12 text-center dark:border-stone-800">
              <MessageSquareText className="h-7 w-7 text-stone-400" />
              <p className="mt-2 text-sm font-semibold text-stone-800 dark:text-stone-200">
                {isEn ? 'No customer inquiries yet' : 'እስካሁን ምንም የደንበኛ ጥያቄ የለም'}
              </p>
              <p className="mt-1 max-w-sm text-xs text-stone-500 dark:text-stone-400">
                {isEn
                  ? 'New quote requests, property viewing bookings, and material inquiries submitted on the website will appear here immediately.'
                  : 'ደንበኞች በድረ-ገጹ ላይ የሚልኳቸው የዋጋ፣ የቤት ጉብኝት እና የቁሳቁስ ጥያቄዎች እዚህ ይታያሉ።'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-stone-800">
              {(summary?.latestInquiries ?? []).map((inq) => (
                <Link
                  key={inq.id}
                  to="/admin/inquiries"
                  className="flex items-center justify-between gap-3 py-3 transition hover:bg-[#E0F2FE]/45 dark:hover:bg-stone-900/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {!inq.read && (
                        <span
                          title={isEn ? 'Unread' : 'ያልተነበበ'}
                          className="h-2 w-2 shrink-0 rounded-full bg-[#0284C7] dark:bg-[#38BDF8]"
                        />
                      )}
                      <p
                        className={`truncate text-sm ${
                          !inq.read
                            ? 'font-semibold text-stone-950 dark:text-white'
                            : 'font-medium text-stone-800 dark:text-stone-200'
                        }`}
                      >
                        {inq.customerName}
                      </p>
                      <StatusBadge label={inq.type.replace('_', ' ')} variant="neutral" />
                      {inq.phone && (
                        <span className="text-xs text-stone-500 tabular-nums dark:text-stone-400">{inq.phone}</span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-stone-500 dark:text-stone-400">
                      {inq.propertyTitle
                        ? `${inq.propertyTitle} — ${inq.message}`
                        : inq.materialName
                          ? `${inq.materialName} — ${inq.message}`
                          : inq.message}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge label={inq.status} variant={mapStatusVariant(inq.status)} />
                    <span className="text-xs text-stone-400 tabular-nums">
                      {inq.createdAt.slice(0, 10)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Activity */}
      <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-950">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold tracking-tight text-stone-900 dark:text-white">
            {isEn ? 'Recent Activity' : 'የቅርብ ጊዜ እንቅስቃሴዎች'}
          </h2>
          {can('activity:view') && (
            <Link
              to="/admin/activity"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline dark:text-[#38BDF8]"
            >
              <span>{isEn ? 'Full log' : 'ሙሉ መዝገብ'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {!loading && (summary?.recentActivity ?? []).length === 0 ? (
          <p className="rounded-lg border border-dashed border-stone-200 py-6 text-center text-sm text-stone-500 dark:border-stone-800 dark:text-stone-400">
            {isEn
              ? 'No admin activity recorded yet.'
              : 'እስካሁን ምንም የአስተዳደር እንቅስቃሴ አልተመዘገበም።'}
          </p>
        ) : (
          <ul className="divide-y divide-stone-200 text-sm dark:divide-stone-800">
            {(summary?.recentActivity ?? []).map((act) => (
              <li key={act.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge label={act.module} variant="neutral" />
                  <span className="font-semibold text-stone-900 dark:text-stone-100">
                    {act.actorName}
                  </span>
                  <span className="text-stone-600 dark:text-stone-300">{act.summary}</span>
                </div>
                <span className="text-xs text-stone-400 tabular-nums">
                  {new Date(act.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
