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
import {parseProjectTrades, type ProjectItem} from '../data/finishingData';
import {
  DEFAULT_PUBLIC_SITE_DATA,
  EMPTY_LIVE_PUBLIC_DATA,
  fetchPublicSiteBootstrap,
  normalizeSocialPostsToReels,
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

    const materialMap = new Map(
      db.materials
        .filter((m) => !m.deletedAt && m.status === 'published')
        .map((m) => [m.id, m] as const),
    );
    const mappedSuppliers = db.suppliers
      .filter((s) => !s.deletedAt && s.status === 'published')
      .map((s) => {
        const linkedMats = db.prices
          .filter((pr) => !pr.deletedAt && pr.supplierId === s.id)
          .map((pr) => materialMap.get(pr.materialId))
          .filter((m): m is NonNullable<typeof m> => Boolean(m));
        const matEn = Array.from(new Set(linkedMats.map((m) => m.name.en)));
        const matAm = Array.from(new Set(linkedMats.map((m) => m.name.am || m.name.en)));
        return {
          id: s.id,
          name: {en: s.name.en, am: s.name.am || s.name.en},
          category: s.category,
          description: {
            en: s.description.en,
            am: s.description.am || s.description.en,
          },
          materials: {en: matEn, am: matAm},
          linkType: s.linkType,
          phone: s.phone,
          email: s.email,
          website: s.website,
          logo: s.logo,
          address: {
            en: s.address.en,
            am: s.address.am || s.address.en,
          },
          since: s.since >= 1901 ? s.since : 0,
          featured: s.featured,
        };
      });

    const mappedPartners = db.partners
      .filter((p) => !p.deletedAt && p.status === 'published')
      .map((p) => ({
        id: p.id,
        name: {en: p.name.en, am: p.name.am || p.name.en},
        description: {
          en: p.description.en,
          am: p.description.am || p.description.en,
        },
        specialty: p.specialty,
        linkType: p.linkType,
        phone: p.phone,
        email: p.email || undefined,
        website: p.website,
        logo: p.logo,
        address: {
          en: p.address.en,
          am: p.address.am || p.address.en,
        },
        since: p.since >= 1901 ? p.since : 0,
        featured: p.featured,
      }));

    const mappedFaqs = (db.faqs ?? [])
      .filter((f) => !f.deletedAt && f.status === 'published')
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((f) => ({
        id: f.id,
        category: f.category,
        questionEn: f.question.en,
        questionAm: f.question.am || f.question.en,
        answerEn: f.answer.en,
        answerAm: f.answer.am || f.answer.en,
        highlightEn: f.highlight.en,
        highlightAm: f.highlight.am || f.highlight.en,
        actionType: f.actionType,
        sortOrder: f.sortOrder,
      }));

    const mappedMaterials = db.materials
      .filter((m) => !m.deletedAt && m.status === 'published')
      .map((m) => ({
        id: m.id,
        categoryId: (m.categoryId || 'cement') as PublicSiteData['materials'][number]['categoryId'],
        name: {en: m.name.en, am: m.name.am || m.name.en},
        brand: m.brand,
        spec: {en: m.spec.en, am: m.spec.am || m.spec.en},
        unit: {en: m.unit.en, am: m.unit.am || m.unit.en},
        description: {
          en: m.description.en,
          am: m.description.am || m.description.en,
        },
        imageInitials: m.imageInitials,
        image: m.image || undefined,
      }));

    const mappedPrices = db.prices
      .filter((pr) => !pr.deletedAt)
      .map((pr) => ({
        materialId: pr.materialId,
        supplierId: pr.supplierId,
        priceETB: pr.priceETB,
        inStock: pr.inStock,
        minOrder: pr.minOrder,
        updatedAt: pr.updatedAt,
      }));

    const mappedEstimatorConfig = db.estimatorConfig
      ? {
          ...db.estimatorConfig,
          trades: db.estimatorConfig.trades
            .filter((tr) => tr.active !== false)
            .sort((a, b) => a.sortOrder - b.sortOrder),
        }
      : DEFAULT_PUBLIC_SITE_DATA.estimatorConfig;

    const mappedProjects: ProjectItem[] = (db.projects ?? [])
      .filter((p) => !p.deletedAt && p.status === 'published')
      .sort((a, b) => (a.galleryOrder ?? 0) - (b.galleryOrder ?? 0))
      .map((p): ProjectItem => {
        const parsedTrade = parseProjectTrades(p.trade);
        const validImages = (p.images ?? []).filter((src) => Boolean(src && src.trim()));
        const coverCandidate = validImages[p.coverIndex] ?? validImages[0] ?? '';
        const orderedImages = Array.from(
          new Set([coverCandidate, ...validImages].filter(Boolean)),
        );
        return {
          id: p.id,
          title: p.title.en,
          titleAm: p.title.am || p.title.en,
          category: parsedTrade.category,
          filterCategories: parsedTrade.filterCategories,
          categoryLabel: parsedTrade.labelEn,
          categoryLabelAm: parsedTrade.labelAm,
          location: p.location,
          year: p.year,
          area: p.areaSqm > 0 ? `${p.areaSqm} m²` : '—',
          image: orderedImages[0] ?? '',
          images: orderedImages,
          featured: p.featured,
          workStatus: p.workStatus === 'ongoing' ? 'ongoing' : 'completed',
          progressPct:
            typeof p.progressPct === 'number' && Number.isFinite(p.progressPct)
              ? Math.max(0, Math.min(100, Math.round(p.progressPct)))
              : null,
          currentPhase: p.currentPhase?.en?.trim() || '',
          currentPhaseAm: p.currentPhase?.am?.trim() || p.currentPhase?.en?.trim() || '',
          showOnBanner: p.showOnBanner !== false,
          summary: p.description.en,
          summaryAm: p.description.am || p.description.en,
          trades: parsedTrade.tradesEn,
          tradesAm: parsedTrade.tradesAm,
        };
      });

    const previewBrand = {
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
    };

    const publishedSocialPosts = (db.socialPosts ?? [])
      .filter((s) => !s.deletedAt && s.status === 'published')
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((s) => ({
        id: s.id,
        platform: s.platform,
        url: s.url,
        videoId: s.videoId ?? null,
        thumbnailUrl: s.thumbnailUrl ?? null,
        caption: s.caption,
        featured: s.featured,
        sortOrder: s.sortOrder,
      }));
    const mappedReels =
      publishedSocialPosts.length > 0
        ? normalizeSocialPostsToReels(publishedSocialPosts, previewBrand, false)
        : DEFAULT_PUBLIC_SITE_DATA.tiktokReels;

    return {
      ...DEFAULT_PUBLIC_SITE_DATA,
      brand: previewBrand,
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
      projects: mappedProjects.length > 0 ? mappedProjects : DEFAULT_PUBLIC_SITE_DATA.projects,
      suppliers: mappedSuppliers,
      partners: mappedPartners,
      materials: mappedMaterials,
      prices: mappedPrices,
      ads: mappedAds,
      faqs: mappedFaqs,
      tiktokReels: mappedReels,
      estimatorConfig: mappedEstimatorConfig,
      pageVisibility: {
        properties: db.settings.pageVisibility?.properties !== false,
        materials: db.settings.pageVisibility?.materials !== false,
        partners: db.settings.pageVisibility?.partners !== false,
      },
    };
  } catch {
    return DEFAULT_PUBLIC_SITE_DATA;
  }
}

