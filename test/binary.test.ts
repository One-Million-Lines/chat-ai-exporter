import { describe, expect, it } from 'vitest';
import { exportDocx } from '../src/exporters/docx';
import { createEmptyExport, type ConversationExport } from '../src/core/schema';
import { DEFAULT_OPTIONS } from '../src/core/options';

function richFixture(): ConversationExport {
  const data = createEmptyExport('claude', 'https://claude.ai/chat/1', 'Rich sample');
  data.messages.push({
    id: 'm1',
    role: 'assistant',
    selected: true,
    authorLabel: 'Claude',
    model: 'claude-4',
    blocks: [
      { type: 'heading', level: 2, text: 'Hello' },
      { type: 'paragraph', text: 'a **b** and [x](https://x.com)' },
      { type: 'list', ordered: false, items: [{ text: 'one' }, { text: 'two' }] },
      { type: 'code', language: 'js', code: 'const a = 1;\nconsole.log(a);' },
      { type: 'table', header: ['A', 'B'], rows: [['1', '2']] },
    ],
  });
  return data;
}

describe('DOCX exporter (binary, browser libs)', () => {
  it('produces a non-empty, well-named .docx', async () => {
    const res = await exportDocx(richFixture(), { ...DEFAULT_OPTIONS, format: 'docx' });
    expect(res.size).toBeGreaterThan(800);
    expect(res.filename).toMatch(/\.docx$/);
    expect(res.mime).toContain('officedocument.wordprocessingml');
  });
});
