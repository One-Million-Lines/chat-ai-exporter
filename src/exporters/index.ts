import type { ExportFormat, ExportOptions } from '../core/options';
import { redactExport } from '../core/redact';
import { selectionFromOptions } from '../core/select';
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

export * from './types';

export interface FormatInfo {
  id: ExportFormat;
  label: string;
  ext: string;
  description: string;
}

export const FORMATS: FormatInfo[] = [
  { id: 'pdf', label: 'PDF', ext: 'pdf', description: 'Searchable, printable document' },
  { id: 'docx', label: 'Word (DOCX)', ext: 'docx', description: 'Editable document' },
  { id: 'markdown', label: 'Markdown', ext: 'md', description: 'Portable, PKM-friendly' },
  { id: 'html', label: 'HTML', ext: 'html', description: 'Self-contained web page' },
  { id: 'txt', label: 'Plain text', ext: 'txt', description: 'Universal copy' },
  { id: 'json', label: 'JSON', ext: 'json', description: 'Structured backup' },
  { id: 'csv', label: 'CSV', ext: 'csv', description: 'One row per message' },
  { id: 'png', label: 'Image (PNG)', ext: 'png', description: 'Quick visual share' },
  { id: 'zip', label: 'ZIP archive', ext: 'zip', description: 'Everything + assets' },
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
 * Runs the full local export pipeline: apply selection, redact locally, then
 * render the chosen format. Nothing here touches the network.
 */
export async function runExport(
  data: ConversationExport,
  options: ExportOptions,
): Promise<ExportResult> {
  const prepared = prepareForExport(data, options);
  const exporter = REGISTRY[options.format];
  if (!exporter) throw new Error(`Unsupported format: ${options.format}`);
  return exporter(prepared, options);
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
