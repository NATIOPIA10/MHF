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
import {loadDb} from '../admin/api/mockDb';
import type {Ad} from '../data/adsData';
import {
  DEFAULT_PUBLIC_SITE_DATA,
  EMPTY_LIVE_PUBLIC_DATA,
  fetchPublicSiteBootstrap,
  type PublicSiteData,
} from '../data/publicSiteApi';
import {updateFavicon} from '../utils/formatters';

function getPreviewPublicDataWithLiveMockAds(): PublicSiteData {
  try {
    const db = loadDb();
    const activeRows = db.ads.filter((ad) => !ad.deletedAt);
    const total = activeRows.length;
    const mappedAds: Ad[] = activeRows.map((ad, idx) => ({
      id: ad.id,
      title: {
        en: ad.title.en,
        am: ad.title.am || ad.title.en,
      },
      text: {
        en: ad.body.en,
        am: ad.body.am || ad.body.en,
      },
      ctaLabel: {
        en: 'Learn More',
        am: 'ተጨማሪ ይመልከቱ',
      },
      linkUrl: ad.linkUrl || '#contact',
      image: ad.image ?? '',
      placement: ad.placement,
      startsAt: `${ad.startDate}T00:00:00`,
      endsAt: `${ad.endDate}T23:59:59`,
      isActive: ad.active,
      priority: Math.max(1, (total - idx) * 10),
    }));
    const mockValues = db.settings.companyProfile.values?.length
      ? db.settings.companyProfile.values.map((v) => ({
          id: v.id,
          titleEn: v.title.en,
          titleAm: v.title.am || v.title.en,
          descriptionEn: v.description.en,
          descriptionAm: v.description.am || v.description.en,
        }))
      : DEFAULT_PUBLIC_SITE_DATA.companyProfile.values;

    const firstTeam = db.settings.companyProfile.team[0];

    return {
      ...DEFAULT_PUBLIC_SITE_DATA,
      brand: {
        ...DEFAULT_PUBLIC_SITE_DATA.brand,
        licenseName: db.settings.licenseName?.trim() || DEFAULT_PUBLIC_SITE_DATA.brand.licenseName,
        establishedEc:
          db.settings.establishedEc?.trim() || DEFAULT_PUBLIC_SITE_DATA.brand.establishedEc,
        experienceYears: db.settings.companyProfile.yearsExperience
          ? `${db.settings.companyProfile.yearsExperience}+`
          : DEFAULT_PUBLIC_SITE_DATA.brand.experienceYears,
        generalManagerEn: firstTeam?.name.en || DEFAULT_PUBLIC_SITE_DATA.brand.generalManagerEn,
        generalManagerAm: firstTeam?.name.am || DEFAULT_PUBLIC_SITE_DATA.brand.generalManagerAm,
        generalManagerRoleEn:
          firstTeam?.role.en || DEFAULT_PUBLIC_SITE_DATA.brand.generalManagerRoleEn,
        generalManagerRoleAm:
          firstTeam?.role.am || DEFAULT_PUBLIC_SITE_DATA.brand.generalManagerRoleAm,
        generalManagerPhoto:
          firstTeam?.photo || DEFAULT_PUBLIC_SITE_DATA.brand.generalManagerPhoto,
        logo: db.settings.logo || DEFAULT_PUBLIC_SITE_DATA.brand.logo,
      },
      companyProfile: {
        ...DEFAULT_PUBLIC_SITE_DATA.companyProfile,
        overviewEn:
          db.settings.companyProfile.story.en ||
          DEFAULT_PUBLIC_SITE_DATA.companyProfile.overviewEn,
        overviewAm:
          db.settings.companyProfile.story.am ||
          DEFAULT_PUBLIC_SITE_DATA.companyProfile.overviewAm,
        missionEn:
          db.settings.companyProfile.mission.en ||
          DEFAULT_PUBLIC_SITE_DATA.companyProfile.missionEn,
        missionAm:
          db.settings.companyProfile.mission.am ||
          DEFAULT_PUBLIC_SITE_DATA.companyProfile.missionAm,
        visionEn:
          db.settings.companyProfile.vision.en ||
          DEFAULT_PUBLIC_SITE_DATA.companyProfile.visionEn,
        visionAm:
          db.settings.companyProfile.vision.am ||
          DEFAULT_PUBLIC_SITE_DATA.companyProfile.visionAm,
        trackRecordEn:
          db.settings.companyProfile.trackRecord?.en ||
          DEFAULT_PUBLIC_SITE_DATA.companyProfile.trackRecordEn,
        trackRecordAm:
          db.settings.companyProfile.trackRecord?.am ||
          DEFAULT_PUBLIC_SITE_DATA.companyProfile.trackRecordAm,
        realEstateProjects: db.settings.companyProfile.realEstateProjects?.trim()
          ? db.settings.companyProfile.realEstateProjects
              .split(/[\r\n,]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : DEFAULT_PUBLIC_SITE_DATA.companyProfile.realEstateProjects,
        addisAreas: db.settings.companyProfile.addisAreas?.trim()
          ? db.settings.companyProfile.addisAreas
              .split(/[\r\n,]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : DEFAULT_PUBLIC_SITE_DATA.companyProfile.addisAreas,
        regionalCities: db.settings.companyProfile.regionalCities?.trim()
          ? db.settings.companyProfile.regionalCities
              .split(/[\r\n,]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : DEFAULT_PUBLIC_SITE_DATA.companyProfile.regionalCities,
        values: mockValues,
      },
      ads: mappedAds,
    };
  } catch {
    return DEFAULT_PUBLIC_SITE_DATA;
  }
}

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
  if (typeof window === 'undefined') return 'dark';
  const stored = window.localStorage.getItem('mf-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return 'dark';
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
  const [publicData, setPublicData] = useState<PublicSiteData>(() =>
    import.meta.env.VITE_USE_PHP_API === 'false'
      ? getPreviewPublicDataWithLiveMockAds()
      : EMPTY_LIVE_PUBLIC_DATA,
  );
  const [isPhpBackend, setIsPhpBackend] = useState<boolean>(() => isPhpBackendActive());
  const [isLoadingPublicData, setIsLoadingPublicData] = useState<boolean>(
    import.meta.env.VITE_USE_PHP_API !== 'false',
  );

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('mf-theme', theme);
  }, [theme]);

  useEffect(() => {
    updateFavicon(publicData.brand.logo);
  }, [publicData.brand.logo]);

  const refreshPublicData = useCallback(async () => {
    const phpActive = await detectPhpBackend();
    setIsPhpBackend(phpActive);
    if (!phpActive) {
      setPublicData(getPreviewPublicDataWithLiveMockAds());
      setIsLoadingPublicData(false);
      return;
    }
    setIsLoadingPublicData(true);
    try {
      const next = await fetchPublicSiteBootstrap({strictLive: true});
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
        setPublicData(getPreviewPublicDataWithLiveMockAds());
        setIsLoadingPublicData(false);
        return;
      }
      void fetchPublicSiteBootstrap({strictLive: true}).then((next) => {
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
