import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import { t as msg } from '../core/i18n';
import type { ContentBlock, ConversationExport } from '../core/schema';
import { blockToPlain, stripMd, titleFor, type ExportResult } from './types';
import { THEMES, type ThemePalette } from './theme';

/**
 * Renders the conversation to a PNG using the 2D canvas API directly. We avoid
 * the SVG/foreignObject trick because drawing such images taints the canvas and
 * blocks toBlob(). This keeps a clean, exportable bitmap with no dependencies.
 */
export async function exportPng(
  data: ConversationExport,
  o: ExportOptions,
): Promise<ExportResult> {
  const width = 900;
  const pad = 32;
  const scale = 2; // retina-quality output
  const t = THEMES[o.theme];
  const baseFont = 15 * o.fontScale;

  const images = o.includeImages ? await preloadImages(data) : new Map<string, HTMLImageElement>();
  const base: PaintCtx = { width, pad, baseFont, images, draw: false };

  const measure = document.createElement('canvas').getContext('2d')!;
  const height = paint(measure, data, o, base);

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = Math.ceil(height) * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, width, height);
  paint(ctx, data, o, { ...base, draw: true });

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(msg('pngEncodingFailed')))), 'image/png'),
  );
  const name = baseNameFor(data, o.filenameTemplate);
  return { blob, filename: `${name}.png`, mime: 'image/png', size: blob.size };
}

interface PaintCtx {
  width: number;
  pad: number;
  baseFont: number;
  images: Map<string, HTMLImageElement>;
  draw: boolean;
}

interface State {
  y: number;
}

type WriteFn = (
  str: string,
  font: string,
  color: string,
  x: number,
  lh: number,
  maxWidth: number,
) => void;

function paint(
  ctx: CanvasRenderingContext2D,
  data: ConversationExport,
  o: ExportOptions,
  p: PaintCtx,
): number {
  const t = THEMES[o.theme];
  const maxW = p.width - p.pad * 2;
  const s: State = { y: p.pad };

  const write: WriteFn = (str, font, color, x, lh, maxWidth) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    for (const line of wrap(ctx, str, maxWidth)) {
      if (p.draw) ctx.fillText(line, x, s.y);
      s.y += lh;
    }
  };

  write(titleFor(data, o), `700 ${p.baseFont * 1.5}px sans-serif`, t.fg, p.pad, p.baseFont * 1.9, maxW);
  s.y += 4;
  if (o.includeSourceUrl) {
    write(data.source.url, `${p.baseFont * 0.8}px sans-serif`, t.muted, p.pad, p.baseFont * 1.2, maxW);
  }
  s.y += 12;

  const contentX = p.pad + 14;
  const contentW = maxW - 26;

  for (const m of data.messages) {
    const boxTop = s.y;
    s.y += 10;
    if (o.includeRoles) {
      const label = `${m.authorLabel ?? m.role}${o.includeModelLabels && m.model ? ' · ' + m.model : ''}`;
      write(label, `700 ${p.baseFont}px sans-serif`, t.accent, contentX, p.baseFont * 1.4, contentW);
      s.y += 2;
    }
    for (const block of m.blocks) paintBlock(ctx, block, o, p, s, contentX, contentW, write, t);
    s.y += 10;
    if (p.draw) {
      ctx.fillStyle = m.role === 'user' ? t.accent : t.border;
      ctx.fillRect(p.pad, boxTop, 4, s.y - boxTop - 4);
      ctx.strokeStyle = t.border;
      ctx.lineWidth = 1;
      ctx.strokeRect(p.pad, boxTop, maxW, s.y - boxTop - 4);
    }
    s.y += 12;
  }

  return s.y + p.pad;
}

function paintBlock(
  ctx: CanvasRenderingContext2D,
  block: ContentBlock,
  o: ExportOptions,
  p: PaintCtx,
  s: State,
  x: number,
  maxWidth: number,
  write: WriteFn,
  t: ThemePalette,
): void {
  const fs = p.baseFont;
  switch (block.type) {
    case 'heading':
      write(stripMd(block.text), `700 ${fs * 1.2}px sans-serif`, t.fg, x, fs * 1.5, maxWidth);
      break;
    case 'paragraph':
    case 'unknown':
      write(stripMd(block.text), `${fs}px sans-serif`, t.fg, x, fs * 1.4, maxWidth);
      break;
    case 'quote':
      write(stripMd(block.text), `italic ${fs}px sans-serif`, t.muted, x + 10, fs * 1.4, maxWidth - 10);
      break;
    case 'code': {
      const lines = block.code.split('\n');
      const lh = fs * 1.35;
      if (p.draw) {
        ctx.fillStyle = t.codeBg;
        ctx.fillRect(x, s.y, maxWidth, lines.length * lh + 12);
      }
      s.y += 6;
      for (const line of lines) write(line, `${fs * 0.92}px monospace`, t.codeFg, x + 6, lh, maxWidth - 12);
      s.y += 6;
      break;
    }
    case 'list':
      for (const it of block.items) {
        write('•  ' + stripMd(it.text), `${fs}px sans-serif`, t.fg, x + 6, fs * 1.4, maxWidth - 6);
      }
      break;
    case 'table':
      write(
        [block.header.join('   |   '), ...block.rows.map((r) => r.join('   |   '))].join('\n'),
        `${fs * 0.9}px monospace`,
        t.fg,
        x,
        fs * 1.35,
        maxWidth,
      );
      break;
    case 'image': {
      const img = p.images.get(block.src);
      if (img && img.naturalWidth) {
        const w = Math.min(maxWidth, img.naturalWidth);
        const h = (img.naturalHeight / img.naturalWidth) * w;
        if (p.draw) ctx.drawImage(img, x, s.y, w, h);
        s.y += h + 8;
      } else if (o.includeImages) {
        write(`[${msg('blockImage')}: ${block.alt ?? ''}]`, `italic ${fs}px sans-serif`, t.muted, x, fs * 1.4, maxWidth);
      }
      break;
    }
    default:
      write(blockToPlain(block), `${fs}px sans-serif`, t.fg, x, fs * 1.4, maxWidth);
  }
  s.y += 4;
}

function wrap(ctx: CanvasRenderingContext2D, textStr: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const raw of textStr.split('\n')) {
    if (raw === '') {
      lines.push('');
      continue;
    }
    const words = raw.split(/(\s+)/);
    let line = '';
    for (const w of words) {
      const test = line + w;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line.trimEnd());
        line = w.trimStart();
      } else {
        line = test;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

async function preloadImages(data: ConversationExport): Promise<Map<string, HTMLImageElement>> {
  const map = new Map<string, HTMLImageElement>();
  const srcs = new Set<string>();
  const walk = (blocks: ContentBlock[]) => {
    for (const b of blocks) {
      if (b.type === 'image' && b.src.startsWith('data:')) srcs.add(b.src);
      else if (b.type === 'artifact' || b.type === 'tool_result' || b.type === 'reasoning') walk(b.blocks);
    }
  };
  data.messages.forEach((m) => walk(m.blocks));
  await Promise.all(
    [...srcs].map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            map.set(src, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = src;
        }),
    ),
  );
  return map;
}
