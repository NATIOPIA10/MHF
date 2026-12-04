import {useState} from 'react';
import {Menu, Moon, Sun, X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

interface NavbarProps {
  lang: 'en' | 'am';
  theme: 'light' | 'dark';
  onChangeLang: (lang: 'en' | 'am') => void;
  onToggleTheme: () => void;
  onRequestQuote: () => void;
}

export function BrandLogoMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="h-6 w-6 shrink-0 sm:h-7 sm:w-7"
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

export function Navbar({
  lang,
  theme,
  onChangeLang,
  onToggleTheme,
  onRequestQuote,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    {href: '#projects', label: lang === 'en' ? 'Projects' : 'ስራዎች'},
    {href: '#reels', label: lang === 'en' ? 'Reels' : 'ቪዲዮዎች'},
    {href: '#services', label: lang === 'en' ? 'Services' : 'አገልግሎቶች'},
    {href: '#location', label: lang === 'en' ? 'Location' : 'አድራሻ'},
    {href: '#contact', label: lang === 'en' ? 'Contact' : 'ያግኙን'},
  ];

  const handleLinkClick = () => {
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-stone-900/10 bg-[#FAF9F6]/45 backdrop-blur-xl transition-colors duration-200 dark:border-white/10 dark:bg-[#0D0D0C]/45">
      <div className="flex h-16 w-full items-center justify-between gap-2 px-3 sm:gap-8 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
        {/* Zone 1: Single-line brand mark */}
        <a
          href="#top"
          className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-[#141413] whitespace-nowrap shrink-0 sm:gap-2.5 sm:text-[17px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CA8A04] dark:text-stone-100"
        >
          <BrandLogoMark />
          <span className="font-display">Modern Home Finishing</span>
        </a>

        {/* Zone 2: Concise single-line nav links */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="relative text-sm font-medium text-stone-600 transition-colors duration-150 hover:text-[#141413] whitespace-nowrap shrink-0 after:absolute after:-bottom-1 after:left-0 after:h-[1.5px] after:w-0 after:bg-[#CA8A04] after:transition-all after:duration-200 hover:after:w-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CA8A04] dark:text-stone-400 dark:hover:text-white dark:after:bg-[#FACC15]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Language switch, Light/Dark switch & Primary CTA */}
        <div className="flex items-center gap-1.5 shrink-0 sm:gap-2.5">
          {/* Language switcher in header */}
          <div
            role="group"
            aria-label="Language switch"
            className="inline-flex items-center rounded-lg border border-stone-900/10 bg-white/55 p-0.5 text-xs backdrop-blur-md dark:border-white/15 dark:bg-white/[0.06]"
          >
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              aria-pressed={lang === 'en'}
              className={`rounded-md px-2 py-1 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#141413] text-white dark:bg-[#FACC15] dark:text-[#141413]'
                  : 'text-stone-600 hover:text-[#141413] dark:text-stone-300 dark:hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('am')}
              aria-pressed={lang === 'am'}
              className={`rounded-md px-2 py-1 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'am'
                  ? 'bg-[#141413] text-white dark:bg-[#FACC15] dark:text-[#141413]'
                  : 'text-stone-600 hover:text-[#141413] dark:text-stone-300 dark:hover:text-white'
              }`}
            >
              አማ
            </button>
          </div>

          {/* Light / Dark mode button in header */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-900/10 bg-white/55 px-2.5 text-xs font-medium text-[#141413] backdrop-blur-md transition-colors hover:border-stone-400 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-100 dark:hover:border-white/30"
          >
            {theme === 'light' ? (
              <>
                <Moon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{lang === 'en' ? 'Dark' : 'ጨለማ'}</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-[#FACC15]" />
                <span className="hidden sm:inline">{lang === 'en' ? 'Light' : 'ብርሃን'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onRequestQuote();
            }}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#141413] px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-stone-800 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300"
          >
            {lang === 'en' ? 'Request Quote' : 'ዋጋ ይጠይቁ'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-900/10 bg-white/55 text-[#141413] backdrop-blur-md lg:hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-100"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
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
            className="border-t border-stone-900/10 bg-[#FAF9F6]/95 px-4 py-4 backdrop-blur-xl lg:hidden dark:border-white/10 dark:bg-[#0D0D0C]/95"
          >
            <nav className="flex flex-col gap-1">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={handleLinkClick}
                  className="rounded-lg px-3 py-2.5 text-base font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-[#141413] dark:text-stone-300 dark:hover:bg-stone-800/70 dark:hover:text-white"
                >
                  {link.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onRequestQuote();
                }}
                className="mt-2 w-full rounded-lg bg-[#141413] px-4 py-3 text-center text-sm font-medium text-white transition-colors hover:bg-stone-800 cursor-pointer dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300"
              >
                {lang === 'en' ? 'Request Quote' : 'ዋጋ ይጠይቁ'}
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
