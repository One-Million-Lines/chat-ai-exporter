import { pickAdapter } from '../adapters/registry';
import type { ProviderAdapter } from '../adapters/types';
import type {
  ContentRequest,
  ContentResponse,
} from '../core/messaging';
import { t } from '../core/i18n';

/**
 * Content script injected into supported provider pages. It:
 *  - detects the conversation and reports status,
 *  - injects a small native-looking "Export" button,
 *  - loads virtualized history on request,
 *  - extracts the current conversation into the canonical model.
 *
 * It reads only the current conversation DOM. No tokens, cookies or network
 * traffic are touched, and nothing is sent anywhere except the extension UI.
 */

const adapter: ProviderAdapter = pickAdapter(new URL(location.href));

chrome.runtime.onMessage.addListener(
  (msg: ContentRequest, _sender, sendResponse: (r: ContentResponse) => void) => {
    handle(msg).then(sendResponse).catch((e) =>
      sendResponse({ type: 'ERROR', message: e?.message ?? String(e) }),
    );
    return true; // async response
  },
);

async function handle(msg: ContentRequest): Promise<ContentResponse> {
  switch (msg.type) {
    case 'PING':
      return { type: 'PONG' };
    case 'DETECT':
      return { type: 'STATUS', status: adapter.detect() };
    case 'ENSURE_COMPLETE': {
      const result = await adapter.ensureComplete();
      return { type: 'COMPLETENESS', result };
    }
    case 'EXTRACT': {
      const data = await adapter.extract({
        includeReasoning: msg.includeReasoning,
        includeToolOutput: msg.includeToolOutput,
      });
      return { type: 'EXTRACTED', data };
    }
    case 'HIGHLIGHT':
      return { type: 'PONG' };
    default:
      return { type: 'ERROR', message: t('unknownRequest') };
  }
}

/* ------------------------- in-page export button ------------------------- */

const BUTTON_ID = 'saveaichat-export-btn';

function openPanel(): void {
  chrome.runtime.sendMessage({ type: 'OPEN_PANEL' }).catch(() => {
    /* service worker may be starting; ignore */
  });
}

function injectButton(): void {
  if (document.getElementById(BUTTON_ID)) return;
  const status = adapter.detect();
  if (!status.detected) return;

  const btn = document.createElement('button');
  btn.id = BUTTON_ID;
  btn.type = 'button';
  btn.title = t('contentExportTitle');
  btn.setAttribute('aria-label', t('contentExportAria'));
  btn.innerHTML = downloadIcon();
  const label = document.createElement('span');
  label.textContent = t('contentExportButton');
  btn.append(label);
  Object.assign(btn.style, {
    position: 'fixed',
    right: '18px',
    bottom: '18px',
    zIndex: '2147483646',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '9px 14px',
    borderRadius: '999px',
    border: 'none',
    background: '#10a37f',
    color: '#fff',
    font: '600 13px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    cursor: 'pointer',
    boxShadow: '0 4px 14px rgba(0,0,0,.18)',
  } as CSSStyleDeclaration);
  btn.addEventListener('click', openPanel);
  btn.addEventListener('mouseenter', () => (btn.style.filter = 'brightness(1.05)'));
  btn.addEventListener('mouseleave', () => (btn.style.filter = 'none'));
  document.body.appendChild(btn);
}

function downloadIcon(): string {
  return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
}

// Providers are single-page apps: keep the button present across navigations.
function ensureButton(): void {
  try {
    injectButton();
  } catch {
    /* ignore */
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', ensureButton);
} else {
  ensureButton();
}
const mo = new MutationObserver(() => {
  if (!document.getElementById(BUTTON_ID)) ensureButton();
});
mo.observe(document.documentElement, { childList: true, subtree: true });
window.addEventListener('focus', ensureButton);
