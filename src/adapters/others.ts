import type { MessageRole, ProviderId } from '../core/schema';
import { BaseAdapter } from './base';
import type { Compatibility, MessageLocation } from './types';

interface SelectorConfig {
  id: ProviderId;
  hostRe: RegExp;
  compatibility: Compatibility;
  /** Distinct selectors for user / assistant turns when available. */
  userSelector?: string;
  assistantSelector?: string;
  /** Fallback: a single selector for all turns, roles inferred by alternation. */
  turnSelector?: string;
  contentSelector?: string;
}

/**
 * Configurable adapter for providers whose DOM we support on a best-effort
 * basis. Marked "degraded" so the UI is honest about fidelity. Roles are read
 * from distinct selectors when possible, otherwise inferred by alternation.
 */
export class ConfigurableAdapter extends BaseAdapter {
  readonly id: ProviderId;
  private cfg: SelectorConfig;

  constructor(cfg: SelectorConfig) {
    super();
    this.cfg = cfg;
    this.id = cfg.id;
  }

  matches(url: URL): boolean {
    return this.cfg.hostRe.test(url.hostname);
  }

  compatibility(): Compatibility {
    return this.cfg.compatibility;
  }

  protected findMessages(): MessageLocation[] {
    const { userSelector, assistantSelector, turnSelector } = this.cfg;
    if (userSelector && assistantSelector) {
      const tagged: { el: Element; role: MessageRole; y: number }[] = [];
      for (const el of Array.from(document.querySelectorAll(userSelector))) {
        tagged.push({ el, role: 'user', y: top(el) });
      }
      for (const el of Array.from(document.querySelectorAll(assistantSelector))) {
        tagged.push({ el, role: 'assistant', y: top(el) });
      }
      tagged.sort((a, b) => a.y - b.y);
      const filtered = tagged.filter(
        (a) => !tagged.some((b) => b.el !== a.el && b.el.contains(a.el)),
      );
      return filtered.map(({ el, role }) => ({ el, role }));
    }
    // Alternation fallback.
    const nodes = Array.from(document.querySelectorAll(turnSelector ?? '')).filter(
      (a, _i, arr) => !arr.some((b) => b !== a && b.contains(a)),
    );
    return nodes.map((el, i) => ({ el, role: (i % 2 === 0 ? 'user' : 'assistant') as MessageRole }));
  }

  protected getContentRoot(el: Element): Element {
    if (this.cfg.contentSelector) {
      return el.querySelector(this.cfg.contentSelector) || el;
    }
    return el;
  }
}

function top(el: Element): number {
  try {
    return (el as HTMLElement).getBoundingClientRect().top + window.scrollY;
  } catch {
    return 0;
  }
}

export const perplexityAdapter = new ConfigurableAdapter({
  id: 'perplexity',
  hostRe: /(^|\.)perplexity\.ai$/,
  compatibility: 'degraded',
  userSelector: '[class*="query"] .whitespace-pre-line, .group\\/query',
  assistantSelector: '.prose, [class*="answer"] .prose',
  contentSelector: undefined,
});

export const copilotAdapter = new ConfigurableAdapter({
  id: 'copilot',
  hostRe: /(^|\.)copilot\.microsoft\.com$/,
  compatibility: 'degraded',
  userSelector: '[data-content="user-message"], [class*="userMessage"]',
  assistantSelector: '[data-content="ai-message"], [class*="botMessage"], .text-message-content',
});

export const grokAdapter = new ConfigurableAdapter({
  id: 'grok',
  hostRe: /(^|\.)grok\.com$/,
  compatibility: 'degraded',
  turnSelector: '.message-bubble, [class*="message-bubble"]',
  contentSelector: '.prose, [class*="markdown"]',
});

export const deepseekAdapter = new ConfigurableAdapter({
  id: 'deepseek',
  hostRe: /(^|\.)chat\.deepseek\.com$/,
  compatibility: 'degraded',
  userSelector: '[class*="_user"], [class*="user-message"]',
  assistantSelector: '.ds-markdown, [class*="ds-markdown"]',
});
