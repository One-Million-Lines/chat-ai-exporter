import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import type { ConversationExport } from '../core/schema';
import { makeResult, type ExportResult } from './types';

/** Versioned canonical JSON — the public compatibility contract. */
export function exportJson(data: ConversationExport, o: ExportOptions): ExportResult {
  const base = baseNameFor(data, o.filenameTemplate);
  const json = JSON.stringify(data, null, 2);
  return makeResult([json], 'application/json;charset=utf-8', `${base}.json`);
}
