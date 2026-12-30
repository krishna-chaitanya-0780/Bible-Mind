// Lightweight offline PDF library backed by the standard browser Cache API.
// Works across desktop browsers, mobile Chrome/Safari, and Capacitor Android WebView.

const CACHE_NAME = 'bm-offline-pdfs-v1';
const META_KEY = 'bm_offline_pdfs_meta';

export interface OfflineBookRecord {
  identifier: string;
  title: string;
  author: string;
  year?: string;
  coverImage?: string;
  sizeBytes: number;
  savedAt: string;
}

function readMeta(): OfflineBookRecord[] {
  try {
    const raw = localStorage.getItem(META_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeMeta(list: OfflineBookRecord[]): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(list));
  } catch {}
}

export function listOfflineBooks(): OfflineBookRecord[] {
  return readMeta();
}

export function isBookSavedOffline(identifier: string): boolean {
  return readMeta().some(b => b.identifier === identifier);
}

export async function saveBookOffline(
  record: Omit<OfflineBookRecord, 'sizeBytes' | 'savedAt'>,
  pdfUrl: string,
  onProgress?: (pct: number) => void
): Promise<OfflineBookRecord> {
  if (typeof caches === 'undefined') {
    throw new Error('Offline storage is unavailable on this browser.');
  }

  const res = await fetch(pdfUrl);
  if (!res.ok) throw new Error(`Download failed (${res.status}).`);

  const total = Number(res.headers.get('content-length') || 0);
  const reader = res.body?.getReader();
  let blob: Blob;

  if (reader) {
    const chunks: Uint8Array[] = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.byteLength;
        if (total > 0 && onProgress) {
          onProgress(Math.min(100, Math.round((received / total) * 100)));
        }
      }
    }
    blob = new Blob(chunks as BlobPart[], { type: 'application/pdf' });
  } else {
    blob = await res.blob();
  }

  const cache = await caches.open(CACHE_NAME);
  const cacheKey = new Request(`/offline-book/${encodeURIComponent(record.identifier)}.pdf`);
  await cache.put(
    cacheKey,
    new Response(blob, { headers: { 'Content-Type': 'application/pdf' } })
  );

  const saved: OfflineBookRecord = {
    ...record,
    sizeBytes: blob.size,
    savedAt: new Date().toISOString()
  };
  writeMeta([saved, ...readMeta().filter(b => b.identifier !== record.identifier)]);
  return saved;
}

export async function getOfflineBookBlobUrl(identifier: string): Promise<string | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(`/offline-book/${encodeURIComponent(identifier)}.pdf`);
    if (!hit) return null;
    const blob = await hit.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function removeOfflineBook(identifier: string): Promise<void> {
  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(CACHE_NAME);
      await cache.delete(`/offline-book/${encodeURIComponent(identifier)}.pdf`);
    }
  } catch {}
  writeMeta(readMeta().filter(b => b.identifier !== identifier));
}

export function triggerPdfDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/[^A-Za-z0-9._-]+/g, '_');
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
