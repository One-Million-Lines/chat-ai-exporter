import type { CompletenessResult, ProviderStatus } from '../core/messaging';
import type {
  ConversationExport,
  MessageRole,
  ProviderId,
} from '../core/schema';

export interface ProviderCapabilities {
  messages: boolean;
  citations: boolean;
  images: boolean;
  files: boolean;
  artifacts: boolean;
  timestamps: boolean;
  reasoning: boolean;
  /** Full-history / multi-conversation backup (V1.1). */
  history: boolean;
}

export interface ExtractOptions {
  includeReasoning: boolean;
  includeToolOutput: boolean;
}

export interface MessageLocation {
  el: Element;
  role: MessageRole;
}

export type Compatibility = 'supported' | 'degraded' | 'unavailable';

export interface ProviderAdapter {
  readonly id: ProviderId;
  readonly label: string;
  /** True when this adapter handles the given page. */
  matches(url: URL): boolean;
  capabilities(): ProviderCapabilities;
  compatibility(): Compatibility;
  detect(): ProviderStatus;
  /** Loads virtualized/older messages; never silently truncates. */
  ensureComplete(onProgress?: (loaded: number) => void): Promise<CompletenessResult>;
  extract(options: ExtractOptions): Promise<ConversationExport>;
}

export const FULL_CAPS: ProviderCapabilities = {
  messages: true,
  citations: true,
  images: true,
  files: true,
  artifacts: true,
  timestamps: true,
  reasoning: true,
  history: false,
};
