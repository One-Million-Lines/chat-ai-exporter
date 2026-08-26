import type {
  CodeBlock,
  ContentBlock,
  FileBlock,
  InlineRun,
  ListBlock,
  ListItem,
  TableBlock,
} from './schema';
import { t } from './i18n';
import { isSafeUrl, normalizeWhitespace } from './sanitize';
import { extensionFromUrl, guessMimeFromUrl, nameFromUrl } from './asset-capture';

/**
 * Converts a provider's already-rendered message DOM subtree into the canonical
 * block model. Adapters supply the message root; this walker preserves semantic
 * structure (headings, lists, code, tables, math, images, citations) instead of
 * copying provider CSS. Unknown elements degrade to text rather than vanish.
 *
 * Runs in the content script where a live DOM is available.
 */

export interface WalkOptions {
  /** Skip elements matching these selectors (e.g. copy buttons, toolbars). */
  ignoreSelectors?: string[];
}

export function elementToBlocks(root: Element, opts: WalkOptions = {}): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  const ignore = opts.ignoreSelectors ?? [];
  for (const child of Array.from(root.childNodes)) {
    try {
      collectFromNode(child, blocks, ignore);
    } catch {
      /* never let one node abort the whole extraction */
    }
  }
  return mergeAdjacentParagraphs(blocks);
}

function shouldIgnore(el: Element, ignore: string[]): boolean {
  if (el.getAttribute('aria-hidden') === 'true') return true;
  for (const sel of ignore) {
    try {
      if (el.matches(sel)) return true;
    } catch {
      /* invalid selector, ignore */
    }
  }
  return false;
}

function collectFromNode(node: Node, out: ContentBlock[], ignore: string[]): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = normalizeWhitespace(node.textContent ?? '');
    if (text) out.push({ type: 'paragraph', text, runs: [{ text }] });
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as Element;
  if (shouldIgnore(el, ignore)) return;

  const tag = el.tagName.toLowerCase();

  // Math first (KaTeX / MathML) — can appear as span/div.
  const math = tryMath(el);
  if (math) {
    out.push(math);
    return;
  }

  switch (tag) {
    case 'h1': case 'h2': case 'h3':
    case 'h4': case 'h5': case 'h6': {
      out.push({
        type: 'heading',
        level: Number(tag[1]) as 1 | 2 | 3 | 4 | 5 | 6,
        text: inlineMarkdown(el),
      });
      return;
    }
    case 'p': {
      pushParagraph(el, out);
      return;
    }
    case 'ul':
    case 'ol': {
      out.push(listToBlock(el));
      return;
    }
    case 'pre': {
      out.push(preToCode(el));
      return;
    }
    case 'table': {
      const t = tableToBlock(el);
      if (t) out.push(t);
      return;
    }
    case 'blockquote': {
      out.push({ type: 'quote', text: inlineMarkdown(el) });
      return;
    }
    case 'hr': {
      out.push({ type: 'divider' });
      return;
    }
    case 'img': {
      const img = imgToBlock(el as HTMLImageElement);
      if (img) out.push(img);
      return;
    }
    case 'a': {
      const file = anchorToFileBlock(el as HTMLAnchorElement);
      if (file) out.push(file);
      else pushParagraph(el, out);
      return;
    }
    case 'figure': {
      const img = el.querySelector('img');
      if (img) {
        const b = imgToBlock(img as HTMLImageElement);
        if (b) out.push(b);
      }
      const cap = el.querySelector('figcaption');
      if (cap) pushParagraph(cap, out);
      return;
    }
    case 'br':
      return;
    case 'code': {
      // standalone inline code treated as paragraph
      pushParagraph(el, out);
      return;
    }
    default: {
      // Container: recurse into children so we keep nested structure.
      if (isInlineOnly(el)) {
        pushParagraph(el, out);
      } else {
        for (const child of Array.from(el.childNodes)) {
          collectFromNode(child, out, ignore);
        }
      }
    }
  }
}

function pushParagraph(el: Element, out: ContentBlock[]): void {
  const runs = nodeToRuns(el);
  const text = runsToMarkdown(runs);
  if (text.trim()) out.push({ type: 'paragraph', text, runs });
}

/* --------------------------- lists --------------------------- */

