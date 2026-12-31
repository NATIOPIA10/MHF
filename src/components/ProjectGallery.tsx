import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Images,
  Layers,
  Maximize2,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {useAppContext} from '../context/AppContext';
import type {ProjectItem, ServiceCategory} from '../data/finishingData';
import {
  AdaptivePhoto,
  classifyAspectRatio,
  getCachedImageOrientation,
  useImageRatio,
  type ImageOrientation,
} from './AdaptivePhoto';

type GalleryFilter = ServiceCategory | 'ongoing';

interface ProjectGalleryProps {
  lang: 'en' | 'am';
  inspectRequest?: {projectId: string; nonce: number} | null;
  onInquireProject: (tradeLabel: string) => void;
}

const FILTERS: {key: ServiceCategory; labelEn: string; labelAm: string}[] = [
  {key: 'all', labelEn: 'All Works', labelAm: 'ሁሉም ስራዎች'},
  {key: 'gypsum', labelEn: 'Gypsum & Ceilings', labelAm: 'የጂፕሰም ቦርድ'},
  {key: 'ceramic', labelEn: 'Ceramic & Bath', labelAm: 'ሴራሚክ እና ቧንቧ'},
  {key: 'furniture', labelEn: 'Kitchen & Furniture', labelAm: 'ፈርኒቸር እና ካቢኔት'},
  {key: 'paint-electrical', labelEn: 'Paint & Electrical', labelAm: 'ቀለም እና ኤሌክትሪክ'},
];

const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

function ProjectImage({
  src,
  alt,
  title,
  className,
  onOrientationDetected,
}: {
  src: string;
  alt: string;
  title: string;
  className?: string;
  onOrientationDetected?: (orientation: ImageOrientation) => void;
}) {
  return (
    <AdaptivePhoto
      src={src}
      alt={alt}
      className={className}
      onOrientationDetected={
        onOrientationDetected ? (orientation) => onOrientationDetected(orientation) : undefined
      }
      fallback={
        <div
          className={`flex flex-col items-center justify-center bg-gradient-to-br from-stone-200 to-stone-300 p-6 text-center text-stone-700 dark:from-stone-800 dark:to-stone-900 dark:text-stone-300 ${className ?? ''}`}
        >
          <Layers className="mb-2 h-7 w-7 text-stone-500 dark:text-stone-400" />
          <span className="text-sm font-medium">{title}</span>
        </div>
      }
    />
  );
}

function getVisibleOffsets(total: number): number[] {
  if (total <= 1) return [0];
  if (total === 2) return [0, 1];
  if (total <= 4) return [-1, 0, 1];
  return [-2, -1, 0, 1, 2];
}

function getProjectImages(project: ProjectItem): string[] {
  const combined = [...(project.images ?? []), project.image].filter(
    (src): src is string => Boolean(src && src.trim()),
  );
  return Array.from(new Set(combined));
}

