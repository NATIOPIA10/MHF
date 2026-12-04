import {type FormEvent, useEffect, useRef, useState} from 'react';
import {AlertCircle, CheckCircle2, Phone, Send} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {BRAND_INFO} from '../data/finishingData';
import {TelegramIcon, TikTokIcon} from './SocialIcons';

interface ContactSectionProps {
  lang: 'en' | 'am';
  preselectedService: string | null;
  focusTrigger: number;
}

const TRADE_OPTIONS = [
  {id: 'Gypsum Board', labelEn: 'Gypsum Board', labelAm: 'የጂፕሰም ቦርድ'},
  {id: 'Ceramic Tiling', labelEn: 'Ceramic Tiling', labelAm: 'የሴራሚክ ስራ'},
  {id: 'Interior Painting', labelEn: 'Painting', labelAm: 'የቀለም ስራ'},
  {id: 'Electrical & Plumbing', labelEn: 'Electrical & Plumbing', labelAm: 'ኤሌክትሪክና ቧንቧ'},
  {id: 'Custom Furniture', labelEn: 'Custom Furniture', labelAm: 'የፈርኒቸር ስራ'},
  {id: 'Full Turnkey Finishing', labelEn: 'Full Finishing', labelAm: 'አጠቃላይ ፊኒሺንግ'},
];

const PROPERTY_TYPES = [
  {value: 'Apartment', labelEn: 'Apartment / Condo', labelAm: 'አፓርትመንት / ኮንዶሚኒየም'},
  {value: 'Villa', labelEn: 'Private Villa / House', labelAm: 'ቪላ / የግል መኖሪያ ቤት'},
  {value: 'Commercial', labelEn: 'Office / Retail Space', labelAm: 'ቢሮ / የንግድ ቦታ'},
  {value: 'Renovation', labelEn: 'Remodel / Renovation', labelAm: 'እድሳት'},
];

interface FormErrors {
  name?: string;
  phone?: string;
  email?: string;
  trades?: string;
}

