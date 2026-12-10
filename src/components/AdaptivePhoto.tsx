import {useCallback, useEffect, useState, type ReactNode, type SyntheticEvent} from 'react';
import {Layers} from 'lucide-react';

export type ImageOrientation = 'portrait' | 'square' | 'landscape';

const ratioCache = new Map<string, number>();

export function registerImageRatio(src: string, naturalWidth: number, naturalHeight: number) {
  if (src && naturalWidth > 0 && naturalHeight > 0) {
    ratioCache.set(src, naturalWidth / naturalHeight);
  }
}

export function classifyAspectRatio(ratio: number | null | undefined): ImageOrientation {
  if (!ratio || !Number.isFinite(ratio)) return 'landscape';
  if (ratio <= 0.85) return 'portrait';
  if (ratio < 1.18) return 'square';
  return 'landscape';
}

export function getCachedImageOrientation(src?: string | null): ImageOrientation | null {
  if (!src) return null;
  const cached = ratioCache.get(src);
  return cached !== undefined ? classifyAspectRatio(cached) : null;
}

export function useImageRatio(src?: string | null) {
  const [ratio, setRatio] = useState<number | null>(() =>
    src ? (ratioCache.get(src) ?? null) : null,
  );

  useEffect(() => {
    if (!src) {
      setRatio(null);
      return;
    }
    const cached = ratioCache.get(src);
    setRatio(cached ?? null);
  }, [src]);

  const handleLoad = useCallback(
    (e: SyntheticEvent<HTMLImageElement>) => {
      const img = e.currentTarget;
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        const nextRatio = img.naturalWidth / img.naturalHeight;
        if (src) {
          ratioCache.set(src, nextRatio);
        }
        setRatio(nextRatio);
      }
    },
    [src],
  );

  return {
    ratio,
    orientation: ratio !== null ? classifyAspectRatio(ratio) : null,
    onLoad: handleLoad,
  };
}

interface AdaptivePhotoProps {
  src?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
  backdropClassName?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'sync' | 'async' | 'auto';
  fallback?: ReactNode;
  onOrientationDetected?: (orientation: ImageOrientation, ratio: number) => void;
}

/**
 * Displays both 16:9 landscape and 9:16 portrait images in full natural proportion
 * without cropping/zooming out subjects or collapsing them into dead black bars.
 */
export function AdaptivePhoto({
  src,
  alt,
  className = '',
  imgClassName = '',
  backdropClassName = '',
  loading = 'eager',
  decoding = 'async',
  fallback,
  onOrientationDetected,
}: AdaptivePhotoProps) {
  const [failed, setFailed] = useState(false);
  const {onLoad} = useImageRatio(src);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    if (fallback) return <>{fallback}</>;
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-stone-200 to-stone-300 p-4 text-center text-stone-600 dark:from-stone-800 dark:to-stone-900 dark:text-stone-300 ${className}`}
      >
        <Layers className="mb-1.5 h-6 w-6 opacity-60" aria-hidden="true" />
        <span className="line-clamp-2 text-xs font-medium">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#141413] ${className}`}>
      {/* Subtle blurred full-image side fill so 9:16 and 16:9 photos frame seamlessly */}
      <img
        src={src}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        loading={loading}
        decoding={decoding}
        className={`pointer-events-none absolute inset-0 h-full w-full scale-[1.04] object-cover object-center opacity-85 blur-[6px] ${backdropClassName}`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black/15"
      />
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={loading}
        decoding={decoding}
        onError={() => setFailed(true)}
        onLoad={(e) => {
          onLoad(e);
          const img = e.currentTarget;
          if (onOrientationDetected && img.naturalWidth > 0 && img.naturalHeight > 0) {
            const r = img.naturalWidth / img.naturalHeight;
            onOrientationDetected(classifyAspectRatio(r), r);
          }
        }}
        className={`relative z-10 h-full w-full object-contain ${imgClassName}`}
      />
    </div>
  );
}