export function ProjectGallery({lang, inspectRequest, onInquireProject}: ProjectGalleryProps) {
  const {publicData, isLoadingPublicData} = useAppContext();
  const prefersReducedMotion = useReducedMotion();
  const [activeFilter, setActiveFilter] = useState<GalleryFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
  const [photoDirection, setPhotoDirection] = useState<1 | -1>(1);
  const [cardPhotoMap, setCardPhotoMap] = useState<Record<string, number>>({});
  const [photoOrientations, setPhotoOrientations] = useState<Record<string, ImageOrientation>>({});
  const [lightboxDirection, setLightboxDirection] = useState<1 | -1>(1);
  const dragStartXRef = useRef<number | null>(null);

  const registerOrientation = (src: string, orientation: ImageOrientation) => {
    if (!src) return;
    setPhotoOrientations((prev) =>
      prev[src] === orientation ? prev : {...prev, [src]: orientation},
    );
  };

  const resolveOrientation = (src: string): ImageOrientation =>
    photoOrientations[src] ?? getCachedImageOrientation(src) ?? 'landscape';

  const projects = publicData.projects;
  const hasOngoingProjects = projects.some((p) => p.workStatus === 'ongoing');
  const visibleFilters: {key: GalleryFilter; labelEn: string; labelAm: string}[] = hasOngoingProjects
    ? [
        FILTERS[0],
        {key: 'ongoing', labelEn: 'In Progress', labelAm: 'በመካሄድ ላይ'},
        ...FILTERS.slice(1),
      ]
    : FILTERS;

  const filteredProjects =
    activeFilter === 'all'
      ? projects
      : activeFilter === 'ongoing'
        ? projects.filter((item) => item.workStatus === 'ongoing')
        : projects.filter(
            (item) =>
              item.category === 'all' ||
              item.category === activeFilter ||
              Boolean(item.filterCategories?.includes(activeFilter)),
          );

  const total = filteredProjects.length;
  const safeActiveIndex = total > 0 ? ((activeIndex % total) + total) % total : 0;
  const activeProject = total > 0 ? filteredProjects[safeActiveIndex] : null;

  const handleSelectFilter = (category: GalleryFilter) => {
    setSlideDirection(1);
    setActiveFilter(category);
    setActiveIndex(0);
  };

  useEffect(() => {
    if (!inspectRequest) return;
    const matchIdx = projects.findIndex((p) => p.id === inspectRequest.projectId);
    if (matchIdx === -1) return;
    const target = projects[matchIdx];
    setActiveFilter('all');
    setSlideDirection(1);
    setActiveIndex(matchIdx);
    setLightboxDirection(1);
    setPhotoDirection(1);
    setSelectedProject(target);
    setSelectedPhotoIndex(0);
  }, [inspectRequest, projects]);

  const stepSlide = (delta: number) => {
    if (total < 2) return;
    setSlideDirection(delta >= 0 ? 1 : -1);
    setActiveIndex((prev) => (prev + delta + total) % total);
  };

  // Smooth auto-slide every 2s unless hovered, in lightbox, or reduced motion
  useEffect(() => {
    if (prefersReducedMotion || isPaused || selectedProject || total < 2) return;
    const timer = window.setInterval(() => {
      setSlideDirection(1);
      setActiveIndex((prev) => (prev + 1) % total);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, isPaused, selectedProject, total]);

  // Lock page scroll while project inspector modal is open
  useEffect(() => {
    if (!selectedProject) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedProject]);

  const selectedPhotos = selectedProject ? getProjectImages(selectedProject) : [];
  const totalSelectedPhotos = selectedPhotos.length;
  const safePhotoIndex =
    totalSelectedPhotos > 0
      ? ((selectedPhotoIndex % totalSelectedPhotos) + totalSelectedPhotos) % totalSelectedPhotos
      : 0;
  const activeLightboxPhoto = selectedPhotos[safePhotoIndex] ?? selectedProject?.image ?? '';
  const {orientation: lightboxOrientation} = useImageRatio(activeLightboxPhoto);

  // Preload orientations for all visible carousel images so cards size accurately right away
  useEffect(() => {
    projects.forEach((p) => {
      const imgs = getProjectImages(p);
      imgs.forEach((src) => {
        if (!src || getCachedImageOrientation(src)) return;
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.onload = () => {
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            registerOrientation(src, classifyAspectRatio(img.naturalWidth / img.naturalHeight));
          }
        };
        img.src = src;
      });
    });
  }, [projects]);

  const stepLightboxPhoto = (delta: number) => {
    if (totalSelectedPhotos < 2) return;
    setPhotoDirection(delta >= 0 ? 1 : -1);
    setSelectedPhotoIndex((prev) => (prev + delta + totalSelectedPhotos) % totalSelectedPhotos);
  };

  useEffect(() => {
    if (!selectedProject) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedProject(null);
      } else if (e.key === 'ArrowRight') {
        if (totalSelectedPhotos > 1) {
          setPhotoDirection(1);
          setSelectedPhotoIndex((prev) => (prev + 1) % totalSelectedPhotos);
        } else {
          const idx = filteredProjects.findIndex((p) => p.id === selectedProject.id);
          if (idx !== -1 && filteredProjects.length > 1) {
            setLightboxDirection(1);
            setSelectedProject(filteredProjects[(idx + 1) % filteredProjects.length]);
            setSelectedPhotoIndex(0);
          }
        }
      } else if (e.key === 'ArrowLeft') {
        if (totalSelectedPhotos > 1) {
          setPhotoDirection(-1);
          setSelectedPhotoIndex((prev) => (prev - 1 + totalSelectedPhotos) % totalSelectedPhotos);
        } else {
          const idx = filteredProjects.findIndex((p) => p.id === selectedProject.id);
          if (idx !== -1 && filteredProjects.length > 1) {
            setLightboxDirection(-1);
            setSelectedProject(
              filteredProjects[(idx - 1 + filteredProjects.length) % filteredProjects.length],
            );
            setSelectedPhotoIndex(0);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedProject, filteredProjects, totalSelectedPhotos]);

  const navigateLightbox = (direction: 'prev' | 'next') => {
    if (!selectedProject || filteredProjects.length < 2) return;
    const idx = filteredProjects.findIndex((p) => p.id === selectedProject.id);
    if (idx === -1) return;
    setLightboxDirection(direction === 'next' ? 1 : -1);
    const nextIdx =
      direction === 'next'
        ? (idx + 1) % filteredProjects.length
        : (idx - 1 + filteredProjects.length) % filteredProjects.length;
    setSelectedProject(filteredProjects[nextIdx]);
    setSelectedPhotoIndex(0);
    setPhotoDirection(1);
  };

  const openLightboxForProject = (project: ProjectItem, startPhotoIdx = 0) => {
    setLightboxDirection(1);
    setPhotoDirection(1);
    setSelectedProject(project);
    setSelectedPhotoIndex(startPhotoIdx);
  };

  const selectedIndex = selectedProject
    ? filteredProjects.findIndex((p) => p.id === selectedProject.id)
    : -1;

  const visibleOffsets = getVisibleOffsets(total);

  return (
    <section
      id="projects"
      className="w-full overflow-hidden py-16 sm:py-24"
    >
      {/* Centered Editorial Gallery Header */}
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-8">
        <div className="rounded-2xl border border-white/40 bg-[#FAF9F6]/34 px-5 py-5 backdrop-blur-[4px] sm:px-8 sm:py-6 dark:rounded-none dark:border-0 dark:bg-transparent dark:p-0 dark:backdrop-blur-none">
          <p className="text-xs font-semibold tracking-widest text-[#A16207] dark:text-[#FACC15]">
            {lang === 'en' ? 'GALLERY' : 'የስራዎች ጋለሪ'}
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#141413] sm:text-5xl [text-wrap:balance] dark:text-white">
            {lang === 'en'
              ? 'Our Finishing Portfolio'
              : 'የተጠናቀቁ የፊኒሺንግ ስራዎች'}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-stone-700 sm:text-base dark:text-stone-300">
            {lang === 'en'
              ? 'Explore sculpted gypsum ceilings, porcelain ceramics, custom kitchens, and architectural finishes across Addis Ababa.'
              : 'በአዲስ አበባ የተከናወኑ ዘመናዊ የጂፕሰም ጣሪያ፣ የሴራሚክ፣ የፈርኒቸር እና የቀለም ስራዎችን ይመልከቱ።'}
          </p>
        </div>
      </div>

      {/* Filter Row: horizontal swipe strip on mobile, centered wrap on desktop */}
      <div
        role="tablist"
        aria-label="Filter projects by trade"
        className="mx-auto mt-7 flex w-full max-w-5xl flex-nowrap items-center justify-start gap-2 overflow-x-auto no-scrollbar px-4 pb-1 sm:mt-8 sm:flex-wrap sm:justify-center sm:gap-2.5 sm:px-8 sm:pb-0"
      >
        {visibleFilters.map((filter) => {
          const isActive = activeFilter === filter.key;
          return (
            <button
              key={filter.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectFilter(filter.key)}
              className={`min-h-[44px] rounded-full border px-4 py-2 text-xs font-medium backdrop-blur-[4px] transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer sm:min-h-[40px] sm:px-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] ${
                isActive
                  ? 'border-2 border-[#141413] bg-white/55 font-semibold text-[#141413] dark:border-[#FACC15] dark:bg-[#FACC15]/20 dark:text-[#FACC15]'
                  : 'border-stone-900/20 bg-white/34 text-[#141413] hover:border-[#0284C7]/70 hover:bg-[#E0F2FE]/55 hover:text-[#0369A1] dark:border-white/20 dark:bg-white/[0.06] dark:text-stone-200 dark:hover:border-white/45 dark:hover:bg-white/10 dark:hover:text-white'
              }`}
            >
              {lang === 'en' ? filter.labelEn : filter.labelAm}
            </button>
          );
        })}

        {activeProject && (
          <button
            type="button"
            onClick={() => openLightboxForProject(activeProject)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#0284C7]/50 bg-white/38 px-4 py-2 text-xs font-semibold text-[#0369A1] backdrop-blur-[4px] transition-all duration-200 hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white whitespace-nowrap shrink-0 cursor-pointer sm:min-h-[40px] sm:px-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] dark:border-[#38BDF8]/45 dark:bg-white/[0.06] dark:text-[#7DD3FC] dark:hover:border-[#38BDF8] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
          >
            <span>{lang === 'en' ? 'View More' : 'ሁሉንም ይመልከቱ'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {total === 0 ? (
        <div className="mx-auto mt-10 flex max-w-xl flex-col items-center justify-center rounded-2xl border border-stone-900/10 bg-white/60 px-6 py-14 text-center backdrop-blur-md dark:border-white/10 dark:bg-white/[0.03]">
          <Layers className="h-8 w-8 text-[#CA8A04] dark:text-[#FACC15]" />
          <p className="mt-3 font-display text-lg font-semibold text-[#141413] dark:text-white">
            {isLoadingPublicData && projects.length === 0
              ? lang === 'en'
                ? 'Loading published projects...'
                : 'የተለቀቁ ስራዎችን በመጫን ላይ...'
              : projects.length === 0
                ? lang === 'en'
                  ? 'No published projects yet'
                  : 'የተለቀቁ ስራዎች ገና የሉም'
                : lang === 'en'
                  ? 'No published projects in this category yet'
                  : 'በዚህ ዘርፍ የተለቀቁ ስራዎች ገና አልተጨመሩም'}
          </p>
          {activeFilter !== 'all' && projects.length > 0 && (
            <button
              type="button"
              onClick={() => handleSelectFilter('all')}
              className="mt-4 inline-flex min-h-[40px] items-center rounded-lg border border-stone-900/20 bg-white/80 px-4 py-2 text-xs font-semibold text-[#141413] transition-colors hover:border-[#0284C7] hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] cursor-pointer dark:border-white/20 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#FACC15] dark:hover:bg-white/10 dark:hover:text-white"
            >
              {lang === 'en' ? 'Show all works' : 'ሁሉንም ስራዎች አሳይ'}
            </button>
          )}
        </div>
      ) : (
      <div
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Smooth Horizontal Depth-Scaled Showcase Stage (matching video motion) */}
        <div
          onPointerDown={(e) => {
            dragStartXRef.current = e.clientX;
          }}
          onPointerUp={(e) => {
            if (dragStartXRef.current === null) return;
            const diff = e.clientX - dragStartXRef.current;
            dragStartXRef.current = null;
            if (Math.abs(diff) > 48) {
              stepSlide(diff < 0 ? 1 : -1);
            }
          }}
          className="relative mx-auto mt-10 flex h-[415px] w-full max-w-[1440px] items-center justify-center select-none sm:h-[470px] lg:h-[515px]"
        >
        {/* Warm gold & balanced light-blue radial spotlight halo centered behind active card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 h-[350px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(234,179,8,0.28)_0%,rgba(56,189,248,0.16)_52%,transparent_76%)] blur-2xl sm:h-[440px] sm:w-[490px] dark:bg-[radial-gradient(circle,rgba(250,204,21,0.22)_0%,rgba(56,189,248,0.14)_52%,transparent_76%)]"
        />

        <AnimatePresence initial={false} custom={slideDirection}>
          {visibleOffsets.map((offset) => {
            const idx = (safeActiveIndex + offset + total) % total;
            const project = filteredProjects[idx];
            if (!project) return null;

            const absOffset = Math.abs(offset);
            const isCenter = offset === 0;

            const centerPhotos = activeProject ? getProjectImages(activeProject) : [];
            const centerRawIdx = activeProject ? (cardPhotoMap[activeProject.id] ?? 0) : 0;
            const centerPhoto =
              centerPhotos[
                centerPhotos.length > 0
                  ? ((centerRawIdx % centerPhotos.length) + centerPhotos.length) % centerPhotos.length
                  : 0
              ] ??
              activeProject?.image ??
              '';
            const isCenterLandscape = resolveOrientation(centerPhoto) !== 'portrait';

            const cardPhotos = getProjectImages(project);
            const rawCardPhotoIdx = cardPhotoMap[project.id] ?? 0;
            const safeCardPhotoIdx =
              cardPhotos.length > 0 ? ((rawCardPhotoIdx % cardPhotos.length) + cardPhotos.length) % cardPhotos.length : 0;
            const activeCardPhoto = cardPhotos[safeCardPhotoIdx] ?? project.image;
            const cardOrientation = resolveOrientation(activeCardPhoto);
            const isPortraitCard = cardOrientation === 'portrait';

            const xPercent =
              offset === 0
                ? 0
                : Math.sign(offset) *
                  (!isPortraitCard
                    ? absOffset === 1
                      ? 98
                      : 172
                    : isCenterLandscape
                      ? absOffset === 1
                        ? 136
                        : 218
                      : absOffset === 1
                        ? 106
                        : 184);
            const scale = isCenter ? 1 : absOffset === 1 ? 0.78 : 0.6;
            const zIndex = isCenter ? 30 : absOffset === 1 ? 20 : 10;
            const opacity = isCenter ? 1 : absOffset === 1 ? 0.8 : 0.42;

            const maxPositiveOffset = visibleOffsets[visibleOffsets.length - 1] ?? 0;
            const minNegativeOffset = visibleOffsets[0] ?? 0;
            const enterX = maxPositiveOffset >= 2 ? 242 : maxPositiveOffset === 1 ? 168 : 95;
            const exitX = minNegativeOffset <= -2 ? -242 : minNegativeOffset === -1 ? -168 : -95;

            const cardStageBadges = (
              <div className="pointer-events-none absolute top-3 right-3 left-3 z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {project.workStatus === 'ongoing' ? (
                    <span className="inline-flex h-7 items-center gap-1 rounded-md bg-[#38BDF8] px-2 text-[11px] font-bold text-[#0B0B0A] tabular-nums shadow-sm">
                      <span>{lang === 'en' ? 'In Progress' : 'በመካሄድ ላይ'}</span>
                      {typeof project.progressPct === 'number' && (
                        <span>· {project.progressPct}%</span>
                      )}
                    </span>
                  ) : (
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-black/55 text-[#FACC15] backdrop-blur-sm">
                      <Layers className="h-3.5 w-3.5" />
                    </span>
                  )}
                  {cardPhotos.length > 1 && (
                    <span className="inline-flex h-7 items-center gap-1 rounded-md bg-black/60 px-2 text-[11px] font-semibold text-white tabular-nums backdrop-blur-sm">
                      <Images className="h-3 w-3 text-[#7DD3FC]" aria-hidden="true" />
                      <span>
                        {safeCardPhotoIdx + 1}/{cardPhotos.length}
                      </span>
                    </span>
                  )}
                </div>

                {isPortraitCard && (
                  <span
                    className={`text-base font-bold tracking-tight tabular-nums drop-shadow-sm sm:text-lg ${
                      isCenter ? 'text-[#7DD3FC]' : 'text-white'
                    }`}
                  >
                    {project.area}
                  </span>
                )}
              </div>
            );

            const photoArrowsOverlay = isCenter && cardPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCardPhotoMap((prev) => ({
                      ...prev,
                      [project.id]:
                        (safeCardPhotoIdx - 1 + cardPhotos.length) % cardPhotos.length,
                    }));
                  }}
                  aria-label={`Previous photo of ${project.title}`}
                  className="absolute top-1/2 left-2.5 z-10 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white opacity-90 backdrop-blur-sm transition-all hover:border-[#FACC15] hover:bg-black/85 hover:text-[#FACC15] sm:h-8 sm:w-8 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCardPhotoMap((prev) => ({
                      ...prev,
                      [project.id]: (safeCardPhotoIdx + 1) % cardPhotos.length,
                    }));
                  }}
                  aria-label={`Next photo of ${project.title}`}
                  className="absolute top-1/2 right-2.5 z-10 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white opacity-90 backdrop-blur-sm transition-all hover:border-[#FACC15] hover:bg-black/85 hover:text-[#FACC15] sm:h-8 sm:w-8 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            );

            return (
              <motion.article
                key={project.id}
                custom={slideDirection}
                style={{zIndex}}
                variants={{
                  enter: (dir: number) => ({
                    x: `${dir > 0 ? enterX : exitX}%`,
                    scale: 0.45,
                    opacity: 0,
                  }),
                  exit: (dir: number) => ({
                    x: `${dir > 0 ? exitX : enterX}%`,
                    scale: 0.45,
                    opacity: 0,
                    transition: {duration: 0.78, ease: EASE_SMOOTH},
                  }),
                }}
                initial="enter"
                animate={{
                  x: `${xPercent}%`,
                  scale,
                  opacity,
                }}
                exit="exit"
                transition={{
                  duration: 0.78,
                  ease: EASE_SMOOTH,
                }}
                whileHover={
                  isCenter
                    ? {y: -6, transition: {duration: 0.25, ease: EASE_SMOOTH}}
                    : {scale: scale + 0.04, opacity: Math.min(opacity + 0.16, 1), transition: {duration: 0.25, ease: EASE_SMOOTH}}
                }
                onClick={() => {
                  if (isCenter) {
                    openLightboxForProject(project, safeCardPhotoIdx);
                  } else {
                    stepSlide(offset);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={
                  isCenter
                    ? `Inspect ${project.title}`
                    : `Bring ${project.title} to center`
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (isCenter) {
                      openLightboxForProject(project, safeCardPhotoIdx);
                    } else {
                      stepSlide(offset);
                    }
                  }
                }}
                className={`group absolute cursor-pointer overflow-hidden rounded-[22px] bg-[#141413] will-change-transform focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#CA8A04] ${
                  isPortraitCard
                    ? 'h-[384px] w-[216px] sm:h-[440px] sm:w-[248px] lg:h-[480px] lg:w-[270px]'
                    : 'flex w-[300px] flex-col sm:w-[400px] lg:w-[470px]'
                } ${
                  isCenter
                    ? 'border-2 border-[#CA8A04]/85 shadow-[0_28px_80px_rgba(234,179,8,0.22)] hover:border-[#0284C7] dark:border-[#FACC15]/85 dark:hover:border-[#FACC15]'
                    : 'border border-white/15 shadow-[0_18px_45px_rgba(0,0,0,0.32)] hover:border-[#38BDF8]/80 dark:hover:border-white/40'
                }`}
              >
                {isPortraitCard ? (
                  <>
                    <ProjectImage
                      src={activeCardPhoto}
                      alt={project.title}
                      title={project.title}
                      onOrientationDetected={(ori) => registerOrientation(activeCardPhoto, ori)}
                      className="h-full w-full"
                    />

                    {/* Bottom measured readability scrim leaving the portrait subject bright and clear */}
                    <div
                      className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-300 ${
                        isCenter
                          ? 'bg-[linear-gradient(to_bottom,rgba(0,0,0,0.35)_0%,transparent_24%,transparent_58%,rgba(0,0,0,0.88)_100%)]'
                          : 'bg-[linear-gradient(to_bottom,rgba(0,0,0,0.42)_0%,rgba(0,0,0,0.12)_45%,rgba(0,0,0,0.88)_100%)]'
                      }`}
                    />

                    {cardStageBadges}
                    {photoArrowsOverlay}

                    {isCenter && (
                      <span className="pointer-events-none absolute top-1/2 left-1/2 z-10 inline-flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#38BDF8]/80 bg-[#0284C7]/90 text-white opacity-0 shadow-lg backdrop-blur-md transition-all duration-200 group-hover:scale-105 group-hover:opacity-100 dark:border-[#FACC15]/60 dark:bg-black/70 dark:text-[#FACC15]">
                        <Maximize2 className="h-4 w-4" />
                      </span>
                    )}

                    <div className="pointer-events-none absolute right-0 bottom-0 left-0 z-10 p-4 text-white sm:p-5">
                      {isCenter && cardPhotos.length > 1 && (
                        <div className="pointer-events-auto mb-2 flex items-center gap-0.5 sm:gap-1.5">
                          {cardPhotos.map((imgUrl, dotIdx) => (
                            <button
                              key={`${project.id}-dot-${imgUrl}-${dotIdx}`}
                              type="button"
                              aria-label={`Show photo ${dotIdx + 1} of ${cardPhotos.length}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setCardPhotoMap((prev) => ({...prev, [project.id]: dotIdx}));
                              }}
                              className="inline-flex h-7 items-center px-0.5 cursor-pointer sm:h-auto sm:px-0"
                            >
                              <span
                                className={`block h-1.5 rounded-full transition-all ${
                                  dotIdx === safeCardPhotoIdx
                                    ? 'w-5 bg-[#FACC15]'
                                    : 'w-1.5 bg-white/45 hover:bg-white/80'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      )}
                      <h3 className="font-display text-base font-semibold leading-snug tracking-tight text-white sm:text-lg [text-wrap:balance]">
                        {lang === 'en' ? project.title : project.titleAm}
                      </h3>
                      {(project.year || project.location) && (
                        <p className="mt-1 text-xs font-medium text-stone-300 tabular-nums">
                          {[project.year, project.location].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    {/* Landscape 16:9 media frame: full width edge-to-edge with zero crop or text obstruction */}
                    <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-black">
                      <ProjectImage
                        src={activeCardPhoto}
                        alt={project.title}
                        title={project.title}
                        onOrientationDetected={(ori) => registerOrientation(activeCardPhoto, ori)}
                        className="h-full w-full"
                      />
                      {cardStageBadges}
                      {photoArrowsOverlay}
                      {isCenter && (
                        <span className="pointer-events-none absolute top-1/2 left-1/2 z-10 inline-flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#38BDF8]/80 bg-[#0284C7]/90 text-white opacity-0 shadow-lg backdrop-blur-md transition-all duration-200 group-hover:scale-105 group-hover:opacity-100 dark:border-[#FACC15]/60 dark:bg-black/70 dark:text-[#FACC15]">
                          <Maximize2 className="h-4 w-4" />
                        </span>
                      )}
                    </div>

                    {/* Clean footer strip below 16:9 photo */}
                    <div className="border-t border-white/10 bg-[#141413] p-4 text-white sm:p-5">
                      <div className="flex items-center justify-between gap-2">
                        {isCenter && cardPhotos.length > 1 ? (
                          <div className="flex items-center gap-0.5 sm:gap-1.5">
                            {cardPhotos.map((imgUrl, dotIdx) => (
                              <button
                                key={`${project.id}-dot-${imgUrl}-${dotIdx}`}
                                type="button"
                                aria-label={`Show photo ${dotIdx + 1} of ${cardPhotos.length}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCardPhotoMap((prev) => ({...prev, [project.id]: dotIdx}));
                                }}
                                className="inline-flex h-7 items-center px-0.5 cursor-pointer sm:h-auto sm:px-0"
                              >
                                <span
                                  className={`block h-1.5 rounded-full transition-all ${
                                    dotIdx === safeCardPhotoIdx
                                      ? 'w-5 bg-[#FACC15]'
                                      : 'w-1.5 bg-white/45 hover:bg-white/80'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-stone-400">
                            {lang === 'en' ? project.categoryLabel : project.categoryLabelAm}
                          </span>
                        )}
                        <span
                          className={`text-sm font-bold tracking-tight tabular-nums sm:text-base ${
                            isCenter ? 'text-[#7DD3FC]' : 'text-stone-200'
                          }`}
                        >
                          {project.area}
                        </span>
                      </div>

                      <h3 className="mt-1.5 line-clamp-2 font-display text-base font-semibold leading-snug tracking-tight text-white sm:text-xl [text-wrap:balance]">
                        {lang === 'en' ? project.title : project.titleAm}
                      </h3>
                      {(project.year || project.location) && (
                        <p className="mt-1 text-xs font-medium text-stone-300 tabular-nums">
                          {[project.year, project.location].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </motion.article>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Centered Circular Prev/Next Controls Beneath Stack */}
      <div className="mt-8 flex flex-col items-center justify-center gap-3 px-4">
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => stepSlide(-1)}
            disabled={total < 2}
            aria-label="Previous project slide"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-stone-900/20 bg-white/40 text-[#141413] backdrop-blur-[4px] transition-all duration-150 hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] active:scale-95 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/20 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#FACC15] dark:hover:bg-[#FACC15]/15 dark:hover:text-[#FACC15]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => stepSlide(1)}
            disabled={total < 2}
            aria-label="Next project slide"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-stone-900/20 bg-white/40 text-[#141413] backdrop-blur-[4px] transition-all duration-150 hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] active:scale-95 disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA8A04] dark:border-white/20 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#FACC15] dark:hover:bg-[#FACC15]/15 dark:hover:text-[#FACC15]"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-stone-600 tabular-nums dark:text-stone-400">
          <span>
            {String(safeActiveIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
          {activeProject && (
            <>
              <span aria-hidden="true" className="text-[#CA8A04] dark:text-[#FACC15]">·</span>
              <button
                type="button"
                onClick={() => openLightboxForProject(activeProject)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#0284C7]/50 bg-white/40 px-4 py-2 text-xs font-semibold text-[#0369A1] backdrop-blur-[4px] transition-all duration-150 hover:border-[#0284C7] hover:bg-[#0284C7] hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] dark:border-[#38BDF8]/45 dark:bg-white/[0.06] dark:text-[#7DD3FC] dark:hover:border-[#38BDF8] dark:hover:bg-[#38BDF8] dark:hover:text-[#0B0B0A]"
              >
                <span>{lang === 'en' ? 'Inspect full details' : 'ዝርዝሩን ይመልከቱ'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
      </div>
      )}

      {/* Centered Viewport Lightbox Modal Rendered into document.body Portal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {selectedProject && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                transition={{duration: 0.22}}
                onClick={() => setSelectedProject(null)}
                role="dialog"
                aria-modal="true"
                aria-label={selectedProject.title}
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/88 p-2.5 backdrop-blur-md sm:p-6"
              >
                <motion.div
                  initial={{opacity: 0, scale: 0.96, y: 14}}
                  animate={{opacity: 1, scale: 1, y: 0}}
                  exit={{opacity: 0, scale: 0.97, y: 10}}
                  transition={{duration: 0.26, ease: EASE_SMOOTH}}
                  onClick={(e) => e.stopPropagation()}
                  className="relative flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#FACC15]/35 bg-[#121210] text-white shadow-2xl"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProject(null)}
                    aria-label="Close project lightbox"
                    className="absolute top-3 right-3 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/80 text-white backdrop-blur-sm transition-colors hover:bg-black cursor-pointer focus-visible:outline-2 focus-visible:outline-white sm:top-4 sm:right-4 sm:h-10 sm:w-10"
                  >
                    <X className="h-5 w-5" />
                  </button>

                  <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
                    <div className="flex flex-col bg-black lg:col-span-7">
                      <div className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-hidden bg-black lg:min-h-[460px]">
                        <AnimatePresence mode="wait" custom={photoDirection}>
                          <motion.div
                            key={`${selectedProject.id}-${activeLightboxPhoto}`}
                            custom={photoDirection}
                            initial={{
                              opacity: 0,
                              x: photoDirection * 24,
                            }}
                            animate={{opacity: 1, x: 0}}
                            exit={{
                              opacity: 0,
                              x: photoDirection * -24,
                            }}
                            transition={{duration: 0.25, ease: EASE_SMOOTH}}
                            className="flex h-full w-full items-center justify-center p-2 sm:p-4"
                          >
                            {lightboxOrientation === 'portrait' ? (
                              <div className="aspect-[9/16] h-[44dvh] max-w-full overflow-hidden rounded-xl border border-white/15 shadow-2xl sm:h-[54dvh] lg:h-[66dvh]">
                                <ProjectImage
                                  src={activeLightboxPhoto}
                                  alt={`${selectedProject.title} (${safePhotoIndex + 1})`}
                                  title={selectedProject.title}
                                  className="h-full w-full"
                                />
                              </div>
                            ) : (
                              <div className="aspect-[16/9] w-full max-h-[58dvh] overflow-hidden rounded-xl border border-white/10 shadow-2xl lg:max-h-[66dvh]">
                                <ProjectImage
                                  src={activeLightboxPhoto}
                                  alt={`${selectedProject.title} (${safePhotoIndex + 1})`}
                                  title={selectedProject.title}
                                  className="h-full w-full"
                                />
                              </div>
                            )}
                          </motion.div>
                        </AnimatePresence>

                        {totalSelectedPhotos > 1 && (
                          <div className="absolute right-3 bottom-3 z-10 flex items-center gap-2 sm:right-4 sm:bottom-4">
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/75 px-3 py-2 text-xs font-medium text-stone-200 tabular-nums backdrop-blur-sm">
                              <Images className="h-3.5 w-3.5 text-[#FACC15]" aria-hidden="true" />
                              <span>
                                {safePhotoIndex + 1} / {totalSelectedPhotos}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => stepLightboxPhoto(-1)}
                              aria-label="Previous photo"
                              className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-black/75 text-white backdrop-blur-sm transition-colors hover:bg-black hover:text-[#FACC15] cursor-pointer sm:h-10 sm:w-10"
                            >
                              <ChevronLeft className="h-5 w-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => stepLightboxPhoto(1)}
                              aria-label="Next photo"
                              className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-black/75 text-white backdrop-blur-sm transition-colors hover:bg-black hover:text-[#FACC15] cursor-pointer sm:h-10 sm:w-10"
                            >
                              <ChevronRight className="h-5 w-5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Multi-photo strip for ALL images belonging to this project */}
                      {totalSelectedPhotos > 1 && (
                        <div className="flex items-center gap-2 overflow-x-auto border-t border-white/10 bg-[#0B0B0A] px-3 py-2.5 sm:px-4">
                          {selectedPhotos.map((imgUrl, photoIdx) => {
                            const isCurrentPhoto = photoIdx === safePhotoIndex;
                            return (
                              <button
                                key={`${selectedProject.id}-photo-${photoIdx}`}
                                type="button"
                                onClick={() => {
                                  setPhotoDirection(photoIdx >= safePhotoIndex ? 1 : -1);
                                  setSelectedPhotoIndex(photoIdx);
                                }}
                                aria-label={`View photo ${photoIdx + 1} of ${selectedProject.title}`}
                                className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-all cursor-pointer ${
                                  isCurrentPhoto
                                    ? 'border-[#FACC15] opacity-100'
                                    : 'border-transparent opacity-55 hover:opacity-95'
                                }`}
                              >
                                <img
                                  src={imgUrl}
                                  alt={`${selectedProject.title} — ${photoIdx + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col justify-between p-5 sm:p-8 lg:col-span-5">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={selectedProject.id}
                          initial={{opacity: 0, y: 8}}
                          animate={{opacity: 1, y: 0}}
                          exit={{opacity: 0, y: -6}}
                          transition={{duration: 0.22, ease: EASE_SMOOTH}}
                        >
                          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-400 tabular-nums">
                            <span className="font-medium text-[#FACC15]">
                              {lang === 'en'
                                ? selectedProject.categoryLabel
                                : selectedProject.categoryLabelAm}
                            </span>
                            {selectedProject.location && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{selectedProject.location}</span>
                              </>
                            )}
                            {selectedProject.area && selectedProject.area !== '—' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{selectedProject.area}</span>
                              </>
                            )}
                            {selectedProject.year && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{selectedProject.year}</span>
                              </>
                            )}
                            {totalSelectedPhotos > 1 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#7DD3FC]">
                                  {totalSelectedPhotos} {lang === 'en' ? 'photos' : 'ፎቶዎች'}
                                </span>
                              </>
                            )}
                          </div>

                          <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-white">
                            {lang === 'en' ? selectedProject.title : selectedProject.titleAm}
                          </h3>

                          <p className="mt-4 text-sm leading-relaxed text-stone-300">
                            {lang === 'en' ? selectedProject.summary : selectedProject.summaryAm}
                          </p>

                          {selectedProject.workStatus === 'ongoing' && (
                            <div className="mt-5 border-t border-white/10 pt-4">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-[#7DD3FC]">
                                  {lang === 'en' ? 'Current Site Stage' : 'አሁን ያለበት ደረጃ'}
                                </span>
                                {typeof selectedProject.progressPct === 'number' && (
                                  <span className="font-bold text-[#FACC15] tabular-nums">
                                    {selectedProject.progressPct}%{' '}
                                    {lang === 'en' ? 'Complete' : 'ተጠናቋል'}
                                  </span>
                                )}
                              </div>
                              {(lang === 'am'
                                ? selectedProject.currentPhaseAm || selectedProject.currentPhase
                                : selectedProject.currentPhase) && (
                                <p className="mt-1.5 text-sm text-stone-200">
                                  {lang === 'am'
                                    ? selectedProject.currentPhaseAm || selectedProject.currentPhase
                                    : selectedProject.currentPhase}
                                </p>
                              )}
                              {typeof selectedProject.progressPct === 'number' && (
                                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#FACC15]"
                                    style={{
                                      width: `${Math.max(4, Math.min(100, selectedProject.progressPct))}%`,
                                    }}
                                  />
                                </div>
                              )}
                            </div>
                          )}

                          <div className="mt-6 border-t border-white/10 pt-5">
                            <p className="text-xs font-medium text-stone-400">
                              {lang === 'en' ? 'Trades Executed' : 'የተከናወኑ ስራዎች'}
                            </p>
                            <p className="mt-2 text-sm text-stone-200">
                              {(lang === 'am' && selectedProject.tradesAm?.length
                                ? selectedProject.tradesAm
                                : selectedProject.trades
                              ).join(' · ')}
                            </p>
                          </div>
                        </motion.div>
                      </AnimatePresence>

                      <div className="mt-6 flex flex-col gap-3 border-t border-white/10 pt-5 sm:mt-8 sm:pt-6">
                        <button
                          type="button"
                          onClick={() => {
                            const label =
                              selectedProject.trades.length > 1 && selectedProject.trades.length < 6
                                ? selectedProject.trades.join(', ')
                                : selectedProject.categoryLabel;
                            setSelectedProject(null);
                            onInquireProject(label);
                          }}
                          className="min-h-[48px] w-full rounded-xl bg-[#EAB308] px-5 py-3 text-sm font-semibold text-[#141413] transition-colors hover:bg-[#FACC15] cursor-pointer sm:rounded-lg"
                        >
                          {lang === 'en'
                            ? 'Request Similar Project Quote'
                            : 'ተመሳሳይ ስራ ለማሰራት ይጠይቁ'}
                        </button>

                        {filteredProjects.length > 1 && (
                          <div className="flex items-center justify-between gap-2 pt-1 text-xs text-stone-400">
                            <button
                              type="button"
                              onClick={() => navigateLightbox('prev')}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 font-medium text-stone-200 transition hover:border-[#FACC15] hover:text-white cursor-pointer sm:min-h-[38px] sm:px-3"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                              <span>{lang === 'en' ? 'Prev project' : 'ቀዳሚ ስራ'}</span>
                            </button>
                            <span className="tabular-nums">
                              {selectedIndex + 1} / {filteredProjects.length}
                            </span>
                            <button
                              type="button"
                              onClick={() => navigateLightbox('next')}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 font-medium text-stone-200 transition hover:border-[#FACC15] hover:text-white cursor-pointer sm:min-h-[38px] sm:px-3"
                            >
                              <span>{lang === 'en' ? 'Next project' : 'ቀጣይ ስራ'}</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick-switch gallery thumbnail strip across projects */}
                  {filteredProjects.length > 1 && (
                    <div className="flex items-center gap-2.5 overflow-x-auto border-t border-white/10 bg-black/60 px-4 py-3">
                      {filteredProjects.map((item, idx) => {
                        const active = item.id === selectedProject.id;
                        const itemThumb = getProjectImages(item)[0] ?? item.image;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setLightboxDirection(idx >= selectedIndex ? 1 : -1);
                              setSelectedProject(item);
                              setSelectedPhotoIndex(0);
                              setPhotoDirection(1);
                            }}
                            aria-label={`View ${item.title}`}
                            className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-lg transition-opacity cursor-pointer ${
                              active ? 'opacity-100' : 'opacity-50 hover:opacity-90'
                            }`}
                          >
                            {itemThumb ? (
                              <img
                                src={itemThumb}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center bg-stone-900 text-stone-400">
                                <Layers className="h-4 w-4" />
                              </span>
                            )}
                            {active && (
                              <motion.span
                                layoutId="lightboxThumbFrame"
                                transition={{type: 'spring', stiffness: 420, damping: 32}}
                                className="pointer-events-none absolute inset-0 rounded-lg border-2 border-[#FACC15]"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
            </motion.div>
          </motion.div>
        )}
          </AnimatePresence>,
          document.body,
        )}
    </section>
  );
}
