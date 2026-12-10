export type BadgeVariant =
  | 'neutral'
  | 'brand'
  | 'gold'
  | 'green'
  | 'blue'
  | 'amber'
  | 'red'
  | 'purple';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    'border-stone-300 bg-stone-100 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300',
  brand:
    'border-[#0284C7]/40 bg-[#E0F2FE] text-[#0369A1] dark:border-[#FACC15]/40 dark:bg-[#FACC15]/15 dark:text-[#FACC15]',
  gold: 'border-[#CA8A04]/40 bg-[#FEF3C7] text-[#A16207] dark:border-[#FACC15]/40 dark:bg-[#FACC15]/15 dark:text-[#FACC15]',
  green:
    'border-emerald-500/30 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  blue: 'border-[#0284C7]/35 bg-[#E0F2FE]/85 text-[#0369A1] dark:border-[#38BDF8]/35 dark:bg-[#38BDF8]/15 dark:text-[#7DD3FC]',
  amber:
    'border-amber-500/35 bg-amber-500/15 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-300',
  red: 'border-red-500/30 bg-red-500/12 text-red-800 dark:border-red-400/30 dark:bg-red-500/15 dark:text-red-300',
  purple:
    'border-purple-500/30 bg-purple-500/12 text-purple-800 dark:border-purple-400/30 dark:bg-purple-500/15 dark:text-purple-300',
};

interface StatusBadgeProps {
  label: string;
  variant?: BadgeVariant;
  className?: string;
}

export function StatusBadge({label, variant = 'neutral', className = ''}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium tracking-tight whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {label}
    </span>
  );
}

export function mapStatusVariant(status: string): BadgeVariant {
  switch (status.toLowerCase()) {
    case 'published':
    case 'available':
    case 'live':
    case 'won':
    case 'sent':
    case 'active':
    case 'in stock':
      return 'green';
    case 'new':
    case 'contacted':
    case 'scheduled':
    case 'owner':
      return 'gold';
    case 'quoted':
    case 'reserved':
    case 'editor':
      return 'blue';
    case 'draft':
    case 'paused':
    case 'closed':
    case 'inactive':
      return 'neutral';
    case 'sold':
      return 'purple';
    case 'expired':
    case 'failed':
    case 'out of stock':
    case 'deleted':
      return 'red';
    default:
      return 'amber';
  }
}
