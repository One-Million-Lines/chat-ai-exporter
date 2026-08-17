/**
 * Standalone browser harness: runs every real exporter against a rich, multi-turn
 * fixture that simulates a "full context" conversation. Exposed on window for
 * Playwright to drive in real Chromium. Not part of the shipped extension.
 */
import { runExport, FORMATS } from '../src/exporters';
import { mergeOptions } from '../src/core/options';
import { createEmptyExport, type ConversationExport } from '../src/core/schema';

function fixture(): ConversationExport {
  const data = createEmptyExport('chatgpt', 'https://chatgpt.com/c/full-context-123', 'Building a REST API — full context');
  data.models = ['gpt-5'];
  // 1x1 transparent PNG (image asset) and a fake spreadsheet (non-embeddable file).
  const pngDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
  const xlsxDataUrl = 'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,' + btoa('PK\u0003\u0004 fake-xlsx-bytes for testing only');
  data.assets = [
    { id: 'img1', kind: 'image', url: 'https://files.example.com/chart.png', mime: 'image/png', dataUrl: pngDataUrl, sizeBytes: 70 },
    { id: 'file1', kind: 'file', url: 'https://files.example.com/report.xlsx', name: 'report.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dataUrl: xlsxDataUrl, sizeBytes: 42 },
  ];
  data.messages.push({
    id: 'm1',
    role: 'user',
    selected: true,
    authorLabel: 'You',
    blocks: [
      { type: 'paragraph', text: 'How do I build a **REST API** in Python with [FastAPI](https://fastapi.tiangolo.com)?' },
    ],
  });
  data.messages.push({
    id: 'm2',
    role: 'assistant',
    selected: true,
    authorLabel: 'ChatGPT',
    model: 'gpt-5',
    createdAt: '2026-08-17T10:00:00.000Z',
    blocks: [
      { type: 'heading', level: 2, text: 'Building a REST API with FastAPI' },
      { type: 'paragraph', text: 'Here is a concise, *production-minded* walkthrough with the key steps.' },
      { type: 'image', src: pngDataUrl, alt: 'architecture chart', assetId: 'img1', width: 1, height: 1 },
      { type: 'list', ordered: true, items: [
        { text: 'Install dependencies' },
        { text: 'Define your data model', children: [
          { type: 'list', ordered: false, items: [{ text: 'Use pydantic' }, { text: 'Add validation' }] },
        ] },
        { text: 'Create routes' },
      ] },
      { type: 'code', language: 'python', code: 'from fastapi import FastAPI\n\napp = FastAPI()\n\n@app.get("/items/{item_id}")\ndef read_item(item_id: int):\n    return {"item_id": item_id}' },
      { type: 'paragraph', text: 'I also generated a spreadsheet with the endpoint list:' },
      { type: 'file', name: 'report.xlsx', src: 'https://files.example.com/report.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', assetId: 'file1' },
      { type: 'quote', text: 'Always validate untrusted input at the boundary.' },
    ],
  });
  data.messages.push({
    id: 'm3',
    role: 'user',
    selected: true,
    authorLabel: 'You',
    blocks: [{ type: 'paragraph', text: 'Great — how do I add auth?' }],
  });
  data.messages.push({
    id: 'm4',
    role: 'assistant',
    selected: true,
    authorLabel: 'ChatGPT',
    model: 'gpt-5',
    createdAt: '2026-08-17T10:05:00.000Z',
    blocks: [
      { type: 'heading', level: 3, text: 'Adding JWT authentication' },
      { type: 'paragraph', text: 'Use OAuth2 password flow with a bearer token. Keep secrets in env vars.' },
      { type: 'code', language: 'bash', code: 'pip install "python-jose[cryptography]" passlib[bcrypt]' },
    ],
  });
  return data;
}

async function toBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i++) s += String.fromCharCode(buf[i]);
  return btoa(s);
}

export interface FormatResult {
  format: string;
  filename: string;
  mime: string;
  size: number;
  base64: string;
  error?: string;
}

async function runAll(): Promise<FormatResult[]> {
  const data = fixture();
  const results: FormatResult[] = [];
  for (const f of FORMATS) {
    try {
      // eslint-disable-next-line no-console
      console.log('exporting', f.id);
      const res = await runExport(data, mergeOptions({ format: f.id }));
      results.push({
        format: f.id,
        filename: res.filename,
        mime: res.mime,
        size: res.size,
        base64: await toBase64(res.blob),
      });
    } catch (e: any) {
      results.push({ format: f.id, filename: '', mime: '', size: 0, base64: '', error: e?.message ?? String(e) });
    }
  }
  return results;
}

(window as any).__runAllExports = runAll;
(window as any).__harnessReady = true;
