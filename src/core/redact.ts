import type { RedactionOptions } from './options';
import type {
  ChatMessage,
  ContentBlock,
  ConversationExport,
} from './schema';
import { t } from './i18n';

/**
 * Local-only redaction. Applied to the canonical model before rendering so
 * every exporter benefits. Nothing leaves the browser.
 */

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
// International-ish phone numbers; conservative to avoid nuking code/ids.
const PHONE_RE = /(?<!\w)(\+?\d[\d\s().-]{7,}\d)(?!\w)/g;
// Common secret shapes: API keys, bearer tokens, AWS keys, private key headers.
const SECRET_RES: RegExp[] = [
  /\bsk-[A-Za-z0-9]{20,}\b/g,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
  /\bghp_[A-Za-z0-9]{36}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
];

export function buildRedactor(opts: RedactionOptions): (text: string) => string {
  const patterns: RegExp[] = [];
  if (opts.emails) patterns.push(EMAIL_RE);
  if (opts.phones) patterns.push(PHONE_RE);
  if (opts.secrets) patterns.push(...SECRET_RES);
  for (const src of opts.customPatterns) {
    if (!src.trim()) continue;
    try {
      patterns.push(new RegExp(src, 'g'));
    } catch {
      /* ignore invalid user regex */
    }
  }
  if (patterns.length === 0) return (t) => t;
  return (text: string) => {
    let out = text;
    for (const re of patterns) {
      out = out.replace(re, t('redacted'));
    }
    return out;
  };
}

export function redactExport(
  data: ConversationExport,
  opts: RedactionOptions,
): ConversationExport {
  const redact = buildRedactor(opts);
  // No-op fast path.
  if (redact('probe') === 'probe' && !opts.emails && !opts.phones && !opts.secrets) {
    return data;
  }
  const messages = data.messages.map((m) => redactMessage(m, redact));
  return { ...data, messages };
}

function redactMessage(
  message: ChatMessage,
  redact: (t: string) => string,
): ChatMessage {
  return { ...message, blocks: message.blocks.map((b) => redactBlock(b, redact)) };
}

function redactBlock(block: ContentBlock, redact: (t: string) => string): ContentBlock {
  switch (block.type) {
    case 'paragraph':
    case 'heading':
    case 'quote':
    case 'unknown':
      return { ...block, text: redact(block.text) };
    case 'code':
      return { ...block, code: redact(block.code) };
    case 'list':
      return {
        ...block,
        items: block.items.map((it) => ({
          text: redact(it.text),
          children: it.children?.map((c) => redactBlock(c, redact) as typeof c),
        })),
      };
    case 'table':
      return {
        ...block,
        header: block.header.map(redact),
        rows: block.rows.map((row) => row.map(redact)),
      };
    case 'artifact':
    case 'tool_result':
    case 'reasoning':
      return { ...block, blocks: block.blocks.map((b) => redactBlock(b, redact)) };
    default:
      return block;
  }
}
