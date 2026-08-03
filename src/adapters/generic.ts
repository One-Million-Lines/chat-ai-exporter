import type { MessageRole, ProviderId } from '../core/schema';
import { BaseAdapter } from './base';
import type { Compatibility, MessageLocation } from './types';

/**
 * Last-resort fallback that tries common chat markup on unknown hosts. Kept in
 * its own module so importing it does not pull provider-specific adapters into
 * a dedicated build's bundle.
 */
export class GenericAdapter extends BaseAdapter {
  readonly id: ProviderId = 'generic';

  matches(): boolean {
    return true;
  }

  compatibility(): Compatibility {
    return 'degraded';
  }

  protected findMessages(): MessageLocation[] {
    const candidates =
      document.querySelectorAll('[data-message-author-role]').length > 0
        ? '[data-message-author-role]'
        : '.prose, [class*="markdown"], article';
    const nodes = Array.from(document.querySelectorAll(candidates)).filter(
      (a, _i, arr) => !arr.some((b) => b !== a && b.contains(a)),
    );
    return nodes.map((el, i) => {
      const explicit = el.getAttribute('data-message-author-role');
      const role: MessageRole = explicit
        ? explicit === 'user'
          ? 'user'
          : 'assistant'
        : i % 2 === 0
          ? 'user'
          : 'assistant';
      return { el, role };
    });
  }
}
