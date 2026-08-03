# SaveAIChat — AI Chat Exporter

## Market analysis and build-ready product specification

**Research date:** 3 August 2026  
**Recommended Chrome Web Store title:** **SaveAIChat – AI Chat Exporter for ChatGPT, Claude & Gemini**  
**Short promise:** Export complete AI conversations to clean local files—privately, accurately, and without an account.

---

## 1. Executive recommendation

Build **SaveAIChat**, a Manifest V3 Chrome extension that exports conversations from the leading public AI chat websites to PDF, DOCX, Markdown, HTML, TXT, JSON, CSV, PNG, or a self-contained ZIP. The extension should run locally, request access only to explicitly supported AI domains, require no account for its core features, and never send conversation content to a remote server.

The codebase must support several distributable builds without duplicating product logic:

- **Canonical universal build:** SaveAIChat with multiple provider adapters, launched first and treated as the main product.
- **Optional provider-specific builds:** ChatGPT Exporter by SaveAIChat, Claude Exporter by SaveAIChat, and similar editions, created only when demand and provider-specific depth justify separate listings.
- **One shared core:** schemas, rendering, export engines, selection UI, privacy controls, settings, licensing, and tests.
- **Isolated adapters:** provider extraction code packaged into a build only when that build enables the provider.

This distribution capability is an architectural requirement. Publishing every possible build is not a launch requirement.

The market is validated but crowded. The two supplied products already have roughly 90,000–100,000 Chrome users and ratings near 4.8–4.9. A new entrant should not compete merely on “more formats.” The best opening is:

1. **All local, including PDF and DOCX.** Competitors commonly process PDF remotely.
2. **Reliable complete capture.** Long and virtualized chats, images, citations, artifacts, attachments, and provider-specific rich outputs must not silently disappear.
3. **One consistent workflow across providers.** Start with seven high-value public platforms.
4. **Verifiable exports.** Show a pre-export completeness report and post-export receipt.
5. **No surprise paywall.** Make individual local exports free. Monetize batch/history tools later, if desired.

This is a stronger position than trying to match SaveAI feature-for-feature at launch.

---

## 2. Analysis of the two supplied extensions

### 2.1 AI Exporter by SaveAI

