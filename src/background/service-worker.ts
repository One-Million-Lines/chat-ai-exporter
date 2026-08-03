/**
 * Background service worker (Chromium) / event page (Firefox).
 * Coordinates opening the panel, the context-menu entry and the keyboard
 * command. It holds no conversation content — all extraction and rendering
 * happen in the content script and the panel.
 */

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
        title: 'Export selected AI messages',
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
