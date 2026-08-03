/**
 * Export options shared by the UI, service worker and every renderer.
 * These are serialisable (structured-clone safe) so they can cross the
 * content-script / side-panel / worker boundary.
 */

export type ExportFormat =
  | 'markdown'
  | 'html'
  | 'txt'
  | 'json'
  | 'csv'
  | 'pdf'
  | 'docx'
  | 'png'
  | 'zip';

export type SelectionMode =
  | 'all'
  | 'selected'
  | 'assistant-only'
  | 'user-only';

export type ThemeName = 'light' | 'dark' | 'minimal' | 'business';
export type PageSize = 'A4' | 'Letter' | 'Legal';
export type Orientation = 'portrait' | 'landscape';
export type Margins = 'normal' | 'narrow' | 'wide';
export type CitationStyle = 'inline' | 'endnotes' | 'both';
export type AssetHandling = 'embed' | 'download' | 'url-only';

export interface RedactionOptions {
  emails: boolean;
  phones: boolean;
  secrets: boolean;
  /** Extra user-supplied regular expressions (source strings). */
  customPatterns: string[];
}

export interface ExportOptions {
  format: ExportFormat;
  selectionMode: SelectionMode;
  /** Explicit message ids when selectionMode === 'selected'. */
  selectedIds: string[];

  /** Filename template, e.g. "{provider}-{title}-{date}". */
  filenameTemplate: string;
  /** Optional document title independent of the conversation title. */
  documentTitle?: string;

  theme: ThemeName;
  pageSize: PageSize;
  orientation: Orientation;
  margins: Margins;
  fontFamily: string;
  fontScale: number;

  includeTitlePage: boolean;
  includeSourceUrl: boolean;
  includeExportDate: boolean;
  includeTimestamps: boolean;
  includeModelLabels: boolean;
  includeRoles: boolean;
  includeImages: boolean;
  includeAttachments: boolean;
  includeCitations: boolean;
  includeReasoning: boolean;
  includeToolOutput: boolean;

  tableOfContents: boolean;
  pageBreakPerTurn: boolean;
  citationStyle: CitationStyle;
  assetHandling: AssetHandling;

  redaction: RedactionOptions;
  /** UTF-8 BOM for CSV/TXT so Excel opens Unicode correctly. */
  utf8Bom: boolean;
}

export const DEFAULT_OPTIONS: ExportOptions = {
  format: 'markdown',
  selectionMode: 'all',
  selectedIds: [],

  filenameTemplate: '{provider}-{title}-{date}',
  documentTitle: undefined,

  theme: 'light',
  pageSize: 'A4',
  orientation: 'portrait',
  margins: 'normal',
  fontFamily: 'Helvetica',
  fontScale: 1,

  includeTitlePage: true,
  includeSourceUrl: true,
  includeExportDate: true,
  includeTimestamps: true,
  includeModelLabels: true,
  includeRoles: true,
  includeImages: true,
  includeAttachments: true,
  includeCitations: true,
  includeReasoning: true,
  includeToolOutput: true,

  tableOfContents: false,
  pageBreakPerTurn: false,
  citationStyle: 'both',
  assetHandling: 'embed',

  redaction: {
    emails: false,
    phones: false,
    secrets: false,
    customPatterns: [],
  },
  utf8Bom: true,
};

export function mergeOptions(partial: Partial<ExportOptions>): ExportOptions {
  return {
    ...DEFAULT_OPTIONS,
    ...partial,
    redaction: { ...DEFAULT_OPTIONS.redaction, ...(partial.redaction ?? {}) },
  };
}