export function ContactSection({lang, preselectedService, focusTrigger}: ContactSectionProps) {
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [propertyType, setPropertyType] = useState('Apartment');
  const [areaSize, setAreaSize] = useState('');
  const [selectedTrades, setSelectedTrades] = useState<string[]>(['Gypsum Board']);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedService) {
      const match = TRADE_OPTIONS.find((t) =>
        preselectedService.toLowerCase().includes(t.id.toLowerCase().split(' ')[0]),
      );
      if (match) {
        setSelectedTrades((prev) => (prev.includes(match.id) ? prev : [...prev, match.id]));
      }
      setSubmittedRef(null);
    }
  }, [preselectedService]);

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
          ? 'Enter a valid phone number (e.g. 0960 13 10 20).'
          : 'እባክዎ ትክክለኛ ስልክ ቁጥር ያስገቡ (ለምሳሌ 0960131020)።';
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email =
        lang === 'en' ? 'Please enter a valid email address.' : 'እባክዎ ትክክለኛ ኢሜይል ያስገቡ።';
    }

    if (selectedTrades.length === 0) {
      nextErrors.trades =
        lang === 'en' ? 'Select at least one finishing service.' : 'ቢያንስ አንድ የስራ አይነት ይምረጡ።';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const code = `MF-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    setSubmittedRef(code);
  };

  const handleReset = () => {
    setName('');
    setPhone('');
    setEmail('');
    setAreaSize('');
    setMessage('');
    setSelectedTrades(['Gypsum Board']);
    setErrors({});
    setSubmittedRef(null);
  };

  return (
    <section id="contact" className="w-full px-4 py-16 sm:px-8 sm:py-24 lg:px-12 xl:px-16 2xl:px-20">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        {/* Left column: Direct business & consultation info */}
        <div className="flex flex-col justify-between lg:col-span-5">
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
              <div className="flex items-center gap-3.5">
                <img
                  src="/assets/aistudio/photo_2026-12-03_13-17-24_25cb5e1e.jpg"
                  alt={
                    lang === 'en'
                      ? 'Owner of Modern Home Finishing'
                      : 'የሞደርን ሆም ፊኒሺንግ ባለቤት'
                  }
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 shrink-0 rounded-full border border-stone-900/15 object-cover object-top dark:border-white/20"
                />
                <div>
                  <p className="text-sm font-semibold text-[#141413] dark:text-white">
                    {lang === 'en' ? 'Founder & Owner · Direct Desk' : 'ባለቤት እና መስራች · ቀጥታ ምክክር'}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {lang === 'en'
                      ? 'On-site inspection & estimate supervision in Addis Ababa'
                      : 'በአዲስ አበባ የቦታ ጉብኝት እና የዋጋ ግምት ክትትል'}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {lang === 'en' ? 'Direct Phone Line' : 'ቀጥታ ስልክ'}
                </p>
                <a
                  href={`tel:${BRAND_INFO.phoneRaw}`}
                  className="mt-1 inline-flex items-center gap-2 font-display text-2xl font-semibold tracking-tight text-[#141413] tabular-nums transition-colors hover:text-[#A16207] dark:text-white dark:hover:text-[#FACC15]"
                >
                  <Phone className="h-5 w-5 text-[#CA8A04] dark:text-[#FACC15]" />
                  <span>{BRAND_INFO.phoneDisplay}</span>
                </a>
              </div>

              <div>
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {lang === 'en' ? 'Social Media' : 'ማህበራዊ ሚዲያ'}
                </p>
                <div className="mt-2.5 flex items-center gap-3">
                  <a
                    href={BRAND_INFO.tiktokProfileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`TikTok ${BRAND_INFO.handle}`}
                    title={`TikTok · ${BRAND_INFO.handle} (${BRAND_INFO.followers})`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-stone-900/15 bg-white/75 text-[#141413] transition-all duration-150 hover:scale-105 hover:border-[#141413] hover:bg-[#141413] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#FACC15] dark:hover:bg-[#FACC15] dark:hover:text-[#141413]"
                  >
                    <TikTokIcon className="h-[18px] w-[18px]" />
                  </a>

                  <a
                    href={BRAND_INFO.telegramChannelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Telegram ${BRAND_INFO.telegramDisplay}`}
                    title={`Telegram · ${BRAND_INFO.telegramDisplay}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-stone-900/15 bg-white/75 text-[#141413] transition-all duration-150 hover:scale-105 hover:border-[#141413] hover:bg-[#141413] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/15 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#FACC15] dark:hover:bg-[#FACC15] dark:hover:text-[#141413]"
                  >
                    <TelegramIcon className="h-[18px] w-[18px]" />
                  </a>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {lang === 'en' ? 'Office Address' : 'የቢሮ አድራሻ'}
                </p>
                <p className="mt-1 text-sm font-medium text-stone-800 dark:text-stone-200">
                  {lang === 'en' ? BRAND_INFO.officeAddressEn : BRAND_INFO.officeAddressAm}
                </p>
                <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                  {lang === 'en' ? BRAND_INFO.officeHoursEn : BRAND_INFO.officeHoursAm}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                  {lang === 'en' ? 'Business Name (Amharic)' : 'የድርጅቱ ስም'}
                </p>
                <p className="mt-1 text-sm font-medium text-stone-800 dark:text-stone-200">
                  {BRAND_INFO.amharicTagline}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Interactive Inquiry Form */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-stone-900/10 bg-white/60 p-6 backdrop-blur-md sm:p-8 dark:border-white/10 dark:bg-white/[0.04]">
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

                  <div className="mt-6 rounded-xl border border-stone-900/10 bg-white/50 p-4 text-sm backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.03]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3 dark:border-stone-800">
                      <span className="text-stone-500 dark:text-stone-400">
                        {lang === 'en' ? 'Reference Code' : 'የማጣቀሻ ቁጥር'}
                      </span>
                      <span className="font-mono font-semibold text-[#141413] tabular-nums dark:text-white">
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
                    <a
                      href={`tel:${BRAND_INFO.phoneRaw}`}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#141413] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-stone-800 dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300"
                    >
                      <Phone className="h-4 w-4 text-[#FACC15] dark:text-[#141413]" />
                      <span>
                        {lang === 'en' ? `Call ${BRAND_INFO.phoneDisplay}` : `ይደውሉ ${BRAND_INFO.phoneDisplay}`}
                      </span>
                    </a>
                    <a
                      href={BRAND_INFO.telegramChannelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Telegram ${BRAND_INFO.telegramDisplay}`}
                      title={`Telegram · ${BRAND_INFO.telegramDisplay}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white text-[#141413] transition-colors hover:border-[#141413] hover:bg-stone-50 dark:border-stone-700 dark:bg-[#171715] dark:text-stone-200 dark:hover:border-[#FACC15] dark:hover:text-[#FACC15]"
                    >
                      <TelegramIcon className="h-4 w-4" />
                    </a>
                    <a
                      href={BRAND_INFO.tiktokProfileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`TikTok ${BRAND_INFO.handle}`}
                      title={`TikTok · ${BRAND_INFO.handle}`}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-stone-200 bg-white text-[#141413] transition-colors hover:border-[#141413] hover:bg-stone-50 dark:border-stone-700 dark:bg-[#171715] dark:text-stone-200 dark:hover:border-[#FACC15] dark:hover:text-[#FACC15]"
                    >
                      <TikTokIcon className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="rounded-lg border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 cursor-pointer dark:border-stone-700 dark:bg-[#171715] dark:text-stone-200 dark:hover:bg-stone-800"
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
                        placeholder="0960 13 10 20"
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
                    <div className="mt-2 flex flex-wrap gap-2">
                      {TRADE_OPTIONS.map((trade) => {
                        const checked = selectedTrades.includes(trade.id);
                        return (
                          <button
                            key={trade.id}
                            type="button"
                            onClick={() => toggleTrade(trade.id)}
                            aria-pressed={checked}
                            className={`min-h-[40px] rounded-lg border px-3.5 py-2 text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] ${
                              checked
                                ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413]'
                                : 'border-stone-900/15 bg-white/50 text-stone-700 hover:border-stone-400 dark:border-white/15 dark:bg-white/[0.04] dark:text-stone-300 dark:hover:border-stone-500'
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
                          ? 'Tell us your location (e.g. Bole, CMC, Summit), rooms to finish, and target start date...'
                          : 'የቤቱን አድራሻ (ለምሳሌ ቦሌ፣ ሲኤምሲ፣ ሰሚት) እና መጀመር የሚፈልጉበትን ጊዜ ይግለጹ...'
                      }
                      className="mt-1.5 w-full rounded-lg border border-stone-900/15 bg-white/50 px-3.5 py-2.5 text-base text-[#141413] outline-none transition-colors placeholder:text-stone-400 focus:border-[#141413] sm:text-sm dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-stone-500 dark:focus:border-[#FACC15]"
                    />
                  </div>

                  <div className="flex flex-col items-start justify-between gap-4 pt-1 sm:flex-row sm:items-center">
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {lang === 'en'
                        ? 'Free site measurement & material guidance included.'
                        : 'ነጻ የቦታ ልኬት እና የማቴሪያል ምክር ያካትታል።'}
                    </p>
                    <button
                      type="submit"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#141413] px-6 py-3 text-sm font-medium text-white transition-all duration-150 hover:bg-stone-800 active:scale-[0.98] whitespace-nowrap shrink-0 sm:w-auto cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300"
                    >
                      <span>{lang === 'en' ? 'Submit Project Inquiry' : 'ጥያቄውን ይላኩ'}</span>
                      <Send className="h-4 w-4 text-[#FACC15] dark:text-[#141413]" />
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
