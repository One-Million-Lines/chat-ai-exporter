import { describe, expect, it } from 'vitest';
import { buildPdfDocDefinition } from '../src/exporters/pdf';
import { createEmptyExport, type ConversationExport } from '../src/core/schema';
import { mergeOptions } from '../src/core/options';

function richFixture(): ConversationExport {
  const data = createEmptyExport('chatgpt', 'https://chatgpt.com/c/1', 'Quicksort chat');
  data.messages.push({
    id: 'm1',
    role: 'user',
    selected: true,
    authorLabel: 'You',
    blocks: [{ type: 'paragraph', text: 'How do I write quicksort in FastAPI?' }],
  });
  data.messages.push({
    id: 'm2',
    role: 'assistant',
    selected: true,
    authorLabel: 'ChatGPT',
    model: 'gpt-5',
    blocks: [
      { type: 'heading', level: 2, text: 'Quicksort' },
      { type: 'code', language: 'python', code: 'def quicksort(a):\n    return a' },
    ],
  });
  return data;
}

/** Recursively collect every string of text out of a pdfmake content node. */
function flatten(node: unknown): string {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(flatten).join(' ');
  if (typeof node === 'object') {
    const o = node as Record<string, unknown>;
    return [o.text, o.stack, o.ul, o.ol, o.table, o.body].map(flatten).join(' ');
  }
  return '';
}

describe('PDF exporter document definition', () => {
  it('always populates a non-empty content array (guards blank-page regression)', () => {
    const dd = buildPdfDocDefinition(richFixture(), mergeOptions({ format: 'pdf' }));
    expect(Array.isArray(dd.content)).toBe(true);
    expect(dd.content.length).toBeGreaterThan(0);
  });

  it('includes the title and every message body in the rendered content', () => {
    const dd = buildPdfDocDefinition(richFixture(), mergeOptions({ format: 'pdf' }));
    const text = flatten(dd.content);
    expect(text).toContain('Quicksort chat'); // title page
    expect(text).toContain('FastAPI'); // user message
    expect(text).toContain('def quicksort'); // assistant code block
    expect(text).toContain('gpt-5'); // model label
  });

  it('honours assistant-only selection is handled upstream, but roles still render', () => {
    const dd = buildPdfDocDefinition(richFixture(), mergeOptions({ format: 'pdf', includeRoles: true }));
    const text = flatten(dd.content);
    expect(text).toContain('You');
    expect(text).toContain('ChatGPT');
  });
});
