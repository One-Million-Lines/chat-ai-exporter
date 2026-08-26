import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import { t, uiLanguage } from '../core/i18n';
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
<html lang="${escapeHtml(uiLanguage())}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="SaveAIChat">
<title>${escapeHtml(title)}</title>
<style>${themeCss(o.theme, o.fontFamily, o.fontScale)}
.export-footer{margin-top:2rem;padding:0.75rem 0;border-top:1px solid rgba(128,128,128,0.25);text-align:center;font-size:0.7rem;opacity:0.6;}
.export-footer a{color:inherit;text-decoration:underline;}
</style>
</head>
<body>
<div class="container">
${o.includeTitlePage ? `<h1 class="doc-title">${escapeHtml(title)}</h1>` : ''}
${meta ? `<div class="meta">${meta}</div>` : ''}
${conversationBodyHtml(data, o)}
</div>
<footer class="export-footer">${t('htmlFooter', '<a href="https://onemillionlines.com/browser-extensions" target="_blank" rel="noopener noreferrer">One Million Lines</a>')}</footer>
</body>
</html>`;
}

/** Self-contained, sanitized HTML document with a print stylesheet. */
export function exportHtml(data: ConversationExport, o: ExportOptions): ExportResult {
  const base = baseNameFor(data, o.filenameTemplate);
  return makeResult([htmlDocument(data, o)], 'text/html;charset=utf-8', `${base}.html`);
}