function listToBlock(el: Element): ListBlock {
  const ordered = el.tagName.toLowerCase() === 'ol';
  const items: ListItem[] = [];
  for (const li of Array.from(el.children)) {
    if (li.tagName.toLowerCase() !== 'li') continue;
    const nested: ListBlock[] = [];
    // Clone-free: gather text excluding nested lists, then recurse.
    const parts: InlineRun[] = [];
    for (const node of Array.from(li.childNodes)) {
      if (
        node.nodeType === Node.ELEMENT_NODE &&
        ['ul', 'ol'].includes((node as Element).tagName.toLowerCase())
      ) {
        nested.push(listToBlock(node as Element));
      } else {
        parts.push(...nodeToRuns(node));
      }
    }
    items.push({
      text: runsToMarkdown(parts).trim(),
      children: nested.length ? nested : undefined,
    });
  }
  return { type: 'list', ordered, items };
}

/* --------------------------- code --------------------------- */

function preToCode(pre: Element): CodeBlock {
  const codeEl = pre.querySelector('code') ?? pre;
  const language = detectLanguage(pre, codeEl);
  // Preserve newlines exactly; textContent flattens rendered highlight spans.
  const code = (codeEl.textContent ?? '').replace(/\n$/, '');
  return { type: 'code', language, code };
}

