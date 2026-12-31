import {useEffect, useRef, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {
  Building2,
  Calculator,
  ChevronDown,
  CircleHelp,
  Film,
  Images,
  Layers,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Package,
  Phone,
  Sun,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useAppContext} from '../context/AppContext';

interface NavbarProps {
  onRequestQuote: () => void;
}

interface NavDropdownItem {
  id: string;
  label: string;
  description: string;
  hash?: string;
  to?: string;
  icon: typeof Images;
}

interface NavCategory {
  id: string;
  label: string;
  items: NavDropdownItem[];
}

export function BrandLogoMark({
  className = 'h-5 w-5 shrink-0 sm:h-7 sm:w-7',
}: {
  className?: string;
} = {}) {
  const {publicData} = useAppContext();
  const customLogo = publicData.brand.logo;
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [customLogo]);

  if (customLogo && !imgError) {
    return (
      <img
        src={customLogo}
        alt={`${publicData.brand.name} logo`}
        onError={() => setImgError(true)}
        className={`${className} rounded-md object-contain`.trim()}
      />
    );
  }

  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M6 18.5L20 7.5L28 13.8V10H32V17L34 18.5V32H6V18.5Z"
        className="stroke-[#CA8A04] dark:stroke-[#FACC15]"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M13 28V18.5L20 24L27 18.5V28"
        className="stroke-[#CA8A04] dark:stroke-[#FACC15]"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Navbar({onRequestQuote}: NavbarProps) {
  const {lang, setLang, theme, toggleTheme, publicData} = useAppContext();
  const brand = publicData.brand;
  const pageVisibility = publicData.pageVisibility;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDesktopMenu, setOpenDesktopMenu] = useState<string | null>(null);
  const [openMobileGroup, setOpenMobileGroup] = useState<string | null>('portfolio');
  const navRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const isMaterialsRoute = location.pathname === '/materials';
  const isPartnersRoute = location.pathname === '/partners';
  const isPropertiesRoute =
    location.pathname === '/properties' || location.pathname.startsWith('/properties/');

  const categories: NavCategory[] = [
    {
      id: 'portfolio',
      label: lang === 'en' ? 'Our Work' : 'ስራዎቻችን',
      items: [
        {
          id: 'projects',
          hash: '#projects',
          label: lang === 'en' ? 'Projects' : 'ስራዎች',
          description:
            lang === 'en' ? 'Finished interiors & photo gallery' : 'የተጠናቀቁ የውስጥ ስራዎች ጋለሪ',
          icon: Images,
        },
        {
          id: 'reels',
          hash: '#reels',
          label: lang === 'en' ? 'Reels' : 'ቪዲዮዎች',
          description:
            lang === 'en' ? 'Short video walkthroughs & clips' : 'የስራ ሂደት አጫጭር ቪዲዮዎች',
          icon: Film,
        },
        {
          id: 'about',
          hash: '#about',
          label: lang === 'en' ? 'About & Track Record' : 'ስለ ድርጅቱ እና ልምድ',
          description:
            brand.establishedEc
              ? lang === 'en'
                ? `Est. ${brand.establishedEc} · Vision & company credentials`
                : `${brand.establishedEc} · ራዕይ እና የድርጅቱ መረጃ`
              : lang === 'en'
                ? 'Company story, vision & credentials'
                : 'የድርጅቱ ታሪክ፣ ራዕይ እና ልምድ',
          icon: Building2,
        },
      ],
    },
    {
      id: 'services-supply',
      label: lang === 'en' ? 'Services & Supply' : 'አገልግሎትና ቁሳቁስ',
      items: [
        {
          id: 'services',
          hash: '#services',
          label: lang === 'en' ? 'Finishing Services' : 'የፊኒሺንግ አገልግሎቶች',
          description:
            lang === 'en' ? 'Gypsum, tiling, paint & custom work' : 'ጂፕሰም፣ ሴራሚክ፣ ቀለምና ፈርኒቸር',
          icon: Layers,
        },
        {
          id: 'estimator',
          hash: '#estimator',
          label: lang === 'en' ? 'Cost Estimator' : 'የዋጋ ግምት ማስያ',
          description:
            lang === 'en' ? 'Calculate ETB budget by m² & trades' : 'በካሬ ሜትር የፊኒሺንግ ወጪ ግምት ያስሉ',
          icon: Calculator,
        },
        ...(pageVisibility.materials
          ? [
              {
                id: 'materials',
                to: '/materials',
                label: lang === 'en' ? 'Building Materials' : 'የግንባታ ቁሳቁሶች',
                description:
                  lang === 'en' ? 'Compare supplier prices in ETB' : 'የአቅራቢዎች ዋጋ ማነጻጸሪያ',
                icon: Package,
              },
            ]
          : []),
        ...(pageVisibility.partners
          ? [
              {
                id: 'partners',
                to: '/partners',
                label: lang === 'en' ? 'Linked Partners' : 'አጋር ኩባንያዎች',
                description:
                  lang === 'en' ? 'Trusted suppliers & contractors' : 'ታማኝ አቅራቢዎች እና ተቋራጮች',
                icon: Building2,
              },
            ]
          : []),
      ],
    },
    {
      id: 'contact-group',
      label: lang === 'en' ? 'Contact' : 'ያግኙን',
      items: [
        {
          id: 'location',
          hash: '#location',
          label: lang === 'en' ? 'Office Location' : 'የቢሮ አድራሻ',
          description:
            (lang === 'en' ? brand.officeAddressEn : brand.officeAddressAm) ||
            (lang === 'en' ? 'Map, directions & office hours' : 'ካርታ፣ አቅጣጫ እና የስራ ሰዓት'),
          icon: MapPin,
        },
        {
          id: 'faq',
          hash: '#faq',
          label: lang === 'en' ? 'FAQ & Terms' : 'ተደጋጋሚ ጥያቄዎች',
          description:
            lang === 'en'
              ? 'Timelines, material sourcing & payment'
              : 'የጊዜ ሰሌዳ፣ ቁሳቁስ እና ክፍያ መረጃ',
          icon: CircleHelp,
        },
        {
          id: 'contact',
          hash: '#contact',
          label: lang === 'en' ? 'Contact & Inquiry' : 'መልዕክት ይላኩ',
          description:
            lang === 'en' ? 'Ask questions or request a quote' : 'ጥያቄ ወይም የዋጋ ግምት ይጠይቁ',
          icon: MessageSquare,
        },
      ],
    },
  ];

  const isItemActive = (item: NavDropdownItem) => {
    if (item.to === '/materials') return isMaterialsRoute;
    if (item.to === '/partners') return isPartnersRoute;
    if (item.hash) return location.pathname === '/' && location.hash === item.hash;
    return false;
  };

  const isCategoryActive = (category: NavCategory) => category.items.some(isItemActive);

  useEffect(() => {
    setOpenDesktopMenu(null);
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDesktopMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDesktopMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  const handleSectionLinkClick = (hash: string) => {
    setOpenDesktopMenu(null);
    setMobileOpen(false);
    if (location.pathname === '/') {
      const el = document.getElementById(hash.slice(1));
      el?.scrollIntoView({behavior: 'smooth'});
      if (location.hash !== hash) {
        navigate(`/${hash}`);
      }
    } else {
      navigate(`/${hash}`);
    }
  };

  const handleBrandClick = () => {
    setOpenDesktopMenu(null);
    setMobileOpen(false);
    if (location.pathname === '/') {
      window.scrollTo({top: 0, behavior: 'smooth'});
    }
  };

  const renderCategoryDropdown = (category: NavCategory, alignRight = false) => {
    const isOpen = openDesktopMenu === category.id;
    const isActive = isCategoryActive(category);
    const menuId = `desktop-menu-${category.id}`;

    return (
      <div
        key={category.id}
        className="relative"
        onMouseEnter={() => setOpenDesktopMenu(category.id)}
        onMouseLeave={() => setOpenDesktopMenu((prev) => (prev === category.id ? null : prev))}
      >
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={menuId}
          onClick={() => setOpenDesktopMenu((prev) => (prev === category.id ? null : category.id))}
          className={`relative inline-flex items-center gap-1.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer after:absolute after:-bottom-1 after:left-0 after:h-[1.5px] after:bg-gradient-to-r after:transition-all after:duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CA8A04] dark:after:from-[#FACC15] dark:after:to-[#FDE047] ${
            isActive
              ? 'text-[#141413] after:w-full after:from-[#CA8A04] after:to-[#FACC15] dark:text-white'
              : isOpen
                ? 'text-[#0369A1] after:w-full after:from-[#0284C7] after:to-[#38BDF8] dark:text-white'
                : 'text-stone-600 after:w-0 after:from-[#0284C7] after:to-[#38BDF8] hover:text-[#0369A1] hover:after:w-full dark:text-stone-400 dark:hover:text-white'
          }`}
        >
          <span>{category.label}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              isOpen
                ? isActive
                  ? 'rotate-180 text-[#CA8A04] dark:text-[#FACC15]'
                  : 'rotate-180 text-[#0284C7] dark:text-[#FACC15]'
                : ''
            }`}
            aria-hidden="true"
          />
        </button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              id={menuId}
              initial={{opacity: 0, y: 6, scale: 0.98}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: 6, scale: 0.98}}
              transition={{duration: 0.15, ease: [0.16, 1, 0.3, 1]}}
              className={`absolute top-full z-50 w-72 pt-3 ${alignRight ? 'right-0' : 'left-0'}`}
            >
              <div className="rounded-xl border border-stone-900/10 bg-[#FAF9F6]/95 p-1.5 shadow-xl shadow-stone-900/10 backdrop-blur-xl dark:border-white/15 dark:bg-[#141413]/95 dark:shadow-black/60">
                {category.items.map((item) => {
                  const Icon = item.icon;
                  const itemActive = isItemActive(item);
                  const targetTo = item.to ?? `/${item.hash}`;

                  return (
                    <Link
                      key={item.id}
                      to={targetTo}
                      aria-current={item.to && itemActive ? 'page' : undefined}
                      onClick={(e) => {
                        if (item.hash) {
                          e.preventDefault();
                          handleSectionLinkClick(item.hash);
                        } else {
                          setOpenDesktopMenu(null);
                        }
                      }}
                      className={`group flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#CA8A04] ${
                        itemActive
                          ? 'bg-[#CA8A04]/12 dark:bg-[#FACC15]/12'
                          : 'hover:bg-[#E0F2FE]/65 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          itemActive
                            ? 'border-[#CA8A04]/40 bg-[#CA8A04]/15 text-[#A16207] dark:border-[#FACC15]/40 dark:bg-[#FACC15]/15 dark:text-[#FACC15]'
                            : 'border-stone-900/10 bg-stone-900/[0.04] text-stone-700 group-hover:border-[#0284C7]/45 group-hover:bg-[#E0F2FE]/70 group-hover:text-[#0369A1] dark:border-white/10 dark:bg-white/[0.04] dark:text-stone-300 dark:group-hover:border-[#38BDF8]/40 dark:group-hover:bg-[#38BDF8]/15 dark:group-hover:text-[#7DD3FC]'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span
                          className={`block text-sm font-medium ${
                            itemActive
                              ? 'text-[#A16207] dark:text-[#FACC15]'
                              : 'text-[#141413] transition-colors group-hover:text-[#0369A1] dark:text-stone-100 dark:group-hover:text-white'
                          }`}
                        >
                          {item.label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug text-stone-500 dark:text-stone-400">
                          {item.description}
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-stone-900/10 bg-[#FAF9F6]/80 backdrop-blur-xl transition-colors duration-200 dark:border-white/15 dark:bg-[#0D0D0C]/80">
      <div className="flex h-12 w-full items-center justify-between gap-2 px-3 sm:h-16 sm:gap-8 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
        {/* Zone 1: Single-line brand mark (truncates cleanly on 360px screens) */}
        <Link
          to="/"
          onClick={handleBrandClick}
          className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold tracking-tight text-[#141413] sm:shrink-0 sm:gap-2.5 sm:text-[17px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CA8A04] dark:text-stone-100"
        >
          <BrandLogoMark />
          <span className="truncate font-display">{brand.name}</span>
        </Link>

        {/* Zone 2: Categorized single-line nav tabs with dropdowns */}
        <nav
          ref={navRef}
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 xl:gap-8"
        >
          {renderCategoryDropdown(categories[0])}
          {renderCategoryDropdown(categories[1])}

          {pageVisibility.properties && (
            <Link
              to="/properties"
              aria-current={isPropertiesRoute ? 'page' : undefined}
              onClick={() => setOpenDesktopMenu(null)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0284C7] ${
                isPropertiesRoute
                  ? 'border-[#CA8A04]/70 bg-[#CA8A04]/15 text-[#92400E] dark:border-[#FACC15]/70 dark:bg-[#FACC15]/15 dark:text-[#FACC15]'
                  : 'border-stone-900/15 bg-white/55 text-[#141413] hover:border-[#0284C7]/60 hover:bg-[#E0F2FE]/55 hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-100 dark:hover:border-[#38BDF8]/60 dark:hover:bg-[#38BDF8]/12 dark:hover:text-[#7DD3FC]'
              }`}
            >
              <Building2
                className={`h-3.5 w-3.5 shrink-0 ${
                  isPropertiesRoute
                    ? 'text-[#A16207] dark:text-[#FACC15]'
                    : 'text-[#0284C7] dark:text-[#38BDF8]'
                }`}
                aria-hidden="true"
              />
              <span>{lang === 'en' ? 'Houses for Sale' : 'ቤቶች ለሽያጭ'}</span>
            </Link>
          )}

          {renderCategoryDropdown(categories[2], true)}
        </nav>

        {/* Zone 3: Language switch, Light/Dark switch & Primary CTA */}
        <div className="flex items-center gap-1 shrink-0 sm:gap-2.5">
          {/* Language switcher in header */}
          <div
            role="group"
            aria-label="Language switch"
            className="inline-flex items-center rounded-lg border border-stone-900/10 bg-white/55 p-0.5 text-[11px] backdrop-blur-md sm:text-xs dark:border-white/15 dark:bg-white/[0.06]"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`min-h-[30px] rounded-md px-1.5 py-0.5 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:min-h-0 sm:px-2 sm:py-1 ${
                lang === 'en'
                  ? 'bg-[#141413] text-white dark:bg-[#FACC15] dark:text-[#141413]'
                  : 'text-stone-600 hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:text-stone-300 dark:hover:bg-white/[0.08] dark:hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('am')}
              aria-pressed={lang === 'am'}
              className={`min-h-[30px] rounded-md px-1.5 py-0.5 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:min-h-0 sm:px-2 sm:py-1 ${
                lang === 'am'
                  ? 'bg-[#141413] text-white dark:bg-[#FACC15] dark:text-[#141413]'
                  : 'text-stone-600 hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:text-stone-300 dark:hover:bg-white/[0.08] dark:hover:text-white'
              }`}
            >
              አማ
            </button>
          </div>

          {/* Light / Dark mode button in header */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="inline-flex h-8 w-8 items-center justify-center gap-1.5 rounded-lg border border-stone-900/10 bg-white/60 text-xs font-medium text-[#141413] backdrop-blur-md transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/75 hover:text-[#0369A1] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:h-9 sm:w-auto sm:px-2.5 dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-100 dark:hover:border-[#FACC15]/60 dark:hover:bg-white/[0.1] dark:hover:text-[#FACC15]"
          >
            {theme === 'light' ? (
              <>
                <Moon className="h-3.5 w-3.5 text-[#0284C7] sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">{lang === 'en' ? 'Dark' : 'ጨለማ'}</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-[#FACC15] sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">{lang === 'en' ? 'Light' : 'ብርሃን'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenDesktopMenu(null);
              setMobileOpen(false);
              onRequestQuote();
            }}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#141413] px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-[#0284C7] hover:text-white active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
          >
            {lang === 'en' ? 'Request Quote' : 'ዋጋ ይጠይቁ'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-900/10 bg-white/55 text-[#141413] backdrop-blur-md transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] sm:h-10 sm:w-10 lg:hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-100 dark:hover:border-white/30 dark:hover:bg-white/10 dark:hover:text-white"
          >
            {mobileOpen ? <X className="h-4 w-4 sm:h-5 sm:w-5" /> : <Menu className="h-4 w-4 sm:h-5 sm:w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{opacity: 0, y: -8}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -8}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            className="max-h-[calc(100dvh-3rem)] overflow-y-auto border-t border-stone-900/10 bg-[#FAF9F6]/98 px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] backdrop-blur-xl sm:max-h-[calc(100dvh-4rem)] lg:hidden dark:border-white/10 dark:bg-[#0D0D0C]/98"
          >
            {/* Mobile Quick Actions Grid — 1-tap access to core visitor goals */}
            <div className="mb-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onRequestQuote();
                }}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#141413] px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0284C7] cursor-pointer dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300"
              >
                <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{lang === 'en' ? 'Get Quote' : 'ዋጋ ይጠይቁ'}</span>
              </button>

              {brand.phoneRaw ? (
                <a
                  href={`tel:${brand.phoneRaw}`}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#0284C7]/45 bg-[#E0F2FE]/60 px-3 py-2.5 text-sm font-semibold text-[#0369A1] transition-colors hover:bg-[#0284C7] hover:text-white dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/15 dark:text-[#7DD3FC]"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{lang === 'en' ? 'Call Office' : 'ይደውሉ'}</span>
                </a>
              ) : pageVisibility.materials ? (
                <Link
                  to="/materials"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#0284C7]/45 bg-[#E0F2FE]/60 px-3 py-2.5 text-sm font-semibold text-[#0369A1] transition-colors dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/15 dark:text-[#7DD3FC]"
                >
                  <Package className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{lang === 'en' ? 'Materials' : 'ቁሳቁሶች'}</span>
                </Link>
              ) : (
                <Link
                  to="/#services"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSectionLinkClick('#services');
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#0284C7]/45 bg-[#E0F2FE]/60 px-3 py-2.5 text-sm font-semibold text-[#0369A1] transition-colors dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/15 dark:text-[#7DD3FC]"
                >
                  <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{lang === 'en' ? 'Services' : 'አገልግሎቶች'}</span>
                </Link>
              )}

              {pageVisibility.properties ? (
                <Link
                  to="/properties"
                  aria-current={isPropertiesRoute ? 'page' : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                    isPropertiesRoute
                      ? 'border-[#CA8A04]/70 bg-[#CA8A04]/15 text-[#92400E] dark:border-[#FACC15]/70 dark:bg-[#FACC15]/15 dark:text-[#FACC15]'
                      : 'border-stone-900/15 bg-white/80 text-[#141413] dark:border-white/15 dark:bg-white/[0.05] dark:text-stone-100'
                  }`}
                >
                  <Building2 className="h-4 w-4 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" aria-hidden="true" />
                  <span className="truncate">{lang === 'en' ? 'Houses for Sale' : 'ቤቶች ለሽያጭ'}</span>
                </Link>
              ) : (
                <Link
                  to="/#projects"
                  onClick={(e) => {
                    e.preventDefault();
                    handleSectionLinkClick('#projects');
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-stone-900/15 bg-white/80 px-3 py-2.5 text-sm font-semibold text-[#141413] transition-colors dark:border-white/15 dark:bg-white/[0.05] dark:text-stone-100"
                >
                  <Images className="h-4 w-4 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" aria-hidden="true" />
                  <span className="truncate">{lang === 'en' ? 'Projects' : 'ስራዎች'}</span>
                </Link>
              )}

              <Link
                to="/#estimator"
                onClick={(e) => {
                  e.preventDefault();
                  handleSectionLinkClick('#estimator');
                }}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-stone-900/15 bg-white/80 px-3 py-2.5 text-sm font-semibold text-[#141413] transition-colors dark:border-white/15 dark:bg-white/[0.05] dark:text-stone-100"
              >
                <Calculator className="h-4 w-4 shrink-0 text-[#CA8A04] dark:text-[#FACC15]" aria-hidden="true" />
                <span className="truncate">{lang === 'en' ? 'Estimator' : 'የዋጋ ማስያ'}</span>
              </Link>
            </div>

            <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
              {categories.map((category) => {
                const isExpanded = openMobileGroup === category.id;
                const isActive = isCategoryActive(category);
                return (
                  <div
                    key={category.id}
                    className="rounded-xl border border-stone-900/10 bg-white/60 dark:border-white/10 dark:bg-white/[0.03]"
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setOpenMobileGroup((prev) => (prev === category.id ? null : category.id))
                      }
                      className={`flex min-h-[46px] w-full items-center justify-between px-3.5 py-2.5 text-left text-[15px] font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'text-[#A16207] dark:text-[#FACC15]'
                          : 'text-[#141413] dark:text-stone-100'
                      }`}
                    >
                      <span>{category.label}</span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-[#CA8A04] dark:text-[#FACC15]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{height: 0, opacity: 0}}
                          animate={{height: 'auto', opacity: 1}}
                          exit={{height: 0, opacity: 0}}
                          transition={{duration: 0.16}}
                          className="overflow-hidden border-t border-stone-900/10 dark:border-white/10"
                        >
                          <div className="flex flex-col gap-1 p-1.5">
                            {category.items.map((item) => {
                              const Icon = item.icon;
                              const itemActive = isItemActive(item);
                              const targetTo = item.to ?? `/${item.hash}`;
                              return (
                                <Link
                                  key={item.id}
                                  to={targetTo}
                                  aria-current={item.to && itemActive ? 'page' : undefined}
                                  onClick={(e) => {
                                    if (item.hash) {
                                      e.preventDefault();
                                      handleSectionLinkClick(item.hash);
                                    } else {
                                      setMobileOpen(false);
                                    }
                                  }}
                                  className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                                    itemActive
                                      ? 'bg-[#CA8A04]/15 text-[#A16207] dark:bg-[#FACC15]/15 dark:text-[#FACC15]'
                                      : 'text-stone-700 hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] dark:text-stone-300 dark:hover:bg-stone-800/70 dark:hover:text-white'
                                  }`}
                                >
                                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  <div className="min-w-0">
                                    <span className="block truncate">{item.label}</span>
                                    <span className="block truncate text-[11px] font-normal text-stone-500 dark:text-stone-400">
                                      {item.description}
                                    </span>
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
