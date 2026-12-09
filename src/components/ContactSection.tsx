import {type FormEvent, useEffect, useRef, useState} from 'react';
import {AlertCircle, CheckCircle2, Mail, Phone, Send} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useAppContext} from '../context/AppContext';
import {submitPublicInquiryToPhp} from '../admin/api/phpApi';
import {SocialLinks} from './SocialLinks';

interface ContactSectionProps {
  lang: 'en' | 'am';
  preselectedService: string | null;
  prefilledMessage?: string | null;
  messageTrigger?: number;
  focusTrigger: number;
}

const TRADE_OPTIONS = [
  {id: 'Aluminum & Metal Works', labelEn: 'Aluminum & Metal', labelAm: 'አልሙኒየምና ብረታ ብረት'},
  {id: 'Painting & Decorative Works', labelEn: 'Painting & Decorative', labelAm: 'ቀለምና ማስዋቢያ'},
  {id: 'Cornice & Gypsum Works', labelEn: 'Cornice & Gypsum', labelAm: 'ኮርኒስና ጂፕሰም'},
  {id: 'Electrical & Lighting', labelEn: 'Electrical & Lighting', labelAm: 'ኤሌክትሪክና መብራት'},
  {id: 'Plumbing & Water Line', labelEn: 'Plumbing & Water Line', labelAm: 'ቧንቧና የውሃ መስመር'},
  {id: 'Floor & Wall Tiling', labelEn: 'Floor & Wall Tiling', labelAm: 'የወለልና ግድግዳ ንጣፍ'},
  {id: 'Full Turnkey Finishing', labelEn: 'Full Finishing', labelAm: 'አጠቃላይ ፊኒሺንግ'},
];

const PROPERTY_TYPES = [
  {value: 'Apartment', labelEn: 'Apartment / Condo', labelAm: 'አፓርትመንት / ኮንዶሚኒየም'},
  {value: 'Villa', labelEn: 'Private Villa / House', labelAm: 'ቪላ / የግል መኖሪያ ቤት'},
  {value: 'Commercial', labelEn: 'G+3–G+5 / Commercial Building', labelAm: 'G+3–G+5 / የንግድ ህንፃ'},
  {value: 'Land', labelEn: 'Land / Plot', labelAm: 'መሬት / ቦታ'},
  {value: 'Renovation', labelEn: 'Remodel / Renovation', labelAm: 'እድሳት'},
];

