import { describe, expect, it } from 'vitest';
import { buildRedactor } from '../src/core/redact';
import { parseInlineMarkdown } from '../src/core/inline-md';
import { renderFilenameTemplate, safeFilename, slugify } from '../src/core/filename';
import { exportCsv } from '../src/exporters/csv';
import { createEmptyExport } from '../src/core/schema';
import { DEFAULT_OPTIONS } from '../src/core/options';
import { readBlob } from './util';

describe('redaction (local only)', () => {
  it('masks emails, phones and secrets when enabled', () => {
    const redact = buildRedactor({ emails: true, phones: true, secrets: true, customPatterns: [] });
    expect(redact('reach me at a.b@example.com')).toBe('reach me at [redacted]');
    expect(redact('key sk-ABCDEFGHIJKLMNOPQRSTUV')).toContain('[redacted]');
    expect(redact('call +1 415 555 2671 now')).toContain('[redacted]');
  });

  it('is a no-op when disabled', () => {
    const redact = buildRedactor({ emails: false, phones: false, secrets: false, customPatterns: [] });
    expect(redact('a.b@example.com')).toBe('a.b@example.com');
  });
});

describe('inline markdown parser', () => {
  it('parses bold, italic, code and links into runs', () => {
    const runs = parseInlineMarkdown('a **b** and *c* and `d` and [e](https://x.com)');
    expect(runs.find((r) => r.bold)?.text).toBe('b');
    expect(runs.find((r) => r.italic)?.text).toBe('c');
    expect(runs.find((r) => r.code)?.text).toBe('d');
    expect(runs.find((r) => r.href)?.href).toBe('https://x.com');
  });

  it('drops unsafe link schemes', () => {
    const runs = parseInlineMarkdown('[x](javascript:alert(1))');
    expect(runs.every((r) => !r.href)).toBe(true);
  });
});

describe('safe filenames', () => {
  it('slugifies and strips illegal characters', () => {
    expect(slugify('My/Chat: "Title"?')).toBe('My-Chat-Title');
    expect(safeFilename('../../etc/passwd', 'md')).not.toContain('/');
  });

  it('renders filename templates', () => {
    const name = renderFilenameTemplate('{provider}-{title}-{date}', {
      provider: 'chatgpt',
      title: 'Hello World',
      date: new Date('2026-08-03T10:00:00Z'),
    });
    expect(name).toMatch(/^ChatGPT-Hello-World-2026-08-03$/i);
  });
});

describe('CSV formula-injection safety', () => {
  it('prefixes dangerous cells and quotes commas', async () => {
    const data = createEmptyExport('chatgpt', 'https://chatgpt.com/c/1', 'Title');
    data.messages.push({
      id: 'm1',
      role: 'user',
      selected: true,
      authorLabel: 'You',
      blocks: [{ type: 'paragraph', text: '=SUM(A1:A9)+cmd' }],
    });
    const res = exportCsv(data, { ...DEFAULT_OPTIONS, format: 'csv' });
    const text = await readBlob(res.blob);
    expect(text).toContain("'=SUM(A1:A9)+cmd");
  });
});