**Extension:** [Chrome Web Store](https://chromewebstore.google.com/detail/ai-exporter-save-chatgpt/kagjkiiecagemklhmhkabbalfpbianbe)  
**Website:** [saveai.net](https://saveai.net/)

At the time of research, the Chrome listing showed approximately **100,000 users, 4.8/5, and 1,500 ratings**. Its website claims a larger cross-browser audience and support for 15+ platforms.

#### Product scope

- Providers include ChatGPT, Gemini, Claude, DeepSeek, Grok, Copilot, GitHub Copilot, Google AI Search/Mode, Google AI Studio, Perplexity, NotebookLM, Kimi, Qwen, YuanBao, and Doubao.
- Formats include PDF, DOCX, Markdown, TXT, JSON, image, and Notion.
- Users can export the full chat or selected messages.
- It captures timestamps, model versions, code, formulas, tables, charts, images, attachments, and deep-research content.
- A sidebar can collect chats from multiple providers and merge them before export.
- It also includes AI-site navigation and adjacent utilities such as Markdown conversion.

#### Strengths

- Broadest visible provider coverage among the reviewed mainstream products.
- Strong marketplace proof: high installation count, Featured status, frequent updates, and a large review base.
- Good format coverage and useful selection controls.
- Handles long conversations and complex visual content better than basic “print this page” extensions.
- The website is well structured for SEO, with separate provider/export landing pages.

#### Weaknesses and opportunities

- The website states that **PDF content is temporarily sent to its server**, while most other formats run locally. This creates a strong privacy opening for a truly local competitor.
- Feature sprawl weakens the single-purpose story: AI navigation, chat aggregation, Markdown tools, and watermark removal sit beside exporting.
- User feedback still requests HTML export and better capture of input/output images and charts. Review evidence is summarized on [Chrome-Stats](https://chrome-stats.com/d/kagjkiiecagemklhmhkabbalfpbianbe/reviews).
- Its breadth increases maintenance exposure whenever provider DOMs change.
- The public promise of “perfect” preservation is hard to verify before download; there is room for a transparent completeness check.

### 2.2 AI Chat Exporter for Claude

**Extension:** [Chrome Web Store](https://chromewebstore.google.com/detail/ai-chat-exporter-save-cla/elhmfakncmnghlnabnolalcjkdpfjnin)  
**Website:** [ai-chat-exporter.net](https://www.ai-chat-exporter.net/)

At the time of research, the Chrome listing showed approximately **90,000 users, 4.9/5, and 808 ratings**. This is a focused Claude product from the same publisher ecosystem that also operates separate ChatGPT and Gemini exporters.

#### Product scope

- Claude-only in this extension.
- PDF, Markdown, TXT, CSV, JSON, and image exports.
- Full or selected-message export, including shared Claude conversations.
- Strong PDF controls: title and filename, paper size, orientation, margins, font size, theme, table of contents, timestamps, page numbers, footer, user identity, and page breaks.
- Claude-specific content: Artifacts, visible reasoning sections, tool use, charts, formulas, code, and MCP output.
- Free unlimited non-PDF exports and three free PDFs per day.
- Paid annual plans are listed at about **$1.98/month for 30 PDFs/day** and **$2.98/month for 100 PDFs/day** on its [pricing page](https://www.ai-chat-exporter.net/pricing).

#### Strengths

- Excellent provider depth instead of shallow universal extraction.
- Detailed customization without making the basic workflow complicated.
- Captures Claude-specific structures that generic exporters often flatten.
- Strong perceived speed and ease of use.
- Multilingual output works well, including CJK content.

#### Weaknesses and opportunities

- Single-provider scope forces users of several AI products to install multiple related extensions.
- PDF generation is performed remotely according to its [website FAQ](https://www.ai-chat-exporter.net/welcome).
- User reviews report occasional Markdown failures and cases where the extension stops working after UI changes; see [Chrome-Stats](https://chrome-stats.com/d/elhmfakncmnghlnabnolalcjkdpfjnin/reviews).
- Batch history export is awkward: one public testimonial describes opening every conversation in a separate tab and exporting them one by one.
- Its privacy policy is broad and account-oriented compared with the extension’s simple “your chats stay private” positioning.

### 2.3 What the two benchmarks teach us

| Dimension | SaveAI | Claude Exporter | Design decision for SaveAIChat |
| --- | --- | --- | --- |
| Provider coverage | Very broad | Claude only | Broad adapters with provider-depth acceptance tests |
| Local processing | Most formats local; PDF remote | Most formats local; PDF remote | Every file format local |
| Selection | Full and selected messages | Detailed message selection | Full, selected, assistant-only, prompt/response ranges |
| Rich content | Broad, good | Excellent Claude depth | Canonical block model plus provider plug-ins |
| Long chats | Explicitly emphasized | No fixed limit | Completeness scan with no silent truncation |
| Batch/history | Cross-platform collection | Mostly one chat at a time | Defer batch history to V1.1; build architecture for it |
| Pricing | Free quota for expensive outputs | Three PDFs/day, paid higher limits | Individual exports free; charge only for batch/automation |
| Trust | Mature but some remote processing | Simple UX but remote PDF | Local-only proof, narrow permissions, readable privacy page |

---

## 3. Wider competitive review

### Important alternatives

| Product | Visible market signal | Main strength | Main gap/opportunity |
| --- | --- | --- | --- |
| [ChatGPT Exporter](https://chromewebstore.google.com/detail/chatgpt-exporter-chatgpt/ilmdofdhpnhffldihboadndccenlnfll) | 100K users; 4.9; 2.1K ratings | Deep ChatGPT support, 34 languages, citations, deep research, group chats | ChatGPT-specific; PDF quota; handles personally identifiable information |
| [ChatGPT to PDF by PDFCrowd](https://chromewebstore.google.com/detail/chatgpt-to-pdf-by-pdfcrow/ccjfggejcoobknjolglgmfhoeneafhhm) | 100K users; 4.7; 379 ratings | Extremely simple and lightweight | PDF only; uses an API; permanent banner |
| [AI Chat Archive](https://aichatarchive.app/) | Smaller but technically differentiated | Local PDF, project/workspace ZIP, real attachments/artifacts | Initially Claude/ChatGPT; narrower provider coverage |
| [YourAIScroll](https://www.youraiscroll.com/) | About 10K users in public extension tracking | Multi-chat/full-history ZIP export | Lower public rating; batch scraping is fragile and permission-sensitive |
| [XWX AI Chat Exporter](https://www.xwxexporter.com/en) | Website markets multi-provider Pro product | Many formats, polished PDF, Notion | PDF/Word/Notion involve server processing; paid limits |
| [ConvoVault](https://chromewebstore.google.com/detail/convovault-ai-chat-export/pecbbhcckkhbnaniilihipdighhdafmn) | New/small | Fully local, tiny package, continue in another AI | Only Markdown/TXT/JSON; weak rich-content depth |
| [ExportyAI](https://chromewebstore.google.com/detail/exportyai-save-chatgpt-ge/fnaaogckodnfhifbdcdjfocdkpccddbb) | New/small | 15 providers, live preview, themes, Notion | Very broad V1 surface; harder trust and maintenance story |
| [Open-source AI Chat Exporter](https://github.com/revivalstack/ai-chat-exporter) | Public implementation/reference | ChatGPT, Claude, Copilot, Gemini, Grok; Markdown/JSON; metadata | Userscript installation and limited consumer UX |

### Recurring user jobs

1. Save a valuable conversation before it disappears or becomes hard to find.
2. Turn research into a readable PDF or editable document.
3. Move context to a fresh chat or another provider.
4. Preserve code, formulas, tables, citations, images, and artifacts accurately.
5. Export only the useful responses, not the entire thread.
6. Create an offline, searchable archive.
7. Back up a complete project or account before switching providers/accounts.

### Recurring complaints and unmet needs

- Export fails after the AI provider changes its DOM.
- A “complete” export silently omits older virtualized messages.
- Images, generated charts, artifacts, citations, or attachments are missing.
- Markdown loses line breaks, code fences, tables, or math.
- PDF generation uploads confidential conversations to a vendor server.
- Long PDFs freeze, crop content, or split code/tables badly across pages.
- Full-history export is either absent or unreliable.
- Users need several extensions for several AI sites.
- Free listings hide limits until the user tries to export.
- Exports do not clearly identify source, model, time, and original URL.

---

## 4. Naming and search positioning

### Recommended name

**Brand:** SaveAIChat  
**Chrome Web Store title:** **SaveAIChat – AI Chat Exporter for ChatGPT, Claude & Gemini**

Why it works:

- “AI Chat Exporter” is the repeated generic query phrase in top marketplace listings and search results.
- “ChatGPT Exporter” and “ChatGPT to PDF” are the strongest provider/action variants visible across established listings.
- SaveAIChat directly connects the user’s mental model—conversation—to the result they want: a portable file.
- The name is descriptive without duplicating the generic “AI Chat Exporter” category name.
- The research found no competing AI-export product using the exact SaveAIChat brand as of 3 August 2026. The `SaveAIChat.com` domain is listed for sale, so its purchase price and alternative domains must be checked before commitment.
- The descriptive suffix explains the product immediately and captures provider terms without pretending the brand itself has existing search demand.

Use **SaveAIChat** visually, but never publish a store title containing only the brand. The functional phrase should always accompany it.

### Product-line naming

1. **Universal:** SaveAIChat – AI Chat Exporter for ChatGPT, Claude & Gemini
2. **ChatGPT edition:** ChatGPT Exporter by SaveAIChat
3. **Claude edition:** Claude Exporter by SaveAIChat
4. **Gemini edition:** Gemini Exporter by SaveAIChat

Avoid names already crowded or actively used, including ChatPack, ChatVault, ChatKeep, SaveChat, AI Exporter, AI Chat Saver, ChatExport, and SaveMyChat. Before launch, complete formal trademark, Chrome Web Store, social-handle, and domain checks; web-search clearance is not legal clearance.

### Search phrase hierarchy

| Priority | Phrase | Placement |
| --- | --- | --- |
| 1 | AI chat exporter | Store title, short description, first paragraph |
| 1 | ChatGPT exporter | First paragraph, screenshot, landing page |
| 1 | ChatGPT to PDF | First paragraph, screenshot, dedicated landing page |
| 1 | export ChatGPT conversation | Long description and how-to page |
| 2 | Claude exporter / Claude to PDF | Description and dedicated landing page |
| 2 | Gemini exporter / Gemini to PDF | Description and dedicated landing page |
| 2 | export AI chats to Markdown | Feature list and content page |
| 3 | DeepSeek / Grok / Perplexity / Copilot exporter | Provider pages and supported-platform section |

This is a qualitative search-language analysis based on live store listings, competitors, and search-result repetition—not paid keyword-volume data. Before final branding, run trademark, domain, and Chrome Web Store exact-name checks.

### Suggested short description

> Export ChatGPT, Claude, Gemini and other AI chats to local PDF, Word, Markdown, HTML or JSON files—private, complete and beautifully formatted.

---

## 5. Product definition

### Problem statement

AI conversations contain research, plans, code, drafts, and decisions, but remain trapped in provider-specific interfaces. Native exports are often account-wide, delayed, difficult to select, or unsuitable for sharing. Manual copying destroys formatting and misses rich content.

### Product promise

> Open any supported AI conversation, choose what to keep, verify that it is complete, and save a faithful local file in under 15 seconds.

### Target users

- Knowledge workers using multiple AI providers.
- Developers preserving code and debugging sessions.
- Researchers and students preserving citations, formulas, and deep research.
- Consultants and marketers turning chats into client-ready documents.
- Privacy-sensitive professionals who cannot upload conversations to a converter.
- Power users moving context between AI tools.

### Non-goals for V1

- Operating a new AI-chat interface or multi-model sidebar.
- Automatically recording every chat without explicit opt-in.
- Cloud storage or team collaboration.
- Summarizing, rewriting, tagging, or analyzing chat content with an external AI.
- Circumventing provider access controls or exporting conversations the user cannot view.
- Reading hidden chain-of-thought. Only content visibly rendered to the user may be exported.

### Distribution strategy

The product is **universal-first, multi-build-ready**.

#### Canonical universal extension

The first public listing is SaveAIChat. It concentrates installs, reviews, support, brand recognition, and release communication in one place. It provides a consistent export workflow across supported providers and obtains each provider’s permission only when the user enables it.

#### Optional provider-specific extensions

The repository may produce provider-specific applications, but they must not be automatically published. A dedicated build is justified only when at least one of these conditions is true:

- Provider-specific search demand materially exceeds universal-product demand.
- The provider edition contains substantial capabilities not present in the universal baseline.
- Users demonstrably reject the universal build’s multi-host permissions.
- A provider-specific partnership or distribution channel requires a dedicated package.

Each published provider edition must:

- Run only on its named provider host and request permission only for that host.
- Have provider-specific onboarding, compatibility documentation, screenshots, tests, and support content.
- Include meaningful depth rather than being a metadata-swapped copy.
- Use the same privacy and local-rendering guarantees as the universal product.
- Be reviewed against Chrome Web Store repetitive-content rules before submission.

Chrome’s [spam policy FAQ](https://developer.chrome.com/docs/webstore/program-policies/spam-faq) disallows multiple extensions with the same experience but recognizes a specific-host exception when a build operates only on and requests access only to that host. The exception should be treated as a compliance boundary, not a growth loophole.

#### Proposed product boundaries

| Build | Baseline scope | Potential differentiating depth |
| --- | --- | --- |
| SaveAIChat universal | High-fidelity current-chat export across all enabled providers | Consistent formats, preview, selection, completeness scan and receipts |
| ChatGPT Exporter by SaveAIChat | ChatGPT only | Projects, custom GPTs, group chats, Canvas, Deep Research and ChatGPT history backup |
| Claude Exporter by SaveAIChat | Claude only | Projects, Artifacts, MCP/tool output, Cowork tasks and complete project bundles |
| Gemini Exporter by SaveAIChat | Gemini only | Gems, Canvas, Deep Research, shared chats and Google AI Studio workflows |

Separate listings do not share Chrome Web Store installs, ratings, reviews, or ranking history. Users also cannot be silently migrated from one extension ID to another. Therefore, the universal listing remains the long-term canonical product even if dedicated editions are later introduced.

---

## 6. Provider coverage

### Universal V1 launch providers

| Priority | Provider/site | Required content depth |
| --- | --- | --- |
| P0 | ChatGPT (`chatgpt.com`) | Standard/group/shared chats, Canvas references, deep research, web citations, code, math, tables, images, attachments, visible reasoning summaries |
| P0 | Claude (`claude.ai`) | Standard/shared chats, Projects context where visible, Artifacts, tool/MCP output, citations, files, visible reasoning summaries |
| P0 | Gemini (`gemini.google.com`) | Standard/shared chats, sources, generated images, tables, code, math, Canvas-like outputs where rendered |
| P0 | Perplexity (`perplexity.ai`) | Threads, citations/sources, follow-ups, images, Pages where technically accessible |
| P0 | Microsoft Copilot (`copilot.microsoft.com`) | Chats, sources, images, code and supported shared pages |
| P0 | Grok (`grok.com`) | Chats, sources, images, code, tables and visible reasoning summaries |
| P0 | DeepSeek (`chat.deepseek.com`) | Chats, search citations, code, math, files and visible reasoning summaries |

### V1.1 candidates

- NotebookLM
- Google AI Studio
- GitHub Copilot on the web
- Mistral Le Chat
- Meta AI
- Qwen Chat
- Kimi

Do not promise “any AI site.” Each provider requires a tested adapter and a published compatibility status.

### Build inclusion rules

- Universal builds include only adapters marked release-ready in the product configuration.
- Dedicated builds include exactly one provider adapter and one exact-host permission set.
- Renderer, schema, preview, selection, privacy, licensing and export code must never be forked by provider.
- Provider-exclusive functionality lives in adapter capability modules or provider feature packages, not in copied application code.
- Removing a provider from one build must not change canonical output produced by another build.

---

## 7. Core user experience

### Entry points

1. A small native-looking **Export** button beside the conversation actions.
2. The Chrome toolbar icon.
3. Keyboard shortcut: `Alt/Option + Shift + E`, configurable.
4. Right-click on a selected message: **Export selected AI messages**.

### Primary flow

1. User opens a supported conversation.
2. SaveAIChat scans the rendered conversation and reports provider, title, message count, detected rich blocks, and possible missing/unloaded content.
3. User chooses **Entire chat**, **Selected messages**, **Assistant answers only**, or a prompt-to-response range.
4. User chooses format and a saved preset.
5. A preview shows the normalized output, missing-content warnings, and estimated file size.
6. User clicks **Export locally**.
7. The extension downloads the file and displays an export receipt: included messages/assets, skipped items, file name, size, and checksum.

### Selection mode

- Checkbox per message or prompt/response turn.
- Select all / none / invert.
- Shift-click range selection.
- User messages only / assistant messages only.
- Include all assistant answers following selected prompts.
- Hide individual blocks such as a bad generated image or an irrelevant tool result.
- Restore selection after preview closes.

### Completeness scan

Before export, SaveAIChat must:

- Detect whether earlier messages are unloaded because of virtual scrolling.
- Offer **Load complete conversation** and show progress.
- Scroll incrementally while preserving the user’s final scroll position.
- Wait for provider loading indicators and DOM mutations.
- Compare detected turn numbering/IDs where available.
- Warn rather than claim success if completeness cannot be proven.
- Never silently export a partial conversation as complete.

---

## 8. Export formats and rules

### V1 formats

| Format | Purpose | Requirements |
| --- | --- | --- |
| PDF | Reading, sharing, printing | Searchable vector text; links; page numbers; TOC; code/table page-break rules; local generation |
| DOCX | Editing and handoff | Real headings, lists, tables, links, code styles, images, footnotes/endnotes for citations |
| Markdown | PKM, development, portability | GFM-compatible; fenced code; YAML front matter optional; assets folder or embedded data option |
| HTML | Highest-fidelity offline copy | One self-contained file by default; sanitized; accessible; print stylesheet |
| TXT | Universal plain copy | Clear speaker labels, readable links, optional metadata header |
| JSON | Backup and developer workflows | Versioned canonical schema; no presentation-only HTML required |
| CSV | Message-level analysis | One row per message; JSON-encoded complex blocks; UTF-8 BOM option |
| PNG | Quick visual sharing | Tiled renderer for long chats; configurable width; warning for extremely long output |
| ZIP | Complete archive | Main document, JSON source, assets, attachments, manifest and checksum file |

### Output options

- File name template, for example: `{provider}-{title}-{date}`.
- Document title independent of conversation title.
- Light, dark, minimal, and business themes.
- A4, Letter, Legal; portrait or landscape.
- Normal, narrow, or wide margins.
- Font family and scale.
- Include/exclude title page, source URL, export date, original timestamps, model labels, message roles, images, attachments, citations, visible reasoning summaries, and tool outputs.
- Table of contents for headings or messages.
- Page break per turn.
- Citation style: inline links, numbered endnotes, or both.
- Asset handling: embed, download alongside, or URL-only.
- Redaction rules for email addresses, phone numbers, secrets/API keys, and custom patterns—all applied locally.

### Fidelity rules

- Preserve semantic structure rather than copying provider CSS.
- Render code as selectable text, with language label and optional line numbers.
- Keep tables as tables; use horizontal overflow in HTML and adaptive sizing in PDF/DOCX.
- Preserve inline and block math using original TeX when available, with a rendered fallback.
- Resolve citation labels to original source URLs.
- Include image alt text and original dimensions.
- Record missing/inaccessible assets in the manifest.
- Export only reasoning summaries or expandable reasoning text visibly available in the interface; do not attempt to retrieve hidden chain-of-thought.

---

## 9. Canonical data model

All provider adapters must normalize into one versioned model before rendering:

```ts
interface ConversationExport {
  schemaVersion: "1.0";
  exportId: string;
  source: {
    provider: ProviderId;
    conversationId?: string;
    url: string;
    title: string;
    createdAt?: string;
    updatedAt?: string;
    exportedAt: string;
    accountLabel?: string; // opt-in only
  };
  models: string[];
  participants: Participant[];
  messages: ChatMessage[];
  assets: Asset[];
  warnings: ExportWarning[];
}

interface ChatMessage {
  id: string;
  parentId?: string;
  role: "user" | "assistant" | "system" | "tool" | "other";
  authorLabel?: string;
  model?: string;
  createdAt?: string;
  updatedAt?: string;
  blocks: ContentBlock[];
  selected: boolean;
}

type ContentBlock =
  | ParagraphBlock | HeadingBlock | ListBlock | QuoteBlock
  | CodeBlock | TableBlock | MathBlock | ImageBlock
  | FileBlock | ArtifactBlock | CitationBlock
  | ToolCallBlock | ToolResultBlock | VisibleReasoningBlock
  | DividerBlock | UnknownBlock;
```

The JSON schema is a public compatibility contract. Provider-specific metadata belongs in namespaced extension fields, not in renderer logic.

---

## 10. Technical architecture

### Platform

- Chrome Extension Manifest V3.
- TypeScript.
- Package-based monorepo managed with pnpm workspaces or an equivalent deterministic workspace tool.
- Lightweight UI framework such as Preact or React, bundled locally.
- No remotely hosted JavaScript or runtime code downloads.
- Shared renderer package used by preview and every file exporter.
- Generated manifests and store packages from validated product configurations; do not maintain manifests by copy/paste.

Chrome’s architecture separates [content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts), extension pages, and the service worker. A [side panel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) is appropriate for a persistent preview and configuration UI.

### Monorepo structure

```text
apps/
  universal/                 # canonical SaveAIChat application
  chatgpt/                   # optional dedicated application shell
  claude/
  gemini/

packages/
  core-schema/               # canonical conversation and block schemas
  core-extraction/           # adapter contracts and extraction orchestration
  core-ui/                   # selection, preview, settings and receipts
  core-security/             # sanitization, redaction and safe filenames
  core-storage/              # preferences, presets and optional local archive
  export-pdf/
  export-docx/
  export-markdown/
  export-html/
  export-data/               # TXT, JSON and CSV
  export-image/
  export-zip/
  adapters-chatgpt/
  adapters-claude/
  adapters-gemini/
  adapters-perplexity/
  adapters-copilot/
  adapters-grok/
  adapters-deepseek/
  feature-chatgpt/           # optional provider-exclusive workflows
  feature-claude/
  feature-gemini/
  product-config/            # typed product definitions and manifest builder
  test-fixtures/
  test-contracts/
```

Application folders contain branding, configuration, entry points and store assets—not duplicated feature implementations.

### Typed product configuration

```ts
interface ProductConfig {
  productId: "universal" | "chatgpt" | "claude" | "gemini";
  productName: string;
  shortName: string;
  adapters: ProviderId[];
  optionalProviderPermissions: boolean;
  features: FeatureFlag[];
  theme: BrandTheme;
  storeListing: StoreListingConfig;
}

export const universalProduct: ProductConfig = {
  productId: "universal",
  productName: "SaveAIChat – AI Chat Exporter",
  shortName: "SaveAIChat",
  adapters: ["chatgpt", "claude", "gemini", "perplexity", "copilot", "grok", "deepseek"],
  optionalProviderPermissions: true,
  features: ["current-chat", "select-messages", "all-local-exports"],
  theme: SaveAIChatTheme,
  storeListing: universalStoreListing
};

export const claudeProduct: ProductConfig = {
  productId: "claude",
  productName: "Claude Exporter by SaveAIChat",
  shortName: "Claude Exporter",
  adapters: ["claude"],
  optionalProviderPermissions: false,
  features: ["current-chat", "select-messages", "all-local-exports", "claude-project-bundle"],
  theme: SaveAIChatTheme,
  storeListing: claudeStoreListing
};
```

The build must fail when a configuration references an adapter, feature, host permission, localized string set, or store asset that is missing.

### Manifest generation

The manifest builder generates a complete Manifest V3 file for each product:

- Universal build: core permissions plus provider hosts declared as optional host permissions where technically feasible.
- Dedicated build: exact host permission for the single named provider; no other provider hosts or adapters.
- Content scripts generated only for included adapters.
- Product-specific name, short name, description, icons, action title, side-panel entry and keyboard commands.
- Deterministic version number shared across the release train, with product-specific package identifiers kept outside source code.
- A generated permission report included in CI so unexpected permission expansion blocks release.

### Dependency boundaries

- Adapters may depend on core extraction and schema packages.
- Exporters may depend on the canonical schema but never on a provider adapter.
- Application shells may compose packages but contain no extraction or rendering logic.
- Provider feature packages may extend their adapter capabilities but cannot alter core output semantics.
- Core packages must not import any application or provider-specific package.
- CI enforces these rules with dependency-boundary linting.

### Components

1. **Provider content script**
   - Detects supported pages.
   - Adds a small export trigger.
   - Reads only the current conversation DOM.
   - Performs controlled scrolling/loading.
   - Sends normalized extraction data to the extension UI.

2. **Provider adapter registry**
   - One isolated adapter per provider.
   - Versioned DOM selectors with fallback strategies.
   - Capability flags for messages, citations, images, files, artifacts, timestamps, and history.
   - Health checks that can disable a broken adapter with a useful explanation.
   - Build-time tree shaking excludes adapters not named in the active product configuration.

3. **Side-panel application**
   - Selection, preview, warnings, presets, and export controls.
   - Does not require the user to keep reopening a popup.

4. **Service worker**
   - Coordinates commands, downloads, settings, permissions, and tab messaging.
   - Holds no conversation content after the job completes.

5. **Local render workers**
   - Dedicated Web Workers for Markdown/HTML/JSON/CSV and computational preparation.
   - Extension document/offscreen context only where DOM or canvas rendering is required.
   - Chunked processing to prevent the UI from freezing on large chats.

6. **Export engines**
   - PDF renderer from canonical blocks to vector text.
   - DOCX renderer from the same blocks.
   - HTML/Markdown/TXT/JSON/CSV serializers.
   - ZIP packager and SHA-256 manifest generator.

7. **Product composition layer**
   - Loads the selected typed product configuration.
   - Registers only allowed adapters and provider-exclusive capabilities.
   - Supplies branding and store-safe user-facing names.
   - Exposes one common API to the service worker and side panel.

8. **Manifest and package builder**
   - Validates product configuration.
   - Generates manifests and distribution archives.
   - Produces a software bill of materials and permission diff.
   - Never modifies source packages for a particular distribution.

### Adapter contract

```ts
interface ProviderAdapter {
  id: ProviderId;
  matches(url: URL, document: Document): boolean;
  capabilities(): ProviderCapabilities;
  detectConversation(): Promise<ConversationIdentity>;
  ensureComplete(options: LoadOptions): Promise<CompletenessResult>;
  extract(options: ExtractOptions): Promise<ConversationExport>;
  observe(onStateChange: (state: ProviderState) => void): () => void;
}
```

### Extraction strategy

- Prefer stable semantic attributes and accessibility roles over generated CSS classes.
- Read the visible DOM and provider-exposed structured metadata only when it is already available to the page.
- Do not capture authentication tokens, cookies, or unrelated network traffic.
- Do not depend on undocumented private APIs as the only extraction path.
- Sanitize all copied HTML into the canonical block model before it reaches an extension page.
- Retain a provider-specific raw test fixture for debugging, but never persist a user’s raw DOM by default.

### Permissions

Request only:

- `storage` for preferences and presets.
- `downloads` for explicit user-created files.
- `sidePanel` for preview/configuration.
- `activeTab`/`scripting` only if needed for user-triggered activation.
- **Universal build:** exact optional host permissions for supported AI domains, requested per provider at first use where Chrome permits the required content-script model.
- **Dedicated build:** the one exact provider host permission required for the advertised experience.

Avoid `<all_urls>`, browsing-history access, `webRequest`, clipboard read, debugger access, and broad tab permissions. Chrome requires permissions and data use to support a clear single purpose; see the [Chrome Web Store program policies](https://developer.chrome.com/docs/webstore/program-policies/policies) and [privacy requirements](https://developer.chrome.com/docs/webstore/program-policies/privacy).

### Release artifacts

Each build produces:

- A signed-ready extension ZIP.
- Generated `manifest.json`.
- Included-adapter and capability report.
- Requested-permission report.
- Software bill of materials.
- Automated test report.
- Store metadata bundle with title, short description, full description and screenshot checklist.

Build outputs must be byte-reproducible from the same commit, lockfile, product configuration and environment.

---

## 11. Privacy and security requirements

### Mandatory product behavior

- Conversation extraction and every file renderer run on-device.
- No chat text, prompt, response, image, attachment, URL, or title is sent to product servers.
- No account required for V1.
- No analytics by default. If later added, make it opt-in and content-free.
- Clear data-flow diagram and permission explanations on the website and onboarding screen.
- Auto-delete in-memory job data after successful export, cancellation, tab close, or timeout.
- Store only settings/presets unless the user explicitly enables a local archive.
- Never use exported conversation content for model training, advertising, or profiling.

### Security controls

- Strict extension CSP; no `eval`, remote scripts, or remote templates.
- Sanitize provider content and strip scripts, event handlers, forms, iframes, and unsafe URLs.
- Restrict asset retrieval to URLs already present in the selected conversation and supported schemes.
- Enforce file-size and decompression limits for attachments.
- Prevent spreadsheet-formula injection in CSV by escaping cells beginning with `=`, `+`, `-`, or `@`.
- Escape Markdown/HTML filenames and prevent path traversal inside ZIPs.
- Use Web Crypto SHA-256 for optional export receipts.
- Dependency lockfile, automated vulnerability checks, and reproducible production builds.
- Publish an accurate privacy policy and Chrome Limited Use disclosure.

---

## 12. Reliability design

The adapters are the product’s operational risk. Treat compatibility as a first-class subsystem.

### Required safeguards

- Multiple selector strategies per message type.
- Structural sanity checks: user/assistant alternation where appropriate, non-empty IDs, reasonable message counts.
- Unknown-block preservation as sanitized HTML or plain text instead of dropping content.
- Local diagnostic report containing provider, extension version, adapter version, selector outcomes, and counts—but no chat content.
- User-facing compatibility status: **Supported**, **Degraded**, or **Temporarily unavailable**.
- Roll back faulty releases and stage updates where available.
- Adapter code must be independently testable and replaceable.

### Error messages

Bad: “Export failed.”  
Good: “SaveAIChat found 47 messages, but Claude still shows older content loading. No file was created. Retry complete loading or export the 47 detected messages as a partial file.”

---

## 13. Acceptance criteria

### Functional

- Complete current-chat export works on every P0 provider.
- Selected-message export preserves original order.
- Every format opens successfully in its common target application.
- Source URLs and citations remain clickable.
- Unicode, emoji, RTL, CJK, and mixed-language content render correctly.
- User can export without creating an account or enabling unrelated permissions.

### Fidelity

- Text, headings, lists, quotes, links, code, tables, math, and images match golden fixtures.
- No silent omission: every unsupported block generates a visible warning and a manifest entry.
- PDF text is selectable/searchable, not a full-page screenshot.
- DOCX content is editable and uses semantic styles.
- Markdown round-trips through a reference renderer without structural loss.

### Performance

- 100-message text chat: preview in under 2 seconds on a typical laptop.
- 1,000-message text chat: export without a tab crash or UI freeze longer than 500 ms.
- Progress shown for tasks over 1 second.
- Cancellation works during loading, asset retrieval, rendering, and packaging.
- Memory is released after completion.

### Privacy

- Network test confirms zero outbound conversation content for every format.
- Extension works offline after the source chat has loaded, except inaccessible remote assets.
- No analytics requests before explicit consent.
- Permission list matches the documented explanation.

### Product composition

- One command can build the universal product and every configured dedicated product from the same commit.
- Universal and dedicated builds produce identical canonical data and identical rendered output for the same provider fixture and settings.
- A dedicated build contains no code, host permissions, content scripts, strings, icons, or settings for another provider.
- Universal provider access can be granted independently; rejecting Claude access does not prevent ChatGPT export.
- Application shells contain no provider extraction or format-rendering implementation.
- Adding a provider requires a new adapter, fixtures, capability declaration and product-configuration entry—not edits to existing exporters.
- Removing a provider from a configuration produces a permission diff and removes its code from the distributable bundle.

---

## 14. Test plan

### Automated tests

- Unit tests for every canonical block and serializer.
- Provider adapter tests against versioned sanitized DOM fixtures.
- Golden Markdown, JSON, CSV, HTML, DOCX, and PDF outputs.
- Visual regression screenshots for PDF/HTML themes.
- Property/fuzz tests for hostile HTML, huge tables, broken nesting, unusual Unicode, and malformed URLs.
- ZIP path, filename, CSV injection, and XSS security tests.
- Adapter contract tests run once against each adapter package and again through every build that includes it.
- Cross-build golden tests prove that universal and dedicated builds generate the same files for the same conversation.
- Product-configuration schema tests reject unknown adapters, unsupported features, missing assets and invalid permission combinations.
- Generated-manifest snapshot tests and automated permission diffs.
- Dependency-boundary tests prevent application shells and exporters from importing provider internals incorrectly.
- Bundle-inspection tests prove that a dedicated build contains no excluded adapter code or provider host.

### Live compatibility suite

For each P0 provider, test:

- Free and paid account where UI differs.
- Short and very long chats.
- Shared/public conversation.
- Code, table, math, image, source citations, uploaded file, tool output, and provider-specific artifact.
- Light/dark provider UI.
- Chrome stable on macOS and Windows; Edge/Brave smoke tests.

### Release gate

No universal release when a P0 adapter fails current-chat text extraction. Rich-content regressions may ship only with a provider marked **Degraded** and a specific warning. No dedicated release may ship with degraded core text extraction for its named provider. Any unexpected permission expansion, missing store asset, cross-build output mismatch, or excluded-provider code in a dedicated bundle blocks release.

---

## 15. Scope and roadmap

### MVP / V1.0

- One public universal SaveAIChat extension; no dedicated public listings at launch.
- Monorepo, typed product configuration, manifest generator and packaging pipeline capable of producing provider-specific builds.
- Seven P0 providers.
- Current conversation only.
- Full, selected, range, and assistant-only export.
- PDF, DOCX, Markdown, HTML, TXT, JSON, CSV, PNG, ZIP.
- Rich-content normalization.
- Local-only rendering.
- Preview, completeness scan, presets, warnings, and receipt.
- English UI; exported content supports every Unicode language.

### V1.1

- NotebookLM, AI Studio, and Mistral Le Chat adapters.
- Batch selection from visible provider history.
- Project/workspace ZIP where technically and contractually appropriate.
- Local archive import/export and full-text search.
- Obsidian folder export.
- “Continue in another AI” context package copied to clipboard or downloaded—not automatic submission.
- Provider-by-provider acquisition, permission-rejection, usage and support analysis to determine whether any dedicated edition is justified.

### V1.2

- Firefox and Edge store releases from the same adapter/rendering core.
- Scheduled local backups only after explicit user opt-in and clear per-provider permission UX.
- Enterprise policy package: disable external links, require redaction, enforce local-only mode.
- At most one dedicated Chrome Web Store pilot, selected by measured demand and released only with meaningful provider-exclusive features.

### Dedicated-edition decision gate

A dedicated edition enters development only if all conditions are met:

1. Provider-specific search and usage data show a material acquisition opportunity.
2. The edition has at least one substantial provider-exclusive workflow beyond current-chat export.
3. Its exact-host permission scope and user experience satisfy the Chrome specific-host exception.
4. Support and release capacity exists for an independent store listing.
5. The universal product remains fully supported and is not intentionally degraded to force migration.

Do not publish several dedicated editions simultaneously. Pilot one, compare install conversion, permission acceptance, activation, retention, review velocity and maintenance cost against the universal extension, then decide whether the strategy deserves expansion.

### Explicitly postpone

- Notion/Google Docs direct sync. These add OAuth, remote data transfer, policy burden, and distract from the strongest local-first claim.
- AI summarization/tagging. It conflicts with the no-server/no-chat-processing position unless a local model is used.
- Automatic always-on capture. It creates a different product category and substantially increases trust risk.
- A full family of provider-specific store listings. The repository supports them, but distribution follows evidence and policy review.

---

## 16. Pricing recommendation

### Best launch model

Make V1 fully free:

- Unlimited current-chat exports.
- Every local format, including PDF and DOCX.
- All launch providers.
- No watermark.
- No account.

This directly attacks competitors’ PDF quotas and gives users a concrete reason to switch. Local PDF generation has no per-export server cost.

The free entitlement is a core capability shared by every product build. If paid editions are later launched, licensing logic remains in one core package and uses product/feature entitlements rather than forked payment implementations. A purchase made for a provider-specific power feature must not silently grant access to unrelated hosts or cause conversation content to leave the browser.

Potential paid V1.1 features:

- Batch/full-history exports.
- Project/workspace backups with attachments.
- Local searchable archive and advanced organization.
- Automated backup schedules.
- Team policy controls and support.

Suggested pricing if monetized: **$29–39 lifetime early adopter**, later **$4/month or $29/year** for power features. Do not gate privacy, individual export formats, or basic fidelity.

If the strategic goal is to promote Actor, keep any promotion restrained: an optional “Made by Actor” link in Settings and the export-complete screen. Do not add promotional content to exported files by default.

---

## 17. Analytics and success metrics

Measure only with explicit opt-in and never include conversation content, titles, URLs, or filenames.

- Install-to-first-export conversion.
- Successful export rate by provider, adapter version, and format.
- Partial/incomplete detection rate.
- Median time to preview and export.
- Export format distribution.
- Seven- and 30-day retained exporters.
- Permission rejection rate by provider.
- Crash/failure rate for long chats.
- Review rating and recurring review topics.
- Optional Actor referral click-through, kept separate from core usability metrics.

North-star metric: **weekly successful, complete local exports**.

---

## 18. Store and launch recommendations

### Listing strategy

- Publish **one canonical Chrome listing** at launch: SaveAIChat – AI Chat Exporter for ChatGPT, Claude & Gemini.
- Use provider-specific website pages to capture “ChatGPT exporter,” “Claude exporter,” “Gemini exporter,” and “to PDF” search intent without fragmenting store equity.
- Keep all launch reviews, ratings, installs and support links attached to the universal listing.
- Do not reserve store keywords with empty, thin or pre-release dedicated extensions.
- A later dedicated listing must be approved through the dedicated-edition decision gate and a documented repetitive-content review.

### Chrome Web Store compliance for multiple builds

- The universal and dedicated packages must not be marketed as different products when they provide the same installed experience.
- A dedicated product must use exact single-host permissions and operate only on that host.
- Listing copy must accurately disclose its narrower provider scope and genuinely exclusive capabilities.
- Screenshots and documentation must show the provider-specific experience rather than recolored universal screens alone.
- Related developer accounts must not be used to disguise ownership or evade repetitive-content review.
- Maintain an internal comparison sheet documenting functional, permission and user-experience differences before submission.
- If Chrome rejects a dedicated edition as repetitive, do not resubmit cosmetic variants; keep that functionality in the universal extension.

### Listing assets

1. Hero screenshot: “Export ChatGPT, Claude & Gemini—100% locally.”
2. Provider row with seven supported sites.
3. Before/after showing code, formulas, tables, images, and citations preserved.
4. Selection and preview screen.
5. Privacy diagram: AI page → browser → local file; no product server.

### Landing-page architecture

- `/` — AI Chat Exporter
- `/chatgpt-exporter` and `/chatgpt-to-pdf`
- `/claude-exporter` and `/claude-to-pdf`
- `/gemini-exporter` and `/gemini-to-pdf`
- `/export-ai-chat-to-markdown`
- `/supported-ai-platforms`
- `/privacy`
- `/status` with provider compatibility and last-tested dates

Do not create thin doorway pages. Each provider page should document unique supported content, limitations, screenshots, and troubleshooting.

### Launch order

1. Private beta with 20–30 heavy users and intentionally long/rich chats.
2. Launch the universal SaveAIChat listing with ChatGPT, Claude, and Gemini if the other adapters are not equally reliable.
3. Add Perplexity, Copilot, Grok, and DeepSeek to the same listing through rapid, separately announced updates.
4. Publish a transparent provider-status page and changelog from day one.
5. After sufficient usage data, evaluate one dedicated-edition pilot; do not publish it merely to occupy provider keywords.

---

## 19. Definition of done

SaveAIChat V1 is ready when a new user can install the universal build, grant access only to their chosen AI provider, open a complex 1,000-message conversation, verify that the full conversation has loaded, select any subset, and create a readable local PDF, editable DOCX, portable Markdown/HTML, or structured JSON/ZIP—with code, math, tables, images, citations, metadata, and warnings intact—without an account and without any conversation data leaving the browser. The same core must also produce a provider-specific build without copying renderer, schema, UI, privacy, or export logic.

That is the product claim worth building and marketing.

---