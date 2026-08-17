/**
 * Wraps a primary document plus its planned asset folder into a single ZIP so a
 * Chrome download delivers "document + assets/" together. Everything is built
 * locally with fflate; no network involved.
 */
import { strToU8, zipSync } from 'fflate';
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
    fr.onerror = () => reject(fr.error ?? new Error('read failed'));
    fr.readAsArrayBuffer(blob);
  });
}

function readme(primary: string, plan: AssetPlan): string {
  const lines = [
    'SaveAIChat export',
    '=================',
    '',
    `Main document: ${primary}`,
    '',
    'This archive keeps the conversation together with everything the AI',
    'produced. Open the main document; linked files live in the assets folder.',
    '',
  ];
  if (plan.images.length) lines.push(`  assets/images/  ${plan.images.length} image(s)`);
  if (plan.files.length) lines.push(`  assets/files/   ${plan.files.length} attached file(s)`);
  if (plan.code.length) lines.push(`  assets/code/    ${plan.code.length} code snippet(s)`);
  lines.push('', 'Generated locally in your browser. No data left your device.', '');
  return lines.join('\n');
}
