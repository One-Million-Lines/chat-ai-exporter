import { strToU8, zipSync } from 'fflate';
import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import { t } from '../core/i18n';
import type { ConversationExport } from '../core/schema';
import { exportHtml } from './html';
import { exportJson } from './json';
import { exportMarkdown } from './markdown';
import { planAssets } from './asset-plan';
import type { ExportResult } from './types';

/**
 * Complete local archive: main documents, canonical JSON, every extracted asset
 * (images, downloaded files, code snippets) and a manifest with SHA-256
 * checksums. Everything is produced on-device.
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

  // Every captured asset plus code snippets, laid out under assets/.
  const plan = planAssets(data, o, { includeCode: true });
  for (const asset of plan.all) await add(asset.path, asset.bytes);

  const manifest = {
    generator: 'SaveAIChat',
    schemaVersion: data.schemaVersion,
    exportedAt: data.source.exportedAt,
    source: data.source,
    messageCount: data.messages.length,
    assets: {
      images: plan.images.length,
      files: plan.files.length,
      code: plan.code.length,
    },
    warnings: data.warnings,
    files: manifestEntries,
  };
  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2));
  files['README.txt'] = strToU8(README(data, plan.images.length, plan.files.length, plan.code.length));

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

function README(data: ConversationExport, images: number, filesN: number, code: number): string {
  return [
    t('zipReadmeTitle'),
    '=========================',
    '',
    t('archiveTitle', data.source.title),
    t('archiveProvider', data.source.provider),
    t('archiveSource', data.source.url),
    t('archiveExported', data.source.exportedAt),
    t('archiveMessages', String(data.messages.length)),
    '',
    t('archiveContents'),
    `  ${t('archiveMd')}`,
    `  ${t('archiveHtml')}`,
    `  ${t('archiveJson', data.schemaVersion)}`,
    `  ${t('archiveImages', String(images))}`,
    `  ${t('archiveFiles', String(filesN))}`,
    `  ${t('archiveCode', String(code))}`,
    `  ${t('archiveManifest')}`,
    '',
    t('generatedLocally'),
    '',
  ].join('\n');
}
