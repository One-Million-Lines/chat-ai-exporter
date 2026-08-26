import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import { parseInlineMarkdown } from '../core/inline-md';
import { t as msg } from '../core/i18n';
import type { ContentBlock, ConversationExport, InlineRun } from '../core/schema';
import { THEMES } from './theme';
import { buildMeta, titleFor, type ExportResult } from './types';

const HEADINGS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
];

/** Generates a real, editable .docx with semantic styles, entirely on-device. */
export async function exportDocx(
  data: ConversationExport,
  o: ExportOptions,
): Promise<ExportResult> {
  let blob: Blob;
  try {
    blob = await Packer.toBlob(buildDocxDocument(data, o));
  } catch {
    // A malformed/unsupported embedded image can abort packing — retry with
    // images downgraded to placeholders (originals remain in the assets folder).
    blob = await Packer.toBlob(buildDocxDocument(data, { ...o, includeImages: false }));
  }
  const base = baseNameFor(data, o.filenameTemplate);
  return {
    blob,
    filename: `${base}.docx`,
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    size: blob.size,
  };
}

function buildDocxDocument(data: ConversationExport, o: ExportOptions): Document {
  const t = THEMES[o.theme];
  const children: (Paragraph | Table)[] = [];

  if (o.includeTitlePage) {
    children.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(titleFor(data, o))] }));
    for (const meta of buildMeta(data, o)) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: `${meta.label}: `, bold: true }), new TextRun(meta.value)],
          spacing: { after: 40 },
        }),
      );
    }
    children.push(new Paragraph({ text: '' }));
  }

  for (const m of data.messages) {
    if (o.includeRoles) {
      const bits: string[] = [m.authorLabel ?? m.role];
      if (o.includeModelLabels && m.model) bits.push(`· ${m.model}`);
      if (o.includeTimestamps && m.createdAt) bits.push(`· ${m.createdAt}`);
      children.push(
        new Paragraph({
          spacing: { before: 160, after: 60 },
          children: [new TextRun({ text: bits.join(' '), bold: true, color: t.accent.replace('#', '') })],
        }),
      );
    }
    for (const block of m.blocks) emitBlock(block, o, children);
    children.push(
      new Paragraph({
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: t.border.replace('#', ''), space: 1 } },
        spacing: { after: 120 },
      }),
    );
  }

  const doc = new Document({
    creator: 'SaveAIChat',
    title: titleFor(data, o),
    sections: [{ children }],
  });

  return doc;
}

function emitBlock(block: ContentBlock, o: ExportOptions, out: (Paragraph | Table)[]): void {
  const t = THEMES[o.theme];
  switch (block.type) {
    case 'paragraph':
    case 'unknown':
      out.push(new Paragraph({ children: runsToDocx(parseInlineMarkdown(block.text)), spacing: { after: 80 } }));
      break;
    case 'heading':
      out.push(new Paragraph({ heading: HEADINGS[Math.min(5, block.level - 1)], children: [new TextRun(block.text)] }));
      break;
    case 'quote':
      out.push(
        new Paragraph({
          indent: { left: 360 },
          children: runsToDocx(parseInlineMarkdown(block.text)).map((r) => r),
          shading: { type: ShadingType.CLEAR, fill: t.codeBg.replace('#', '') },
          spacing: { after: 80 },
        }),
      );
      break;
    case 'code':
      for (const line of block.code.split('\n')) {
        out.push(
          new Paragraph({
            shading: { type: ShadingType.CLEAR, fill: t.codeBg.replace('#', '') },
            children: [new TextRun({ text: line || ' ', font: 'Courier New', size: 18 })],
          }),
        );
      }
      out.push(new Paragraph({ text: '', spacing: { after: 40 } }));
      break;
    case 'list':
      emitList(block, o, out, 0);
      break;
    case 'table':
      out.push(tableToDocx(block.header, block.rows, t.border.replace('#', ''), t.codeBg.replace('#', '')));
      out.push(new Paragraph({ text: '' }));
      break;
    case 'math':
      out.push(new Paragraph({ children: [new TextRun({ text: block.tex, italics: true })] }));
      break;
    case 'image':
      if (o.includeImages) emitImage(block, out);
      break;
    case 'file':
      if (o.includeAttachments) {
        const children = [new TextRun(`📎 ${block.name}`)];
        if (block.src) children.push(new TextRun({ text: `  ${block.src}`, italics: true }));
        out.push(new Paragraph({ children }));
      }
      break;
    case 'citation':
      if (o.includeCitations) {
        block.citations.forEach((c, i) => {
          out.push(
            new Paragraph({
              children: [
                new TextRun(`[${c.label ?? i + 1}] `),
                new ExternalHyperlink({ link: c.url, children: [new TextRun({ text: c.title ?? c.url, style: 'Hyperlink' })] }),
              ],
            }),
          );
        });
      }
      break;
    case 'artifact':
      out.push(new Paragraph({ children: [new TextRun({ text: `${msg('blockArtifact')}${block.title ? ': ' + block.title : ''}`, bold: true })] }));
      for (const b of block.blocks) emitBlock(b, o, out);
      break;
    case 'tool_call':
      if (o.includeToolOutput) {
        out.push(new Paragraph({ children: [new TextRun({ text: `${msg('blockTool')}: ${block.name ?? ''} ${block.input ?? ''}`, font: 'Courier New', size: 18 })] }));
      }
      break;
    case 'tool_result':
      if (o.includeToolOutput) for (const b of block.blocks) emitBlock(b, o, out);
      break;
    case 'reasoning':
      if (o.includeReasoning) {
        out.push(new Paragraph({ children: [new TextRun({ text: block.label ?? msg('reasoning'), italics: true, color: t.muted.replace('#', '') })] }));
        for (const b of block.blocks) emitBlock(b, o, out);
      }
      break;
    case 'divider':
      out.push(new Paragraph({ text: '' }));
      break;
  }
}

