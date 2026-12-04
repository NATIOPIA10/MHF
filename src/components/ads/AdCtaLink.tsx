import type {ReactNode} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {useReducedMotion} from 'motion/react';
import type {Lang} from '../../context/AppContext';
import type {Ad} from '../../data/adsData';
import {isSafeLink} from '../../utils/ads';

export type AdContent = Ad;

export function getAdLabel(lang: Lang): string {
  return lang === 'en' ? 'Ad' : 'ማስታወቂያ';
}

interface AdCtaLinkProps {
  ad: AdContent;
  lang: Lang;
  className?: string;
  children: ReactNode;
}

export function AdCtaLink({ad, lang, className, children}: AdCtaLinkProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const rawUrl = ad.linkUrl.trim();
  if (!isSafeLink(rawUrl)) {
    return null;
  }

  const label = ad.ctaLabel[lang];
  const title = ad.title[lang];
  const ariaLabel = `${label} — ${title}`;

  if (rawUrl.startsWith('#') || rawUrl.startsWith('/#')) {
    const hash = rawUrl.startsWith('/#') ? rawUrl.slice(1) : rawUrl;
    const targetId = hash.slice(1);

    return (
      <a
        href={`/${hash}`}
        aria-label={ariaLabel}
        onClick={(event) => {
          event.preventDefault();
          if (location.pathname === '/') {
            const target = document.getElementById(targetId);
            target?.scrollIntoView({behavior: prefersReducedMotion ? 'auto' : 'smooth'});
            if (location.hash !== hash) {
              navigate(`/${hash}`);
            }
          } else {
            navigate(`/${hash}`);
          }
        }}
        className={className}
      >
        {children}
      </a>
    );
  }

  if (rawUrl.startsWith('/')) {
    return (
      <Link to={rawUrl} aria-label={ariaLabel} className={className}>
        {children}
      </Link>
    );
  }

  return (
    <a
      href={rawUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={ariaLabel}
      className={className}
    >
      {children}
    </a>
  );
}
