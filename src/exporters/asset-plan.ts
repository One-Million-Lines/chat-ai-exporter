/**
 * Plans the on-disk layout of every asset that should travel *alongside* a
 * document export: images, downloaded files (spreadsheets, PDFs, archives…)
 * and code snippets written out as individual source files.
 *
 * The plan is format-agnostic. Renderers use `byAssetId` to reference an asset
 * by its relative folder path, and `bundle.ts` writes the planned bytes into a
 * ZIP so the document and its `assets/` folder stay together.
 */
import type { ExportOptions } from '../core/options';
import type { CodeBlock, ContentBlock, ConversationExport } from '../core/schema';
import { MIME_BY_EXT } from '../core/asset-capture';
import { safeFilename } from '../core/filename';

export interface PlannedAsset {
  /** Relative path inside the export folder, e.g. "assets/files/report.xlsx". */
  path: string;
  bytes: Uint8Array;
  mime: string;
  name: string;
  kind: 'image' | 'file' | 'code';
  /** Source asset id (images/files); undefined for generated code files. */
  assetId?: string;
}

export interface AssetPlan {
  images: PlannedAsset[];
  files: PlannedAsset[];
  code: PlannedAsset[];
  /** All planned entries in one list. */
  all: PlannedAsset[];
  /** Map an ImageBlock/FileBlock assetId to its planned relative path. */
  byAssetId: Map<string, PlannedAsset>;
}

export interface PlanOptions {
  /** Also write each code block as a standalone source file. */
  includeCode: boolean;
}

export function planAssets(
  data: ConversationExport,
  o: ExportOptions,
  opts: PlanOptions,
): AssetPlan {
  const images: PlannedAsset[] = [];
  const files: PlannedAsset[] = [];
  const code: PlannedAsset[] = [];
  const byAssetId = new Map<string, PlannedAsset>();
  const used = new Set<string>();

  const uniquePath = (dir: string, name: string): string => {
    let candidate = `${dir}/${name}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
    const dot = name.lastIndexOf('.');
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : '';
    let i = 2;
    do {
      candidate = `${dir}/${stem}-${i}${ext}`;
      i++;
    } while (used.has(candidate));
    used.add(candidate);
    return candidate;
  };

  if (o.includeImages) {
    let n = 0;
    for (const asset of data.assets) {
      if (asset.kind !== 'image' || !asset.dataUrl) continue;
      const bytes = dataUrlToBytes(asset.dataUrl);
      if (!bytes) continue;
      n++;
      const ext = extForMime(asset.mime) || 'png';
      const name = safeFilename(stripExt(asset.name) || `image-${n}`, ext);
      const planned: PlannedAsset = {
        path: uniquePath('assets/images', name),
        bytes,
        mime: asset.mime || MIME_BY_EXT[ext] || 'image/png',
        name,
        kind: 'image',
        assetId: asset.id,
      };
      images.push(planned);
      byAssetId.set(asset.id, planned);
    }
  }

  if (o.includeAttachments) {
    let n = 0;
    for (const asset of data.assets) {
      if (asset.kind === 'image' || !asset.dataUrl) continue;
      const bytes = dataUrlToBytes(asset.dataUrl);
      if (!bytes) continue;
      n++;
      const ext = extForMime(asset.mime) || extFromName(asset.name) || 'bin';
      const name = safeFilename(stripExt(asset.name) || `file-${n}`, ext);
      const planned: PlannedAsset = {
        path: uniquePath('assets/files', name),
        bytes,
        mime: asset.mime || 'application/octet-stream',
        name,
        kind: 'file',
        assetId: asset.id,
      };
      files.push(planned);
      byAssetId.set(asset.id, planned);
    }
  }

  if (opts.includeCode) {
    const codeBlocks: CodeBlock[] = [];
    for (const m of data.messages) collectCode(m.blocks, codeBlocks);
    let n = 0;
    for (const block of codeBlocks) {
      if (!block.code.trim()) continue;
      n++;
      const ext = extForLanguage(block.language);
      const name = safeFilename(`snippet-${n}`, ext);
      code.push({
        path: uniquePath('assets/code', name),
        bytes: strToBytes(block.code.endsWith('\n') ? block.code : block.code + '\n'),
        mime: MIME_BY_EXT[ext] || 'text/plain',
        name,
        kind: 'code',
      });
    }
  }

  return { images, files, code, all: [...images, ...files, ...code], byAssetId };
}

/* ------------------------------ byte helpers ------------------------------ */

export function dataUrlToBytes(dataUrl: string): Uint8Array | null {
  try {
    const comma = dataUrl.indexOf(',');
    if (comma < 0) return null;
    const meta = dataUrl.slice(5, comma);
    const body = dataUrl.slice(comma + 1);
    if (/;base64/i.test(meta)) {
      const bin = atob(body);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return strToBytes(decodeURIComponent(body));
  } catch {
    return null;
  }
}

export function strToBytes(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

/* ------------------------------ ext / mime ------------------------------ */

const EXT_FOR_MIME: Record<string, string> = Object.entries(MIME_BY_EXT).reduce(
  (acc, [ext, mime]) => {
    if (!acc[mime]) acc[mime] = ext;
    return acc;
  },
  {} as Record<string, string>,
);

export function extForMime(mime?: string): string | null {
  if (!mime) return null;
  const clean = mime.split(';')[0].trim().toLowerCase();
  return EXT_FOR_MIME[clean] ?? null;
}

function extFromName(name?: string): string | null {
  if (!name) return null;
  const m = name.match(/\.([A-Za-z0-9]{1,8})$/);
  return m ? m[1].toLowerCase() : null;
}

function stripExt(name?: string): string {
  if (!name) return '';
  return name.replace(/\.[A-Za-z0-9]{1,8}$/, '');
}

const LANG_EXT: Record<string, string> = {
  python: 'py', py: 'py',
  javascript: 'js', js: 'js', node: 'js',
  typescript: 'ts', ts: 'ts',
  tsx: 'tsx', jsx: 'jsx',
  bash: 'sh', sh: 'sh', shell: 'sh', zsh: 'sh',
  json: 'json', yaml: 'yaml', yml: 'yaml',
  html: 'html', xml: 'xml', css: 'css',
  sql: 'sql', java: 'java', c: 'c', cpp: 'cpp', 'c++': 'cpp',
  csharp: 'cs', cs: 'cs', go: 'go', golang: 'go', rust: 'rs', rs: 'rs',
  ruby: 'rb', rb: 'rb', php: 'php', r: 'r', kotlin: 'kt', swift: 'swift',
  markdown: 'md', md: 'md', diff: 'diff', text: 'txt', plaintext: 'txt',
};

export function extForLanguage(language?: string): string {
  if (!language) return 'txt';
  return LANG_EXT[language.toLowerCase()] ?? 'txt';
}

function collectCode(blocks: ContentBlock[], out: CodeBlock[]): void {
  for (const b of blocks) {
    if (b.type === 'code') out.push(b);
    else if (b.type === 'artifact' || b.type === 'tool_result' || b.type === 'reasoning') {
      collectCode(b.blocks, out);
    }
  }
}
