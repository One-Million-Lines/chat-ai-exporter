import type { ContentBlock, MessageRole, ProviderId } from '../core/schema';
import { elementToBlocks } from '../core/html-to-blocks';
import { t } from '../core/i18n';
import { BaseAdapter } from './base';
import type { Compatibility, ExtractOptions, MessageLocation } from './types';

/**
 * Claude (claude.ai).
 * User turns: [data-testid="user-message"]. Assistant turns: .font-claude-message.
 * Visible "thinking" summaries and artifact references are preserved where shown.
 */
export class ClaudeAdapter extends BaseAdapter {
  readonly id: ProviderId = 'claude';

  matches(url: URL): boolean {
    return /(^|\.)claude\.ai$/.test(url.hostname);
  }

  compatibility(): Compatibility {
    return 'supported';
  }

  protected findMessages(): MessageLocation[] {
    const out: MessageLocation[] = [];
    const seen = new Set<Element>();
    const nodes = Array.from(
      document.querySelectorAll(
        '[data-testid="user-message"], .font-claude-message, [data-is-streaming]',
      ),
    );
    for (const el of nodes) {
      if (seen.has(el)) continue;
      seen.add(el);
      const isUser = el.matches('[data-testid="user-message"]') || !!el.closest('[data-testid="user-message"]');
      out.push({ el, role: isUser ? 'user' : 'assistant' });
    }
    return dedupeNested(out);
  }

  protected getContentRoot(el: Element): Element {
    return el.querySelector('.prose, [class*="prose"]') || el;
  }

  protected extractBlocks(el: Element, role: MessageRole, o: ExtractOptions): ContentBlock[] {
    const blocks = super.extractBlocks(el, role, o);
    if (role === 'assistant' && o.includeReasoning) {
      const thinking = extractThinking(el);
      if (thinking.length) blocks.unshift({ type: 'reasoning', label: t('thinking'), blocks: thinking });
    }
    return blocks;
  }

  protected getConversationId(url: URL): string | undefined {
    const m = url.pathname.match(/\/chat\/([0-9a-f-]{16,})/i);
    return m ? m[1] : super.getConversationId(url);
  }
}

function extractThinking(el: Element): ContentBlock[] {
  // Claude renders reasoning in a collapsible block above the answer.
  const panel = el.querySelector('[data-testid*="thinking"], details, [class*="thinking"]');
  if (!panel) return [];
  const blocks = elementToBlocks(panel, {
    ignoreSelectors: ['button', '[role="button"]', 'summary'],
  });
  return blocks;
}

function dedupeNested(list: MessageLocation[]): MessageLocation[] {
  return list.filter((a, _i) => !list.some((b) => b.el !== a.el && b.el.contains(a.el)));
}
