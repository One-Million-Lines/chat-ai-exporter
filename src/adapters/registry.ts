import { enabledAdapters } from 'virtual:enabled-adapters';
import { GenericAdapter } from './generic';
import type { ProviderAdapter } from './types';

/**
 * The set of adapters is injected at build time from the active product config
 * (see scripts/vite-plugins.mjs). A dedicated build therefore contains only its
 * one adapter; the universal build contains all release-ready adapters.
 */
export const adapters: ProviderAdapter[] = enabledAdapters;

/** Picks the first adapter whose host matches, falling back to generic. */
export function pickAdapter(url: URL = new URL(location.href)): ProviderAdapter {
  for (const adapter of adapters) {
    try {
      if (adapter.matches(url)) return adapter;
    } catch {
      /* ignore a misbehaving matcher */
    }
  }
  return new GenericAdapter();
}
