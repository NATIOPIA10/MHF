import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import {detectPhpBackend, isPhpBackendActive} from '../admin/api/mockApi';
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
  inquiryType?: 'quote' | 'property';
  propertyId?: string;
  propertyType?: string;
  areaSqm?: string;
}

export interface PrefilledInquiryMeta {
  inquiryType: 'quote' | 'property';
  propertyId?: string;
  propertyType?: string;
  areaSqm?: string;
}

interface AppContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  preselectedService: string | null;
  prefilledQuoteMessage: string | null;
  prefilledInquiryMeta: PrefilledInquiryMeta | null;
  clearPrefilledInquiryMeta: () => void;
  quoteMessageTrigger: number;
  focusTrigger: number;
  requestQuote: (options?: QuoteRequestOptions) => void;
  publicData: PublicSiteData;
  isLoadingPublicData: boolean;
  isPhpBackend: boolean;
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
  const [prefilledInquiryMeta, setPrefilledInquiryMeta] = useState<PrefilledInquiryMeta | null>(
    null,
  );
  const [quoteMessageTrigger, setQuoteMessageTrigger] = useState(0);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [publicData, setPublicData] = useState<PublicSiteData>(DEFAULT_PUBLIC_SITE_DATA);
  const [isPhpBackend, setIsPhpBackend] = useState<boolean>(() => isPhpBackendActive());
  const [isLoadingPublicData, setIsLoadingPublicData] = useState<boolean>(
    import.meta.env.VITE_USE_PHP_API !== 'false',
  );

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('mf-theme', theme);
  }, [theme]);

  const refreshPublicData = useCallback(async () => {
    const phpActive = await detectPhpBackend();
    setIsPhpBackend(phpActive);
    if (!phpActive) {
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
    let cancelled = false;
    setIsLoadingPublicData(true);

    void detectPhpBackend().then((phpActive) => {
      if (cancelled) return;
      setIsPhpBackend(phpActive);
      if (!phpActive) {
        setIsLoadingPublicData(false);
        return;
      }
      void fetchPublicSiteBootstrap().then((next) => {
        if (!cancelled) {
          setPublicData(next);
          setIsLoadingPublicData(false);
        }
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const clearPrefilledInquiryMeta = useCallback(() => {
    setPrefilledInquiryMeta(null);
  }, []);

  const requestQuote = useCallback((options?: QuoteRequestOptions) => {
    if (options?.service) {
      setPreselectedService(options.service);
    }
    if (options?.inquiryType === 'property') {
      setPrefilledInquiryMeta({
        inquiryType: 'property',
        propertyId: options.propertyId,
        propertyType: options.propertyType,
        areaSqm: options.areaSqm,
      });
    } else {
      setPrefilledInquiryMeta(null);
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
        prefilledInquiryMeta,
        clearPrefilledInquiryMeta,
        quoteMessageTrigger,
        focusTrigger,
        requestQuote,
        publicData,
        isLoadingPublicData,
        isPhpBackend,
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
