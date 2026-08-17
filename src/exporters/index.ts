import type { ExportFormat, ExportOptions } from '../core/options';
import { redactExport } from '../core/redact';
import { selectionFromOptions } from '../core/select';
import { baseNameFor } from '../core/filename';
import type { ConversationExport } from '../core/schema';
import { exportCsv } from './csv';
import { exportDocx } from './docx';
import { exportHtml, htmlDocument } from './html';
import { exportJson } from './json';
import { exportMarkdown } from './markdown';
import { exportPdf } from './pdf';
import { exportPng } from './png';
import { exportTxt } from './txt';
import type { ExportResult } from './types';
import { exportZip } from './zip';
import { materializeAssets } from './materialize';
import { bundleWithAssets, blobToBytes } from './bundle';

export * from './types';

/** How a format carries images and other assets — surfaced in the UI. */
export type MediaSupport = 'embed' | 'folder' | 'link-only' | 'none';

export interface FormatInfo {
  id: ExportFormat;
  label: string;
  ext: string;
  description: string;
  /** Asset capability, used to explain what will/won't be included. */
  media: MediaSupport;
  /** Short human note shown under the format picker. */
  assetNote: string;
}

export const FORMATS: FormatInfo[] = [
  { id: 'pdf', label: 'PDF', ext: 'pdf', description: 'Searchable, printable document', media: 'embed', assetNote: 'Images are embedded; other files (e.g. .xlsx, .zip) and code are saved to an assets folder and delivered as a .zip.' },
  { id: 'docx', label: 'Word (DOCX)', ext: 'docx', description: 'Editable document', media: 'embed', assetNote: 'Images are embedded; other files and code are saved to an assets folder and delivered as a .zip.' },
  { id: 'markdown', label: 'Markdown', ext: 'md', description: 'Portable, PKM-friendly', media: 'folder', assetNote: 'Images, files and code are saved to an assets folder and linked (delivered as a .zip).' },
  { id: 'html', label: 'HTML', ext: 'html', description: 'Self-contained web page', media: 'embed', assetNote: 'Images embed inline; other files and code are saved to an assets folder (delivered as a .zip).' },
  { id: 'txt', label: 'Plain text', ext: 'txt', description: 'Universal copy', media: 'link-only', assetNote: "Plain text can't include images or files — they're listed as links at the end. Use PDF, HTML, Markdown, DOCX or ZIP to include them." },
  { id: 'json', label: 'JSON', ext: 'json', description: 'Structured backup', media: 'embed', assetNote: 'Captured images and files are embedded as data inside the JSON.' },
  { id: 'csv', label: 'CSV', ext: 'csv', description: 'One row per message', media: 'link-only', assetNote: "CSV can't include images or files — they're referenced by link only. Use PDF, HTML, Markdown, DOCX or ZIP to include them." },
  { id: 'png', label: 'Image (PNG)', ext: 'png', description: 'Quick visual share', media: 'embed', assetNote: 'Inline images are drawn into the picture; separate files cannot be included.' },
  { id: 'zip', label: 'ZIP archive', ext: 'zip', description: 'Everything + assets', media: 'folder', assetNote: 'Includes Markdown, HTML, JSON plus every image, file and code snippet.' },
];

const REGISTRY: Record<ExportFormat, (d: ConversationExport, o: ExportOptions) => Promise<ExportResult> | ExportResult> = {
  markdown: exportMarkdown,
  html: exportHtml,
  txt: exportTxt,
  json: exportJson,
  csv: exportCsv,
  pdf: exportPdf,
  docx: exportDocx,
  png: exportPng,
  zip: exportZip,
};

/**
 * Runs the full local export pipeline: apply selection, redact locally,
 * materialise assets for the target format, render, then fold any external
 * files into a folder bundle. Nothing here touches the network.
 */
export async function runExport(
  data: ConversationExport,
  options: ExportOptions,
): Promise<ExportResult> {
  const prepared = prepareForExport(data, options);
  const exporter = REGISTRY[options.format];
  if (!exporter) throw new Error(`Unsupported format: ${options.format}`);

  const { data: materialized, plan, bundle } = materializeAssets(prepared, options, options.format);
  const result = await exporter(materialized, options);

  if (!bundle || plan.all.length === 0) return result;

  const info = FORMATS.find((f) => f.id === options.format);
  const docName = `conversation.${info?.ext ?? 'dat'}`;
  const bytes = await blobToBytes(result.blob);
  const base = baseNameFor(materialized, options.filenameTemplate);
  return bundleWithAssets({ filename: docName, bytes }, plan, base);
}

/** Applies selection + local redaction; shared by every renderer and preview. */
export function prepareForExport(
  data: ConversationExport,
  options: ExportOptions,
): ConversationExport {
  const selected = selectionFromOptions(data, options);
  return redactExport(selected, options.redaction);
}

/** Builds an HTML preview string for the current selection and options. */
export function buildPreview(data: ConversationExport, options: ExportOptions): string {
  return htmlDocument(prepareForExport(data, options), options);
}
