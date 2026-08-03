import type {
  CompletenessResult,
  ContentRequest,
  ContentResponse,
  ProviderStatus,
} from '../core/messaging';
import type { ConversationExport } from '../core/schema';

/**
 * Thin client the side panel uses to talk to the active tab's content script.
 * Handles the common failure where the content script has not been injected
 * yet (e.g. after an extension update) by programmatically injecting it.
 */

async function activeTab(): Promise<chrome.tabs.Tab | undefined> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function send(tabId: number, msg: ContentRequest): Promise<ContentResponse> {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, msg, (res: ContentResponse) => {
      const err = chrome.runtime.lastError;
      if (err) reject(new Error(err.message));
      else resolve(res);
    });
  });
}

async function ensureInjected(tabId: number): Promise<void> {
  try {
    await send(tabId, { type: 'PING' });
  } catch {
    // Inject on demand (activeTab / scripting permission).
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content-script.js'] });
    await new Promise((r) => setTimeout(r, 150));
  }
}

export async function getStatus(): Promise<{ status: ProviderStatus | null; tabId: number | null; error?: string }> {
  const tab = await activeTab();
  if (!tab?.id) return { status: null, tabId: null, error: 'No active tab.' };
  try {
    await ensureInjected(tab.id);
    const res = await send(tab.id, { type: 'DETECT' });
    if (res.type === 'STATUS') return { status: res.status, tabId: tab.id };
    return { status: null, tabId: tab.id, error: 'Unexpected response.' };
  } catch (e) {
    return {
      status: null,
      tabId: tab.id,
      error: 'This page is not a supported AI chat, or needs a reload after installing.',
    };
  }
}

export async function ensureComplete(tabId: number): Promise<CompletenessResult> {
  const res = await send(tabId, { type: 'ENSURE_COMPLETE' });
  if (res.type === 'COMPLETENESS') return res.result;
  throw new Error(res.type === 'ERROR' ? res.message : 'Could not scan the conversation.');
}

export async function extract(
  tabId: number,
  includeReasoning: boolean,
  includeToolOutput: boolean,
): Promise<ConversationExport> {
  const res = await send(tabId, { type: 'EXTRACT', includeReasoning, includeToolOutput });
  if (res.type === 'EXTRACTED') return res.data;
  throw new Error(res.type === 'ERROR' ? res.message : 'Extraction failed.');
}
