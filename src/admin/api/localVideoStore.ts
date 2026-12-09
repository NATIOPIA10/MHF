import {useEffect, useState} from 'react';

const DB_NAME = 'mhf_local_media_v1';
const STORE_NAME = 'videos';
const LOCAL_VIDEO_PREFIX = 'local-video://';

export const MAX_VIDEO_UPLOAD_BYTES = 300 * 1024 * 1024; // 300 MB

export function isLocalVideoRef(src: string | undefined | null): boolean {
  if (!src) return false;
  return /^local-video:\/\/[a-zA-Z0-9_-]{4,80}$/.test(src.trim());
}

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Unable to open local video store.'));
  });
}

export async function validateVideoFileSignature(
  file: File,
): Promise<{mimeType: string; ext: 'mp4' | 'webm' | 'mov'}> {
  if (file.size <= 0 || file.size > MAX_VIDEO_UPLOAD_BYTES) {
    throw new Error(`"${file.name}" must be under 300 MB.`);
  }

  const headerBuf = await file.slice(0, 16).arrayBuffer();
  const bytes = new Uint8Array(headerBuf);
  if (bytes.length < 12) {
    throw new Error(`"${file.name}" is too small or not a valid video file.`);
  }

  // WebM (EBML header: 1A 45 DF A3)
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return {mimeType: 'video/webm', ext: 'webm'};
  }

  // MP4 / MOV / M4V (ISO BMFF "ftyp" at offset 4)
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const isMov = file.type === 'video/quicktime' || file.name.toLowerCase().endsWith('.mov');
    return {
      mimeType: isMov ? 'video/quicktime' : 'video/mp4',
      ext: isMov ? 'mov' : 'mp4',
    };
  }

  throw new Error(`"${file.name}" must be a valid MP4, WebM, or MOV video file.`);
}

export async function saveLocalVideoBlob(file: File): Promise<string> {
  await validateVideoFileSignature(file);
  const id = `vid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const ref = `${LOCAL_VIDEO_PREFIX}${id}`;
  const db = await openVideoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(file, ref);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Unable to store video locally.'));
  });
  return ref;
}

export async function getLocalVideoBlob(ref: string): Promise<Blob | null> {
  if (!isLocalVideoRef(ref)) return null;
  try {
    const db = await openVideoDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(ref.trim());
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Unable to read local video.'));
    });
  } catch {
    return null;
  }
}

/** Extracts an initial WebP/JPEG poster thumbnail from an uploaded video in the browser. */
export async function captureVideoPosterFrame(file: File): Promise<string | undefined> {
  if (typeof document === 'undefined') return undefined;
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise<string | undefined>((resolve) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;

      let settled = false;
      const finish = (result?: string) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        video.removeAttribute('src');
        video.load();
        resolve(result);
      };

      const timeoutId = window.setTimeout(() => finish(undefined), 5000);

      video.onerror = () => finish(undefined);
      video.onloadeddata = () => {
        const targetTime =
          Number.isFinite(video.duration) && video.duration > 0.4
            ? Math.min(1.0, video.duration * 0.2)
            : 0;
        if (targetTime > 0.05) {
          try {
            video.currentTime = targetTime;
            return;
          } catch {
            // Fall through to capture current frame immediately
          }
        }
        drawFrame();
      };

      const drawFrame = () => {
        try {
          if (!video.videoWidth || !video.videoHeight) {
            finish(undefined);
            return;
          }
          const maxSide = 960;
          const longest = Math.max(video.videoWidth, video.videoHeight);
          const scale = longest > maxSide ? maxSide / longest : 1;
          const width = Math.max(1, Math.round(video.videoWidth * scale));
          const height = Math.max(1, Math.round(video.videoHeight * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish(undefined);
            return;
          }
          ctx.drawImage(video, 0, 0, width, height);
          let dataUrl = canvas.toDataURL('image/webp', 0.8);
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          }
          finish(dataUrl);
        } catch {
          finish(undefined);
        }
      };

      video.onseeked = drawFrame;
      video.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Resolves `local-video://...` IndexedDB references to playable blob URLs and passes normal URLs through. */
export function useResolvedVideoSrc(src: string | undefined | null): string {
  const trimmed = (src ?? '').trim();
  const [resolvedUrl, setResolvedUrl] = useState<string>(() =>
    isLocalVideoRef(trimmed) ? '' : trimmed,
  );

  useEffect(() => {
    if (!trimmed) {
      setResolvedUrl('');
      return;
    }
    if (!isLocalVideoRef(trimmed)) {
      setResolvedUrl(trimmed);
      return;
    }

    let cancelled = false;
    let objectUrl = '';

    void getLocalVideoBlob(trimmed).then((blob) => {
      if (cancelled) return;
      if (!blob) {
        setResolvedUrl('');
        return;
      }
      objectUrl = URL.createObjectURL(blob);
      setResolvedUrl(objectUrl);
    });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [trimmed]);

  return resolvedUrl;
}
