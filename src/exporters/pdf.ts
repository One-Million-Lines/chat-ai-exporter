import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import { parseInlineMarkdown } from '../core/inline-md';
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
  const vfs = (pdfFonts as any).pdfMake?.vfs ?? (pdfFonts as any).vfs;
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
    content.push({ toc: { title: { text: 'Contents', style: 'h2' } }, margin: [0, 0, 0, 12] });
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

  const docDefinition = {
    info: { title, creator: 'SaveAIChat', producer: 'SaveAIChat' },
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
        { text: `${currentPage} / ${pageCount}`, alignment: 'right', fontSize: 7, color: t.muted, margin: [0, 0, MARGINS[o.margins], 0] },
      ],
    }),
  };

  const blob = await new Promise<Blob>((resolve) => {
    (pdfMake as any).createPdf(docDefinition).getBlob((b: Blob) => resolve(b));
  });
  const base = baseNameFor(data, o.filenameTemplate);
  return { blob, filename: `${base}.pdf`, mime: 'application/pdf', size: blob.size };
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
      if (o.includeImages && block.src.startsWith('data:')) {
        out.push({ image: block.src, width: Math.min(460, block.width ?? 460), margin: [0, 4, 0, 4] });
      } else if (o.includeImages) {
        out.push({ text: `[image: ${block.alt ?? block.src}]`, italics: true, color: t.muted });
      }
      break;
    case 'file':
      if (o.includeAttachments) out.push({ text: `📎 ${block.name}`, color: t.link });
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
      out.push({ text: `Artifact${block.title ? ': ' + block.title : ''}`, bold: true, margin: [0, 4, 0, 2] });
      for (const b of block.blocks) pushBlock(b, o, out);
      break;
    case 'tool_call':
      if (o.includeToolOutput) out.push({ text: `Tool: ${block.name ?? ''}\n${block.input ?? ''}`, style: 'code', margin: [0, 2, 0, 2] });
      break;
    case 'tool_result':
      if (o.includeToolOutput) for (const b of block.blocks) pushBlock(b, o, out);
      break;
    case 'reasoning':
      if (o.includeReasoning) {
        out.push({ text: block.label ?? 'Reasoning', italics: true, color: t.muted, margin: [0, 4, 0, 2] });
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