function detectLanguage(pre: Element, code: Element): string | undefined {
  const fromClass = (el: Element): string | undefined => {
    const cls = el.getAttribute('class') ?? '';
    const m = cls.match(/language-([\w+#-]+)/i) || cls.match(/lang-([\w+#-]+)/i);
    return m ? m[1] : undefined;
  };
  const data = code.getAttribute('data-language') || pre.getAttribute('data-language');
  if (data) return data.toLowerCase();
  const lang = fromClass(code) || fromClass(pre);
  if (lang) return lang.toLowerCase();
  // ChatGPT/Claude render a small language label above the code block.
  const prev = pre.previousElementSibling;
  if (prev) {
    const label = normalizeWhitespace(prev.textContent ?? '');
    if (label && label.length <= 24 && /^[\w+#. -]+$/.test(label)) {
      return label.toLowerCase().replace(/\s*copy.*$/, '').trim() || undefined;
    }
  }
  return undefined;
}

/* --------------------------- tables --------------------------- */

function tableToBlock(el: Element): TableBlock | null {
  const rows = Array.from(el.querySelectorAll('tr'));
  if (!rows.length) return null;
  const parseRow = (tr: Element): string[] =>
    Array.from(tr.querySelectorAll('th,td')).map((c) =>
      runsToMarkdown(nodeToRuns(c)).replace(/\n+/g, ' ').trim(),
    );
  let header: string[] = [];
  let bodyRows = rows;
  const thead = el.querySelector('thead tr');
  if (thead) {
    header = parseRow(thead);
    bodyRows = rows.filter((r) => !thead.contains(r) && r !== thead);
  } else if (rows[0].querySelector('th')) {
    header = parseRow(rows[0]);
    bodyRows = rows.slice(1);
  }
  const body = bodyRows.map(parseRow).filter((r) => r.some((c) => c !== ''));
  if (!header.length && body.length) {
    header = body[0].map((_, i) => t('tableColumn', String(i + 1)));
  }
  return { type: 'table', header, rows: body };
}

/* --------------------------- images --------------------------- */

function imgToBlock(img: HTMLImageElement): ContentBlock | null {
  const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
  if (!src || !isSafeUrl(src)) return null;
  const w = Number(img.getAttribute('width')) || img.naturalWidth || undefined;
  const h = Number(img.getAttribute('height')) || img.naturalHeight || undefined;
  return {
    type: 'image',
    src,
    alt: img.getAttribute('alt') || undefined,
    width: w,
    height: h,
  };
}

/* --------------------------- files / attachments --------------------------- */

/**
 * Downloadable file extensions AI assistants commonly generate (spreadsheets,
 * documents, archives, data). Images are handled separately as <img>.
 */
const DOWNLOADABLE_EXTS = new Set([
  'pdf', 'csv', 'json', 'txt', 'md', 'log',
  'xls', 'xlsx', 'doc', 'docx', 'ppt', 'pptx', 'rtf', 'odt', 'ods',
  'zip', 'tar', 'gz', '7z',
  'py', 'js', 'ts', 'tsx', 'jsx', 'java', 'c', 'cpp', 'cs', 'go', 'rs', 'rb',
  'sh', 'sql', 'yaml', 'yml', 'xml', 'ipynb', 'parquet', 'wav', 'mp3', 'mp4',
]);

/**
 * Recognises an anchor that points at a downloadable, AI-generated file (rather
 * than an ordinary inline hyperlink). Returns a FileBlock so its bytes can be
 * captured and delivered; ordinary links fall through to inline text.
 */
function anchorToFileBlock(a: HTMLAnchorElement): FileBlock | null {
  const href = a.getAttribute('href') || '';
  if (!href || !isSafeUrl(href)) return null;

  const hasDownloadAttr = a.hasAttribute('download');
  const isBlob = href.startsWith('blob:');
  const ext = extensionFromUrl(href);
  const looksLikeFile = !!ext && DOWNLOADABLE_EXTS.has(ext);

  if (!hasDownloadAttr && !isBlob && !looksLikeFile) return null;

  const downloadName = a.getAttribute('download') || '';
  const text = normalizeWhitespace(a.textContent ?? '');
  const name =
    (downloadName && downloadName.trim()) ||
    (/\.[A-Za-z0-9]{1,8}$/.test(text) ? text : '') ||
    nameFromUrl(href) ||
    (text ? `${text}${ext ? '.' + ext : ''}` : '') ||
    `file${ext ? '.' + ext : ''}`;

  return {
    type: 'file',
    name,
    src: href,
    mime: guessMimeFromUrl(href),
  };
}

/* --------------------------- math --------------------------- */

function tryMath(el: Element): ContentBlock | null {
  const cls = el.getAttribute('class') ?? '';
  if (/\bkatex\b/.test(cls) || el.tagName.toLowerCase() === 'math') {
    const annotation = el.querySelector('annotation[encoding="application/x-tex"]');
    const tex = annotation?.textContent?.trim() || el.textContent?.trim() || '';
    if (!tex) return null;
    const display = /katex-display/.test(cls) || el.getAttribute('display') === 'block';
    return { type: 'math', tex, display };
  }
  return null;
}

/* --------------------------- inline runs --------------------------- */

function isInlineOnly(el: Element): boolean {
  const inlineTags = new Set([
    'a', 'b', 'strong', 'i', 'em', 'u', 's', 'del', 'code', 'span',
    'sub', 'sup', 'mark', 'small', 'abbr', 'kbd', 'samp', 'cite', 'time', 'q',
  ]);
  for (const child of Array.from(el.children)) {
    if (!inlineTags.has(child.tagName.toLowerCase())) return false;
  }
  return true;
}

export function nodeToRuns(node: Node, inherited: Partial<InlineRun> = {}): InlineRun[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent ?? '').replace(/\s+/g, ' ');
    if (!text) return [];
    return [{ text, ...inherited }];
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') return [{ text: '\n', ...inherited }];
  if (tag === 'img') {
    const alt = (el as HTMLImageElement).getAttribute('alt');
    return alt ? [{ text: alt, ...inherited }] : [];
  }

  const next: Partial<InlineRun> = { ...inherited };
  if (tag === 'b' || tag === 'strong') next.bold = true;
  if (tag === 'i' || tag === 'em' || tag === 'cite') next.italic = true;
  if (tag === 's' || tag === 'del') next.strike = true;
  if (tag === 'code' || tag === 'kbd' || tag === 'samp') next.code = true;
  if (tag === 'a') {
    const href = (el as HTMLAnchorElement).getAttribute('href') || '';
    if (href && isSafeUrl(href)) next.href = href;
  }

  const runs: InlineRun[] = [];
  for (const child of Array.from(el.childNodes)) {
    runs.push(...nodeToRuns(child, next));
  }
  return runs;
}

export function inlineMarkdown(el: Element): string {
  return runsToMarkdown(nodeToRuns(el));
}

export function runsToMarkdown(runs: InlineRun[]): string {
  let out = '';
  for (const run of runs) {
    let t = run.text;
    if (t === '\n') {
      out += '  \n';
      continue;
    }
    if (run.code) {
      t = '`' + t.replace(/`/g, '\u200b`') + '`';
    } else {
      if (run.bold) t = `**${t}**`;
      if (run.italic) t = `*${t}*`;
      if (run.strike) t = `~~${t}~~`;
    }
    if (run.href) t = `[${t}](${run.href})`;
    out += t;
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
}

/* --------------------------- post-processing --------------------------- */

function mergeAdjacentParagraphs(blocks: ContentBlock[]): ContentBlock[] {
  return blocks.filter((b) => {
    if (b.type === 'paragraph') return b.text.trim().length > 0;
    return true;
  });
}
