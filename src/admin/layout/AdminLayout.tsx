import {useState, type ComponentType} from 'react';
import {Link, NavLink, Outlet, useLocation, useNavigate} from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  Calculator,
  CircleHelp,
  ClipboardList,
  DollarSign,
  ExternalLink,
  FolderKanban,
  Handshake,
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquareText,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Share2,
  ShieldAlert,
  Sun,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {BrandLogoMark} from '../../components/Navbar';
import {useAppContext} from '../../context/AppContext';
import {useAdminAuth} from '../context/AdminAuthContext';
import type {Permission} from '../types';
import {Modal, StatusBadge} from '../ui';

interface NavItem {
  to: string;
  labelEn: string;
  labelAm: string;
  icon: ComponentType<{className?: string}>;
  permission?: Permission;
  badgeKey?: 'inquiries' | 'stale';
  end?: boolean;
}

interface NavGroup {
  titleEn: string;
  titleAm: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    titleEn: 'Operations',
    titleAm: 'አስተዳደር',
    items: [
      {to: '/admin', labelEn: 'Dashboard', labelAm: 'ዳሽቦርድ', icon: LayoutDashboard, end: true},
      {
        to: '/admin/inquiries',
        labelEn: 'Inquiries',
        labelAm: 'ጥያቄዎች',
        icon: MessageSquareText,
        badgeKey: 'inquiries',
      },
      {
        to: '/admin/activity',
        labelEn: 'Activity Log',
        labelAm: 'የእንቅስቃሴ መዝገብ',
        icon: ClipboardList,
        permission: 'activity:view',
      },
    ],
  },
  {
    titleEn: 'Content & Listings',
    titleAm: 'ይዘት እና ዝርዝሮች',
    items: [
      {to: '/admin/projects', labelEn: 'Projects', labelAm: 'ፕሮጀክቶች', icon: FolderKanban},
      {to: '/admin/properties', labelEn: 'Properties', labelAm: 'ቤቶች ለሽያጭ', icon: Home},
      {to: '/admin/partners', labelEn: 'Partners', labelAm: 'አጋሮች', icon: Handshake},
      {to: '/admin/ads', labelEn: 'Ads & Promos', labelAm: 'ማስታወቂያዎች', icon: Megaphone},
      {to: '/admin/social', labelEn: 'Videos & Reels', labelAm: 'ቪዲዮዎች እና ሪልስ', icon: Share2},
      {to: '/admin/faqs', labelEn: 'FAQs', labelAm: 'ተደጋጋሚ ጥያቄዎች', icon: CircleHelp},
    ],
  },
  {
    titleEn: 'Materials & Pricing',
    titleAm: 'ቁሳቁሶች እና ዋጋ',
    items: [
      {to: '/admin/materials', labelEn: 'Materials', labelAm: 'ቁሳቁሶች', icon: Boxes},
      {to: '/admin/suppliers', labelEn: 'Suppliers', labelAm: 'አቅራቢዎች', icon: Truck},
      {to: '/admin/prices', labelEn: 'Supplier Prices', labelAm: 'የአቅራቢ ዋጋዎች', icon: DollarSign},
      {
        to: '/admin/estimator',
        labelEn: 'Estimator Rates',
        labelAm: 'የወጪ ማስያ ተመኖች',
        icon: Calculator,
      },
      {
        to: '/admin/stale-prices',
        labelEn: 'Stale Prices',
        labelAm: 'ያረጁ ዋጋዎች',
        icon: AlertTriangle,
        badgeKey: 'stale',
      },
    ],
  },
  {
    titleEn: 'Administration',
    titleAm: 'ማስተካከያ',
    items: [
      {
        to: '/admin/settings',
        labelEn: 'Site Settings',
        labelAm: 'የድረ-ገጽ ቅንብሮች',
        icon: Settings,
        permission: 'settings:manage',
      },
      {
        to: '/admin/users',
        labelEn: 'Admin Users',
        labelAm: 'ተጠቃሚዎች',
        icon: Users,
        permission: 'users:manage',
      },
    ],
  },
];

