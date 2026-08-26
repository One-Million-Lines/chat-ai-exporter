import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import { parseInlineMarkdown } from '../core/inline-md';
import { t as msg } from '../core/i18n';
import type { ContentBlock, ConversationExport, InlineRun } from '../core/schema';
import { THEMES } from './theme';
import { buildMeta, titleFor, type ExportResult } from './types';

// pdfmake ships as CommonJS with a separate virtual font store.
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';

type PdfContent = any;

let fontsReady = false;
function ensureFonts(): void {
  if (fontsReady) return;
  const mod = pdfFonts as any;
  // pdfmake's vfs_fonts export shape has changed across versions:
  //  - legacy: { pdfMake: { vfs } }
  //  - 0.2.x:  { vfs }  OR the module *is* the vfs map (keys are *.ttf)
  //  - ESM interop may nest everything under `default`.
  const looksLikeVfs = (v: unknown): boolean =>
    !!v && typeof v === 'object' && Object.keys(v as object).some((k) => k.endsWith('.ttf'));
  const vfs =
    mod?.pdfMake?.vfs ??
    mod?.vfs ??
    mod?.default?.pdfMake?.vfs ??
    mod?.default?.vfs ??
    (looksLikeVfs(mod?.default) ? mod.default : undefined) ??
    (looksLikeVfs(mod) ? mod : undefined);
  if (vfs) (pdfMake as any).vfs = vfs;
  fontsReady = true;
}

const PAGE_SIZES = { A4: 'A4', Letter: 'LETTER', Legal: 'LEGAL' } as const;
const MARGINS = { narrow: 30, normal: 45, wide: 70 } as const;

/** Generates a searchable, vector-text PDF entirely on-device via pdfmake. */
export async function exportPdf(
  data: ConversationExport,
  o: ExportOptions,
): Promise<ExportResult> {
  ensureFonts();

  // pdfmake only embeds PNG/JPEG. AI images can be SVG/WebP/corrupt, which would
  // otherwise abort the whole document — so retry with images downgraded to
  // placeholders (they still travel in the assets folder) if a render fails.
  let blob: Blob;
  try {
    blob = await renderPdf(buildPdfDocDefinition(data, o));
  } catch {
    blob = await renderPdf(buildPdfDocDefinition(data, { ...o, includeImages: false }));
  }
  const base = baseNameFor(data, o.filenameTemplate);
  return { blob, filename: `${base}.pdf`, mime: 'application/pdf', size: blob.size };
}

function renderPdf(docDefinition: unknown): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    try {
      (pdfMake as any).createPdf(docDefinition).getBlob((b: Blob) => resolve(b));
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * Builds the pdfmake document definition. Exported so the body content can be
 * asserted in tests without spinning up a real PDF renderer — the `content`
 * array must always be present and populated, otherwise pdfmake emits a blank
 * page with only the footer.
 */
export function buildPdfDocDefinition(data: ConversationExport, o: ExportOptions) {
  const t = THEMES[o.theme];
  const title = titleFor(data, o);
  const content: PdfContent[] = [];

  if (o.includeTitlePage) {
    content.push({ text: title, style: 'title', margin: [0, 0, 0, 8] });
    for (const meta of buildMeta(data, o)) {
      content.push({ text: [{ text: `${meta.label}: `, bold: true }, meta.value], style: 'meta' });
    }
    content.push({ text: '', margin: [0, 0, 0, 10] });
  }

  if (o.tableOfContents) {
    content.push({ toc: { title: { text: msg('pdfContents'), style: 'h2' } }, margin: [0, 0, 0, 12] });
  }

  data.messages.forEach((m, i) => {
    if (o.includeRoles) {
      const parts: string[] = [m.authorLabel ?? m.role];
      if (o.includeModelLabels && m.model) parts.push(`· ${m.model}`);
      if (o.includeTimestamps && m.createdAt) parts.push(`· ${m.createdAt}`);
      content.push({
        text: parts.join(' '),
        style: 'role',
        tocItem: o.tableOfContents,
        margin: [0, i === 0 ? 0 : 8, 0, 4],
        pageBreak: o.pageBreakPerTurn && i > 0 ? 'before' : undefined,
      });
    }
    for (const block of m.blocks) pushBlock(block, o, content);
    content.push({
      canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.5, lineColor: t.border }],
      margin: [0, 8, 0, 8],
    });
  });

  return {
    info: { title, creator: 'SaveAIChat', producer: 'SaveAIChat' },
    content,
    pageSize: PAGE_SIZES[o.pageSize],
    pageOrientation: o.orientation,
    pageMargins: [MARGINS[o.margins], MARGINS[o.margins], MARGINS[o.margins], MARGINS[o.margins] + 10] as [number, number, number, number],
    defaultStyle: { fontSize: 10 * o.fontScale, color: t.fg, lineHeight: 1.3 },
    styles: {
      title: { fontSize: 20 * o.fontScale, bold: true, color: t.fg },
      meta: { fontSize: 8.5 * o.fontScale, color: t.muted },
      role: { fontSize: 11 * o.fontScale, bold: true, color: t.accent },
      h1: { fontSize: 16 * o.fontScale, bold: true },
      h2: { fontSize: 14 * o.fontScale, bold: true },
      h3: { fontSize: 12 * o.fontScale, bold: true },
      code: { fontSize: 8.5 * o.fontScale, color: t.codeFg, preserveLeadingSpaces: true },
      quote: { italics: true, color: t.muted },
      citation: { fontSize: 8.5 * o.fontScale, color: t.link },
    },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        { text: o.includeSourceUrl ? data.source.url : '', fontSize: 7, color: t.muted, margin: [MARGINS[o.margins], 0, 0, 0] },
        { text: msg('exportedUsingOml'), alignment: 'center', fontSize: 7, color: t.muted },
        { text: `${currentPage} / ${pageCount}`, alignment: 'right', fontSize: 7, color: t.muted, margin: [0, 0, MARGINS[o.margins], 0] },
      ],
    }),
  };
}

