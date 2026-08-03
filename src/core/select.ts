import type { ExportOptions, SelectionMode } from './options';
import type { ChatMessage, ConversationExport } from './schema';

/** Returns a copy of the export containing only the messages the user selected. */
export function applySelection(
  data: ConversationExport,
  mode: SelectionMode,
  selectedIds: string[],
): ConversationExport {
  const idSet = new Set(selectedIds);
  const messages = data.messages.filter((m) => keep(m, mode, idSet));
  return { ...data, messages: messages.map((m) => ({ ...m, selected: true })) };
}

function keep(m: ChatMessage, mode: SelectionMode, ids: Set<string>): boolean {
  switch (mode) {
    case 'all':
      return true;
    case 'assistant-only':
      return m.role === 'assistant';
    case 'user-only':
      return m.role === 'user';
    case 'selected':
      return ids.has(m.id);
    default:
      return true;
  }
}

export function selectionFromOptions(
  data: ConversationExport,
  options: ExportOptions,
): ConversationExport {
  return applySelection(data, options.selectionMode, options.selectedIds);
}

export function countSelected(
  data: ConversationExport,
  mode: SelectionMode,
  selectedIds: string[],
): number {
  return applySelection(data, mode, selectedIds).messages.length;
}
