/**
 * Wraps a primary document plus its planned asset folder into a single ZIP so a
 * Chrome download delivers "document + assets/" together. Everything is built
 * locally with fflate; no network involved.
 */
import { strToU8, zipSync } from 'fflate';
import { t } from '../core/i18n';
import type { AssetPlan } from './asset-plan';
import type { ExportResult } from './types';

export interface PrimaryDoc {
  /** Filename of the main document inside the archive, e.g. "conversation.pdf". */
  filename: string;
  bytes: Uint8Array;
}

/** Builds `{base}.zip` containing the document at the root and its assets/ folder. */
export function bundleWithAssets(
  primary: PrimaryDoc,
  plan: AssetPlan,
  base: string,
  extra: Record<string, Uint8Array> = {},
): ExportResult {
  const files: Record<string, Uint8Array> = {
    [primary.filename]: primary.bytes,
  };
  for (const asset of plan.all) files[asset.path] = asset.bytes;
  for (const [path, bytes] of Object.entries(extra)) files[path] = bytes;

  if (!('README.txt' in files)) {
    files['README.txt'] = strToU8(readme(primary.filename, plan));
  }

  const zipped = zipSync(files, { level: 6 });
  const blob = new Blob([zipped as BlobPart], { type: 'application/zip' });
  return { blob, filename: `${base}.zip`, mime: 'application/zip', size: blob.size };
}

/** Reads a Blob's bytes, falling back to FileReader where Blob.arrayBuffer is absent (jsdom). */
export async function blobToBytes(blob: Blob): Promise<Uint8Array> {
  const anyBlob = blob as unknown as { arrayBuffer?: () => Promise<ArrayBuffer> };
  if (typeof anyBlob.arrayBuffer === 'function') return new Uint8Array(await anyBlob.arrayBuffer());
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(new Uint8Array(fr.result as ArrayBuffer));
    fr.onerror = () => reject(fr.error ?? new Error(t('readFailed')));
    fr.readAsArrayBuffer(blob);
  });
}

function readme(primary: string, plan: AssetPlan): string {
  const lines = [
    t('bundleReadmeTitle'),
    '=================',
    '',
    t('mainDocument', primary),
    '',
    t('archiveKeepsTogetherLine1'),
    t('archiveKeepsTogetherLine2'),
    '',
  ];
  if (plan.images.length) lines.push(`  ${t('bundleImages', String(plan.images.length))}`);
  if (plan.files.length) lines.push(`  ${t('bundleFiles', String(plan.files.length))}`);
  if (plan.code.length) lines.push(`  ${t('bundleCode', String(plan.code.length))}`);
  lines.push('', t('generatedLocally'), '');
  return lines.join('\n');
}
