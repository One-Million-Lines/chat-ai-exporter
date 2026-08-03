import type { MessageRole, ProviderId } from '../core/schema';
import { normalizeWhitespace } from '../core/sanitize';
import { BaseAdapter } from './base';
import type { Compatibility, MessageLocation } from './types';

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
