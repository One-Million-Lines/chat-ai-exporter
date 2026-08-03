/**
 * Canonical conversation data model (schema v1.0).
 *
 * Every provider adapter normalizes into this model before any renderer runs.
 * The JSON schema is a public compatibility contract: provider-specific metadata
 * belongs in namespaced `extra` fields, never in renderer logic.
 */

export const SCHEMA_VERSION = '1.0' as const;

export type ProviderId =
  | 'chatgpt'
  | 'claude'
  | 'gemini'
  | 'perplexity'
  | 'copilot'
  | 'grok'
  | 'deepseek'
  | 'generic';

export type MessageRole = 'user' | 'assistant' | 'system' | 'tool' | 'other';

/* -------------------------------------------------------------------------- */
/* Content blocks                                                             */
/* -------------------------------------------------------------------------- */

export interface BaseBlock {
  /** Discriminator. */
  type: string;
}

export interface ParagraphBlock extends BaseBlock {
  type: 'paragraph';
  /** Inline markdown-ish text (already escaped/safe). */
  text: string;
  /** Optional rich inline runs for high-fidelity renderers. */
  runs?: InlineRun[];
}

export interface HeadingBlock extends BaseBlock {
  type: 'heading';
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
}

export interface ListBlock extends BaseBlock {
  type: 'list';
  ordered: boolean;
  items: ListItem[];
}

export interface ListItem {
  text: string;
  /** Nested lists. */
  children?: ListBlock[];
}

export interface QuoteBlock extends BaseBlock {
  type: 'quote';
  text: string;
}

export interface CodeBlock extends BaseBlock {
  type: 'code';
  language?: string;
  code: string;
}

export interface TableBlock extends BaseBlock {
  type: 'table';
  header: string[];
  rows: string[][];
}

export interface MathBlock extends BaseBlock {
  type: 'math';
  /** Original TeX where available. */
  tex: string;
  display: boolean;
}

export interface ImageBlock extends BaseBlock {
  type: 'image';
  src: string;
  alt?: string;
  width?: number;
  height?: number;
  /** Reference into ConversationExport.assets when the bytes were captured. */
  assetId?: string;
}

export interface FileBlock extends BaseBlock {
  type: 'file';
  name: string;
  mime?: string;
  src?: string;
  assetId?: string;
  sizeBytes?: number;
}

export interface ArtifactBlock extends BaseBlock {
  type: 'artifact';
  title?: string;
  artifactKind?: string;
  /** Nested normalized blocks (e.g. code, html preview). */
  blocks: ContentBlock[];
}

export interface Citation {
  label?: string;
  title?: string;
  url: string;
}

export interface CitationBlock extends BaseBlock {
  type: 'citation';
  citations: Citation[];
}

export interface ToolCallBlock extends BaseBlock {
  type: 'tool_call';
  name?: string;
  input?: string;
}

export interface ToolResultBlock extends BaseBlock {
  type: 'tool_result';
  name?: string;
  blocks: ContentBlock[];
}

export interface VisibleReasoningBlock extends BaseBlock {
  type: 'reasoning';
  /** Only reasoning summaries visibly rendered in the UI. Never hidden CoT. */
  blocks: ContentBlock[];
  label?: string;
}

export interface DividerBlock extends BaseBlock {
  type: 'divider';
}

export interface UnknownBlock extends BaseBlock {
  type: 'unknown';
  /** Sanitized plain text fallback so content is never silently dropped. */
  text: string;
  /** Optional original tag name for diagnostics. */
  tag?: string;
}

export type ContentBlock =
  | ParagraphBlock
  | HeadingBlock
  | ListBlock
  | QuoteBlock
  | CodeBlock
  | TableBlock
  | MathBlock
  | ImageBlock
  | FileBlock
  | ArtifactBlock
  | CitationBlock
  | ToolCallBlock
  | ToolResultBlock
  | VisibleReasoningBlock
  | DividerBlock
  | UnknownBlock;

export interface InlineRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  strike?: boolean;
  href?: string;
}

/* -------------------------------------------------------------------------- */
/* Messages, assets, warnings                                                 */
/* -------------------------------------------------------------------------- */

export interface Participant {
  role: MessageRole;
  label: string;
}

export interface ChatMessage {
  id: string;
  parentId?: string;
  role: MessageRole;
  authorLabel?: string;
  model?: string;
  createdAt?: string;
  updatedAt?: string;
  blocks: ContentBlock[];
  /** Whether this message is included in the current export selection. */
  selected: boolean;
}

export interface Asset {
  id: string;
  kind: 'image' | 'file' | 'other';
  url?: string;
  name?: string;
  mime?: string;
  sizeBytes?: number;
  /** Populated only when bytes were captured locally (data URL / blob). */
  dataUrl?: string;
  /** True when the asset could not be retrieved. */
  missing?: boolean;
}

export type WarningLevel = 'info' | 'warning' | 'error';

export interface ExportWarning {
  level: WarningLevel;
  code: string;
  message: string;
}

export interface ConversationSource {
  provider: ProviderId;
  conversationId?: string;
  url: string;
  title: string;
  createdAt?: string;
  updatedAt?: string;
  exportedAt: string;
  /** Opt-in only; never captured by default. */
  accountLabel?: string;
}

export interface ConversationExport {
  schemaVersion: typeof SCHEMA_VERSION;
  exportId: string;
  source: ConversationSource;
  models: string[];
  participants: Participant[];
  messages: ChatMessage[];
  assets: Asset[];
  warnings: ExportWarning[];
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

export function createEmptyExport(
  provider: ProviderId,
  url: string,
  title: string,
): ConversationExport {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportId: cryptoRandomId(),
    source: {
      provider,
      url,
      title,
      exportedAt: new Date().toISOString(),
    },
    models: [],
    participants: [],
    messages: [],
    assets: [],
    warnings: [],
  };
}

export function cryptoRandomId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID();
    }
  } catch {
    /* fall through */
  }
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** Human label for a provider id. */
export const PROVIDER_LABELS: Record<ProviderId, string> = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  perplexity: 'Perplexity',
  copilot: 'Microsoft Copilot',
  grok: 'Grok',
  deepseek: 'DeepSeek',
  generic: 'AI Chat',
};
