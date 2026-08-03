import DOMPurify from 'dompurify';

/**
 * HTML sanitisation for anything copied out of a provider page.
 * Scripts, event handlers, forms, iframes and unsafe URL schemes are removed
 * before content can reach an extension page.
 */

const ALLOWED_TAGS = [
  'a', 'b', 'strong', 'i', 'em', 'u', 's', 'del', 'code', 'pre', 'kbd', 'samp',
  'p', 'br', 'hr', 'span', 'div',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li',
  'blockquote', 'q',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
  'img', 'figure', 'figcaption',
  'sub', 'sup', 'mark', 'small', 'abbr', 'cite', 'time',
];

const ALLOWED_ATTR = [
  'href', 'title', 'alt', 'src', 'width', 'height', 'colspan', 'rowspan',
  'lang', 'dir', 'datetime', 'class', 'data-language',
];

const SAFE_URL_SCHEMES = /^(https?:|mailto:|tel:|data:image\/(png|jpe?g|gif|webp|svg\+xml);)/i;

export function getSanitizer(): typeof DOMPurify | null {
  // DOMPurify needs a DOM. In a Worker context there is none.
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }
  return DOMPurify;
}

export function sanitizeHtml(html: string): string {
  const purify = getSanitizer();
  if (!purify) {
    // No DOM available: strip tags defensively.
    return stripTags(html);
  }
  return purify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['script', 'style', 'iframe', 'form', 'input', 'object', 'embed'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'style'],
  }) as unknown as string;
}

/** Returns true when a URL uses a scheme we are willing to keep/fetch. */
export function isSafeUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return true;
  return SAFE_URL_SCHEMES.test(trimmed);
}

export function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

/** Collapse insignificant whitespace while keeping single spaces. */
export function normalizeWhitespace(text: string): string {
  return text.replace(/[ \t\f\v]+/g, ' ').replace(/\u00a0/g, ' ').trim();
}
