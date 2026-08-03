import type { InlineRun } from './schema';
import { isSafeUrl } from './sanitize';

/**
 * Parses the limited inline markdown we emit (`code`, **bold**, *italic*,
 * ~~strike~~, [label](url)) back into structured runs. Used by the PDF and
 * DOCX renderers which need real styled text runs rather than a markdown string.
 */
const TOKEN =
  /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\n]+\*|_[^_\n]+_)|(~~[^~]+~~)|(\[[^\]]+\]\([^)\s]+\))/g;

export function parseInlineMarkdown(input: string): InlineRun[] {
  const runs: InlineRun[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  TOKEN.lastIndex = 0;
  const text = input.replace(/ {2}\n/g, '\n');
  while ((m = TOKEN.exec(text))) {
    if (m.index > last) runs.push({ text: text.slice(last, m.index) });
    const tok = m[0];
    if (tok.startsWith('`')) {
      runs.push({ text: tok.slice(1, -1), code: true });
    } else if (tok.startsWith('**')) {
      runs.push({ text: tok.slice(2, -2), bold: true });
    } else if (tok.startsWith('~~')) {
      runs.push({ text: tok.slice(2, -2), strike: true });
    } else if (tok.startsWith('[')) {
      const inner = tok.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (inner) {
        const href = inner[2];
        runs.push(isSafeUrl(href) ? { text: inner[1], href } : { text: inner[1] });
      } else {
        runs.push({ text: tok });
      }
    } else {
      // single * or _ italic
      runs.push({ text: tok.slice(1, -1), italic: true });
    }
    last = m.index + tok.length;
  }
  if (last < text.length) runs.push({ text: text.slice(last) });
  return runs.length ? runs : [{ text }];
}
