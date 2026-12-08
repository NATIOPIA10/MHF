import {useAppContext} from '../context/AppContext';
import {isSafeLink} from '../utils/ads';
import {SOCIAL_ICON_MAP} from './icons/SocialIcons';

export type SocialLinksVariant = 'default' | 'compact' | 'floating';

export interface SocialLinksProps {
  lang: 'en' | 'am';
  variant?: SocialLinksVariant;
  className?: string;
}

export function SocialLinks({
  lang,
  variant = 'default',
  className = '',
}: SocialLinksProps) {
  const {publicData} = useAppContext();
  const enabledLinks = publicData.socialLinks.filter(
    (item) => item.enabled && isSafeLink(item.url),
  );

  if (enabledLinks.length === 0) {
    return null;
  }

  const containerClasses =
    variant === 'floating'
      ? 'hidden lg:flex fixed right-4 top-1/2 z-30 -translate-y-1/2 flex-col items-center gap-2 rounded-full border border-stone-900/10 bg-[#FAF9F6]/85 p-1.5 shadow-lg shadow-stone-900/10 backdrop-blur-xl dark:border-white/15 dark:bg-[#141413]/85 dark:shadow-black/40'
      : variant === 'compact'
        ? 'flex items-center gap-1.5'
        : 'flex flex-wrap items-center gap-2.5';

  const buttonSizeClasses = variant === 'compact' ? 'h-9 w-9' : 'h-10 w-10';
  const iconSizeClasses = variant === 'compact' ? 'h-4 w-4' : 'h-[18px] w-[18px]';

  return (
    <div
      role="group"
      aria-label={lang === 'en' ? 'Social media links' : 'የማህበራዊ ሚዲያ ገጾች'}
      className={`${containerClasses} ${className}`.trim()}
    >
      {enabledLinks.map((item) => {
        const Icon = SOCIAL_ICON_MAP[item.id];
        const accessibleLabel = item.label[lang];

        return (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={accessibleLabel}
            title={accessibleLabel}
            className={`inline-flex ${buttonSizeClasses} shrink-0 items-center justify-center rounded-full border border-stone-900/15 bg-white/75 text-[#141413] backdrop-blur-md transition-all duration-150 motion-reduce:transition-none motion-safe:hover:scale-105 hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] dark:border-white/15 dark:bg-white/[0.06] dark:text-stone-200 dark:hover:border-[#38BDF8] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A] dark:focus-visible:outline-[#38BDF8]`}
          >
            <Icon className={iconSizeClasses} />
          </a>
        );
      })}
    </div>
  );
}
