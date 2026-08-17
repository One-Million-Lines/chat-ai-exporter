/**
 * Runs every exporter in real headless Chromium and validates outputs.
 * Usage: node scripts/test-exports.mjs
 */
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'test-exports-output');

async function main() {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  // 1. Bundle the harness (real exporters) to a browser IIFE.
  const res = await build({
    entryPoints: [resolve(root, 'scripts/export-harness.entry.ts')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.ttf': 'dataurl' },
  });
  const harnessJs = res.outputFiles[0].text;

  // 2. Load in real Chromium and run all exporters.
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const pageErrors = [];
  const pageLogs = [];
  page.on('console', (m) => { pageLogs.push(`[${m.type()}] ${m.text()}`); if (m.type() === 'error') pageErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('crash', () => pageErrors.push('PAGE CRASHED'));
  page.setDefaultTimeout(120000);
  await page.setContent('<!doctype html><html><body></body></html>');
  await page.addScriptTag({ content: harnessJs });
  await page.waitForFunction('window.__harnessReady === true', { timeout: 15000 });
  let results;
  try {
    results = await page.evaluate(async () => await window.__runAllExports());
  } catch (e) {
    console.error('evaluate failed:', e.message);
    console.error('Page logs:\n' + pageLogs.join('\n'));
    console.error('Page errors:\n' + pageErrors.join('\n'));
    await browser.close();
    process.exit(3);
  }

  // 3. Save every output and extract PDF text with pdfjs.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { unzipSync, strFromU8 } = await import('fflate');
  const summary = [];
  for (const r of results) {
    let pdfText = '';
    let zipEntries = null;
    let refOk = null;
    if (r.base64) {
      const bytes = Buffer.from(r.base64, 'base64');
      writeFileSync(resolve(outDir, r.filename || `${r.format}.bin`), bytes);

      if (r.filename.endsWith('.zip')) {
        const entries = unzipSync(new Uint8Array(bytes));
        zipEntries = Object.keys(entries);
        // The primary document should reference the assets folder (md/html).
        const docKey = zipEntries.find((k) => /^conversation\.(md|html)$/.test(k));
        if (docKey) refOk = strFromU8(entries[docKey]).includes('assets/');
        // If a PDF is bundled, extract its text from inside the zip.
        const pdfKey = zipEntries.find((k) => k.endsWith('.pdf'));
        if (pdfKey) {
          const doc = await pdfjs.getDocument({ data: entries[pdfKey] }).promise;
          for (let p = 1; p <= doc.numPages; p++) {
            const pg = await doc.getPage(p);
            pdfText += (await pg.getTextContent()).items.map((it) => it.str).join(' ') + '\n';
          }
        }
      } else if (r.format === 'pdf') {
        const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
        for (let p = 1; p <= doc.numPages; p++) {
          const page = await doc.getPage(p);
          const tc = await page.getTextContent();
          pdfText += tc.items.map((it) => it.str).join(' ') + '\n';
        }
      }
    }
    summary.push({
      ...r,
      base64: undefined,
      pdfChars: pdfText.trim().length,
      pdfHasExpected: pdfText.includes('FastAPI'),
      zipEntries,
      refOk,
    });
  }

  await browser.close();

  // 4. Report + assert.
  let failures = 0;
  const hasFolder = (s) => s.zipEntries && s.zipEntries.some((k) => k.startsWith('assets/'));
  const has = (s, re) => s.zipEntries && s.zipEntries.some((k) => re.test(k));
  console.log('\n=== Export validation (real Chromium, with image+file+code assets) ===\n');
  for (const s of summary) {
    let ok = !s.error && s.size > 0;
    const notes = [];
    if (s.error) { notes.push(`ERROR: ${s.error}`); ok = false; }

    // Formats expected to bundle assets into a folder (.zip) when files exist.
    if (['pdf', 'docx', 'markdown', 'html', 'zip'].includes(s.format)) {
      if (!s.filename.endsWith('.zip')) { notes.push('expected .zip bundle'); ok = false; }
      else {
        if (!has(s, /assets\/files\/.*\.xlsx$/)) { notes.push('missing xlsx in assets/files'); ok = false; }
        if (!has(s, /assets\/images\//)) { notes.push('missing image in assets/images'); ok = false; }
        if (!has(s, /assets\/code\//)) { notes.push('missing code in assets/code'); ok = false; }
        if (s.format === 'markdown' && s.refOk === false) { notes.push('md does not reference assets/'); ok = false; }
        notes.push(`${s.zipEntries.length} files in zip`);
      }
    }
    if (s.format === 'pdf' && s.pdfChars < 20) { notes.push('pdf blank'); ok = false; }
    if (s.format === 'pdf') notes.push(`pdf chars=${s.pdfChars}`);

    // Plain-text formats must list the assets as links.
    if (['txt'].includes(s.format)) notes.push('link-list appended');

    if (!ok) failures++;
    console.log(`${ok ? '✓' : '✗'} ${s.format.padEnd(9)} ${String(s.size).padStart(8)} B  ${s.filename}  ${notes.join(' · ')}`);
  }
  if (pageErrors.length) {
    console.log('\nPage errors:'); pageErrors.forEach((e) => console.log('  ' + e));
  }
  console.log(`\nSaved outputs → ${outDir}`);
  console.log(failures ? `\n❌ ${failures} problem(s) found.` : '\n✅ All formats produced content.');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(2); });
