import {type FormEvent, useEffect, useMemo, useRef, useState} from 'react';
import {AlertCircle, CheckCircle2, Mail, MapPin, Phone, Send} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useAppContext} from '../context/AppContext';
import {submitPublicInquiryToPhp} from '../admin/api/phpApi';
import {DEFAULT_ESTIMATOR_CONFIG} from '../data/finishingData';
import {SocialLinks} from './SocialLinks';

interface ContactSectionProps {
  lang: 'en' | 'am';
  preselectedService: string | null;
  prefilledMessage?: string | null;
  messageTrigger?: number;
  focusTrigger: number;
}

const PROPERTY_TYPES = [
  {value: 'Condominium', labelEn: 'Condominium', labelAm: 'ኮንዶሚኒየም'},
  {value: 'Apartment', labelEn: 'Apartment', labelAm: 'አፓርትመንት'},
  {value: 'Villa', labelEn: 'Private Villa / House', labelAm: 'ቪላ / የግል መኖሪያ'},
  {value: 'G+1 / G+2', labelEn: 'G+1 / G+2 Building', labelAm: 'G+1 / G+2 ህንፃ'},
  {value: 'G+3+', labelEn: 'G+3 / G+4 / G+5+ Building', labelAm: 'G+3 / G+4 / G+5+ ህንፃ'},
  {value: 'Commercial', labelEn: 'Commercial / Office / Shop', labelAm: 'የንግድ / ቢሮ / ሱቅ'},
  {value: 'Land', labelEn: 'Land / Plot', labelAm: 'መሬት / ቦታ'},
  {value: 'Renovation', labelEn: 'Remodel / Renovation', labelAm: 'እድሳት'},
];

const PROPERTY_CATEGORIES = [
  {value: 'Residential', labelEn: 'Residential', labelAm: 'የመኖሪያ'},
  {value: 'Commercial', labelEn: 'Commercial', labelAm: 'የንግድ'},
  {value: 'Mixed-Use', labelEn: 'Mixed-Use', labelAm: 'ድብልቅ (መኖሪያና ንግድ)'},
] as const;

const DESIRED_STYLES = [
  {
    value: 'Medium / Standard',
    labelEn: 'Medium / Standard',
    labelAm: 'መካከለኛ / መደበኛ',
    hintEn: 'Clean, durable modern finishes',
    hintAm: 'ጥራት ያለው መደበኛ ፊኒሺንግ',
  },
  {
    value: 'Classic',
    labelEn: 'Classic',
    labelAm: 'ክላሲክ (Classic)',
    hintEn: 'Timeless cornice, moldings & warm tones',
    hintAm: 'ኮርኒስ እና ባህላዊ-ዘመናዊ ውበት',
  },
  {
    value: 'Luxury',
    labelEn: 'Luxury',
    labelAm: 'ላግዠሪ / ልዩ (Luxury)',
    hintEn: 'Imported stone, designer lights & ADOLIS/SILCOT',
    hintAm: 'ልዩ የውጭ ማቴሪያሎች እና ዲኮሬቲቭ ስራ',
  },
] as const;

const LOCATION_SUGGESTIONS = [
  'Addis Ababa — Bole',
  'Addis Ababa — Lebu',
  'Addis Ababa — CMC',
  'Addis Ababa — Ayat',
  'Addis Ababa — Jemo',
  'Addis Ababa — Bulbula',
  'Addis Ababa — Gerji',
  'Addis Ababa — Piazza',
  'Adama',
  'Dire Dawa',
  'Ambo',
  'Harar',
  'Hawassa',
];

interface FormErrors {
  name?: string;
  phone?: string;
  email?: string;
  siteLocation?: string;
  areaSize?: string;
  trades?: string;
}

