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
        <h1 className="font-display text-2xl font-semibold tracking-tight text-stone-900 sm:text-[1.75rem] dark:text-white">
          {title}
        </h1>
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
