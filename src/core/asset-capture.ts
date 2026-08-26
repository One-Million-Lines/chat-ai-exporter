import { t } from './i18n';

/**
 * Local asset byte capture. Runs in the content script where the page's own
 * credentials are available, so provider-hosted files (sandbox spreadsheets,
 * generated PDFs, images) can be fetched and embedded without any server.
 *
 * Everything stays on-device: bytes are turned into data URLs and travel only
 * to the extension UI. Nothing is uploaded.
 */

/** Hard caps so a huge attachment can't break extension messaging. */
export const MAX_ASSET_BYTES = 20 * 1024 * 1024; // 20 MB per asset
export const MAX_TOTAL_ASSET_BYTES = 48 * 1024 * 1024; // 48 MB per export

export interface CapturedBytes {
  dataUrl: string;
  mime: string;
  sizeBytes: number;
}

/**
 * Fetches a URL and returns its bytes as a data URL. Uses the page's cookies so
 * authenticated downloads work. Returns null on any failure (CORS, 404, size).
 */
export async function fetchAssetData(
  url: string,
  maxBytes = MAX_ASSET_BYTES,
): Promise<CapturedBytes | null> {
  try {
    if (url.startsWith('data:')) {
      const mime = url.slice(5, url.indexOf(';') > 0 ? url.indexOf(';') : url.indexOf(','));
      const sizeBytes = approxDataUrlBytes(url);
      if (sizeBytes > maxBytes) return null;
      return { dataUrl: url, mime: mime || 'application/octet-stream', sizeBytes };
    }
    const res = await fetch(url, { credentials: 'include', mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.size > maxBytes) return null;
    const dataUrl = await blobToDataUrl(blob);
    return {
      dataUrl,
      mime: blob.type || guessMimeFromUrl(url) || 'application/octet-stream',
      sizeBytes: blob.size,
    };
  } catch {
    return null;
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error(t('readFailed')));
    reader.readAsDataURL(blob);
  });
}

function approxDataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : '';
  return Math.floor((b64.length * 3) / 4);
}

/**
 * Re-fetches a cross-origin image with crossOrigin = 'anonymous' and captures
 * it via canvas. This resolves cases where the existing <img> in the page is
 * tainted (loaded without CORS) but the server does support CORS headers.
 * Returns null if the server blocks CORS or the canvas draw fails.
 */
export async function fetchImageWithCors(url: string): Promise<CapturedBytes | null> {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
  return new Promise<CapturedBytes | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 12_000);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL('image/png');
        resolve({ dataUrl, mime: 'image/png', sizeBytes: approxDataUrlBytes(dataUrl) });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = url;
  });
}


export function guessMimeFromUrl(url: string): string | undefined {
  const ext = extensionFromUrl(url);
  if (!ext) return undefined;
  return MIME_BY_EXT[ext];
}

export function extensionFromUrl(url: string): string | undefined {
  try {
    const u = new URL(url, 'https://x.invalid');
    const path = u.pathname;
    const m = path.match(/\.([A-Za-z0-9]{1,8})$/);
    return m ? m[1].toLowerCase() : undefined;
  } catch {
    const m = url.split('?')[0].match(/\.([A-Za-z0-9]{1,8})$/);
    return m ? m[1].toLowerCase() : undefined;
  }
}

/** Filename hint from a URL (last path segment), if any. */
export function nameFromUrl(url: string): string | undefined {
  try {
    const u = new URL(url, 'https://x.invalid');
    const seg = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() ?? '');
    return seg && /\.[A-Za-z0-9]{1,8}$/.test(seg) ? seg : undefined;
  } catch {
    return undefined;
  }
}

export const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  bmp: 'image/bmp',
  pdf: 'application/pdf',
  csv: 'text/csv',
  json: 'application/json',
  txt: 'text/plain',
  md: 'text/markdown',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
  py: 'text/x-python',
  js: 'text/javascript',
  ts: 'text/typescript',
  html: 'text/html',
};
