import {useEffect, useMemo, useState} from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {useAppContext} from '../context/AppContext';

const STATIC_PREVIEW_SCENES = [
  {
    src: '/src/assets/images/hero_modern_living_1796114248612.jpg',
    panX: ['-1%', '1%'] as const,
    panY: ['0.5%', '-0.8%'] as const,
  },
  {
    src: '/src/assets/images/gallery_tv_feature_wall_1796234339468.jpg',
    panX: ['1%', '-1%'] as const,
    panY: ['-0.5%', '0.8%'] as const,
  },
  {
    src: '/src/assets/images/gallery_master_bedroom_1796234338215.jpg',
    panX: ['-0.8%', '0.9%'] as const,
    panY: ['-0.6%', '0.6%'] as const,
  },
  {
    src: '/src/assets/images/project_custom_kitchen_1796114249763.jpg',
    panX: ['0.9%', '-0.9%'] as const,
    panY: ['0.6%', '-0.6%'] as const,
  },
  {
    src: '/src/assets/images/gallery_staircase_marble_1796234339579.jpg',
    panX: ['-0.7%', '0.7%'] as const,
    panY: ['0.9%', '-0.7%'] as const,
  },
];

const PAN_MOTIONS = [
  {panX: ['-1%', '1%'] as const, panY: ['0.5%', '-0.8%'] as const},
  {panX: ['1%', '-1%'] as const, panY: ['-0.5%', '0.8%'] as const},
  {panX: ['-0.8%', '0.9%'] as const, panY: ['-0.6%', '0.6%'] as const},
  {panX: ['0.9%', '-0.9%'] as const, panY: ['0.6%', '-0.6%'] as const},
  {panX: ['-0.7%', '0.7%'] as const, panY: ['0.9%', '-0.7%'] as const},
];

const EASE_VELVET = [0.22, 1, 0.36, 1] as const;

