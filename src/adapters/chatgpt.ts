import type { ContentBlock, MessageRole, ProviderId } from '../core/schema';
import { isSafeUrl, normalizeWhitespace } from '../core/sanitize';
import { elementToBlocks } from '../core/html-to-blocks';
import { BaseAdapter } from './base';
import type { Compatibility, ExtractOptions, MessageLocation } from './types';

/**
 * ChatGPT (chatgpt.com / chat.openai.com).
 * Messages carry a stable `data-message-author-role` attribute.
 */
export class ChatGptAdapter extends BaseAdapter {
  readonly id: ProviderId = 'chatgpt';

  matches(url: URL): boolean {
    return /(^|\.)chatgpt\.com$/.test(url.hostname) || /(^|\.)chat\.openai\.com$/.test(url.hostname);
  }

  compatibility(): Compatibility {
    return 'supported';
  }

  protected findMessages(): MessageLocation[] {
    const nodes = Array.from(document.querySelectorAll('[data-message-author-role]'));
    return nodes.map((el) => ({
      el,
      role: mapRole(el.getAttribute('data-message-author-role')),
    }));
  }

  protected getContentRoot(el: Element): Element {
    return (
      el.querySelector('.markdown') ||
      el.querySelector('.prose') ||
      el.querySelector('.whitespace-pre-wrap') ||
      el
    );
  }

  protected getMessageModel(el: Element): string | undefined {
    const slug =
      el.getAttribute('data-message-model-slug') ||
      el.closest('[data-message-model-slug]')?.getAttribute('data-message-model-slug');
    return slug || undefined;
  }

  protected getScrollContainer(): Element {
    const thread = document.querySelector('[data-message-author-role]');
    let node: Element | null = thread;
    while (node && node !== document.body) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) {
        return node;
      }
      node = node.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }

  protected getConversationId(url: URL): string | undefined {
    const m = url.pathname.match(/\/c\/([0-9a-f-]{16,})/i);
    return m ? m[1] : super.getConversationId(url);
  }

  protected getConversationTitle(): string {
    const active = document.querySelector('nav a[aria-current="page"], nav li[data-active] a');
    if (active?.textContent) return normalizeWhitespace(active.textContent);
    return super.getConversationTitle();
  }

  /**
   * ChatGPT renders user-uploaded images outside the text root element
   * (.whitespace-pre-wrap). This override scans the full message element for
   * <img> tags that weren't captured by the base content-root walk, and
   * prepends them so they appear at the top of the user turn.
   */
  protected override extractBlocks(el: Element, role: MessageRole, _options: ExtractOptions): ContentBlock[] {
    const root = this.getContentRoot(el);
    const blocks = elementToBlocks(root, { ignoreSelectors: this.ignoreSelectors() });

    // Only needed when the content root is a sub-element (not the full message).
    if (role === 'user' && root !== el) {
      const capturedSrcs = new Set(
        blocks.filter((b): b is Extract<ContentBlock, { type: 'image' }> => b.type === 'image')
          .map((b) => b.src),
      );
      const extraImages: ContentBlock[] = [];
      for (const img of Array.from(el.querySelectorAll('img[src]')) as HTMLImageElement[]) {
        const src = img.getAttribute('src') || '';
        if (!src || capturedSrcs.has(src) || !isSafeUrl(src)) continue;
        // Skip tiny UI icons.
        const w = img.naturalWidth || Number(img.getAttribute('width')) || 0;
        const h = img.naturalHeight || Number(img.getAttribute('height')) || 0;
        if ((w > 0 && w < 48) || (h > 0 && h < 48)) continue;
        extraImages.push({
          type: 'image',
          src,
          alt: img.getAttribute('alt') || undefined,
          width: w || undefined,
          height: h || undefined,
        });
        capturedSrcs.add(src);
      }
      if (extraImages.length) return [...extraImages, ...blocks];
    }
    return blocks;
  }
}

function mapRole(raw: string | null): MessageRole {
  switch (raw) {
    case 'user':
      return 'user';
    case 'assistant':
      return 'assistant';
    case 'system':
      return 'system';
    case 'tool':
      return 'tool';
    default:
      return 'other';
  }
}
