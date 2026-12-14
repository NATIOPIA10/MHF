import {useEffect, useRef, useState, type DragEvent} from 'react';
import {ArrowLeft, ArrowRight, ImagePlus, Star, Trash2, UploadCloud} from 'lucide-react';

// PRODUCTION PHP NOTE: When connected to the PHP backend, upload resized/re-encoded images
// to a multipart endpoint that also re-validates magic bytes and re-encodes on the server using PHP GD/Imagick.

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_LONG_SIDE_PX = 1600;

interface ImageUploaderProps {
  label: string;
  images: string[];
  onChange: (nextImages: string[]) => void;
  maxImages?: number;
  coverIndex?: number;
  onCoverChange?: (nextCoverIndex: number) => void;
  helperText?: string;
}

interface UploadStats {
  fileName: string;
  originalBytes: number;
  outputBytes: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Verify image file signature (magic bytes) for JPEG, PNG, or WebP. */
async function hasValidImageSignature(file: File): Promise<'image/jpeg' | 'image/png' | 'image/webp' | null> {
  const headerBuffer = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(headerBuffer);
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  const riff =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  const webp =
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  if (riff && webp) {
    return 'image/webp';
  }
  return null;
}

async function processImageFile(file: File): Promise<{dataUrl: string; stats: UploadStats}> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 10 MB upload limit.`);
  }
  const detectedMime = await hasValidImageSignature(file);
  if (!detectedMime) {
    throw new Error(`"${file.name}" is not a valid JPG, PNG, or WebP file.`);
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Unable to decode "${file.name}".`));
      el.src = bitmapUrl;
    });

    const longest = Math.max(img.naturalWidth, img.naturalHeight);
    const scale = longest > MAX_LONG_SIDE_PX ? MAX_LONG_SIDE_PX / longest : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/webp', 0.8);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    }

    const base64Part = dataUrl.split(',')[1] ?? '';
    const outputBytes = Math.round((base64Part.length * 3) / 4);

    return {
      dataUrl,
      stats: {
        fileName: file.name,
        originalBytes: file.size,
        outputBytes,
      },
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function ImageUploader({
  label,
  images,
  onChange,
  maxImages = 8,
  coverIndex = 0,
  onCoverChange,
  helperText,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [draggingOver, setDraggingOver] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastStats, setLastStats] = useState<UploadStats[]>([]);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setBrokenImages({});
  }, [images]);

  const isSingle = maxImages === 1;
  const hasBrokenImage = images.some((src) => Boolean(brokenImages[src]));

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);

    if (isSingle) {
      const selected = [fileList[0]];
      setProcessing(true);
      try {
        const processed = await Promise.all(selected.map((file) => processImageFile(file)));
        onChange([processed[0].dataUrl]);
        setLastStats(processed.map((p) => p.stats));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to process image.');
      } finally {
        setProcessing(false);
        if (inputRef.current) inputRef.current.value = '';
      }
      return;
    }

    const remainingSlots = maxImages - images.length;
    if (remainingSlots <= 0) {
      setError(`Maximum of ${maxImages} images reached. Remove an existing image to add another.`);
      return;
    }

    const selected = Array.from(fileList).slice(0, remainingSlots);
    const clippedCount = fileList.length - selected.length;
    setProcessing(true);
    try {
      const processed = await Promise.all(selected.map((file) => processImageFile(file)));
      onChange([...images, ...processed.map((p) => p.dataUrl)]);
      setLastStats(processed.map((p) => p.stats));
      if (clippedCount > 0) {
        setError(`Added ${selected.length} image(s); maximum of ${maxImages} images reached.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingOver(false);
    void handleFiles(e.dataTransfer.files);
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const copy = [...images];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange(copy);
    if (onCoverChange) {
      if (coverIndex === index) onCoverChange(target);
      else if (coverIndex === target) onCoverChange(index);
    }
  };

  const removeImage = (index: number) => {
    setError(null);
    const copy = images.filter((_, i) => i !== index);
    onChange(copy);
    if (copy.length === 0) {
      setLastStats([]);
    }
    if (onCoverChange) {
      if (coverIndex === index) onCoverChange(0);
      else if (coverIndex > index) onCoverChange(coverIndex - 1);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-stone-800 dark:text-stone-200">{label}</span>
        <span className="text-xs text-stone-500 tabular-nums dark:text-stone-400">
          {images.length} / {maxImages}
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDraggingOver(true);
        }}
        onDragLeave={() => setDraggingOver(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition ${
          draggingOver
            ? 'border-[#CA8A04] bg-amber-50/70 dark:border-[#FACC15] dark:bg-yellow-500/10'
            : 'border-stone-300 bg-stone-50/60 dark:border-stone-700 dark:bg-stone-900/40'
        }`}
      >
        <UploadCloud className="h-6 w-6 text-[#CA8A04] dark:text-[#FACC15]" />
        <p className="mt-2 text-xs font-medium text-stone-700 dark:text-stone-300">
          {processing
            ? 'Validating & resizing image...'
            : isSingle && images.length > 0
              ? 'Drag & drop a JPG, PNG, or WebP file here to replace'
              : 'Drag & drop JPG, PNG, or WebP files here (max 10 MB)'}
        </p>
        <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
          Auto-resized to max 1600px longest side and re-encoded to WebP/JPEG 80%
        </p>
        <button
          type="button"
          disabled={processing || (!isSingle && images.length >= maxImages)}
          onClick={() => inputRef.current?.click()}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:border-[#0284C7] hover:bg-[#E0F2FE]/65 hover:text-[#0369A1] disabled:opacity-45 cursor-pointer dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-stone-800"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          <span>
            {isSingle
              ? images.length > 0
                ? 'Replace image'
                : 'Choose image'
              : 'Choose images'}
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple={maxImages > 1}
          onChange={(e) => void handleFiles(e.target.files)}
          className="sr-only"
          aria-label={label}
        />
      </div>

      {helperText && (
        <p className="text-xs text-stone-500 dark:text-stone-400">{helperText}</p>
      )}

      {error && (
        <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      {lastStats.length > 0 && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
          {lastStats.map((stat) => (
            <div key={stat.fileName}>
              {stat.fileName}: {formatBytes(stat.originalBytes)} → {formatBytes(stat.outputBytes)}
            </div>
          ))}
        </div>
      )}

      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {images.map((src, index) => {
            const isCover = onCoverChange ? index === coverIndex : index === 0;
            const isBroken = Boolean(brokenImages[src]);
            return (
              <div
                key={`${src.slice(0, 32)}-${index}`}
                className={`group relative overflow-hidden rounded-lg border bg-stone-100 dark:bg-stone-900 ${
                  isCover
                    ? 'border-[#CA8A04] ring-2 ring-[#CA8A04]/30 dark:border-[#FACC15] dark:ring-[#FACC15]/30'
                    : 'border-stone-200 dark:border-stone-800'
                }`}
              >
                {isBroken ? (
                  <div className="flex h-24 w-full flex-col items-center justify-center bg-stone-200/80 px-2 text-center text-[11px] font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                    <span>File missing</span>
                    <span className="text-[10px] opacity-75">Remove & re-upload</span>
                  </div>
                ) : (
                  <img
                    src={src}
                    alt={`Uploaded preview ${index + 1}`}
                    onLoad={() =>
                      setBrokenImages((prev) => {
                        if (!prev[src]) return prev;
                        const next = {...prev};
                        delete next[src];
                        return next;
                      })
                    }
                    onError={() => setBrokenImages((prev) => ({...prev, [src]: true}))}
                    className="h-24 w-full object-cover"
                  />
                )}
                {isCover && maxImages > 1 && (
                  <span className="absolute top-1.5 left-1.5 rounded bg-[#CA8A04] px-1.5 py-0.5 text-xs font-semibold text-white dark:bg-[#FACC15] dark:text-stone-950">
                    Cover
                  </span>
                )}
                <div className="flex items-center justify-between gap-1 bg-white/95 px-1.5 py-1 dark:bg-stone-950/95">
                  <div className="flex items-center gap-0.5">
                    {maxImages > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => moveImage(index, -1)}
                          disabled={index === 0}
                          aria-label={`Move image ${index + 1} left`}
                          className="rounded p-1 text-stone-600 hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] disabled:opacity-30 dark:text-stone-300 dark:hover:bg-stone-800"
                        >
                          <ArrowLeft className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(index, 1)}
                          disabled={index === images.length - 1}
                          aria-label={`Move image ${index + 1} right`}
                          className="rounded p-1 text-stone-600 hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] disabled:opacity-30 dark:text-stone-300 dark:hover:bg-stone-800"
                        >
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </>
                    )}
                    {onCoverChange && (
                      <button
                        type="button"
                        onClick={() => onCoverChange(index)}
                        aria-label={`Set image ${index + 1} as cover`}
                        className={`rounded p-1 transition ${
                          isCover
                            ? 'text-[#CA8A04] dark:text-[#FACC15]'
                            : 'text-stone-400 hover:text-[#0284C7] dark:hover:text-stone-200'
                        }`}
                      >
                        <Star className="h-3 w-3" fill={isCover ? 'currentColor' : 'none'} />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    aria-label={`Remove image ${index + 1}`}
                    className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasBrokenImage && (
        <p className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200">
          One or more uploaded image files are missing on the server. Remove &amp; re-upload them here, or restore your upload files in{' '}
          <span className="font-semibold">Site Settings → Media Files Recovery</span>.
        </p>
      )}
    </div>
  );
}
