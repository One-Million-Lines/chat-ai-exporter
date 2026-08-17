import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { planAssets } from '../src/exporters/asset-plan';
import { materializeAssets } from '../src/exporters/materialize';
import { runExport } from '../src/exporters';
import { blobToBytes } from '../src/exporters/bundle';
import { exportMarkdown } from '../src/exporters/markdown';
import { mergeOptions } from '../src/core/options';
import { createEmptyExport, type ConversationExport } from '../src/core/schema';
import { readBlob } from './util';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
const XLSX = 'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,' + btoa('PK fake');

function fixture(): ConversationExport {
  const data = createEmptyExport('chatgpt', 'https://chatgpt.com/c/1', 'Assets chat');
  data.assets = [
    { id: 'img1', kind: 'image', url: 'https://x/chart.png', mime: 'image/png', dataUrl: PNG },
    { id: 'file1', kind: 'file', url: 'https://x/report.xlsx', name: 'report.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dataUrl: XLSX },
  ];
  data.messages.push({
    id: 'm1',
    role: 'assistant',
    selected: true,
    authorLabel: 'ChatGPT',
    blocks: [
      { type: 'image', src: PNG, alt: 'chart', assetId: 'img1' },
      { type: 'code', language: 'python', code: 'print("hi")' },
      { type: 'file', name: 'report.xlsx', src: 'https://x/report.xlsx', assetId: 'file1' },
    ],
  });
  return data;
}

describe('asset planning', () => {
  it('lays out images, files and code under assets/', () => {
    const plan = planAssets(fixture(), mergeOptions({ format: 'markdown' }), { includeCode: true });
    expect(plan.images.map((a) => a.path)).toEqual(['assets/images/image-1.png']);
    expect(plan.files.map((a) => a.path)).toEqual(['assets/files/report.xlsx']);
    expect(plan.code.map((a) => a.path)).toEqual(['assets/code/snippet-1.py']);
    expect(plan.byAssetId.get('file1')?.path).toBe('assets/files/report.xlsx');
    expect(plan.files[0].bytes.length).toBeGreaterThan(0);
  });
});

describe('asset materialisation per format', () => {
  it('markdown links every asset into the folder and bundles', () => {
    const m = materializeAssets(fixture(), mergeOptions({ format: 'markdown' }), 'markdown');
    expect(m.bundle).toBe(true);
    const img = m.data.messages[0].blocks.find((b) => b.type === 'image') as any;
    const file = m.data.messages[0].blocks.find((b) => b.type === 'file') as any;
    expect(img.src).toBe('assets/images/image-1.png');
    expect(file.src).toBe('assets/files/report.xlsx');
  });

  it('pdf embeds the image (keeps data URL) but folds files into a folder', () => {
    const m = materializeAssets(fixture(), mergeOptions({ format: 'pdf' }), 'pdf');
    expect(m.bundle).toBe(true);
    const img = m.data.messages[0].blocks.find((b) => b.type === 'image') as any;
    const file = m.data.messages[0].blocks.find((b) => b.type === 'file') as any;
    expect(img.src.startsWith('data:image/png')).toBe(true);
    expect(file.src).toBe('assets/files/report.xlsx');
  });

  it('txt does not bundle', () => {
    const m = materializeAssets(fixture(), mergeOptions({ format: 'txt' }), 'txt');
    expect(m.bundle).toBe(false);
  });

  it('url-only mode references remote URLs and does not bundle', () => {
    const m = materializeAssets(fixture(), mergeOptions({ format: 'markdown', assetHandling: 'url-only' }), 'markdown');
    expect(m.bundle).toBe(false);
    const file = m.data.messages[0].blocks.find((b) => b.type === 'file') as any;
    expect(file.src).toBe('https://x/report.xlsx');
  });
});

describe('markdown reference output', () => {
  it('renders relative asset links after materialisation', async () => {
    const m = materializeAssets(fixture(), mergeOptions({ format: 'markdown' }), 'markdown');
    const md = exportMarkdown(m.data, mergeOptions({ format: 'markdown' }));
    const text = await readBlob(md.blob);
    expect(text).toContain('![chart](assets/images/image-1.png)');
    expect(text).toContain('](assets/files/report.xlsx)');
  });
});

describe('runExport bundling', () => {
  it('delivers a markdown export as a .zip containing the document and assets folder', async () => {
    const res = await runExport(fixture(), mergeOptions({ format: 'markdown' }));
    expect(res.filename).toMatch(/\.zip$/);
    const entries = unzipSync(await blobToBytes(res.blob));
    const names = Object.keys(entries);
    expect(names).toContain('conversation.md');
    expect(names).toContain('assets/files/report.xlsx');
    expect(names.some((n) => n.startsWith('assets/images/'))).toBe(true);
    expect(names.some((n) => n.startsWith('assets/code/'))).toBe(true);
    expect(strFromU8(entries['conversation.md'])).toContain('assets/files/report.xlsx');
  });

  it('keeps a simple chat (no assets) as a single markdown file', async () => {
    const plain = createEmptyExport('chatgpt', 'https://x/c/2', 'Plain');
    plain.messages.push({ id: 'm1', role: 'assistant', selected: true, authorLabel: 'AI', blocks: [{ type: 'paragraph', text: 'hello' }] });
    const res = await runExport(plain, mergeOptions({ format: 'markdown' }));
    expect(res.filename).toMatch(/\.md$/);
  });
});
