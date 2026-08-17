import { describe, expect, it } from 'vitest';
import { buildManifest, validateProduct } from '../src/config/manifest';
import { chatgptProduct, claudeProduct, universalProduct } from '../src/config/products';

describe('manifest generation', () => {
  it('universal chrome build declares side panel + all provider hosts', () => {
    const m = buildManifest(universalProduct, 'chrome') as any;
    expect(m.manifest_version).toBe(3);
    expect(m.side_panel.default_path).toBe('sidepanel/index.html');
    expect(m.background.service_worker).toBe('service-worker.js');
    expect(m.permissions).toContain('sidePanel');
    expect(m.host_permissions).toContain('https://chatgpt.com/*');
    expect(m.host_permissions).toContain('https://claude.ai/*');
    expect(m.host_permissions).toContain('https://gemini.google.com/*');
    expect(m.description.length).toBeLessThanOrEqual(132);
  });

  it('firefox build uses sidebar_action, background scripts and gecko id', () => {
    const m = buildManifest(universalProduct, 'firefox') as any;
    expect(m.sidebar_action.default_panel).toBe('sidepanel/index.html');
    expect(m.background.scripts).toEqual(['service-worker.js']);
    expect(m.browser_specific_settings.gecko.id).toContain('@onemillionlines.com');
    expect(m.permissions).not.toContain('sidePanel');
    expect(m.side_panel).toBeUndefined();
  });

  it('dedicated ChatGPT build requests exactly one provider host', () => {
    const m = buildManifest(chatgptProduct, 'chrome') as any;
    expect(m.host_permissions).toEqual(['https://chatgpt.com/*', 'https://chat.openai.com/*']);
    expect(m.content_scripts[0].matches).not.toContain('https://claude.ai/*');
  });

  it('does not request broad or dangerous permissions', () => {
    const m = buildManifest(universalProduct, 'chrome') as any;
    const all = [...m.permissions, ...m.host_permissions];
    expect(all).not.toContain('<all_urls>');
    expect(all).not.toContain('webRequest');
    // `tabs` is intentionally included (used for onUpdated / onActivated to
    // detect SPA navigation so the panel refreshes on chat change).
    expect(all).toContain('tabs');
    expect(all).not.toContain('history');
    expect(all).not.toContain('clipboardRead');
  });

  it('validates product adapter references', () => {
    expect(() => validateProduct(claudeProduct)).not.toThrow();
  });
});
