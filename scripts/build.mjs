import { build as viteBuild } from 'vite';
import preact from '@preact/preset-vite';
import * as esbuild from 'esbuild';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { zipSync } from 'fflate';
import { enabledAdaptersPlugin } from './vite-plugins.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const SRC = resolve(ROOT, 'src');
const DIST = resolve(ROOT, 'dist');
const ALIAS = { '@': SRC };

/* ------------------------------- args ------------------------------- */

const args = process.argv.slice(2);
const getArg = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split('=')[1] : undefined;
};
const has = (name) => args.includes(`--${name}`);

const ALL_PRODUCTS = ['universal', 'chatgpt', 'claude', 'gemini'];
const ALL_TARGETS = ['chrome', 'firefox'];

/* --------------------------- load TS config --------------------------- */

async function loadConfig() {
  const res = await esbuild.build({
    entryPoints: [resolve(SRC, 'config/index.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    alias: ALIAS,
    logLevel: 'silent',
  });
  const code = res.outputFiles[0].text;
  const url = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  return import(url);
}

/* ------------------------------- passes ------------------------------- */

async function buildEntryBundle(cfg, input, outFileName, outDir, first) {
  await viteBuild({
    root: ROOT,
    configFile: false,
    logLevel: 'warn',
    define: cfg.define,
    resolve: { alias: ALIAS },
    plugins: [enabledAdaptersPlugin(cfg.adapters)],
    build: {
      outDir,
      emptyOutDir: first,
      target: 'es2022',
      minify: true,
      reportCompressedSize: false,
      rollupOptions: {
        input,
        output: {
          format: 'iife',
          entryFileNames: outFileName,
          inlineDynamicImports: true,
        },
      },
    },
  });
}

async function buildPages(cfg, outDir) {
  await viteBuild({
    root: resolve(SRC, 'ui'),
    base: './',
    configFile: false,
    logLevel: 'warn',
    define: cfg.define,
    resolve: { alias: ALIAS },
    plugins: [preact()],
    build: {
      outDir,
      emptyOutDir: false,
      target: 'es2022',
      minify: true,
      reportCompressedSize: false,
      rollupOptions: {
        input: {
          sidepanel: resolve(SRC, 'ui/sidepanel/index.html'),
          options: resolve(SRC, 'ui/options/index.html'),
        },
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },
  });
}

/* ------------------------------- product ------------------------------- */

async function buildProduct(config, product, target) {
  const { buildManifest, manifestReport, validateProduct, RELEASE_VERSION } = config;
  const productCfg = config.getProduct(product);
  validateProduct(productCfg);

  const outDir = resolve(DIST, `${product}-${target}`);
  const cfg = {
    adapters: productCfg.adapters,
    define: {
      __PRODUCT_NAME__: JSON.stringify(productCfg.productName),
      __PRODUCT_SHORT__: JSON.stringify(productCfg.shortName),
      __PRODUCT_ID__: JSON.stringify(productCfg.productId),
      __VERSION__: JSON.stringify(RELEASE_VERSION),
    },
  };

  console.log(`\n▶ Building ${product} (${target}) → ${relative(ROOT, outDir)}`);

  await buildEntryBundle(cfg, resolve(SRC, 'content/content-script.ts'), 'content-script.js', outDir, true);
  await buildEntryBundle(cfg, resolve(SRC, 'background/service-worker.ts'), 'service-worker.js', outDir, false);
  await buildPages(cfg, outDir);

  // Manifest.
  const manifest = buildManifest(productCfg, target);
  writeFileSync(resolve(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

  // Icons.
  copyDir(resolve(ROOT, 'public/icons'), resolve(outDir, 'icons'));

  // Reports.
  const report = manifestReport(productCfg, target);
  writeFileSync(resolve(outDir, 'build-report.json'), JSON.stringify(report, null, 2));

  console.log(`  ✓ ${manifest.name} v${manifest.version}`);
  console.log(`    adapters: ${report.adapters.join(', ')}`);
  console.log(`    permissions: ${report.permissions.join(', ')}`);
  console.log(`    hosts: ${report.hostPermissions.join(', ')}`);

  if (has('zip')) zipDir(outDir, `${product}-${target}`);
  return outDir;
}

/* ------------------------------- helpers ------------------------------- */

function copyDir(from, to) {
  if (!existsSync(from)) return;
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

function walk(dir, base = dir, out = {}) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, base, out);
    else out[relative(base, full)] = new Uint8Array(readFileSync(full));
  }
  return out;
}

function zipDir(dir, name) {
  const files = walk(dir);
  const zipped = zipSync(files, { level: 6 });
  const zipRoot = resolve(ROOT, 'dist-zip');
  mkdirSync(zipRoot, { recursive: true });
  const out = resolve(zipRoot, `${name}.zip`);
  writeFileSync(out, zipped);
  console.log(`  ⇢ packaged ${relative(ROOT, out)} (${(zipped.length / 1024).toFixed(0)} KB)`);
}

/* -------------------------------- main -------------------------------- */

async function main() {
  const config = await loadConfig();

  let products = [getArg('product') ?? 'universal'];
  let targets = [getArg('target') ?? 'chrome'];
  if (has('all')) {
    products = ALL_PRODUCTS;
    targets = ALL_TARGETS;
  } else {
    if (getArg('target')) targets = [getArg('target')];
  }

  for (const p of products) {
    if (!ALL_PRODUCTS.includes(p)) throw new Error(`Unknown product: ${p}`);
    for (const t of targets) {
      if (!ALL_TARGETS.includes(t)) throw new Error(`Unknown target: ${t}`);
      await buildProduct(config, p, t);
    }
  }

  console.log(`\n✅ Done. Load an unpacked extension from a folder in ${relative(ROOT, DIST)}/`);
}

main().catch((e) => {
  console.error('\n❌ Build failed:', e);
  process.exit(1);
});

// Silence unused import in some paths.
void pathToFileURL;
void rmSync;