export function DynamicBackground() {
  const {publicData, isPhpBackend} = useAppContext();
  const prefersReducedMotion = useReducedMotion();
  const [sceneIndex, setSceneIndex] = useState(0);

  const scenes = useMemo(() => {
    if (!isPhpBackend) {
      return STATIC_PREVIEW_SCENES;
    }

    const dbImageUrls: string[] = [];
    for (const proj of publicData.projects) {
      if (proj.image && !dbImageUrls.includes(proj.image)) {
        dbImageUrls.push(proj.image);
      }
      if (dbImageUrls.length >= 6) break;
    }
    if (dbImageUrls.length < 6) {
      for (const proj of publicData.projects) {
        for (const extra of proj.images ?? []) {
          if (extra && !dbImageUrls.includes(extra)) {
            dbImageUrls.push(extra);
          }
          if (dbImageUrls.length >= 6) break;
        }
        if (dbImageUrls.length >= 6) break;
      }
    }
    if (dbImageUrls.length < 4) {
      for (const prop of publicData.properties) {
        const firstImg = prop.images[0];
        if (firstImg && !dbImageUrls.includes(firstImg)) {
          dbImageUrls.push(firstImg);
        }
        if (dbImageUrls.length >= 6) break;
      }
    }

    return dbImageUrls.map((src, idx) => {
      const pan = PAN_MOTIONS[idx % PAN_MOTIONS.length];
      return {src, panX: pan.panX, panY: pan.panY};
    });
  }, [isPhpBackend, publicData.projects, publicData.properties]);

  useEffect(() => {
    setSceneIndex(0);
    scenes.forEach((scene) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = scene.src;
    });
  }, [scenes]);

  // Gentle 8-second crossfade cycle between scenes when multiple exist
  useEffect(() => {
    if (prefersReducedMotion || scenes.length <= 1) return;
    const interval = window.setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % scenes.length);
    }, 8000);
    return () => window.clearInterval(interval);
  }, [prefersReducedMotion, scenes.length]);

  // Cushioned scroll depth parallax
  const {scrollYProgress} = useScroll();
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 42,
    damping: 26,
    restDelta: 0.001,
  });
  const parallaxY = useTransform(smoothScroll, [0, 1], ['0%', '-3.5%']);
  const lightVeilOpacity = useTransform(smoothScroll, [0, 0.25, 1], [0, 0.08, 0.12]);
  const darkVeilOpacity = useTransform(smoothScroll, [0, 0.25, 1], [0.06, 0.28, 0.36]);
  const gridShiftY = useTransform(smoothScroll, [0, 1], ['0px', '-48px']);

  // Whisper-soft cursor lighting response (pointer devices only)
  const pointerX = useMotionValue(50);
  const pointerY = useMotionValue(38);
  const smoothPointerX = useSpring(pointerX, {stiffness: 32, damping: 28});
  const smoothPointerY = useSpring(pointerY, {stiffness: 32, damping: 28});

  useEffect(() => {
    if (prefersReducedMotion) return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    if (!finePointer) return;

    const handlePointerMove = (e: PointerEvent) => {
      const xPct = (e.clientX / window.innerWidth) * 100;
      const yPct = (e.clientY / window.innerHeight) * 100;
      pointerX.set(xPct);
      pointerY.set(yPct);
    };

    window.addEventListener('pointermove', handlePointerMove, {passive: true});
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [prefersReducedMotion, pointerX, pointerY]);

  const lightCursorGlow = useMotionTemplate`radial-gradient(680px circle at ${smoothPointerX}% ${smoothPointerY}%, rgba(250, 204, 21, 0.09), rgba(56, 189, 248, 0.07) 44%, transparent 76%)`;
  const darkCursorGlow = useMotionTemplate`radial-gradient(680px circle at ${smoothPointerX}% ${smoothPointerY}%, rgba(250, 204, 21, 0.12), rgba(56, 189, 248, 0.09) 44%, transparent 76%)`;

  const currentScene = scenes[sceneIndex % Math.max(1, scenes.length)];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#FAF7F0] transition-colors duration-500 dark:bg-[#0B0B0A]"
    >
      {/* Layer 1: Crossfading interior photography from live database scenes (or static preview) */}
      {currentScene && (
        <motion.div
          style={prefersReducedMotion ? undefined : {y: parallaxY}}
          className="absolute -inset-[4%] will-change-transform"
        >
          <AnimatePresence mode="sync" initial={false}>
            <motion.div
              key={currentScene.src}
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              transition={{duration: 2.2, ease: EASE_VELVET}}
              className="absolute inset-0 will-change-[opacity]"
            >
              <motion.img
                src={currentScene.src}
                alt=""
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="async"
                initial={
                  prefersReducedMotion
                    ? false
                    : {
                        scale: 1.01,
                        x: currentScene.panX[0],
                        y: currentScene.panY[0],
                      }
                }
                animate={
                  prefersReducedMotion
                    ? {scale: 1.02}
                    : {
                        scale: 1.075,
                        x: currentScene.panX[1],
                        y: currentScene.panY[1],
                      }
                }
                transition={{duration: 10.2, ease: 'linear'}}
                className="h-full w-full object-cover brightness-[1.02] contrast-[1.05] saturate-[1.06] will-change-transform dark:brightness-100 dark:contrast-100 dark:saturate-100"
              />
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}

      {/* Layer 2: Breathing golden sunlight & balanced architectural light-blue cove glows */}
      {!prefersReducedMotion && (
        <>
          <motion.div
            animate={{
              x: ['-6%', '8%', '-6%'],
              y: ['-4%', '7%', '-4%'],
              scale: [1, 1.12, 1],
              opacity: [0.35, 0.55, 0.35],
            }}
            transition={{duration: 18, repeat: Infinity, ease: 'easeInOut'}}
            className="absolute -top-[18%] -left-[12%] h-[62vh] w-[62vw] rounded-full bg-[radial-gradient(circle,rgba(254,240,138,0.18)_0%,rgba(250,204,21,0.06)_48%,transparent_75%)] blur-3xl will-change-transform dark:bg-[radial-gradient(circle,rgba(250,204,21,0.20)_0%,rgba(161,98,7,0.10)_48%,transparent_75%)]"
          />

          <motion.div
            animate={{
              x: ['7%', '-7%', '7%'],
              y: ['6%', '-5%', '6%'],
              scale: [1.06, 0.96, 1.06],
              opacity: [0.30, 0.48, 0.30],
            }}
            transition={{duration: 22, repeat: Infinity, ease: 'easeInOut'}}
            className="absolute -right-[12%] -bottom-[14%] h-[66vh] w-[66vw] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.12)_0%,rgba(234,179,8,0.08)_50%,transparent_76%)] blur-3xl will-change-transform dark:bg-[radial-gradient(circle,rgba(56,189,248,0.14)_0%,rgba(202,138,4,0.12)_50%,transparent_76%)]"
          />

          <div className="absolute -top-[16%] right-[4%] h-[44vh] w-[44vw] rounded-full bg-[radial-gradient(circle,rgba(125,211,252,0.12)_0%,rgba(56,189,248,0.04)_48%,transparent_75%)] blur-3xl dark:bg-[radial-gradient(circle,rgba(56,189,248,0.12)_0%,rgba(14,165,233,0.04)_48%,transparent_75%)]" />
        </>
      )}

      {/* Layer 3: Subtle pointer-reactive interior lighting bloom */}
      {!prefersReducedMotion && (
        <>
          <motion.div
            style={{background: lightCursorGlow}}
            className="absolute inset-0 transition-opacity duration-500 dark:opacity-0"
          />
          <motion.div
            style={{background: darkCursorGlow}}
            className="absolute inset-0 opacity-0 transition-opacity duration-500 dark:opacity-100"
          />
        </>
      )}

      {/* Layer 4: Subtle architectural drafting hairline grid moving smoothly on scroll */}
      <motion.div
        style={prefersReducedMotion ? undefined : {y: gridShiftY}}
        className="absolute -inset-y-16 inset-x-0 text-stone-900 opacity-[0.035] dark:text-stone-200 dark:opacity-[0.055]"
      >
        <div className="h-full w-full bg-[linear-gradient(to_right,currentColor_1px,transparent_1px),linear-gradient(to_bottom,currentColor_1px,transparent_1px)] bg-[size:96px_96px]" />
      </motion.div>

      {/* Layer 5: Calibrated radial & scroll-adaptive scrim (crystal-clear in light mode, moody in dark mode) */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(250,249,246,0.18)_0%,rgba(250,249,246,0.06)_52%,rgba(250,249,246,0.0)_100%)] transition-colors duration-300 dark:bg-[radial-gradient(ellipse_at_50%_42%,rgba(11,11,10,0.74)_0%,rgba(11,11,10,0.40)_54%,rgba(11,11,10,0.22)_100%)]" />

      <motion.div
        style={{opacity: lightVeilOpacity}}
        className="absolute inset-0 bg-[#FAF9F6] dark:hidden"
      />
      <motion.div
        style={{opacity: darkVeilOpacity}}
        className="absolute inset-0 hidden bg-[#0B0B0A] dark:block"
      />
    </div>
  );
}
