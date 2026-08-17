import type { CompletenessResult, ProviderStatus } from '../core/messaging';
import {
  createEmptyExport,
  cryptoRandomId,
  PROVIDER_LABELS,
  type Asset,
  type ChatMessage,
  type ContentBlock,
  type ConversationExport,
  type FileBlock,
  type ImageBlock,
  type MessageRole,
  type Participant,
  type ProviderId,
} from '../core/schema';
import { elementToBlocks } from '../core/html-to-blocks';
import { normalizeWhitespace } from '../core/sanitize';
import { fetchAssetData, fetchImageWithCors, MAX_TOTAL_ASSET_BYTES } from '../core/asset-capture';
import type {
  Compatibility,
  ExtractOptions,
  MessageLocation,
  ProviderAdapter,
  ProviderCapabilities,
} from './types';
import { FULL_CAPS } from './types';

export function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Shared adapter behaviour: completeness auto-scroll, message iteration,
 * block extraction and image capture. Providers subclass this and override the
 * selector/lookup hooks. Renderer, schema and export code never live here.
 */
export abstract class BaseAdapter implements ProviderAdapter {
  abstract readonly id: ProviderId;
  get label(): string {
    return PROVIDER_LABELS[this.id];
  }

  abstract matches(url: URL): boolean;

  capabilities(): ProviderCapabilities {
    return FULL_CAPS;
  }

  compatibility(): Compatibility {
    return 'supported';
  }

  /* ------------------------- provider hooks ------------------------- */

  /** Locate each message turn and its role, in reading order. */
  protected abstract findMessages(): MessageLocation[];

  /** The scroll container that lazy-loads older messages. */
  protected getScrollContainer(): Element {
    return document.scrollingElement || document.documentElement;
  }

  /** The element holding the rendered message content within a turn. */
  protected getContentRoot(el: Element): Element {
    return el;
  }

  /** Selectors removed before walking a message (toolbars, copy buttons…). */
  protected ignoreSelectors(): string[] {
    return [
      'button',
      '[role="button"]',
      '[aria-hidden="true"]',
      '.sr-only',
      '[data-testid*="copy"]',
    ];
  }

  protected getConversationTitle(): string {
    // Strip a trailing " — Provider" / " | Provider" segment generically so we
    // don't embed every provider name in the shared core.
    const t = document.title.replace(/\s*[|\-–—][^|\-–—]{0,24}$/, '');
    return normalizeWhitespace(t) || document.title || 'Conversation';
  }

  protected getConversationId(url: URL): string | undefined {
    const m = url.pathname.match(/([0-9a-f]{8}-[0-9a-f-]{27,}|[A-Za-z0-9_-]{10,})$/);
    return m ? m[1] : undefined;
  }

  protected getMessageModel(_el: Element): string | undefined {
    return undefined;
  }

  /** Provider-specific block building (artifacts, citations…). */
  protected extractBlocks(el: Element, _role: MessageRole, _o: ExtractOptions): ContentBlock[] {
    const root = this.getContentRoot(el);
    return elementToBlocks(root, { ignoreSelectors: this.ignoreSelectors() });
  }

  /* ------------------------- public API ------------------------- */

  detect(): ProviderStatus {
    const found = this.findMessages();
    return {
      detected: found.length > 0,
      provider: this.id,
      providerLabel: this.label,
      compatibility: this.compatibility(),
      url: location.href,
      title: this.getConversationTitle(),
    };
  }

  async ensureComplete(onProgress?: (loaded: number) => void): Promise<CompletenessResult> {
    const container = this.getScrollContainer() as HTMLElement;
    const startScroll = container.scrollTop;
    let prev = -1;
    let stable = 0;
    let iterations = 0;
    const maxIterations = 80;

    while (iterations < maxIterations && stable < 3) {
      const count = this.findMessages().length;
      onProgress?.(count);
      if (count === prev) stable++;
      else stable = 0;
      prev = count;

      // Scroll to the very top to coax older/virtualized turns into the DOM.
      container.scrollTo({ top: 0, behavior: 'auto' });
      container.dispatchEvent(new Event('scroll'));
      await this.waitForSettle(350);
      iterations++;
    }

    // Restore the user's position as closely as possible.
    container.scrollTo({ top: startScroll, behavior: 'auto' });

    const loaded = this.findMessages().length;
    return {
      complete: stable >= 3,
      detectedMessages: loaded,
      loadedMessages: loaded,
      note:
        stable >= 3
          ? undefined
          : 'Message count was still changing when scanning stopped. Export may be partial.',
    };
  }

  async extract(options: ExtractOptions): Promise<ConversationExport> {
    const url = location.href;
    const data = createEmptyExport(this.id, url, this.getConversationTitle());
    data.source.conversationId = this.getConversationId(new URL(url));

    const found = this.findMessages();
    const models = new Set<string>();
    const roles = new Set<MessageRole>();
    const assetIndex = new Map<string, Asset>();

    for (const { el, role } of found) {
      let blocks: ContentBlock[] = [];
      try {
        blocks = this.extractBlocks(el, role, options);
      } catch {
        blocks = [{ type: 'unknown', text: normalizeWhitespace(el.textContent ?? '') }];
      }
      if (!options.includeReasoning) blocks = blocks.filter((b) => b.type !== 'reasoning');
      if (!options.includeToolOutput) {
        blocks = blocks.filter((b) => b.type !== 'tool_call' && b.type !== 'tool_result');
      }
      if (!blocks.length) continue;

      const model = this.getMessageModel(el);
      if (model) models.add(model);
      roles.add(role);

      const message: ChatMessage = {
        id: cryptoRandomId(),
        role,
        blocks,
        selected: true,
        authorLabel: this.roleLabel(role),
        model,
      };
      data.messages.push(message);
    }

    await this.captureAssets(data, assetIndex);

    data.models = [...models];
    data.participants = [...roles].map<Participant>((r) => ({ role: r, label: this.roleLabel(r) }));

    if (!data.messages.length) {
      data.warnings.push({
        level: 'error',
        code: 'no-messages',
        message: `${this.label}: no messages were detected. The page layout may have changed.`,
      });
    }
    return data;
  }