export function ContactSection({
  lang,
  preselectedService,
  prefilledMessage,
  messageTrigger = 0,
  focusTrigger,
}: ContactSectionProps) {
  const {publicData, isPhpBackend, prefilledInquiryMeta, clearPrefilledInquiryMeta} = useAppContext();
  const brand = publicData.brand;
  const nameInputRef = useRef<HTMLInputElement>(null);

  const tradeOptions = useMemo(() => {
    const sourceTrades =
      publicData.estimatorConfig.trades.length > 0
        ? publicData.estimatorConfig.trades
        : DEFAULT_ESTIMATOR_CONFIG.trades;
    const active = sourceTrades
      .filter((t) => t.active !== false)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((t, idx) => ({
        id: t.id,
        numberCode: t.numberCode?.trim() || String(t.sortOrder || idx + 1).padStart(2, '0'),
        labelEn: t.labelEn,
        labelAm: t.labelAm,
      }));
    return [
      ...active,
      {
        id: 'Full Turnkey Finishing',
        numberCode: '',
        labelEn: 'Full Turnkey Finishing (All 10)',
        labelAm: 'ሙሉ ፊኒሺንግ (ሁሉም 10)',
      },
    ];
  }, [publicData.estimatorConfig.trades]);

  const defaultTradeId = tradeOptions[0]?.id ?? 'gypsum-board';

  const gmName = (lang === 'en' ? brand.generalManagerEn : brand.generalManagerAm).trim();
  const gmRole =
    (lang === 'en' ? brand.generalManagerRoleEn : brand.generalManagerRoleAm)?.trim() ||
    (lang === 'en' ? 'General Manager' : 'ዋና ስራ አስኪያጅ');
  const gmPhoto = brand.generalManagerPhoto?.trim()
    ? brand.generalManagerPhoto.trim()
    : isPhpBackend
      ? ''
      : '/assets/aistudio/photo_2026-12-03_13-17-24_25cb5e1e.jpg';
  const officeAddress = (lang === 'en' ? brand.officeAddressEn : brand.officeAddressAm).trim();
  const officeHours = (lang === 'en' ? brand.officeHoursEn : brand.officeHoursAm).trim();
  const hasEnabledSocials = publicData.socialLinks.some((s) => s.enabled && s.url);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [siteLocation, setSiteLocation] = useState('');
  const [propertyType, setPropertyType] = useState('Apartment');
  const [propertyCategory, setPropertyCategory] = useState('Residential');
  const [areaSize, setAreaSize] = useState('');
  const [desiredStyle, setDesiredStyle] = useState('Medium / Standard');
  const [inquiryType, setInquiryType] = useState<'quote' | 'property'>('quote');
  const [linkedPropertyId, setLinkedPropertyId] = useState<string | undefined>(undefined);
  const [selectedTrades, setSelectedTrades] = useState<string[]>([defaultTradeId]);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  // Sync initial selection when estimatorConfig loads asynchronously
  useEffect(() => {
    const validIds = new Set(tradeOptions.map((t) => t.id));
    setSelectedTrades((prev) => {
      const valid = prev.filter((id) => validIds.has(id));
      return valid.length > 0 ? valid : [defaultTradeId];
    });
  }, [tradeOptions, defaultTradeId]);

  useEffect(() => {
    if (preselectedService) {
      const normalized = preselectedService.toLowerCase();
      const match =
        tradeOptions.find((t) => t.id.toLowerCase() === normalized) ??
        tradeOptions.find((t) => t.labelEn.toLowerCase() === normalized) ??
        tradeOptions.find((t) => {
          const keywords = t.labelEn
            .toLowerCase()
            .split(/[\s&/(),]+/)
            .filter((w) => w.length > 2);
          return keywords.some((kw) => normalized.includes(kw));
        }) ??
        (normalized.includes('aluminum')
          ? tradeOptions.find((t) => t.id === 'aluminium-window-door')
          : normalized.includes('plumbing')
            ? tradeOptions.find((t) => t.id === 'sanitary-work')
            : normalized.includes('paint')
              ? tradeOptions.find((t) => t.id === 'internal-painting')
              : normalized.includes('tile') || normalized.includes('tiling')
                ? tradeOptions.find((t) => t.id === 'ceramic-skirting')
                : undefined);

      if (match) {
        setSelectedTrades((prev) => (prev.includes(match.id) ? prev : [...prev, match.id]));
      }
      setSubmittedRef(null);
    }
  }, [preselectedService, tradeOptions]);

  useEffect(() => {
    if (messageTrigger > 0 && prefilledMessage) {
      setMessage(prefilledMessage);
      setSubmittedRef(null);
    }
  }, [prefilledMessage, messageTrigger]);

  useEffect(() => {
    if (prefilledInquiryMeta?.inquiryType === 'property') {
      setInquiryType('property');
      setLinkedPropertyId(prefilledInquiryMeta.propertyId);
      if (prefilledInquiryMeta.propertyType) {
        setPropertyType(prefilledInquiryMeta.propertyType);
      }
      if (prefilledInquiryMeta.propertyCategory) {
        setPropertyCategory(prefilledInquiryMeta.propertyCategory);
      }
      if (prefilledInquiryMeta.siteLocation) {
        setSiteLocation(prefilledInquiryMeta.siteLocation);
      }
      if (prefilledInquiryMeta.areaSqm !== undefined) {
        setAreaSize(prefilledInquiryMeta.areaSqm);
      }
      if (prefilledInquiryMeta.desiredStyle) {
        setDesiredStyle(prefilledInquiryMeta.desiredStyle);
      }
      setSubmittedRef(null);
    } else if (prefilledInquiryMeta?.inquiryType === 'quote') {
      setInquiryType('quote');
      setLinkedPropertyId(undefined);
      if (prefilledInquiryMeta.propertyType) {
        setPropertyType(prefilledInquiryMeta.propertyType);
      }
      if (prefilledInquiryMeta.propertyCategory) {
        setPropertyCategory(prefilledInquiryMeta.propertyCategory);
      }
      if (prefilledInquiryMeta.siteLocation) {
        setSiteLocation(prefilledInquiryMeta.siteLocation);
      }
      if (prefilledInquiryMeta.areaSqm !== undefined) {
        setAreaSize(prefilledInquiryMeta.areaSqm);
      }
      if (prefilledInquiryMeta.desiredStyle) {
        setDesiredStyle(prefilledInquiryMeta.desiredStyle);
      }
      if (prefilledInquiryMeta.trades && prefilledInquiryMeta.trades.length > 0) {
        const validIds = new Set(tradeOptions.map((t) => t.id));
        const filtered = prefilledInquiryMeta.trades.filter((t) => validIds.has(t));
        if (filtered.length > 0) {
          setSelectedTrades(filtered);
        }
      }
      setSubmittedRef(null);
    } else if (prefilledInquiryMeta === null && messageTrigger > 0) {
      setInquiryType('quote');
      setLinkedPropertyId(undefined);
    }
  }, [prefilledInquiryMeta, messageTrigger, tradeOptions]);

  useEffect(() => {
    if (focusTrigger > 0) {
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 350);
    }
  }, [focusTrigger]);

  const handlePropertyTypeChange = (nextType: string) => {
    setPropertyType(nextType);
    if (nextType === 'Commercial') {
      setPropertyCategory('Commercial');
    } else if (nextType === 'Condominium' || nextType === 'Apartment' || nextType === 'Villa') {
      setPropertyCategory('Residential');
    }
  };

  const toggleTrade = (tradeId: string) => {
    setSelectedTrades((prev) =>
      prev.includes(tradeId) ? prev.filter((item) => item !== tradeId) : [...prev, tradeId],
    );
    if (errors.trades) {
      setErrors((prev) => ({...prev, trades: undefined}));
    }
  };

  const tradeLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const opt of tradeOptions) {
      const label = opt.numberCode
        ? `${opt.numberCode}. ${lang === 'en' ? opt.labelEn : opt.labelAm}`
        : lang === 'en'
          ? opt.labelEn
          : opt.labelAm;
      map.set(opt.id, label);
    }
    return map;
  }, [tradeOptions, lang]);

  const validate = (): boolean => {
    const nextErrors: FormErrors = {};

    if (name.trim().length < 2) {
      nextErrors.name =
        lang === 'en' ? 'Please enter your full name.' : 'እባክዎ ሙሉ ስምዎን ያስገቡ።';
    }

    const cleanedPhone = phone.replace(/[\s\-()]/g, '');
    if (!/^\+?\d{9,15}$/.test(cleanedPhone)) {
      nextErrors.phone =
        lang === 'en'
          ? 'Enter a valid phone number (e.g. +251 960 131 020).'
          : 'እባክዎ ትክክለኛ ስልክ ቁጥር ያስገቡ (ለምሳሌ +251 960 131 020)።';
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email =
        lang === 'en' ? 'Please enter a valid email address.' : 'እባክዎ ትክክለኛ ኢሜይል ያስገቡ።';
    }

    if (inquiryType !== 'property' && siteLocation.trim().length < 2) {
      nextErrors.siteLocation =
        lang === 'en'
          ? 'Please enter the site location (e.g. Addis Ababa, Adama, Dire Dawa).'
          : 'እባክዎ የግንባታው ቦታ ይግለጹ (ለምሳሌ አዲስ አበባ፣ አዳማ፣ ድሬዳዋ)።';
    }

    if (inquiryType !== 'property') {
      const parsedArea = Number(areaSize.trim());
      if (!areaSize.trim() || !Number.isFinite(parsedArea) || parsedArea <= 0) {
        nextErrors.areaSize =
          lang === 'en'
            ? 'Please fill in the building footprint area in m².'
            : 'እባክዎ የህንፃውን ስፋት በm² ያስገቡ።';
      }
    }

    if (inquiryType !== 'property' && selectedTrades.length === 0) {
      nextErrors.trades =
        lang === 'en'
          ? 'Select at least one service in your scope of work.'
          : 'በሚፈልጉት የስራ ወሰን ውስጥ ቢያንስ አንድ አገልግሎት ይምረጡ።';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate() || submitting) return;

    setSubmitError(null);

    const submittedTradeLabels = selectedTrades.map((id) => tradeLabelMap.get(id) ?? id);
    const trimmedLocation = siteLocation.trim();
    const trimmedArea = areaSize.trim();

    if (isPhpBackend) {
      setSubmitting(true);
      try {
        const created = await submitPublicInquiryToPhp({
          type: inquiryType,
          propertyId: linkedPropertyId,
          customerName: name.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          siteLocation: trimmedLocation || undefined,
          trades: submittedTradeLabels,
          propertyType,
          propertyCategory,
          areaSqm: trimmedArea || undefined,
          desiredStyle,
          message:
            message.trim() ||
            (inquiryType === 'property'
              ? 'Property viewing / purchase inquiry submitted via website.'
              : `Construction services inquiry — ${submittedTradeLabels.join(', ')}`),
          sourcePage:
            linkedPropertyId && inquiryType === 'property'
              ? `/properties/${linkedPropertyId}`
              : window.location.pathname || '/',
        });
        setSubmittedRef(
          created.referenceCode || `MF-${new Date().getFullYear()}-${String(created.id).padStart(4, '0')}`,
        );
      } catch (err) {
        setSubmitError(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Unable to submit your inquiry right now. Please call our direct line.'
              : 'ጥያቄዎን አሁን መላክ አልተቻለም። እባክዎ በቀጥታ ስልካችን ይደውሉ።',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const code = `MF-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    setSubmittedRef(code);
  };

  const handleReset = () => {
    setName('');
    setPhone('');
    setEmail('');
    setSiteLocation('');
    setPropertyType('Apartment');
    setPropertyCategory('Residential');
    setAreaSize('');
    setDesiredStyle('Medium / Standard');
    setMessage('');
    setInquiryType('quote');
    setLinkedPropertyId(undefined);
    clearPrefilledInquiryMeta();
    setSelectedTrades([defaultTradeId]);
    setErrors({});
    setSubmitError(null);
    setSubmittedRef(null);
  };

  return (
    <section id="contact" className="w-full px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        {/* Left column: Direct business & consultation info */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/60 bg-[#FAF9F6]/72 p-5 shadow-sm backdrop-blur-md sm:p-7 lg:col-span-5 dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:shadow-none dark:backdrop-blur-none">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#A16207] dark:text-[#FACC15]">
              {lang === 'en'
                ? 'Inquiry for Construction Services'
                : 'የግንባታ እና ፊኒሺንግ አገልግሎት መጠየቂያ'}
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
              {lang === 'en'
                ? 'Schedule a site visit or request an estimate.'
                : 'የቦታ ጉብኝት ወይም የዋጋ ግምት ይጠይቁ።'}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-300">
              {lang === 'en'
                ? 'Share your site location, property type, building footprint area (m²), desired style, and scope of work. Our engineering team reviews every inquiry and responds promptly for on-site inspection.'
                : 'የቦታውን አድራሻ፣ የህንፃውን አይነት፣ የመሬት ስፋቱን (m²)፣ የሚፈልጉትን ስታይል እና የሥራ ወሰን ይላኩልን። የምህንድስና ቡድናችን በአጭር ጊዜ ውስጥ በመመለስ የቦታ ጉብኝትና የዋጋ ግምት ያዘጋጃል።'}
            </p>

            <div className="mt-8 space-y-5 border-t border-stone-200 pt-6 dark:border-stone-800">
              {(gmName || gmPhoto) && (
                <div className="flex items-center gap-3.5">
                  {gmPhoto && (
                    <img
                      src={gmPhoto}
                      alt={gmName ? `${gmName}, ${gmRole}` : brand.name}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 shrink-0 rounded-full border border-stone-900/15 object-cover object-top dark:border-white/20"
                    />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-[#141413] dark:text-white">
                      {gmName ? `${gmRole} · ${gmName}` : gmRole}
                    </p>
                    {brand.experienceYears && (
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {lang === 'en'
                          ? `${brand.experienceYears} years experience · Addis Ababa & regional sites`
                          : `ከ${brand.experienceYears} ዓመት በላይ ልምድ · አዲስ አበባ እና የክልል ከተሞች`}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {brand.phoneRaw && brand.phoneDisplay && (
                <div>
                  <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    {lang === 'en' ? 'Direct Phone Line' : 'ቀጥታ ስልክ'}
                  </p>
                  <a
                    href={`tel:${brand.phoneRaw}`}
                    className="mt-1 inline-flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-[#141413] tabular-nums transition-colors hover:text-[#0284C7] sm:text-2xl dark:text-white dark:hover:text-[#FACC15]"
                  >
                    <Phone className="h-5 w-5 text-[#CA8A04] dark:text-[#FACC15]" />
                    <span>{brand.phoneDisplay}</span>
                  </a>
                </div>
              )}

              {brand.email?.trim() && (
                <div className="rounded-xl border border-[#0284C7]/35 bg-[#E0F2FE]/65 p-3.5 dark:border-[#38BDF8]/35 dark:bg-[#38BDF8]/[0.12]">
                  <p className="text-xs font-semibold text-[#0369A1] dark:text-[#7DD3FC]">
                    {lang === 'en' ? 'Official Email' : 'ኦፊሴላዊ ኢሜይል'}
                  </p>
                  <a
                    href={`mailto:${brand.email.trim()}`}
                    className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-[#141413] break-all transition-colors hover:text-[#0284C7] dark:text-white dark:hover:text-[#38BDF8]"
                  >
                    <Mail className="h-4 w-4 shrink-0 text-[#0284C7] dark:text-[#38BDF8]" />
                    <span>{brand.email.trim()}</span>
                  </a>
                </div>
              )}

              {hasEnabledSocials && (
                <div>
                  <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    {lang === 'en' ? 'Social Media' : 'ማህበራዊ ሚዲያ'}
                  </p>
                  <SocialLinks lang={lang} variant="default" className="mt-2.5" />
                </div>
              )}

              {(officeAddress || officeHours) && (
                <div>
                  <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    {lang === 'en' ? 'Main Address' : 'ዋና አድራሻ'}
                  </p>
                  {officeAddress && (
                    <p className="mt-1 text-sm font-medium text-stone-800 dark:text-stone-200">
                      {officeAddress}
                    </p>
                  )}
                  {officeHours && (
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                      {officeHours}
                    </p>
                  )}
                  <a
                    href="https://www.google.com/maps/dir/?api=1&destination=8.952469,38.715724"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-block font-mono text-xs text-[#0284C7] transition-colors hover:underline dark:text-[#38BDF8]"
                  >
                    8°57&apos;08.9&quot;N 38°42&apos;56.6&quot;E
                  </a>
                </div>
              )}

              {(brand.licenseName || brand.establishedEc) && (
                <div>
                  <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    {lang === 'en' ? 'Business License Name' : 'የንግድ ፈቃድ ስም'}
                  </p>
                  <p className="mt-1 text-sm font-medium text-stone-800 dark:text-stone-200">
                    {[
                      brand.licenseName,
                      brand.establishedEc
                        ? lang === 'en'
                          ? `Est. ${brand.establishedEc}`
                          : brand.establishedEc
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right column: Interactive Inquiry Form */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-stone-900/10 bg-white/75 p-5 shadow-sm backdrop-blur-md sm:p-8 dark:border-white/15 dark:bg-white/[0.04]">
            <AnimatePresence mode="wait">
              {submittedRef ? (
                <motion.div
                  key="submitted"
                  initial={{opacity: 0, y: 12}}
                  animate={{opacity: 1, y: 0}}
                  exit={{opacity: 0, y: -12}}
                  transition={{duration: 0.25, ease: [0.16, 1, 0.3, 1]}}
                  className="py-4"
                >
                  <div className="flex items-center gap-3 text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-6 w-6 shrink-0" />
                    <span className="text-sm font-semibold">
                      {lang === 'en' ? 'Inquiry Recorded' : 'ጥያቄዎ በተሳካ ሁኔታ ተመዝግቧል'}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-2xl font-semibold tracking-tight text-[#141413] dark:text-white">
                    {lang === 'en'
                      ? `Thank you, ${name}.`
                      : `እናመሰግናለን፣ ${name}።`}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                    {lang === 'en'
                      ? 'Your construction service inquiry is ready. You can also reach our site supervisor immediately by calling the direct line below with your reference number.'
                      : 'የግንባታና ፊኒሺንግ ጥያቄዎ ተዘጋጅቷል። ለፈጣን ምላሽ ከታች ባለው ስልክ ቁጥር በመደወል የማጣቀሻ ቁጥርዎን ማሳወቅ ይችላሉ።'}
                  </p>

                  <div className="mt-6 rounded-xl border border-[#0284C7]/45 bg-[#E0F2FE]/70 p-4 text-sm backdrop-blur-sm dark:border-[#38BDF8]/45 dark:bg-[#38BDF8]/[0.14]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0284C7]/20 pb-3 dark:border-[#38BDF8]/20">
                      <span className="text-stone-700 dark:text-stone-200">
                        {lang === 'en' ? 'Reference Code' : 'የማጣቀሻ ቁጥር'}
                      </span>
                      <span className="font-mono font-bold text-[#0369A1] tabular-nums dark:text-[#7DD3FC]">
                        {submittedRef}
                      </span>
                    </div>
                    <div className="mt-3 space-y-1.5 text-xs text-stone-600 dark:text-stone-300">
                      {siteLocation.trim() && (
                        <p>
                          <strong className="font-medium text-stone-800 dark:text-stone-100">
                            {lang === 'en' ? 'Site Location: ' : 'የቦታ አድራሻ: '}
                          </strong>
                          {siteLocation.trim()}
                        </p>
                      )}
                      <p>
                        <strong className="font-medium text-stone-800 dark:text-stone-100">
                          {lang === 'en' ? 'Property & Footprint: ' : 'የህንፃ አይነት እና ስፋት: '}
                        </strong>
                        {propertyType}
                        {propertyCategory ? ` (${propertyCategory})` : ''}
                        {areaSize ? ` · ${areaSize} m²` : ''}
                      </p>
                      <p>
                        <strong className="font-medium text-stone-800 dark:text-stone-100">
                          {lang === 'en' ? 'Desired Style: ' : 'የሚፈለገው ስታይል: '}
                        </strong>
                        {desiredStyle}
                      </p>
                      <p>
                        <strong className="font-medium text-stone-800 dark:text-stone-100">
                          {lang === 'en' ? 'Scope of Work: ' : 'የሥራ ወሰን: '}
                        </strong>
                        {selectedTrades.map((id) => tradeLabelMap.get(id) ?? id).join(', ')}
                      </p>
                      <p>
                        <strong className="font-medium text-stone-800 dark:text-stone-100">
                          {lang === 'en' ? 'Callback Phone: ' : 'ስልክ: '}
                        </strong>
                        <span className="tabular-nums">{phone}</span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {brand.phoneRaw && brand.phoneDisplay && (
                      <a
                        href={`tel:${brand.phoneRaw}`}
                        className="group inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0284C7] hover:text-white sm:w-auto sm:rounded-lg dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
                      >
                        <Phone className="h-4 w-4 text-[#FACC15] transition-colors group-hover:text-white dark:text-[#141413] dark:group-hover:text-[#141413]" />
                        <span>
                          {lang === 'en' ? `Call ${brand.phoneDisplay}` : `ይደውሉ ${brand.phoneDisplay}`}
                        </span>
                      </a>
                    )}
                    <SocialLinks lang={lang} variant="default" />
                    <button
                      type="button"
                      onClick={handleReset}
                      className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] cursor-pointer sm:w-auto sm:rounded-lg dark:border-stone-700 dark:bg-[#171715] dark:text-stone-200 dark:hover:border-stone-600 dark:hover:bg-stone-800 dark:hover:text-white"
                    >
                      {lang === 'en' ? 'Send Another Inquiry' : 'ሌላ ጥያቄ ይላኩ'}
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.form
                  key="form"
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  onSubmit={handleSubmit}
                  noValidate
                  className="space-y-5"
                >
                  <div className="border-b border-stone-200 pb-3 dark:border-stone-800">
                    <h3 className="font-display text-lg font-semibold text-[#141413] dark:text-white">
                      {lang === 'en'
                        ? 'Inquiry for Construction Services'
                        : 'የግንባታ እና ፊኒሺንግ አገልግሎት መጠየቂያ'}
                    </h3>
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                      {lang === 'en'
                        ? 'Fill in your site location, property details, building footprint (m²), desired style, and required scope.'
                        : 'የግንባታውን ቦታ፣ የህንፃውን አይነት፣ የመሬት ስፋቱን (m²)፣ ስታይል እና የሚፈልጉትን ሥራ ይሙሉ።'}
                    </p>
                  </div>

                  {/* Contact Person */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                        {lang === 'en' ? 'Full Name *' : 'ሙሉ ስም *'}
                      </label>
                      <input
                        ref={nameInputRef}
                        id="contact-name"
                        type="text"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (errors.name) setErrors((p) => ({...p, name: undefined}));
                        }}
                        placeholder={lang === 'en' ? 'e.g. Dawit Bekele' : 'ለምሳሌ ዳዊት በቀለ'}
                        className={`mt-1.5 min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-base text-[#141413] outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15] ${
                          errors.name
                            ? 'border-red-500 bg-red-50/40 dark:border-red-500/80 dark:bg-red-950/30'
                            : 'border-stone-900/15 bg-white/50 dark:border-white/15 dark:bg-white/[0.04]'
                        }`}
                      />
                      {errors.name && (
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{errors.name}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="contact-phone" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                        {lang === 'en' ? 'Phone Number *' : 'ስልክ ቁጥር *'}
                      </label>
                      <input
                        id="contact-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (errors.phone) setErrors((p) => ({...p, phone: undefined}));
                        }}
                        placeholder="+251 960 131 020"
                        className={`mt-1.5 min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-base text-[#141413] tabular-nums outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15] ${
                          errors.phone
                            ? 'border-red-500 bg-red-50/40 dark:border-red-500/80 dark:bg-red-950/30'
                            : 'border-stone-900/15 bg-white/50 dark:border-white/15 dark:bg-white/[0.04]'
                        }`}
                      />
                      {errors.phone && (
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{errors.phone}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="contact-email" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                        {lang === 'en' ? 'Email (Optional)' : 'ኢሜይል (አማራጭ)'}
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (errors.email) setErrors((p) => ({...p, email: undefined}));
                        }}
                        placeholder="name@example.com"
                        className={`mt-1.5 min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-base text-[#141413] outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15] ${
                          errors.email
                            ? 'border-red-500 bg-red-50/40 dark:border-red-500/80 dark:bg-red-950/30'
                            : 'border-stone-900/15 bg-white/50 dark:border-white/15 dark:bg-white/[0.04]'
                        }`}
                      />
                      {errors.email && (
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{errors.email}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 1. Location of the site & Footprint Area */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                    <div className="sm:col-span-7">
                      <label htmlFor="contact-site-location" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                        {lang === 'en'
                          ? `1. Location of the site${inquiryType !== 'property' ? ' *' : ''}`
                          : `1. የግንባታው ቦታ${inquiryType !== 'property' ? ' *' : ''}`}
                      </label>
                      <div className="relative mt-1.5">
                        <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
                        <input
                          id="contact-site-location"
                          type="text"
                          list="mhf-site-locations"
                          value={siteLocation}
                          onChange={(e) => {
                            setSiteLocation(e.target.value);
                            if (errors.siteLocation) setErrors((p) => ({...p, siteLocation: undefined}));
                          }}
                          placeholder={
                            lang === 'en'
                              ? 'e.g. Addis Ababa (Lebu / Bole), Adama, Dire Dawa'
                              : 'ለምሳሌ አዲስ አበባ (ለቡ / ቦሌ)፣ አዳማ፣ ድሬዳዋ'
                          }
                          className={`min-h-[44px] w-full rounded-lg border py-2.5 pr-3.5 pl-9 text-base text-[#141413] outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15] ${
                            errors.siteLocation
                              ? 'border-red-500 bg-red-50/40 dark:border-red-500/80 dark:bg-red-950/30'
                              : 'border-stone-900/15 bg-white/50 dark:border-white/15 dark:bg-white/[0.04]'
                          }`}
                        />
                        <datalist id="mhf-site-locations">
                          {LOCATION_SUGGESTIONS.map((loc) => (
                            <option key={loc} value={loc} />
                          ))}
                        </datalist>
                      </div>
                      {errors.siteLocation && (
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{errors.siteLocation}</span>
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-5">
                      <label htmlFor="contact-area" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                        {lang === 'en'
                          ? `3. Footprint area of the building (m²)${inquiryType !== 'property' ? ' *' : ''}`
                          : `3. የህንፃው የመሬት ስፋት (m²)${inquiryType !== 'property' ? ' *' : ''}`}
                      </label>
                      <input
                        id="contact-area"
                        type="number"
                        min={1}
                        step="any"
                        inputMode="decimal"
                        value={areaSize}
                        onChange={(e) => {
                          setAreaSize(e.target.value);
                          if (errors.areaSize) setErrors((p) => ({...p, areaSize: undefined}));
                        }}
                        placeholder={
                          lang === 'en' ? 'Please fill in (e.g. 120)' : 'እባክዎ ይሙሉ (ለምሳሌ 120)'
                        }
                        className={`mt-1.5 min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-base text-[#141413] tabular-nums outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15] ${
                          errors.areaSize
                            ? 'border-red-500 bg-red-50/40 dark:border-red-500/80 dark:bg-red-950/30'
                            : 'border-stone-900/15 bg-white/50 dark:border-white/15 dark:bg-white/[0.04]'
                        }`}
                      />
                      {errors.areaSize && (
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{errors.areaSize}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 2. Type of property & Residential / Commercial usage */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <label htmlFor="contact-property" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                        {lang === 'en' ? '2. Type of property' : '2. የህንፃው አይነት'}
                      </label>
                      <select
                        id="contact-property"
                        value={propertyType}
                        onChange={(e) => handlePropertyTypeChange(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-stone-900/15 bg-white/50 px-3 py-2.5 text-base text-[#141413] outline-none transition-colors focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-[#171715] dark:text-white dark:focus:border-[#FACC15]"
                      >
                        {PROPERTY_TYPES.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {lang === 'en' ? opt.labelEn : opt.labelAm}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-6">
                      <span className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                        {lang === 'en' ? 'Property usage (Residential / Commercial)' : 'የህንፃው አገልግሎት (መኖሪያ / ንግድ)'}
                      </span>
                      <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {PROPERTY_CATEGORIES.map((cat) => {
                          const active = propertyCategory === cat.value;
                          return (
                            <button
                              key={cat.value}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setPropertyCategory(cat.value)}
                              className={`min-h-[44px] rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                                  : 'border-stone-900/15 bg-white/50 text-stone-700 hover:border-[#0284C7]/75 hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-300 dark:hover:bg-white/[0.08]'
                              }`}
                            >
                              {lang === 'en' ? cat.labelEn : cat.labelAm}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* 4. Scope of work required */}
                  <div>
                    <span className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                      {lang === 'en'
                        ? '4. Scope of work required (please specify the services you need) *'
                        : '4. የሚፈለገው የሥራ ወሰን (የሚፈልጉትን አገልግሎት ይምረጡ) *'}
                    </span>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
                      {tradeOptions.map((trade) => {
                        const checked = selectedTrades.includes(trade.id);
                        return (
                          <button
                            key={trade.id}
                            type="button"
                            onClick={() => toggleTrade(trade.id)}
                            aria-pressed={checked}
                            className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-medium leading-snug transition-all duration-150 sm:min-h-[40px] sm:rounded-lg sm:px-3.5 sm:whitespace-nowrap sm:shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] ${
                              checked
                                ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                                : 'border-stone-900/15 bg-white/50 text-stone-700 hover:border-[#0284C7]/75 hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-300 dark:hover:border-stone-500 dark:hover:bg-white/[0.08] dark:hover:text-stone-100'
                            }`}
                          >
                            {trade.numberCode ? (
                              <span
                                className={`mr-1.5 tabular-nums ${
                                  checked
                                    ? 'text-[#FACC15] dark:text-[#141413]'
                                    : 'text-[#A16207] dark:text-[#FACC15]'
                                }`}
                              >
                                {trade.numberCode}.
                              </span>
                            ) : null}
                            {lang === 'en' ? trade.labelEn : trade.labelAm}
                          </button>
                        );
                      })}
                    </div>
                    {errors.trades && (
                      <p className="mt-1.5 flex items-center gap-1 text-xs text-red-600 dark:text-red-400">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{errors.trades}</span>
                      </p>
                    )}
                  </div>

                  {/* 5. Desired style */}
                  <div>
                    <span className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                      {lang === 'en'
                        ? '5. Desired style (Classic, Luxury, or Medium / Standard)'
                        : '5. የሚፈለገው የፊኒሺንግ ስታይል (Classic / Luxury / መካከለኛ)'}
                    </span>
                    <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {DESIRED_STYLES.map((style) => {
                        const active = desiredStyle === style.value;
                        return (
                          <button
                            key={style.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setDesiredStyle(style.value)}
                            className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-[#CA8A04] bg-amber-50/70 dark:border-[#FACC15] dark:bg-[#FACC15]/12'
                                : 'border-stone-900/15 bg-white/50 hover:border-[#0284C7]/75 hover:bg-[#E0F2FE]/45 dark:border-white/15 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]'
                            }`}
                          >
                            <p
                              className={`text-xs font-semibold ${
                                active
                                  ? 'text-[#92400E] dark:text-[#FACC15]'
                                  : 'text-[#141413] dark:text-white'
                              }`}
                            >
                              {lang === 'en' ? style.labelEn : style.labelAm}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-stone-500 dark:text-stone-400">
                              {lang === 'en' ? style.hintEn : style.hintAm}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                      {lang === 'en'
                        ? 'Scope Details, Number of Floors/Rooms & Timeline'
                        : 'ተጨማሪ የሥራ ዝርዝር፣ የፎቅ/ክፍሎች ብዛት እና የጊዜ ሰሌዳ'}
                    </label>
                    <textarea
                      id="contact-message"
                      rows={message.includes('\n') ? 6 : 3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={
                        lang === 'en'
                          ? 'Specify additional scope details, floor count (e.g. G+2), rooms to finish, or target start date...'
                          : 'ተጨማሪ የሥራ ዝርዝር፣ የፎቅ ብዛት (ለምሳሌ G+2) እና መጀመር የሚፈልጉበትን ጊዜ ይግለጹ...'
                      }
                      className="mt-1.5 w-full rounded-lg border border-stone-900/15 bg-white/50 px-3.5 py-2.5 text-base text-[#141413] outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15]"
                    />
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50/80 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-300"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <div className="flex flex-col items-start justify-between gap-4 pt-1 sm:flex-row sm:items-center">
                    <p className="rounded-lg border border-[#0284C7]/25 bg-[#0EA5E9]/10 px-3 py-1.5 text-xs font-semibold text-[#0369A1] dark:border-[#38BDF8]/30 dark:bg-[#38BDF8]/12 dark:text-[#7DD3FC]">
                      {lang === 'en'
                        ? 'Free site measurement & material guidance included.'
                        : 'ነጻ የቦታ ልኬት እና የማቴሪያል ምክር ያካትታል።'}
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="group inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-6 py-3 text-center text-sm leading-snug font-medium text-white transition-all duration-150 hover:bg-[#0284C7] hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 whitespace-normal sm:min-h-[44px] sm:w-auto sm:rounded-lg sm:leading-normal sm:whitespace-nowrap sm:shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
                    >
                      <span>
                        {submitting
                          ? lang === 'en'
                            ? 'Sending...'
                            : 'በመላክ ላይ...'
                          : lang === 'en'
                            ? 'Submit Construction Inquiry'
                            : 'ጥያቄውን ይላኩ'}
                      </span>
                      <Send className="h-4 w-4 shrink-0 text-[#FACC15] transition-colors group-hover:text-white dark:text-[#141413] dark:group-hover:text-[#141413]" />
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