function pushBlock(block: ContentBlock, o: ExportOptions, out: PdfContent[]): void {
  const t = THEMES[o.theme];
  switch (block.type) {
    case 'paragraph':
    case 'unknown':
      out.push({ text: runsToPdf(parseInlineMarkdown(block.text)), margin: [0, 2, 0, 2] });
      break;
    case 'heading':
      out.push({ text: block.text, style: `h${Math.min(3, block.level)}`, margin: [0, 6, 0, 3] });
      break;
    case 'quote':
      out.push({ text: runsToPdf(parseInlineMarkdown(block.text)), style: 'quote', margin: [12, 2, 0, 2] });
      break;
    case 'code':
      out.push({
        table: { widths: ['*'], body: [[{ text: block.code, style: 'code', fillColor: t.codeBg }]] },
        layout: 'noBorders',
        margin: [0, 4, 0, 4],
      });
      break;
    case 'list':
      out.push(listToPdf(block));
      break;
    case 'table':
      out.push(tableToPdf(block.header, block.rows, t.border, t.codeBg));
      break;
    case 'math':
      out.push({ text: block.tex, italics: true, margin: [0, 2, 0, 2] });
      break;
    case 'image':
      if (o.includeImages && /^data:image\/(png|jpe?g);/i.test(block.src)) {
        out.push({ image: block.src, width: Math.min(460, block.width ?? 460), margin: [0, 4, 0, 4] });
      } else if (o.includeImages) {
        // pdfmake can't embed SVG/WebP/remote images; keep a readable placeholder
        // (the original travels in the assets folder for folder/zip exports).
        out.push({ text: `[${msg('blockImage')}: ${block.alt ?? block.src}]`, italics: true, color: t.muted });
      }
      break;
    case 'file':
      if (o.includeAttachments) {
        const ref = block.src ? ` — ${block.src}` : '';
        out.push({ text: [{ text: `📎 ${block.name}`, color: t.link }, { text: ref, color: t.muted }], margin: [0, 2, 0, 2] });
      }
      break;
    case 'citation':
      if (o.includeCitations) {
        out.push({
          ol: block.citations.map((c) => ({ text: c.title ?? c.url, link: c.url, style: 'citation' })),
          margin: [0, 2, 0, 2],
        });
      }
      break;
    case 'artifact':
      out.push({ text: `${msg('blockArtifact')}${block.title ? ': ' + block.title : ''}`, bold: true, margin: [0, 4, 0, 2] });
      for (const b of block.blocks) pushBlock(b, o, out);
      break;
    case 'tool_call':
      if (o.includeToolOutput) out.push({ text: `${msg('blockTool')}: ${block.name ?? ''}\n${block.input ?? ''}`, style: 'code', margin: [0, 2, 0, 2] });
      break;
    case 'tool_result':
      if (o.includeToolOutput) for (const b of block.blocks) pushBlock(b, o, out);
      break;
    case 'reasoning':
      if (o.includeReasoning) {
        out.push({ text: block.label ?? msg('reasoning'), italics: true, color: t.muted, margin: [0, 4, 0, 2] });
        for (const b of block.blocks) pushBlock(b, o, out);
      }
      break;
    case 'divider':
      out.push({ text: '', margin: [0, 4, 0, 4] });
      break;
  }
}

function runsToPdf(runs: InlineRun[]): PdfContent[] {
  return runs.map((r) => {
    const node: any = { text: r.text };
    if (r.bold) node.bold = true;
    if (r.italic) node.italics = true;
    if (r.strike) node.decoration = 'lineThrough';
    if (r.href) node.link = r.href;
    if (r.code) node.font = undefined; // keep default font; mark via background not supported inline
    return node;
  });
}

function listToPdf(block: Extract<ContentBlock, { type: 'list' }>): PdfContent {
  const items = block.items.map((it) => {
    const runs = runsToPdf(parseInlineMarkdown(it.text));
    if (it.children?.length) {
      return { stack: [{ text: runs }, ...it.children.map((c) => listToPdf(c))] };
    }
    return { text: runs };
  });
  return block.ordered ? { ol: items, margin: [0, 2, 0, 2] } : { ul: items, margin: [0, 2, 0, 2] };
}

function tableToPdf(header: string[], rows: string[][], border: string, headBg: string): PdfContent {
  const body = [
    header.map((h) => ({ text: h, bold: true, fillColor: headBg })),
    ...rows.map((r) => r.map((c) => ({ text: runsToPdf(parseInlineMarkdown(c)) }))),
  ];
  return {
    table: { headerRows: 1, widths: header.map(() => '*'), body },
    layout: {
      hLineColor: () => border,
      vLineColor: () => border,
      hLineWidth: () => 0.5,
      vLineWidth: () => 0.5,
    },
    margin: [0, 4, 0, 4],
  };
}
