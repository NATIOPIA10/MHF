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
          className="group fixed right-3.5 bottom-4 z-40 inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#FACC15] bg-[#0284C7] text-white shadow-lg shadow-stone-900/25 backdrop-blur-md transition-colors hover:border-[#38BDF8] hover:bg-[#0369A1] hover:text-[#FEF08A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] sm:right-6 sm:bottom-6 sm:h-11 sm:w-11 dark:border-[#38BDF8] dark:bg-[#FACC15] dark:text-[#141413] dark:hover:border-[#7DD3FC] dark:hover:bg-yellow-300 dark:hover:text-[#141413] dark:focus-visible:outline-[#FACC15]"
        >
          <ArrowUp className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 sm:h-5 sm:w-5" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