  /* ------------------------- helpers ------------------------- */

  protected roleLabel(role: MessageRole): string {
    switch (role) {
      case 'user':
        return 'You';
      case 'assistant':
        return this.label;
      case 'system':
        return 'System';
      case 'tool':
        return 'Tool';
      default:
        return 'Message';
    }
  }

  /**
   * Captures the actual bytes for every image and downloadable file referenced
   * in the conversation, using the page's own credentials. Files (spreadsheets,
   * PDFs, archives…) and images are stored as data URLs on the export so any
   * renderer can embed or fold them into a folder. Cross-origin images that
   * cannot be fetched fall back to a canvas snapshot; anything still
   * unreachable is kept as a link and flagged.
   */
  protected async captureAssets(
    data: ConversationExport,
    index: Map<string, Asset>,
  ): Promise<void> {
    const imageBlocks: ImageBlock[] = [];
    const fileBlocks: FileBlock[] = [];
    for (const m of data.messages) collectAssetBlocks(m.blocks, imageBlocks, fileBlocks);
    if (!imageBlocks.length && !fileBlocks.length) return;

    const bySrc = new Map<string, HTMLImageElement>();
    for (const img of Array.from(document.querySelectorAll('img')) as HTMLImageElement[]) {
      const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
      if (src) bySrc.set(src, img);
    }

    let totalBytes = 0;
    const remaining = () => Math.max(0, MAX_TOTAL_ASSET_BYTES - totalBytes);

    for (const block of imageBlocks) {
      const key = block.src;
      let asset = index.get(key);
      if (!asset) {
        asset = { id: cryptoRandomId(), kind: 'image', url: key };
        let captured = await fetchAssetData(key, remaining());
        if (!captured) {
          const dataUrl = tryCanvasCapture(bySrc.get(key));
          if (dataUrl) captured = { dataUrl, mime: 'image/png', sizeBytes: approxBytes(dataUrl) };
        }
        // Third attempt: re-fetch with crossOrigin=anonymous to avoid tainted-canvas failures.
        if (!captured && key.startsWith('https://')) {
          captured = await fetchImageWithCors(key);
        }
        if (captured) {
          asset.dataUrl = captured.dataUrl;
          asset.mime = captured.mime;
          asset.sizeBytes = captured.sizeBytes;
          totalBytes += captured.sizeBytes;
        } else if (!key.startsWith('data:')) {
          asset.missing = true;
          data.warnings.push({
            level: 'info',
            code: 'image-not-embedded',
            message: 'An image could not be captured locally and is kept as a link.',
          });
        }
        index.set(key, asset);
        data.assets.push(asset);
      }
      block.assetId = asset.id;
      if (asset.dataUrl) block.src = asset.dataUrl;
    }

    for (const block of fileBlocks) {
      const key = block.src ?? '';
      if (!key) continue;
      let asset = index.get(key);
      if (!asset) {
        asset = { id: cryptoRandomId(), kind: 'file', url: key, name: block.name, mime: block.mime };
        const captured = await fetchAssetData(key, remaining());
        if (captured) {
          asset.dataUrl = captured.dataUrl;
          asset.mime = block.mime || captured.mime;
          asset.sizeBytes = captured.sizeBytes;
          totalBytes += captured.sizeBytes;
        } else {
          asset.missing = true;
          data.warnings.push({
            level: 'warning',
            code: 'file-not-captured',
            message: `The file "${block.name}" could not be downloaded locally and is kept as a link.`,
          });
        }
        index.set(key, asset);
        data.assets.push(asset);
      }
      block.assetId = asset.id;
      block.mime = block.mime || asset.mime;
      block.sizeBytes = asset.sizeBytes;
    }
  }

  /** Resolves when DOM mutations settle or the timeout elapses. */
  protected waitForSettle(timeout: number): Promise<void> {
    return new Promise((resolve) => {
      let timer = 0;
      const done = () => {
        observer.disconnect();
        window.clearTimeout(hard);
        resolve();
      };
      const observer = new MutationObserver(() => {
        window.clearTimeout(timer);
        timer = window.setTimeout(done, 120);
      });
      observer.observe(document.body, { childList: true, subtree: true });
      timer = window.setTimeout(done, timeout);
      const hard = window.setTimeout(done, timeout + 800);
    });
  }
}

function collectAssetBlocks(blocks: ContentBlock[], images: ImageBlock[], files: FileBlock[]): void {
  for (const b of blocks) {
    if (b.type === 'image') images.push(b);
    else if (b.type === 'file') files.push(b);
    else if (b.type === 'artifact' || b.type === 'tool_result' || b.type === 'reasoning') {
      collectAssetBlocks(b.blocks, images, files);
    }
  }
}

function approxBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : '';
  return Math.floor((b64.length * 3) / 4);
}

function tryCanvasCapture(img: HTMLImageElement | undefined): string | null {
  if (!img) return null;
  try {
    if (!img.complete || !img.naturalWidth) return null;
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    // Tainted canvas (cross-origin without CORS): cannot embed.
    return null;
  }
}
