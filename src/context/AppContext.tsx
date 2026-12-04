import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import {isPhpApiEnabled} from '../admin/api/mockApi';
import {
  DEFAULT_PUBLIC_SITE_DATA,
  fetchPublicSiteBootstrap,
  type PublicSiteData,
} from '../data/publicSiteApi';

export type Lang = 'en' | 'am';
export type ThemeMode = 'light' | 'dark';

export interface QuoteRequestOptions {
  service?: string;
  message?: string;
}

interface AppContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  preselectedService: string | null;
  prefilledQuoteMessage: string | null;
  quoteMessageTrigger: number;
  focusTrigger: number;
  requestQuote: (options?: QuoteRequestOptions) => void;
  publicData: PublicSiteData;
  isLoadingPublicData: boolean;
  refreshPublicData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('mf-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function AppProvider({children}: {children: ReactNode}) {
  const [lang, setLang] = useState<Lang>('en');
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [preselectedService, setPreselectedService] = useState<string | null>(null);
  const [prefilledQuoteMessage, setPrefilledQuoteMessage] = useState<string | null>(null);
  const [quoteMessageTrigger, setQuoteMessageTrigger] = useState(0);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [publicData, setPublicData] = useState<PublicSiteData>(DEFAULT_PUBLIC_SITE_DATA);
  const [isLoadingPublicData, setIsLoadingPublicData] = useState<boolean>(isPhpApiEnabled);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('mf-theme', theme);
  }, [theme]);

  const refreshPublicData = useCallback(async () => {
    if (!isPhpApiEnabled) {
      setPublicData(DEFAULT_PUBLIC_SITE_DATA);
      setIsLoadingPublicData(false);
      return;
    }
    setIsLoadingPublicData(true);
    try {
      const next = await fetchPublicSiteBootstrap();
      setPublicData(next);
    } finally {
      setIsLoadingPublicData(false);
    }
  }, []);

  useEffect(() => {
    if (!isPhpApiEnabled) return;
    let cancelled = false;

    setIsLoadingPublicData(true);
    void fetchPublicSiteBootstrap().then((next) => {
      if (!cancelled) {
        setPublicData(next);
        setIsLoadingPublicData(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const requestQuote = useCallback((options?: QuoteRequestOptions) => {
    if (options?.service) {
      setPreselectedService(options.service);
    }
    if (options?.message !== undefined) {
      setPrefilledQuoteMessage(options.message);
      setQuoteMessageTrigger((prev) => prev + 1);
    }
    setFocusTrigger((prev) => prev + 1);
  }, []);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        theme,
        toggleTheme,
        preselectedService,
        prefilledQuoteMessage,
        quoteMessageTrigger,
        focusTrigger,
        requestQuote,
        publicData,
        isLoadingPublicData,
        refreshPublicData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