interface FormErrors {
  name?: string;
  phone?: string;
  email?: string;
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
  const [propertyType, setPropertyType] = useState('Apartment');
  const [areaSize, setAreaSize] = useState('');
  const [inquiryType, setInquiryType] = useState<'quote' | 'property'>('quote');
  const [linkedPropertyId, setLinkedPropertyId] = useState<string | undefined>(undefined);
  const [selectedTrades, setSelectedTrades] = useState<string[]>(['Cornice & Gypsum Works']);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedService) {
      const normalized = preselectedService.toLowerCase();
      const match = TRADE_OPTIONS.find((t) => {
        const keywords = t.id.toLowerCase().split(/[\s&]+/).filter((w) => w.length > 2);
        return keywords.some((kw) => normalized.includes(kw));
      }) ?? (normalized.includes('ceramic') ? TRADE_OPTIONS[5] : undefined);
      if (match) {
        setSelectedTrades((prev) => (prev.includes(match.id) ? prev : [...prev, match.id]));
      }
      setSubmittedRef(null);
    }
  }, [preselectedService]);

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
      if (prefilledInquiryMeta.areaSqm !== undefined) {
        setAreaSize(prefilledInquiryMeta.areaSqm);
      }
      setSubmittedRef(null);
    } else if (prefilledInquiryMeta?.inquiryType === 'quote') {
      setInquiryType('quote');
      setLinkedPropertyId(undefined);
      if (prefilledInquiryMeta.propertyType) {
        setPropertyType(prefilledInquiryMeta.propertyType);
      }
      if (prefilledInquiryMeta.areaSqm !== undefined) {
        setAreaSize(prefilledInquiryMeta.areaSqm);
      }
      if (prefilledInquiryMeta.trades && prefilledInquiryMeta.trades.length > 0) {
        const validIds = new Set(TRADE_OPTIONS.map((t) => t.id));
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
  }, [prefilledInquiryMeta, messageTrigger]);

  useEffect(() => {
    if (focusTrigger > 0) {
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 350);
    }
  }, [focusTrigger]);

  const toggleTrade = (tradeId: string) => {
    setSelectedTrades((prev) =>
      prev.includes(tradeId) ? prev.filter((item) => item !== tradeId) : [...prev, tradeId],
    );
    if (errors.trades) {
      setErrors((prev) => ({...prev, trades: undefined}));
    }
  };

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

    if (inquiryType !== 'property' && selectedTrades.length === 0) {
      nextErrors.trades =
        lang === 'en' ? 'Select at least one finishing service.' : 'ቢያንስ አንድ የስራ አይነት ይምረጡ።';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate() || submitting) return;

    setSubmitError(null);

    if (isPhpBackend) {
      setSubmitting(true);
      try {
        const created = await submitPublicInquiryToPhp({
          type: inquiryType,
          propertyId: linkedPropertyId,
          customerName: name.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          trades: selectedTrades,
          propertyType,
          areaSqm: areaSize.trim() || undefined,
          message:
            message.trim() ||
            (inquiryType === 'property'
              ? 'Property viewing / purchase inquiry submitted via website.'
              : 'Quote inquiry submitted via website.'),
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
    setAreaSize('');
    setMessage('');
    setInquiryType('quote');
    setLinkedPropertyId(undefined);
    clearPrefilledInquiryMeta();
    setSelectedTrades(['Cornice & Gypsum Works']);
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
              {lang === 'en' ? 'Project Consultation' : 'የፕሮጀክት ምክክር'}
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl [text-wrap:balance] dark:text-white">
              {lang === 'en'
                ? 'Schedule a site visit or request an estimate.'
                : 'የቦታ ጉብኝት ወይም የዋጋ ግምት ይጠይቁ።'}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-stone-600 sm:text-base dark:text-stone-300">
              {lang === 'en'
                ? 'Share your room measurements, finishing scope, or renovation timeline. Our team reviews every inquiry and responds promptly for on-site inspection.'
                : 'የቤትዎን ስፋትና የሚፈልጉትን የፊኒሺንግ አይነት ይላኩልን። ቡድናችን በአጭር ጊዜ ውስጥ በመመለስ የቦታ ጉብኝትና የዋጋ ግምት ያዘጋጃል።'}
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
                    className="mt-1 inline-flex items-center gap-2 font-display text-2xl font-semibold tracking-tight text-[#141413] tabular-nums transition-colors hover:text-[#0284C7] dark:text-white dark:hover:text-[#FACC15]"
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
                      ? 'Your finishing request is ready. You can also reach our site supervisor immediately by calling the direct line below with your reference number.'
                      : 'የፊኒሺንግ ጥያቄዎ ተዘጋጅቷል። ለፈጣን ምላሽ ከታች ባለው ስልክ ቁጥር በመደወል የማጣቀሻ ቁጥርዎን ማሳወቅ ይችላሉ።'}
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
                      <p>
                        <strong className="font-medium text-stone-800 dark:text-stone-100">
                          {lang === 'en' ? 'Trades: ' : 'የስራ አይነቶች: '}
                        </strong>
                        {selectedTrades.join(', ')}
                      </p>
                      <p>
                        <strong className="font-medium text-stone-800 dark:text-stone-100">
                          {lang === 'en' ? 'Property: ' : 'የቤት አይነት: '}
                        </strong>
                        {propertyType}
                        {areaSize ? ` · ${areaSize} m²` : ''}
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
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-1">
                      <label htmlFor="contact-property" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                        {lang === 'en' ? 'Property Type' : 'የቤት አይነት'}
                      </label>
                      <select
                        id="contact-property"
                        value={propertyType}
                        onChange={(e) => setPropertyType(e.target.value)}
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-stone-900/15 bg-white/50 px-3 py-2.5 text-base text-[#141413] outline-none transition-colors focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-[#171715] dark:text-white dark:focus:border-[#FACC15]"
                      >
                        {PROPERTY_TYPES.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {lang === 'en' ? opt.labelEn : opt.labelAm}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-1">
                      <label htmlFor="contact-area" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                        {lang === 'en' ? 'Approx. Area (m²)' : 'የቦታ ስፋት (m²)'}
                      </label>
                      <input
                        id="contact-area"
                        type="text"
                        inputMode="numeric"
                        value={areaSize}
                        onChange={(e) => setAreaSize(e.target.value)}
                        placeholder="e.g. 120"
                        className="mt-1.5 min-h-[44px] w-full rounded-lg border border-stone-900/15 bg-white/50 px-3.5 py-2.5 text-base text-[#141413] tabular-nums outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15]"
                      />
                    </div>

                    <div className="sm:col-span-1">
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

                  <div>
                    <span className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                      {lang === 'en' ? 'Finishing Services Needed *' : 'የሚፈልጉት የስራ አይነት *'}
                    </span>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                      {TRADE_OPTIONS.map((trade) => {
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

                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                      {lang === 'en' ? 'Project Notes & Location' : 'የፕሮጀክቱ ዝርዝርና አድራሻ'}
                    </label>
                    <textarea
                      id="contact-message"
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={
                        lang === 'en'
                          ? 'Tell us your location (e.g. Lebu, Bole, CMC, Jemo), rooms to finish, and target start date...'
                          : 'የቤቱን አድራሻ (ለምሳሌ ለቡ፣ ቦሌ፣ ሲኤምሲ፣ ጀሞ) እና መጀመር የሚፈልጉበትን ጊዜ ይግለጹ...'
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
                      className="group inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-6 py-3 text-sm font-medium text-white transition-all duration-150 hover:bg-[#0284C7] hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 sm:min-h-[44px] sm:w-auto sm:rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300 dark:hover:text-[#141413]"
                    >
                      <span>
                        {submitting
                          ? lang === 'en'
                            ? 'Sending...'
                            : 'በመላክ ላይ...'
                          : lang === 'en'
                            ? 'Submit Project Inquiry'
                            : 'ጥያቄውን ይላኩ'}
                      </span>
                      <Send className="h-4 w-4 text-[#FACC15] transition-colors group-hover:text-white dark:text-[#141413] dark:group-hover:text-[#141413]" />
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
