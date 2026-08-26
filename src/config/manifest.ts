import { matchesFor, PROVIDER_HOSTS } from './providers';
import { RELEASE_VERSION, type ProductConfig } from './products';

export type BuildTarget = 'chrome' | 'firefox';

export interface ManifestReport {
  product: string;
  target: BuildTarget;
  version: string;
  adapters: string[];
  permissions: string[];
  hostPermissions: string[];
  contentScriptMatches: string[];
}

/**
 * Generates a complete Manifest V3 file for a product + browser target from the
 * typed product configuration. Manifests are never hand-edited.
 */
export function buildManifest(
  product: ProductConfig,
  target: BuildTarget,
): Record<string, unknown> {
  const isFirefox = target === 'firefox';
  const contentMatches = matchesFor(product.adapters);
  if (contentMatches.length === 0) {
    throw new Error(`Product "${product.productId}" enables no valid provider hosts.`);
  }

  const icons = {
    '16': 'icons/icon-16.png',
    '32': 'icons/icon-32.png',
    '48': 'icons/icon-48.png',
    '128': 'icons/icon-128.png',
  };

  const permissions = ['storage', 'downloads', 'scripting', 'activeTab', 'contextMenus', 'tabs'];
  if (!isFirefox) permissions.push('sidePanel');
  const messages = manifestMessageKeys(product.productId);

  const manifest: Record<string, unknown> = {
    manifest_version: 3,
    default_locale: 'en',
    name: `__MSG_${messages.name}__`,
    short_name: `__MSG_${messages.shortName}__`,
    version: RELEASE_VERSION,
    description: `__MSG_${messages.description}__`,
    icons,
    permissions,
    host_permissions: matchesFor(product.adapters),
    action: {
      default_title: `__MSG_${messages.actionTitle}__`,
      default_icon: icons,
    },
    content_scripts: [
      {
        matches: contentMatches,
        js: ['content-script.js'],
        run_at: 'document_idle',
        all_frames: false,
      },
    ],
    options_ui: {
      page: 'options/index.html',
      open_in_tab: true,
    },
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'self'",
    },
  };

  if (isFirefox) {
    manifest.background = { scripts: ['service-worker.js'] };
    manifest.sidebar_action = {
      default_panel: 'sidepanel/index.html',
      default_title: `__MSG_${messages.shortName}__`,
      default_icon: icons,
    };
    manifest.commands = {
      _execute_sidebar_action: {
        suggested_key: { default: 'Alt+Shift+E' },
        description: '__MSG_cmdOpenExportPanel__',
      },
    };
    manifest.browser_specific_settings = {
      gecko: { id: product.geckoId, strict_min_version: '121.0' },
    };
  } else {
    manifest.background = { service_worker: 'service-worker.js' };
    manifest.side_panel = { default_path: 'sidepanel/index.html' };
    manifest.minimum_chrome_version = '116';
    manifest.commands = {
      _execute_action: {
        suggested_key: { default: 'Alt+Shift+E' },
        description: '__MSG_cmdOpenExportPanel__',
      },
    };
  }

  return manifest;
}

function manifestMessageKeys(productId: ProductConfig['productId']): {
  name: string;
  shortName: string;
  description: string;
  actionTitle: string;
} {
  const suffix = {
    universal: 'Universal',
    chatgpt: 'Chatgpt',
    claude: 'Claude',
    gemini: 'Gemini',
  }[productId];
  return {
    name: `extName${suffix}`,
    shortName: `extShortName${suffix}`,
    description: `extDesc${suffix}`,
    actionTitle: `actionTitle${suffix}`,
  };
}

export function manifestReport(
  product: ProductConfig,
  target: BuildTarget,
): ManifestReport {
  const manifest = buildManifest(product, target) as any;
  return {
    product: product.productId,
    target,
    version: RELEASE_VERSION,
    adapters: [...product.adapters],
    permissions: manifest.permissions,
    hostPermissions: manifest.host_permissions,
    contentScriptMatches: manifest.content_scripts[0].matches,
  };
}

/** Validates that every referenced adapter maps to a known provider host. */
export function validateProduct(product: ProductConfig): void {
  for (const id of product.adapters) {
    if (id === 'generic') continue;
    if (!PROVIDER_HOSTS[id as keyof typeof PROVIDER_HOSTS]) {
      throw new Error(
        `Product "${product.productId}" references unknown adapter "${id}".`,
      );
    }
  }
}
