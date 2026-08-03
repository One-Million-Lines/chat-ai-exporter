import type { ProviderId } from '../core/schema';

export type ProductId = 'universal' | 'chatgpt' | 'claude' | 'gemini';

export type FeatureFlag =
  | 'current-chat'
  | 'select-messages'
  | 'all-local-exports'
  | 'completeness-scan'
  | 'redaction'
  | 'presets';

export interface BrandTheme {
  primary: string;
  accent: string;
}

export interface ProductConfig {
  productId: ProductId;
  productName: string;
  shortName: string;
  description: string;
  adapters: ProviderId[];
  /** When true, provider hosts are requested per-provider (universal build). */
  optionalProviderPermissions: boolean;
  features: FeatureFlag[];
  theme: BrandTheme;
  /** Firefox add-on id (browser_specific_settings.gecko.id). */
  geckoId: string;
}

/** Shared version across the whole release train. */
export const RELEASE_VERSION = '0.1.0';

const SHARED_FEATURES: FeatureFlag[] = [
  'current-chat',
  'select-messages',
  'all-local-exports',
  'completeness-scan',
  'redaction',
  'presets',
];

const THEME: BrandTheme = { primary: '#10a37f', accent: '#6d5efc' };

export const universalProduct: ProductConfig = {
  productId: 'universal',
  productName: 'SaveAIChat – AI Chat Exporter for ChatGPT, Claude & Gemini',
  shortName: 'SaveAIChat',
  description:
    'Export ChatGPT, Claude, Gemini and other AI chats to local PDF, Word, Markdown, HTML or JSON — private, complete and beautifully formatted. No account, no server.',
  adapters: ['chatgpt', 'claude', 'gemini', 'perplexity', 'copilot', 'grok', 'deepseek'],
  optionalProviderPermissions: true,
  features: SHARED_FEATURES,
  theme: THEME,
  geckoId: 'saveaichat@onemillionlines.com',
};

export const chatgptProduct: ProductConfig = {
  productId: 'chatgpt',
  productName: 'ChatGPT Exporter by SaveAIChat',
  shortName: 'ChatGPT Exporter',
  description:
    'Export ChatGPT conversations to local PDF, Word, Markdown, HTML, JSON or ZIP — private, complete, no account and no server.',
  adapters: ['chatgpt'],
  optionalProviderPermissions: false,
  features: SHARED_FEATURES,
  theme: THEME,
  geckoId: 'chatgpt-exporter@onemillionlines.com',
};

export const claudeProduct: ProductConfig = {
  productId: 'claude',
  productName: 'Claude Exporter by SaveAIChat',
  shortName: 'Claude Exporter',
  description:
    'Export Claude conversations and artifacts to local PDF, Word, Markdown, HTML, JSON or ZIP — private, complete, no account and no server.',
  adapters: ['claude'],
  optionalProviderPermissions: false,
  features: SHARED_FEATURES,
  theme: THEME,
  geckoId: 'claude-exporter@onemillionlines.com',
};

export const geminiProduct: ProductConfig = {
  productId: 'gemini',
  productName: 'Gemini Exporter by SaveAIChat',
  shortName: 'Gemini Exporter',
  description:
    'Export Google Gemini conversations to local PDF, Word, Markdown, HTML, JSON or ZIP — private, complete, no account and no server.',
  adapters: ['gemini'],
  optionalProviderPermissions: false,
  features: SHARED_FEATURES,
  theme: THEME,
  geckoId: 'gemini-exporter@onemillionlines.com',
};

export const PRODUCTS: Record<ProductId, ProductConfig> = {
  universal: universalProduct,
  chatgpt: chatgptProduct,
  claude: claudeProduct,
  gemini: geminiProduct,
};

export function getProduct(id: string): ProductConfig {
  const product = PRODUCTS[id as ProductId];
  if (!product) {
    throw new Error(
      `Unknown product "${id}". Valid products: ${Object.keys(PRODUCTS).join(', ')}`,
    );
  }
  return product;
}
