import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import type { ConversationExport } from '../core/schema';
import {
  BOM,
  buildMeta,
  makeResult,
  messageToPlain,
  titleFor,
  type ExportResult,
} from './types';

/** Universal plain-text export with clear speaker labels. */
export function exportTxt(data: ConversationExport, o: ExportOptions): ExportResult {
  const out: string[] = [];
  out.push(titleFor(data, o));
  out.push('='.repeat(titleFor(data, o).length));
  for (const meta of buildMeta(data, o)) out.push(`${meta.label}: ${meta.value}`);
  out.push('');

  data.messages.forEach((m, i) => {
    const header = [
      o.includeRoles ? (m.authorLabel ?? m.role).toUpperCase() : null,
      o.includeModelLabels && m.model ? `(${m.model})` : null,
      o.includeTimestamps && m.createdAt ? `— ${m.createdAt}` : null,
    ]
      .filter(Boolean)
      .join(' ');
    if (header) out.push(header);
    out.push(messageToPlain(m));
    if (i < data.messages.length - 1) out.push('\n' + '-'.repeat(60) + '\n');
  });

  const text = (o.utf8Bom ? BOM : '') + out.join('\n');
  const base = baseNameFor(data, o.filenameTemplate);
  return makeResult([text], 'text/plain;charset=utf-8', `${base}.txt`);
}
