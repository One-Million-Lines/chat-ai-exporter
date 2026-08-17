import type { ExportOptions } from './options';
import type { ConversationExport, ExportWarning, ProviderId } from './schema';

/**
 * Typed message protocol used between the content script, the service worker
 * and the side-panel UI. All payloads are structured-clone safe.
 */

export interface ProviderStatus {
  detected: boolean;
  provider: ProviderId | null;
  providerLabel: string;
  compatibility: 'supported' | 'degraded' | 'unavailable';
  url: string;
  title: string;
}

export interface CompletenessResult {
  complete: boolean;
  detectedMessages: number;
  loadedMessages: number;
  note?: string;
}

export type ExtractProgress = {
  phase: 'scanning' | 'loading' | 'extracting' | 'done';
  loaded: number;
  total: number;
  note?: string;
};

/* Messages FROM side panel / SW TO content script */
export type ContentRequest =
  | { type: 'PING' }
  | { type: 'DETECT' }
  | { type: 'ENSURE_COMPLETE' }
  | { type: 'EXTRACT'; includeReasoning: boolean; includeToolOutput: boolean }
  | { type: 'HIGHLIGHT'; messageId: string | null };

/* Messages FROM content script back */
export type ContentResponse =
  | { type: 'PONG' }
  | { type: 'STATUS'; status: ProviderStatus }
  | { type: 'COMPLETENESS'; result: CompletenessResult }
  | { type: 'EXTRACTED'; data: ConversationExport }
  | { type: 'ERROR'; message: string; warnings?: ExportWarning[] };

/* Messages exchanged with the service worker */
export type WorkerRequest =
  | { type: 'GET_ACTIVE_STATUS' }
  | { type: 'OPEN_PANEL' }
  | {
      type: 'DOWNLOAD';
      filename: string;
      dataUrl: string;
      mime: string;
    }
  | { type: 'RUN_EXPORT'; data: ConversationExport; options: ExportOptions };

export type WorkerResponse =
  | { type: 'OK' }
  | { type: 'DOWNLOAD_STARTED'; downloadId: number }
  | { type: 'ERROR'; message: string };

/** Pushed from the service worker to the side panel when the active tab changes. */
export interface TabNavigatedMessage {
  type: 'TAB_NAVIGATED';
  tabId: number;
  url: string;
}

export function isContentResponse(x: unknown): x is ContentResponse {
  return !!x && typeof x === 'object' && 'type' in (x as object);
}
