import {ArrowLeft, Building2, MessageSquare, Package, PauseCircle} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useAppContext} from '../context/AppContext';

export type ToggleablePageKey = 'properties' | 'materials' | 'partners';

interface PageDisabledNoticeProps {
  page: ToggleablePageKey;
}

const PAGE_COPY: Record<
  ToggleablePageKey,
  {
    titleEn: string;
    titleAm: string;
    bodyEn: string;
    bodyAm: string;
  }
> = {
  properties: {
    titleEn: 'Houses for Sale Page Unavailable',
    titleAm: 'የቤቶች ሽያጭ ገጽ ለጊዜው አይገኝም',
    bodyEn:
      'Property listings are currently paused by the owner. Please check back later or contact our office directly for finishing and building inquiries.',
    bodyAm:
      'የቤቶች ሽያጭ ዝርዝር ለጊዜው በባለቤቱ ታግዷል። እባክዎ ቆይተው ይመልከቱ ወይም ስለ ፊኒሺንግ እና ግንባታ አገልግሎቶች በቀጥታ ያግኙን።',
  },
  materials: {
    titleEn: 'Building Materials Page Unavailable',
    titleAm: 'የግንባታ ቁሳቁሶች ገጽ ለጊዜው አይገኝም',
    bodyEn:
      'The public material price catalog is currently paused. Please reach out to our office for current material options and quotation details.',
    bodyAm:
      'የግንባታ ቁሳቁሶች ዋጋ ዝርዝር ለጊዜው ታግዷል። ስለ ወቅታዊ ዋጋ እና አማራጮች በቀጥታ ቢሮአችንን ያግኙ።',
  },
  partners: {
    titleEn: 'Linked Partners Page Unavailable',
    titleAm: 'የአጋር ኩባንያዎች ገጽ ለጊዜው አይገኝም',
    bodyEn:
      'Our linked partners directory is currently unavailable. Please return to the homepage or contact us directly for more information.',
    bodyAm:
      'የአጋር ኩባንያዎች ዝርዝር ገጽ ለጊዜው አይገኝም። እባክዎ ወደ ዋናው ገጽ ይመለሱ ወይም በቀጥታ ያግኙን።',
  },
};

export function PageDisabledNotice({page}: PageDisabledNoticeProps) {
  const {lang} = useAppContext();
  const copy = PAGE_COPY[page];
  const Icon =
    page === 'properties' ? Building2 : page === 'materials' ? Package : PauseCircle;

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-2xl items-center justify-center px-4 py-16 sm:px-8">
      <div className="w-full rounded-2xl border border-stone-900/10 bg-white/80 p-8 text-center shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-[#141413]/80">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#CA8A04]/30 bg-[#CA8A04]/10 text-[#A16207] dark:border-[#FACC15]/30 dark:bg-[#FACC15]/10 dark:text-[#FACC15]">
          <Icon className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#141413] dark:text-white">
          {lang === 'en' ? copy.titleEn : copy.titleAm}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-stone-600 dark:text-stone-300">
          {lang === 'en' ? copy.bodyEn : copy.bodyAm}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#141413] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0284C7] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:bg-yellow-300"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{lang === 'en' ? 'Back to Home' : 'ወደ ዋናው ገጽ ተመለስ'}</span>
          </Link>
          <Link
            to="/#contact"
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-stone-900/15 bg-white/80 px-5 py-2.5 text-sm font-semibold text-[#141413] transition-colors hover:border-[#0284C7] hover:text-[#0369A1] dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-100 dark:hover:border-[#38BDF8] dark:hover:text-[#7DD3FC]"
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            <span>{lang === 'en' ? 'Contact Us' : 'ያግኙን'}</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
