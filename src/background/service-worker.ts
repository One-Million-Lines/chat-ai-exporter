/**
 * Background service worker (Chromium) / event page (Firefox).
 * Coordinates opening the panel, the context-menu entry and the keyboard
 * command. It holds no conversation content — all extraction and rendering
 * happen in the content script and the panel.
 *
 * Tab-navigation events are forwarded to the side panel so it can auto-refresh
 * when the user switches chats on a SPA (ChatGPT, Claude, etc.) without
 * clicking the reload button.
 */

import { t } from '../core/i18n';

declare const browser: typeof chrome | undefined;
const ext: typeof chrome = typeof browser !== 'undefined' ? (browser as typeof chrome) : chrome;

const hasSidePanel = typeof chrome !== 'undefined' && !!(chrome as any).sidePanel;
const hasSidebar = typeof browser !== 'undefined' && !!(browser as any)?.sidebarAction;

ext.runtime.onInstalled.addListener(() => {
  if (hasSidePanel) {
    (chrome as any).sidePanel
      ?.setPanelBehavior?.({ openPanelOnActionClick: true })
      .catch(() => undefined);
  }
  try {
    ext.contextMenus?.create(
      {
        id: 'saveaichat-export',
        title: t('contextMenuExportSelected'),
        contexts: ['selection', 'page'],
      },
      () => void ext.runtime.lastError,
    );
  } catch {
    /* contextMenus may be unavailable */
  }
});

ext.contextMenus?.onClicked.addListener((_info, tab) => {
  void openPanelForTab(tab);
});

ext.runtime.onMessage.addListener((msg: any, sender, sendResponse) => {
  if (msg?.type === 'OPEN_PANEL') {
    openPanelForTab(sender.tab)
      .then(() => sendResponse({ type: 'OK' }))
      .catch((e) => sendResponse({ type: 'ERROR', message: String(e?.message ?? e) }));
    return true;
  }
  return false;
});

/* ----------------------------- tab navigation ----------------------------- */

/**
 * Push a TAB_NAVIGATED message to the side panel whenever the active tab URL
 * changes (SPA navigation via history.pushState shows up as tabs.onUpdated with
 * a url property) or the user switches to a different tab.
 */

function broadcastNavigation(tabId: number, url: string): void {
  // The side panel listens on runtime.onMessage — we broadcast to all extension
  // pages (the panel registers itself as a listener, other pages ignore it).
  ext.runtime.sendMessage({ type: 'TAB_NAVIGATED', tabId, url }).catch(() => {
    // No panel open yet, or it closed — silently ignore.
  });
}

// SPA navigation: ChatGPT/Claude change the URL via history.pushState which
// Chrome reports as tabs.onUpdated with changeInfo.url.
ext.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!changeInfo.url) return; // only URL changes (not loading states)
  // Only relay for the currently active tab so we don't spam on background tabs.
  if (!tab.active) return;
  broadcastNavigation(tabId, changeInfo.url);
});

// User switched to a different tab.
ext.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await ext.tabs.get(tabId);
    broadcastNavigation(tabId, tab.url ?? '');
  } catch {
    /* tab may have been closed */
  }
});

async function openPanelForTab(tab?: chrome.tabs.Tab): Promise<void> {
  if (hasSidePanel && tab?.id != null) {
    try {
      await (chrome as any).sidePanel.open({ tabId: tab.id });
      return;
    } catch {
      /* gesture may have been lost; fall through */
    }
  }
  if (hasSidebar) {
    try {
      await (browser as any).sidebarAction.open();
      return;
    } catch {
      /* ignore */
    }
  }
  // Last resort: open the options/help page so the user is never stuck.
  try {
    await ext.runtime.openOptionsPage();
  } catch {
    /* ignore */
  }
}
