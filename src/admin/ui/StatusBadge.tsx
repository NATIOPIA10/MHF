export type BadgeVariant =
  | 'neutral'
  | 'gold'
  | 'green'
  | 'blue'
  | 'amber'
  | 'red'
  | 'purple';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    'border-stone-300 bg-stone-100 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300',
  gold: 'border-yellow-500/35 bg-yellow-500/15 text-[#92400E] dark:border-yellow-400/35 dark:bg-yellow-400/15 dark:text-[#FACC15]',
  green:
    'border-emerald-500/30 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  blue: 'border-sky-500/30 bg-sky-500/12 text-sky-800 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-300',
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
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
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
