import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import type { ConversationExport } from '../core/schema';
import { conversationBodyHtml, escapeHtml } from './render-html';
import { themeCss } from './theme';
import { buildMeta, makeResult, titleFor, type ExportResult } from './types';

/** Builds the full self-contained HTML document string (reused by preview/ZIP). */
export function htmlDocument(data: ConversationExport, o: ExportOptions): string {
  const title = titleFor(data, o);
  const meta = buildMeta(data, o)
    .map((m) => `<div><strong>${escapeHtml(m.label)}:</strong> ${escapeHtml(m.value)}</div>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="SaveAIChat">
<title>${escapeHtml(title)}</title>
<style>${themeCss(o.theme, o.fontFamily, o.fontScale)}</style>
</head>
<body>
<div class="container">
${o.includeTitlePage ? `<h1 class="doc-title">${escapeHtml(title)}</h1>` : ''}
${meta ? `<div class="meta">${meta}</div>` : ''}
${conversationBodyHtml(data, o)}
</div>
</body>
</html>`;
}

/** Self-contained, sanitized HTML document with a print stylesheet. */
export function exportHtml(data: ConversationExport, o: ExportOptions): ExportResult {
  const base = baseNameFor(data, o.filenameTemplate);
  return makeResult([htmlDocument(data, o)], 'text/html;charset=utf-8', `${base}.html`);
}
