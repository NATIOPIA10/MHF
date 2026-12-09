import {useEffect, useState} from 'react';
import {ArrowUp} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

interface BackToTopButtonProps {
  lang: 'en' | 'am';
}

const SCROLL_THRESHOLD_PX = 360;

export function BackToTopButton({lang}: BackToTopButtonProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => {
      const next = window.scrollY > SCROLL_THRESHOLD_PX;
      setVisible((prev) => (prev === next ? prev : next));
    };

    updateVisibility();
    window.addEventListener('scroll', updateVisibility, {passive: true});
    return () => window.removeEventListener('scroll', updateVisibility);
  }, []);

  const handleScrollToTop = () => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  };

  const label = lang === 'en' ? 'Back to top' : 'ወደ ላይ ተመለስ';

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          onClick={handleScrollToTop}
          aria-label={label}
          title={label}
          initial={{opacity: 0, y: 12, scale: 0.92}}
          animate={{opacity: 1, y: 0, scale: 1}}
          exit={{opacity: 0, y: 12, scale: 0.92}}
          transition={{duration: 0.2, ease: [0.22, 1, 0.36, 1]}}
          className="group fixed right-4 bottom-5 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#CA8A04]/45 bg-[#141413] text-[#FACC15] shadow-lg shadow-stone-900/25 backdrop-blur-md transition-colors hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] sm:right-6 sm:bottom-6 dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:border-[#38BDF8] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
        >
          <ArrowUp className="h-5 w-5 transition-transform duration-200 group-hover:-translate-y-0.5" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
