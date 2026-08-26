import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import { t } from '../core/i18n';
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

  // Plain text can't embed images or files, so list them as links instead.
  const assets = data.assets.filter(
    (a) => (a.kind === 'image' ? o.includeImages : o.includeAttachments) && (a.url || a.dataUrl),
  );
  if (assets.length) {
    out.push('\n' + '='.repeat(60));
    out.push(t('filesAndImagesTitle'));
    out.push(`(${t('plainTextCannotEmbed')})`);
    out.push('');
    assets.forEach((a, i) => {
      const label = a.name || (a.kind === 'image' ? t('defaultImageName', String(i + 1)) : t('defaultFileName', String(i + 1)));
      const ref = a.url || `(${t('capturedLocallyUseAnotherFormat')})`;
      out.push(`- [${a.kind}] ${label}: ${ref}`);
    });
  }

  const text = (o.utf8Bom ? BOM : '') + out.join('\n');
  const base = baseNameFor(data, o.filenameTemplate);
  return makeResult([text], 'text/plain;charset=utf-8', `${base}.txt`);
}