export type Lang = 'en' | 'am';
export type ThemeMode = 'light' | 'dark';

export interface QuoteRequestOptions {
  service?: string;
  trades?: string[];
  message?: string;
  inquiryType?: 'quote' | 'property';
  propertyId?: string;
  propertyType?: string;
  propertyCategory?: string;
  siteLocation?: string;
  areaSqm?: string;
  desiredStyle?: string;
}

export interface PrefilledInquiryMeta {
  inquiryType: 'quote' | 'property';
  propertyId?: string;
  propertyType?: string;
  propertyCategory?: string;
  siteLocation?: string;
  areaSqm?: string;
  desiredStyle?: string;
  trades?: string[];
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
        propertyCategory: options.propertyCategory,
        siteLocation: options.siteLocation,
        areaSqm: options.areaSqm,
        desiredStyle: options.desiredStyle,
      });
    } else if (
      options?.propertyType ||
      options?.propertyCategory ||
      options?.siteLocation ||
      options?.areaSqm ||
      options?.desiredStyle ||
      options?.trades?.length
    ) {
      setPrefilledInquiryMeta({
        inquiryType: 'quote',
        propertyType: options.propertyType,
        propertyCategory: options.propertyCategory,
        siteLocation: options.siteLocation,
        areaSqm: options.areaSqm,
        desiredStyle: options.desiredStyle,
        trades: options.trades,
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