function emitList(
  block: Extract<ContentBlock, { type: 'list' }>,
  o: ExportOptions,
  out: (Paragraph | Table)[],
  level: number,
): void {
  block.items.forEach((it, i) => {
    const prefix = block.ordered ? `${i + 1}. ` : '';
    out.push(
      new Paragraph({
        indent: { left: 360 * (level + 1) },
        bullet: block.ordered ? undefined : { level },
        children: [new TextRun(prefix), ...runsToDocx(parseInlineMarkdown(it.text))],
        spacing: { after: 30 },
      }),
    );
    for (const child of it.children ?? []) emitList(child, o, out, level + 1);
  });
}

function runsToDocx(runs: InlineRun[]): (TextRun | ExternalHyperlink)[] {
  return runs.map((r) => {
    if (r.href) {
      return new ExternalHyperlink({
        link: r.href,
        children: [new TextRun({ text: r.text, style: 'Hyperlink' })],
      });
    }
    return new TextRun({
      text: r.text,
      bold: r.bold,
      italics: r.italic,
      strike: r.strike,
      font: r.code ? 'Courier New' : undefined,
    });
  });
}

function tableToDocx(header: string[], rows: string[][], border: string, headBg: string): Table {
  const borders = {
    top: { style: BorderStyle.SINGLE, size: 2, color: border },
    bottom: { style: BorderStyle.SINGLE, size: 2, color: border },
    left: { style: BorderStyle.SINGLE, size: 2, color: border },
    right: { style: BorderStyle.SINGLE, size: 2, color: border },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: border },
    insideVertical: { style: BorderStyle.SINGLE, size: 2, color: border },
  };
  const headerRow = new TableRow({
    children: header.map(
      (h) =>
        new TableCell({
          shading: { type: ShadingType.CLEAR, fill: headBg },
          children: [new Paragraph({ children: [new TextRun({ text: h, bold: true })] })],
        }),
    ),
  });
  const bodyRows = rows.map(
    (r) =>
      new TableRow({
        children: r.map((c) => new TableCell({ children: [new Paragraph({ children: runsToDocx(parseInlineMarkdown(c)) })] })),
      }),
  );
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders,
    rows: [headerRow, ...bodyRows],
    alignment: AlignmentType.LEFT,
  });
}

function emitImage(block: Extract<ContentBlock, { type: 'image' }>, out: (Paragraph | Table)[]): void {
  const m = /^data:image\/(png|jpe?g|gif|bmp);/i.exec(block.src);
  if (!m) {
    // Remote, SVG or WebP: Word can't embed reliably — keep a placeholder; the
    // original file still travels in the assets folder for folder/zip exports.
    out.push(new Paragraph({ children: [new TextRun({ text: `[${msg('blockImage')}: ${block.alt ?? block.src}]`, italics: true })] }));
    return;
  }
  try {
    const b64 = block.src.slice(block.src.indexOf(',') + 1);
    const bytes = base64ToBytes(b64);
    const fmt = m[1].toLowerCase();
    const type = fmt === 'jpeg' ? 'jpg' : fmt === 'bmp' ? 'bmp' : fmt;
    const w = Math.min(460, block.width ?? 460);
    const h = block.width && block.height ? Math.round((block.height / block.width) * w) : Math.round(w * 0.6);
    out.push(
      new Paragraph({
        children: [new ImageRun({ data: bytes, transformation: { width: w, height: h }, type: type as any })],
      }),
    );
  } catch {
    out.push(new Paragraph({ children: [new TextRun({ text: `[${msg('blockImage')}]`, italics: true })] }));
  }
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
