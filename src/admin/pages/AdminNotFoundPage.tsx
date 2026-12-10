import {Link} from 'react-router-dom';
import {Compass} from 'lucide-react';

export default function AdminNotFoundPage() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center rounded-2xl border border-[#CA8A04]/30 bg-white px-6 py-12 text-center shadow-xs dark:border-[#38BDF8]/30 dark:bg-stone-950">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#CA8A04]/35 bg-gradient-to-br from-[#E0F2FE] to-[#FEF3C7] text-[#0284C7] dark:border-[#38BDF8]/35 dark:from-[#FACC15]/20 dark:to-[#38BDF8]/20 dark:text-[#FACC15]">
        <Compass className="h-6 w-6" />
      </div>
      <h1 className="mt-4 font-display text-2xl font-bold text-stone-900 dark:text-white">
        Admin Page Not Found
      </h1>
      <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
        The requested admin route does not exist or has been moved.
      </p>
      <Link
        to="/admin"
        className="mt-6 rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0369A1] dark:bg-[#FACC15] dark:text-stone-950 dark:hover:bg-yellow-300"
      >
        Return to Dashboard
      </Link>
    </div>
  );
}
