import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import { t } from '../core/i18n';
import type { ConversationExport } from '../core/schema';
import { BOM, makeResult, messageToPlain, type ExportResult } from './types';

/** One row per message; complex blocks JSON-encoded. Formula-injection safe. */
export function exportCsv(data: ConversationExport, o: ExportOptions): ExportResult {
  const header = [
    t('csvIndex'),
    t('csvRole'),
    t('csvAuthor'),
    t('csvModel'),
    t('csvCreatedAt'),
    t('csvText'),
    t('csvBlocksJson'),
  ];
  const rows: string[] = [header.map(csvCell).join(',')];

  data.messages.forEach((m, i) => {
    rows.push(
      [
        String(i + 1),
        m.role,
        m.authorLabel ?? '',
        m.model ?? '',
        m.createdAt ?? '',
        messageToPlain(m),
        JSON.stringify(m.blocks),
      ]
        .map(csvCell)
        .join(','),
    );
  });

  const text = (o.utf8Bom ? BOM : '') + rows.join('\r\n');
  const base = baseNameFor(data, o.filenameTemplate);
  return makeResult([text], 'text/csv;charset=utf-8', `${base}.csv`);
}

/**
 * Escapes a CSV cell and neutralises spreadsheet formula injection by prefixing
 * cells that begin with =, +, -, @ (or tab/CR) with a single quote.
 */
function csvCell(value: string): string {
  let v = value ?? '';
  if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
  if (/[",\n\r]/.test(v)) v = '"' + v.replace(/"/g, '""') + '"';
  return v;
}
