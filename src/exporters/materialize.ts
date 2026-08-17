/**
 * Format-aware asset materialisation. Given a prepared conversation and a target
 * format, it decides how each image/file should be referenced (embedded inline,
 * linked into an assets/ folder, or left as a remote URL) and whether the result
 * needs to be delivered as a folder bundle (.zip).
 *
 * Renderers stay simple: they just read `block.src`. This module rewrites those
 * references on a cloned conversation so the shared prepared data is untouched.
 */
import type { AssetHandling, ExportFormat, ExportOptions } from '../core/options';
import type { ConversationExport, ContentBlock } from '../core/schema';
import { planAssets, type AssetPlan } from './asset-plan';

export interface MaterializedExport {
  /** Conversation with asset references rewritten for the target format. */
  data: ConversationExport;
  /** Files to place alongside the document when `bundle` is true. */
  plan: AssetPlan;
  /** When true, the document must be delivered as a ZIP with an assets/ folder. */
  bundle: boolean;
}

interface FormatMedia {
  /** How images are represented in this format. */
  image: 'embed' | 'link' | 'placeholder';
  /** Whether the format can carry a sibling assets/ folder (via ZIP). */
  canBundle: boolean;
}

const FORMAT_MEDIA: Record<ExportFormat, FormatMedia> = {
  pdf: { image: 'embed', canBundle: true },
  docx: { image: 'embed', canBundle: true },
  html: { image: 'embed', canBundle: true },
  markdown: { image: 'link', canBundle: true },
  txt: { image: 'placeholder', canBundle: false },
  csv: { image: 'placeholder', canBundle: false },
  json: { image: 'embed', canBundle: false },
  png: { image: 'embed', canBundle: false },
  zip: { image: 'embed', canBundle: true },
};

export function materializeAssets(
  data: ConversationExport,
  o: ExportOptions,
  format: ExportFormat,
): MaterializedExport {
  const media = FORMAT_MEDIA[format];
  const mode: AssetHandling = o.assetHandling;

  // Formats that carry no external folder keep the conversation as-is: JSON and
  // PNG are self-contained; TXT/CSV append their own link list at render time.
  if (!media.canBundle || format === 'zip') {
    return { data, plan: planAssets(data, o, { includeCode: false }), bundle: false };
  }

  // First pass: plan images + files only, to decide whether a folder is needed.
  const base = planAssets(data, o, { includeCode: false });
  const hasFiles = base.files.length > 0;
  const mdNeedsImageFolder = format === 'markdown' && base.images.length > 0;
  let willBundle =
    mode !== 'url-only' && (hasFiles || mdNeedsImageFolder || (mode === 'download' && base.all.length > 0));

  // Code snippets are written as source files whenever we produce a folder.
  const includeCode = willBundle && mode !== 'url-only';
  const plan = includeCode ? planAssets(data, o, { includeCode: true }) : base;
  if (plan.code.length > 0) willBundle = willBundle && mode !== 'url-only';

  const clone = cloneConversation(data);
  rewriteReferences(clone, plan, media.image, mode, willBundle);

  return { data: clone, plan, bundle: willBundle };
}

function rewriteReferences(
  data: ConversationExport,
  plan: AssetPlan,
  imageStrategy: FormatMedia['image'],
  mode: AssetHandling,
  bundling: boolean,
): void {
  const assetById = new Map(data.assets.map((a) => [a.id, a]));

  const walk = (blocks: ContentBlock[]): void => {
    for (const b of blocks) {
      if (b.type === 'image') {
        const planned = b.assetId ? plan.byAssetId.get(b.assetId) : undefined;
        const asset = b.assetId ? assetById.get(b.assetId) : undefined;
        if (mode === 'url-only' && asset?.url) {
          b.src = asset.url;
        } else if (imageStrategy === 'link' || (mode === 'download' && bundling)) {
          // Reference the folder copy (markdown can't embed; folder mode links).
          if (planned) b.src = planned.path;
          else if (asset?.dataUrl) b.src = asset.dataUrl;
          else if (asset?.url) b.src = asset.url;
        }
        // 'embed' formats keep the data URL already stored on block.src.
      } else if (b.type === 'file') {
        const planned = b.assetId ? plan.byAssetId.get(b.assetId) : undefined;
        const asset = b.assetId ? assetById.get(b.assetId) : undefined;
        if (mode !== 'url-only' && bundling && planned) {
          b.src = planned.path;
        } else if (asset?.url) {
          b.src = asset.url;
        }
      } else if (b.type === 'artifact' || b.type === 'tool_result' || b.type === 'reasoning') {
        walk(b.blocks);
      }
    }
  };

  for (const m of data.messages) walk(m.blocks);
}

/** Structured deep clone with a JSON fallback for older runtimes. */
function cloneConversation(data: ConversationExport): ConversationExport {
  try {
    if (typeof structuredClone === 'function') return structuredClone(data);
  } catch {
    /* fall through */
  }
  return JSON.parse(JSON.stringify(data)) as ConversationExport;
}
