import type { ProviderId } from '../core/schema';
import { BaseAdapter } from './base';
import type { Compatibility, MessageLocation } from './types';

/**
 * Gemini (gemini.google.com). Angular custom elements:
 *   <user-query> … </user-query>   and   <model-response> … </model-response>
 */
export class GeminiAdapter extends BaseAdapter {
  readonly id: ProviderId = 'gemini';

  matches(url: URL): boolean {
    return /(^|\.)gemini\.google\.com$/.test(url.hostname);
  }

  compatibility(): Compatibility {
    return 'supported';
  }

  protected findMessages(): MessageLocation[] {
    const out: MessageLocation[] = [];
    const nodes = Array.from(
      document.querySelectorAll(
        'user-query, model-response, .user-query-container, .model-response-text',
      ),
    );
    for (const el of nodes) {
      const tag = el.tagName.toLowerCase();
      const isUser = tag === 'user-query' || el.classList.contains('user-query-container');
      out.push({ el, role: isUser ? 'user' : 'assistant' });
    }
    return out.filter((a) => !out.some((b) => b.el !== a.el && b.el.contains(a.el)));
  }

  protected getContentRoot(el: Element): Element {
    return (
      el.querySelector('.markdown, message-content, .model-response-text, .query-text') || el
    );
  }

  protected getConversationId(url: URL): string | undefined {
    const m = url.pathname.match(/\/app\/([A-Za-z0-9_-]{8,})/);
    return m ? m[1] : super.getConversationId(url);
  }
}
