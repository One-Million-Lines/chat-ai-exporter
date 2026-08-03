# Contributing to SaveAIChat

Thanks for helping keep AI chat exports private and reliable!

## Getting started

```bash
npm install
npm run build        # dist/universal-chrome
npm test             # vitest
npm run typecheck
```

Load `dist/universal-chrome/` as an unpacked extension (see the README).

## The most valuable contribution: adapter fixes

Adapters read provider DOM, which changes without notice. When an export breaks:

1. Find the adapter in `src/adapters/<provider>.ts` (or `others.ts` for best-effort providers).
2. Adapters only override small hooks on `BaseAdapter`:
   - `findMessages()` — locate each turn and its role.
   - `getContentRoot(el)` — the element holding rendered content.
   - `getScrollContainer()`, `getConversationId()`, `getMessageModel()`, `extractBlocks()` as needed.
3. Prefer **stable semantic attributes and ARIA roles** over generated CSS classes. Provide fallback selectors.
4. Add a sanitized DOM fixture and a test under `test/` (see `test/pipeline.test.ts`).

Never add extraction or rendering logic to app shells or exporters. Never read hidden chain-of-thought — only content visibly rendered to the user.

## Adding a provider

1. New adapter in `src/adapters/`.
2. Host entry in `src/config/providers.ts`.
3. Add the id to `universalProduct.adapters` in `src/config/products.ts` (and register it in `scripts/vite-plugins.mjs`).
4. Fixtures + tests. Set the initial `compatibility()` to `'degraded'` until it's proven.

## Rules

- Keep everything **local** — no network calls with conversation content, no remote code.
- Sanitize any HTML pulled from a page before it reaches an extension context.
- Run `npm run typecheck` and `npm test` before opening a PR.
- Keep permissions minimal; any new permission must be justified in the PR.

## Commit / PR

- Small, focused PRs. Describe what provider/format/behavior changed and how you verified it.
