import type {ReactNode} from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeader({title, subtitle, actions}: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-stone-200 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-stone-800">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-stone-900 sm:text-[1.75rem] dark:text-white">
            {title}
          </h1>
          <span
            aria-hidden="true"
            className="hidden h-1.5 w-10 rounded-full bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#EAB308] sm:inline-block dark:from-[#FACC15] dark:to-[#38BDF8]"
          />
        </div>
        {subtitle && (
          <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
