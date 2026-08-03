import type { ConversationExport, ProviderId } from './schema';
import { PROVIDER_LABELS } from './schema';

/**
 * Safe filename construction. Prevents path traversal and illegal characters
 * across Windows/macOS/Linux and inside ZIP archives.
 */

const ILLEGAL = /[<>:"/\\|?*\u0000-\u001f]/g;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

export function slugify(input: string, maxLen = 60): string {
  const cleaned = (input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(ILLEGAL, ' ')
    .replace(/[\s_]+/g, '-')
    .replace(/[^A-Za-z0-9.\-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^[.\-]+|[.\-]+$/g, '')
    .slice(0, maxLen);
  return cleaned || 'chat';
}

export function safeFilename(name: string, ext: string): string {
  let base = name.replace(ILLEGAL, '_').replace(/[.\s]+$/g, '').trim();
  if (RESERVED.test(base)) base = '_' + base;
  if (!base) base = 'export';
  const cleanExt = ext.replace(/^\.+/, '');
  return `${base}.${cleanExt}`;
}

export interface FilenameContext {
  provider: ProviderId;
  title: string;
  date: Date;
}

export function renderFilenameTemplate(
  template: string,
  ctx: FilenameContext,
): string {
  const date = ctx.date;
  const pad = (n: number) => String(n).padStart(2, '0');
  const tokens: Record<string, string> = {
    provider: slugify(PROVIDER_LABELS[ctx.provider] ?? ctx.provider, 24),
    title: slugify(ctx.title, 60),
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}${pad(date.getMinutes())}`,
    datetime: `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(
      date.getDate(),
    )}-${pad(date.getHours())}${pad(date.getMinutes())}`,
  };
  const rendered = template.replace(/\{(\w+)\}/g, (_m, key: string) =>
    tokens[key] ?? '',
  );
  return slugify(rendered, 120);
}

export function baseNameFor(data: ConversationExport, template: string): string {
  return renderFilenameTemplate(template, {
    provider: data.source.provider,
    title: data.source.title || 'chat',
    date: new Date(data.source.exportedAt),
  });
}
