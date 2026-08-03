import { describe, expect, it } from 'vitest';
import { ChatGptAdapter } from '../src/adapters/chatgpt';
import { runExport } from '../src/exporters';
import { mergeOptions } from '../src/core/options';
import { readBlob } from './util';

/**
 * End-to-end pipeline test: build a ChatGPT-like DOM, extract into the canonical
 * model, then render the pure-JS formats and assert fidelity.
 */

function buildChatGptDom(): void {
  document.title = 'Quicksort in Python — ChatGPT';
  document.body.innerHTML = `
    <main>
      <article data-message-author-role="user">
        <div class="whitespace-pre-wrap">How do I write <strong>quicksort</strong> in Python?</div>
      </article>
      <article data-message-author-role="assistant" data-message-model-slug="gpt-5">
        <div class="markdown">
          <h2>Quicksort</h2>
          <p>Here is a <em>concise</em> version with a <a href="https://docs.python.org">link</a>.</p>
          <ul><li>Pick a pivot</li><li>Partition<ul><li>left</li><li>right</li></ul></li></ul>
          <pre><code class="language-python">def quicksort(a):
    return a</code></pre>
          <table>
            <thead><tr><th>Case</th><th>Time</th></tr></thead>
            <tbody><tr><td>Average</td><td>O(n log n)</td></tr><tr><td>Worst</td><td>O(n^2)</td></tr></tbody>
          </table>
        </div>
      </article>
    </main>`;
}

describe('ChatGPT extraction → export pipeline', () => {
  it('extracts messages, roles, model and rich blocks', async () => {
    buildChatGptDom();
    const adapter = new ChatGptAdapter();
    const status = adapter.detect();
    expect(status.detected).toBe(true);
    expect(status.provider).toBe('chatgpt');

    const data = await adapter.extract({ includeReasoning: true, includeToolOutput: true });
    expect(data.messages).toHaveLength(2);
    expect(data.messages[0].role).toBe('user');
    expect(data.messages[1].role).toBe('assistant');
    expect(data.messages[1].model).toBe('gpt-5');

    const types = data.messages[1].blocks.map((b) => b.type);
    expect(types).toContain('heading');
    expect(types).toContain('list');
    expect(types).toContain('code');
    expect(types).toContain('table');

    const code = data.messages[1].blocks.find((b) => b.type === 'code');
    expect(code && (code as any).language).toBe('python');
    expect(code && (code as any).code).toContain('def quicksort');
  });

  it('renders Markdown with headings, code fences, tables and links', async () => {
    buildChatGptDom();
    const data = await new ChatGptAdapter().extract({ includeReasoning: true, includeToolOutput: true });
    const md = await runExport(data, mergeOptions({ format: 'markdown' }));
    const text = await readBlob(md.blob);
    expect(md.filename).toMatch(/\.md$/);
    expect(text).toContain('```python');
    expect(text).toContain('| Case | Time |');
    expect(text).toContain('[link](https://docs.python.org)');
    expect(text).toContain('**quicksort**');
  });

  it('renders valid JSON matching the schema', async () => {
    buildChatGptDom();
    const data = await new ChatGptAdapter().extract({ includeReasoning: true, includeToolOutput: true });
    const json = await runExport(data, mergeOptions({ format: 'json' }));
    const parsed = JSON.parse(await readBlob(json.blob));
    expect(parsed.schemaVersion).toBe('1.0');
    expect(parsed.source.provider).toBe('chatgpt');
    expect(parsed.messages.length).toBe(2);
  });

  it('renders self-contained sanitized HTML', async () => {
    buildChatGptDom();
    const data = await new ChatGptAdapter().extract({ includeReasoning: true, includeToolOutput: true });
    const html = await runExport(data, mergeOptions({ format: 'html' }));
    const doc = await readBlob(html.blob);
    expect(doc).toContain('<!DOCTYPE html>');
    expect(doc).toContain('<table>');
    expect(doc).toContain('language-python');
    expect(doc).not.toContain('<script');
  });

  it('honours assistant-only selection', async () => {
    buildChatGptDom();
    const data = await new ChatGptAdapter().extract({ includeReasoning: true, includeToolOutput: true });
    const txt = await runExport(data, mergeOptions({ format: 'txt', selectionMode: 'assistant-only' }));
    const text = await readBlob(txt.blob);
    expect(text).toContain('Quicksort');
    expect(text).not.toContain('How do I write');
  });
});
