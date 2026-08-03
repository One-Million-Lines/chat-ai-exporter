import type { ExportResult } from '../exporters/types';

/** Saves an export result locally via the downloads API (blob URL, no server). */
export async function download(result: ExportResult): Promise<number | null> {
  const url = URL.createObjectURL(result.blob);
  try {
    if (typeof chrome !== 'undefined' && chrome.downloads?.download) {
      return await new Promise<number>((resolve, reject) => {
        chrome.downloads.download({ url, filename: result.filename, saveAs: false }, (id) => {
          const err = chrome.runtime.lastError;
          if (err) reject(new Error(err.message));
          else resolve(id ?? 0);
        });
      });
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = result.filename;
    a.click();
    return null;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }
}

/** Web Crypto SHA-256 hex digest for the export receipt. */
export async function sha256Hex(blob: Blob): Promise<string> {
  try {
    const buf = await blob.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return '';
  }
}