export function AdminLayout() {
  const {theme, toggleTheme} = useAppContext();
  const {
    user,
    isPhpBackend,
    adminLang,
    setAdminLang,
    can,
    logout,
    unreadInquiriesBadge,
    stalePricesBadge,
    inactivityWarningOpen,
    secondsUntilLogout,
    extendSession,
  } = useAdminAuth();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const currentNavItem = NAV_GROUPS.flatMap((g) => g.items).find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  );

  const pageTitle = currentNavItem
    ? adminLang === 'en'
      ? currentNavItem.labelEn
      : currentNavItem.labelAm
    : 'Admin Portal';

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', {replace: true});
  };

  const renderNavContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3.5 dark:border-stone-800">
        <Link
          to="/admin"
          onClick={() => isMobile && setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 overflow-hidden"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 dark:border-stone-800 dark:bg-stone-900">
            <BrandLogoMark className="h-6 w-6 shrink-0" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate font-display text-base font-semibold tracking-tight text-stone-900 dark:text-white">
                MHF Admin
              </p>
              <p className="truncate text-xs font-medium text-[#0284C7] dark:text-[#38BDF8]">
                Modern Home Finishing
              </p>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-stone-500 transition hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-200"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg p-1.5 text-stone-500 transition hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] lg:inline-flex dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-200"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav aria-label="Admin navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.permission || can(item.permission),
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.titleEn}>
              {(!collapsed || isMobile) && (
                <p className="mb-2 px-2.5 text-xs font-semibold tracking-wider text-stone-500 uppercase dark:text-stone-400">
                  {adminLang === 'en' ? group.titleEn : group.titleAm}
                </p>
              )}
              <ul className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const badgeCount =
                    item.badgeKey === 'inquiries'
                      ? unreadInquiriesBadge
                      : item.badgeKey === 'stale'
                        ? stalePricesBadge
                        : 0;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={() => isMobile && setMobileMenuOpen(false)}
                        title={adminLang === 'en' ? item.labelEn : item.labelAm}
                        className={({isActive}) =>
                          `flex items-center justify-between gap-2.5 rounded-lg px-3 ${
                            isMobile ? 'min-h-[44px] py-2.5' : 'py-2'
                          } text-sm transition ${
                            isActive
                              ? 'bg-[#CA8A04]/15 font-semibold text-[#92400E] dark:bg-[#FACC15]/15 dark:text-[#FACC15]'
                              : 'font-medium text-stone-700 hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:text-stone-300 dark:hover:bg-stone-900 dark:hover:text-white'
                          }`
                        }
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          {(!collapsed || isMobile) && (
                            <span className="truncate">
                              {adminLang === 'en' ? item.labelEn : item.labelAm}
                            </span>
                          )}
                        </span>
                        {badgeCount > 0 && (!collapsed || isMobile) && (
                          <span
                            className={`rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${
                              item.badgeKey === 'stale'
                                ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                : 'bg-[#CA8A04] text-white dark:bg-[#FACC15] dark:text-stone-950'
                            }`}
                          >
                            {badgeCount}
                          </span>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-stone-200 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-stone-800">
        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-800 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-[#38BDF8] dark:hover:bg-[#38BDF8]/15 dark:hover:text-[#7DD3FC]"
        >
          <ExternalLink className="h-4 w-4 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
          {(!collapsed || isMobile) && <span>Public Website</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="admin-portal flex min-h-screen bg-[#FAF9F6] text-stone-900 dark:bg-[#0B0B0A] dark:text-stone-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-stone-200 bg-white transition-all duration-200 lg:block dark:border-stone-800 dark:bg-stone-950 ${
          collapsed ? 'w-16' : 'w-68'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/55 lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="h-full w-72 border-r border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-950">
            {renderNavContent(true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Persistent Demo Mode Banner (only shown in browser prototype mode) */}
        {!isPhpBackend && (
          <div
            role="note"
            className="flex items-center justify-center gap-2 border-b border-amber-300/70 bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-950 dark:border-amber-800/50 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" />
            <span>
              Demo mode: data is stored in this browser only. Connect PHP + MySQL for live database storage.
            </span>
          </div>
        )}

        {/* Topbar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2.5 border-b border-stone-200 bg-white/90 px-3.5 py-2.5 backdrop-blur-md sm:gap-3 sm:px-6 sm:py-3.5 dark:border-stone-800 dark:bg-stone-950/90">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-stone-200 text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] lg:hidden dark:border-stone-800 dark:text-stone-200 dark:hover:bg-stone-900"
            >
              <Menu className="h-4 w-4" />
            </button>
            <p className="truncate font-display text-base font-semibold tracking-tight text-stone-900 sm:text-lg dark:text-white">
              {pageTitle}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {user && (
              <div className="hidden items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 sm:flex dark:border-stone-800 dark:bg-stone-900">
                <span className="max-w-[150px] truncate text-xs font-semibold text-stone-800 dark:text-stone-200">
                  {user.name}
                </span>
                <StatusBadge
                  label={user.role.toUpperCase()}
                  variant={user.role === 'owner' ? 'gold' : 'blue'}
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => setAdminLang(adminLang === 'en' ? 'am' : 'en')}
              aria-label="Toggle admin language"
              className="inline-flex min-h-[40px] items-center rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] sm:min-h-[34px] sm:px-3 dark:border-stone-800 dark:text-stone-200 dark:hover:border-[#FACC15] dark:hover:bg-stone-900 dark:hover:text-[#FACC15]"
            >
              {adminLang === 'en' ? 'EN / አማ' : 'አማ / EN'}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 text-stone-700 transition hover:border-[#0284C7] hover:text-[#0284C7] sm:h-9 sm:w-9 dark:border-stone-800 dark:text-stone-200 dark:hover:border-[#38BDF8] dark:hover:text-[#38BDF8]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-[#FACC15]" /> : <Moon className="h-4 w-4 text-[#0284C7]" />}
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-stone-700 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 sm:min-h-[34px] sm:px-3 dark:border-stone-800 dark:text-stone-200 dark:hover:border-red-900/60 dark:hover:bg-red-950/40 dark:hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Inactivity warning modal */}
      <Modal
        open={inactivityWarningOpen}
        onClose={extendSession}
        title="Session Expiring Soon"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[42px] rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] sm:min-h-[36px] dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Sign out now
            </button>
            <button
              type="button"
              onClick={extendSession}
              className="min-h-[42px] rounded-lg bg-[#CA8A04] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0284C7] sm:min-h-[36px] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
            >
              Stay signed in
            </button>
          </>
        }
      >
        <p className="text-sm text-stone-700 dark:text-stone-300">
          For security, inactive admin sessions lock after 30 minutes. You will be signed out in{' '}
          <span className="font-bold tabular-nums">{secondsUntilLogout}s</span> unless you continue working.
        </p>
      </Modal>
    </div>
  );
}
