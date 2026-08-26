import type { ExportOptions } from '../core/options';
import type {
  ChatMessage,
  ContentBlock,
  ConversationExport,
} from '../core/schema';
import { t } from '../core/i18n';

export interface ExportResult {
  blob: Blob;
  filename: string;
  mime: string;
  /** Bytes, for the receipt. */
  size: number;
}

export type Exporter = (
  data: ConversationExport,
  options: ExportOptions,
) => Promise<ExportResult> | ExportResult;

export function makeResult(
  parts: BlobPart[],
  mime: string,
  filename: string,
): ExportResult {
  const blob = new Blob(parts, { type: mime });
  return { blob, filename, mime, size: blob.size };
}

/** UTF-8 BOM prefix so spreadsheets detect Unicode. */
export const BOM = '\uFEFF';

export interface MetaLine {
  label: string;
  value: string;
}

export function buildMeta(data: ConversationExport, o: ExportOptions): MetaLine[] {
  const lines: MetaLine[] = [];
  if (o.includeModelLabels && data.models.length) {
    lines.push({ label: t('metaModel'), value: data.models.join(', ') });
  }
  if (o.includeSourceUrl) lines.push({ label: t('metaSource'), value: data.source.url });
  if (o.includeExportDate) {
    lines.push({ label: t('metaExported'), value: new Date(data.source.exportedAt).toLocaleString() });
  }
  if (data.source.createdAt) {
    lines.push({ label: t('metaCreated'), value: data.source.createdAt });
  }
  return lines;
}

/** Flattens a block tree to readable plain text (for TXT and CSV). */
export function blockToPlain(block: ContentBlock): string {
  switch (block.type) {
    case 'paragraph':
    case 'heading':
    case 'quote':
    case 'unknown':
      return stripMd(block.text);
    case 'code':
      return block.code;
    case 'list':
      return block.items
        .map((it) => `- ${stripMd(it.text)}`)
        .join('\n');
    case 'table':
      return [block.header.join(' | '), ...block.rows.map((r) => r.join(' | '))].join('\n');
    case 'math':
      return block.tex;
    case 'image':
      return block.alt ? `[${t('blockImage')}: ${block.alt}]` : `[${t('blockImage')}]`;
    case 'file':
      return `[${t('blockFile')}: ${block.name}]`;
    case 'citation':
      return block.citations.map((c) => `${c.title ?? c.label ?? c.url} (${c.url})`).join('; ');
    case 'artifact':
      return `[${t('blockArtifact')}${block.title ? ': ' + block.title : ''}]\n` + block.blocks.map(blockToPlain).join('\n');
    case 'tool_call':
      return `[${t('blockTool')}: ${block.name ?? ''}] ${block.input ?? ''}`;
    case 'tool_result':
      return block.blocks.map(blockToPlain).join('\n');
    case 'reasoning':
      return `[${t('reasoning')}] ` + block.blocks.map(blockToPlain).join('\n');
    case 'divider':
      return '---';
    default:
      return '';
  }
}

export function messageToPlain(m: ChatMessage): string {
  return m.blocks.map(blockToPlain).filter(Boolean).join('\n\n');
}

/** Removes markdown emphasis/link syntax for plain-text targets. */
export function stripMd(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|\W)\*([^*]+)\*/g, '$1$2')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/ {2}\n/g, '\n');
}

export function titleFor(data: ConversationExport, o: ExportOptions): string {
  return o.documentTitle?.trim() || data.source.title || t('defaultDocumentTitle');
}
