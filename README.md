# SaveAIChat — AI Chat Exporter

> Export ChatGPT, Claude, Gemini and other AI chats to local **PDF, Word, Markdown, HTML, TXT, JSON, CSV, PNG or ZIP** — private, complete and beautifully formatted. **No account. No server. Nothing uploaded.**

SaveAIChat is a Manifest V3 browser extension (Chrome, Edge, Brave, Firefox) that saves your AI conversations as clean local files. Every step — extraction, rendering, PDF/DOCX generation — runs **on your device**. It is open source and part of [onemillionlines.com](https://onemillionlines.com).

---

## Why

The two leading competitors have ~90–100k users each but **generate PDFs on their servers** — your private conversations get uploaded to a vendor. SaveAIChat's core promise is the opposite: **100% local, including PDF and DOCX**, narrow permissions, no account, and a transparent completeness check so a "full" export never silently drops messages.

---

## Features

- **9 export formats, all local:** PDF (searchable vector text), DOCX (editable), Markdown (GFM), HTML (self-contained), TXT, JSON (canonical schema), CSV (formula-injection safe), PNG, ZIP (documents + assets + SHA-256 manifest).
- **Selection modes:** everything · AI answers only · your prompts only · pick individual messages.
- **Completeness scan:** loads virtualized/older messages before export and warns instead of silently truncating.
- **Rich content:** headings, lists, tables, fenced code with language, math (TeX), images, citations, artifacts, visible reasoning summaries.
- **Appearance:** light / dark / minimal / business themes, page size, orientation, margins, font scale, title page, table of contents, page-break per turn.
- **Local redaction:** mask emails, phone numbers and secrets/API keys before saving.
- **Privacy by design:** no analytics, no remote code, no chat data leaves the browser. Only your settings/presets are stored locally.
- **Export receipt:** filename, byte size, message count, embedded assets and a SHA-256 checksum.

### Supported providers

| Provider | Host | Status |
| --- | --- | --- |
| ChatGPT | chatgpt.com, chat.openai.com | ✅ Supported |
| Claude | claude.ai | ✅ Supported |
| Gemini | gemini.google.com | ✅ Supported |
| Perplexity | perplexity.ai | 🟡 Best-effort (degraded) |
| Microsoft Copilot | copilot.microsoft.com | 🟡 Best-effort (degraded) |
| Grok | grok.com | 🟡 Best-effort (degraded) |
| DeepSeek | chat.deepseek.com | 🟡 Best-effort (degraded) |

"Degraded" adapters extract core text reliably but their layouts are still being hardened for rich content. The panel always shows the live compatibility status.

---

## Install (load unpacked)

Build first (see below), then:

**Chrome / Edge / Brave**
1. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
2. Enable **Developer mode**.
3. **Load unpacked** → select `dist/universal-chrome/`.

**Firefox**
1. Open `about:debugging#/runtime/this-firefox`.
2. **Load Temporary Add-on…** → select `dist/universal-firefox/manifest.json`.

Open a supported AI chat, then click the floating **Export** button, the toolbar icon, or press <kbd>Alt/Option</kbd>+<kbd>Shift</kbd>+<kbd>E</kbd>.

> After installing, reload any already-open AI tab once so the exporter can attach.

---

## Build from source

Requires Node ≥ 20.

```bash
npm ci --include=dev

npm run build            # universal, Chrome  → dist/universal-chrome
npm run build:all        # every product × {chrome, firefox}
npm run build:firefox    # universal, Firefox
npm run build:chatgpt    # dedicated ChatGPT build
npm run build:claude     # dedicated Claude build
npm run build:gemini     # dedicated Gemini build
npm run zip              # build all + package to dist-zip/*.zip

npm run typecheck        # tsc --noEmit
npm test                 # vitest
```

Each build folder contains a generated `manifest.json`, `build-report.json` (adapters + permission diff), the bundled `content-script.js`, `service-worker.js`, `sidepanel/`, `options/`, `assets/` and `icons/`.

---

## Architecture

One repository, one shared core, isolated provider adapters, and a typed product configuration that generates every build. Application shells contain **no** extraction or rendering logic — adding a provider means adding an adapter + config entry, never editing an exporter.

```
src/
  core/            canonical schema, sanitize, redact, filenames,
                   inline-markdown parser, html→blocks walker, options, storage
  adapters/        ProviderAdapter contract + base (auto-scroll, image capture)
                   chatgpt · claude · gemini · others (perplexity/copilot/grok/deepseek)
                   generic (fallback) · registry (build-time injected)
  exporters/       markdown · html · txt · json · csv · pdf · docx · png · zip
                   theme · render-html · index (selection + redaction pipeline)
  content/         content script: detect, inject button, load history, extract
  background/      service worker / event page: open panel, context menu, command
  ui/sidepanel/    Preact panel: status, selection, format, options, preview, receipt
  ui/options/      static settings & help page
  config/          providers · products (universal/chatgpt/claude/gemini) · manifest builder
scripts/
  build.mjs        multi-product / multi-target Vite build + manifest generation
  vite-plugins.mjs virtual:enabled-adapters (per-product adapter tree-shaking)
  gen-icons.mjs    dependency-free PNG icon generator
```

### Multi-build system

- **Universal build** ships all release-ready adapters, with the seven provider hosts declared as content-script matches.
- **Dedicated builds** (`chatgpt` / `claude` / `gemini`) request **exactly one** provider host and, via the `virtual:enabled-adapters` plugin, **contain no other provider's adapter code** — verified by bundle inspection and satisfying Chrome's single-host exception for repetitive content.
- Universal and dedicated builds share one renderer, schema, UI, privacy and export codebase; they produce identical output for the same conversation.

### Tech

TypeScript · Vite · Preact (panel) · pdfmake (PDF) · docx (DOCX) · fflate (ZIP) · DOMPurify (sanitization). No remotely hosted code; strict extension CSP (`script-src 'self'`).

---

## Privacy & permissions

Requested permissions and why:

| Permission | Why |
| --- | --- |
| `storage` | Save your settings and presets locally |
| `downloads` | Write the export file you asked for |
| `scripting`, `activeTab` | Attach the exporter to the AI tab on demand |
| `contextMenus` | "Export selected AI messages" right-click entry |
| `sidePanel` (Chromium) | The export panel |
| host permissions | **Only** the specific AI sites listed above |

**Never requested:** `<all_urls>`, browsing history, `webRequest`, clipboard read, debugger, broad `tabs`. See [PRIVACY.md](./PRIVACY.md).

---

## What's done ✅

Mapped to the product specification:

- [x] Manifest V3, TypeScript, Vite, local Preact UI, strict CSP, no remote code.
- [x] Canonical versioned conversation schema (v1.0) + block model.
- [x] Provider adapter contract + base with completeness auto-scroll and local image capture.
- [x] Adapters: **ChatGPT, Claude, Gemini** (supported) + Perplexity, Copilot, Grok, DeepSeek (best-effort) + generic fallback.
- [x] All nine exporters, **fully local**: PDF, DOCX, Markdown, HTML, TXT, JSON, CSV, PNG, ZIP.
- [x] Selection modes (all / assistant / user / pick), preview, warnings, export receipt with SHA-256.
- [x] Themes, page/format options, TOC, page breaks, filename templates.
- [x] Local redaction (emails / phones / secrets / custom regex) and CSV formula-injection protection.
- [x] Typed product config + **manifest generator** for `{universal, chatgpt, claude, gemini} × {chrome, firefox}`.
- [x] Per-product adapter tree-shaking (dedicated build excludes other providers' code).
- [x] In-page Export button, toolbar action, keyboard shortcut, context-menu entry.
- [x] Cross-browser: Chromium side panel + Firefox sidebar/event-page manifests.
- [x] Automated tests (extraction → export, manifest, redaction, filenames, CSV safety, DOCX) — `npm test`.
- [x] Icons, options/help page, README, LICENSE, PRIVACY, SECURITY, CONTRIBUTING.

## What's left / roadmap 🚧

**Finish for a polished V1.0**
- Browser QA on live sites (adapters can break when providers change their DOM); harden the four "degraded" adapters and Claude Artifacts (side-panel) capture.
- PDF and PNG runtime QA in real browsers (their libraries need canvas/DOM the test env lacks; text formats + DOCX are covered by automated tests).
- Optional **per-provider host permissions** for the universal build (currently static content-script matches on the named hosts) using dynamic `scripting.registerContentScripts`.
- Store assets: screenshots, hero image, privacy diagram, listing copy.
- Trademark / domain / Chrome Web Store exact-name checks before publishing.

**V1.1**
- NotebookLM, Google AI Studio, Mistral Le Chat adapters.
- Batch selection from visible provider history; project/workspace ZIP.
- Local searchable archive (import/export) and Obsidian folder export.
- "Continue in another AI" context package.

**V1.2**
- Firefox/Edge store releases from the same core; enterprise policy package.
- At most one dedicated store pilot, gated by measured demand.

See [`specifications.md`](./specifications.md) for the full product brief.

---

## Client-side vs. server-side

**Everything in V1 runs client-side. There is no backend.** The list below is what *would* require a server — all of it is optional and out of scope for the free, local V1:

| Capability | Why a server is needed | Plan |
| --- | --- | --- |
| Embedding CORS-blocked images/attachments | Some provider CDNs serve images without CORS, which taints the canvas and blocks local embedding. A fetch-proxy could return the bytes. | **Avoided** — we degrade to url-only and record it in the manifest/warnings. A proxy is optional and privacy-costly, so it stays off by default. |
| Paid plans / licensing | Payment processing and license validation cannot be trusted purely client-side. | Future, optional. Licensing logic stays in one core module using product/feature entitlements. Never gates privacy or basic exports. |
| Cross-device sync of settings/archives | Syncing needs shared storage. | Future, opt-in only. Local-only remains the default. |
| Opt-in, content-free analytics | Aggregating metrics needs a collector endpoint. | Future, opt-in, never includes chat content, titles, URLs or filenames. |
| Team/enterprise policy distribution | Central policy management. | Future enterprise package. |
| Notion / Google Docs direct sync | Third-party OAuth + data transfer. | Explicitly postponed; conflicts with the local-first claim. |

Auto-updates are handled by the web stores, not a custom server.

---

## Contributing

Adapters are the operational risk surface. Fixes for provider DOM changes are especially welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md). Report security issues per [SECURITY.md](./SECURITY.md).

## License

[MIT](./LICENSE) © One Million Lines
