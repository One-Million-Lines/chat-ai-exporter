import { strToU8, zipSync } from 'fflate';
import type { ExportOptions } from '../core/options';
import { baseNameFor, safeFilename } from '../core/filename';
import type { ConversationExport } from '../core/schema';
import { exportHtml } from './html';
import { exportJson } from './json';
import { exportMarkdown } from './markdown';
import type { ExportResult } from './types';

/**
 * Complete local archive: main documents, canonical JSON, extracted assets and
 * a manifest with SHA-256 checksums. Everything is produced on-device.
 */
export async function exportZip(
  data: ConversationExport,
  o: ExportOptions,
): Promise<ExportResult> {
  const files: Record<string, Uint8Array> = {};
  const manifestEntries: { path: string; bytes: number; sha256: string }[] = [];

  const add = async (path: string, bytes: Uint8Array) => {
    files[path] = bytes;
    manifestEntries.push({ path, bytes: bytes.length, sha256: await sha256Hex(bytes) });
  };

  const md = exportMarkdown(data, o);
  const html = exportHtml(data, o);
  const json = exportJson(data, o);

  await add('conversation.md', new Uint8Array(await md.blob.arrayBuffer()));
  await add('conversation.html', new Uint8Array(await html.blob.arrayBuffer()));
  await add('conversation.json', new Uint8Array(await json.blob.arrayBuffer()));

  // Embedded assets.
  if (o.includeImages || o.includeAttachments) {
    let idx = 0;
    for (const asset of data.assets) {
      if (!asset.dataUrl) continue;
      const bytes = dataUrlToBytes(asset.dataUrl);
      if (!bytes) continue;
      const ext = extFromMime(asset.mime) || 'bin';
      const path = `assets/${safeFilename(asset.name || `asset-${++idx}`, ext)}`;
      await add(path, bytes);
    }
  }

  const manifest = {
    generator: 'SaveAIChat',
    schemaVersion: data.schemaVersion,
    exportedAt: data.source.exportedAt,
    source: data.source,
    messageCount: data.messages.length,
    warnings: data.warnings,
    files: manifestEntries,
  };
  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  files['README.txt'] = strToU8(README(data));

  const zipped = zipSync(files, { level: 6 });
  const blob = new Blob([zipped as BlobPart], { type: 'application/zip' });
  const base = baseNameFor(data, o.filenameTemplate);
  return { blob, filename: `${base}.zip`, mime: 'application/zip', size: blob.size };
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  try {
    const digest = await crypto.subtle.digest('SHA-256', bytes as unknown as BufferSource);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return '';
  }
}

function dataUrlToBytes(dataUrl: string): Uint8Array | null {
  try {
    const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function extFromMime(mime?: string): string | null {
  if (!mime) return null;
  const map: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'image/svg+xml': 'svg',
    'application/pdf': 'pdf',
  };
  return map[mime] ?? null;
}

function README(data: ConversationExport): string {
  return [
    'SaveAIChat export archive',
    '=========================',
    '',
    `Title:    ${data.source.title}`,
    `Provider: ${data.source.provider}`,
    `Source:   ${data.source.url}`,
    `Exported: ${data.source.exportedAt}`,
    `Messages: ${data.messages.length}`,
    '',
    'Contents:',
    '  conversation.md    Readable Markdown copy',
    '  conversation.html  Self-contained HTML copy',
    '  conversation.json  Canonical structured data (schema ' + data.schemaVersion + ')',
    '  assets/            Embedded images/attachments (when captured locally)',
    '  manifest.json      File list with SHA-256 checksums',
    '',
    'Generated locally in your browser. No data left your device.',
    '',
  ].join('\n');
}
