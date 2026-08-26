import type { ExportOptions } from '../core/options';
import type { ContentBlock, ConversationExport } from '../core/schema';
import { t } from '../core/i18n';
import { isSafeUrl } from '../core/sanitize';

/**
 * Renders the canonical model to sanitized HTML fragments. Shared by the HTML
 * exporter, the PNG renderer and the in-panel preview. All text is escaped and
 * only safe URL schemes survive.
 */

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Converts the limited inline markdown we emit back into safe HTML. */
export function inlineMdToHtml(text: string): string {
  let s = escapeHtml(text);
  // Inline code first so its contents are not further transformed.
  const codes: string[] = [];
  s = s.replace(/`([^`]+)`/g, (_m, c) => {
    codes.push(c);
    return `\u0000CODE${codes.length - 1}\u0000`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, url) => {
    const clean = url.replace(/&amp;/g, '&');
    if (!isSafeUrl(clean)) return label;
    return `<a href="${escapeHtml(clean)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  s = s.replace(/ {2}\n|\n/g, '<br>');
  s = s.replace(/\u0000CODE(\d+)\u0000/g, (_m, i) => `<code>${escapeHtml(codes[Number(i)])}</code>`);
  return s;
}

export function blocksToHtml(blocks: ContentBlock[], o: ExportOptions): string {
  return blocks.map((b) => blockToHtml(b, o)).filter(Boolean).join('\n');
}

function blockToHtml(block: ContentBlock, o: ExportOptions): string {
  switch (block.type) {
    case 'paragraph':
      return `<p>${inlineMdToHtml(block.text)}</p>`;
    case 'heading':
      return `<h${block.level}>${inlineMdToHtml(block.text)}</h${block.level}>`;
    case 'quote':
      return `<blockquote>${inlineMdToHtml(block.text)}</blockquote>`;
    case 'code':
      return `<pre><code${block.language ? ` class="language-${escapeHtml(block.language)}"` : ''}>${escapeHtml(block.code)}</code></pre>`;
    case 'list':
      return listToHtml(block, o);
    case 'table':
      return tableToHtml(block.header, block.rows);
    case 'math':
      return `<div class="math">${escapeHtml(block.display ? `$$${block.tex}$$` : `$${block.tex}$`)}</div>`;
    case 'image':
      if (!o.includeImages) return '';
      return `<figure><img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt ?? '')}"></figure>`;
    case 'file':
      if (!o.includeAttachments) return '';
      return `<p>📎 ${block.src && isSafeUrl(block.src) ? `<a href="${escapeHtml(block.src)}">${escapeHtml(block.name)}</a>` : escapeHtml(block.name)}</p>`;
    case 'citation':
      if (!o.includeCitations) return '';
      return `<ol class="citation">${block.citations
        .map((c) => `<li><a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.title ?? c.url)}</a></li>`)
        .join('')}</ol>`;
    case 'artifact':
      return `<div class="artifact"><strong>${escapeHtml(t('blockArtifact'))}${block.title ? ': ' + escapeHtml(block.title) : ''}</strong>${blocksToHtml(block.blocks, o)}</div>`;
    case 'tool_call':
      return o.includeToolOutput ? `<pre><code>${escapeHtml(t('blockTool'))}: ${escapeHtml(block.name ?? '')}\n${escapeHtml(block.input ?? '')}</code></pre>` : '';
    case 'tool_result':
      return o.includeToolOutput ? blocksToHtml(block.blocks, o) : '';
    case 'reasoning':
      return o.includeReasoning
        ? `<details open><summary>${escapeHtml(block.label ?? t('reasoning'))}</summary>${blocksToHtml(block.blocks, o)}</details>`
        : '';
    case 'divider':
      return '<hr>';
    case 'unknown':
      return `<p>${inlineMdToHtml(block.text)}</p>`;
    default:
      return '';
  }
}

function listToHtml(block: Extract<ContentBlock, { type: 'list' }>, o: ExportOptions): string {
  const tag = block.ordered ? 'ol' : 'ul';
  const items = block.items
    .map((it) => {
      const nested = it.children?.map((c) => listToHtml(c, o)).join('') ?? '';
      return `<li>${inlineMdToHtml(it.text)}${nested}</li>`;
    })
    .join('');
  return `<${tag}>${items}</${tag}>`;
}

function tableToHtml(header: string[], rows: string[][]): string {
  const head = `<thead><tr>${header.map((h) => `<th>${inlineMdToHtml(h)}</th>`).join('')}</tr></thead>`;
  const body = `<tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${inlineMdToHtml(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody>`;
  return `<table>${head}${body}</table>`;
}

export function conversationBodyHtml(data: ConversationExport, o: ExportOptions): string {
  return data.messages
    .map((m) => {
      const roleLine = o.includeRoles
        ? `<div class="role">${escapeHtml(m.authorLabel ?? m.role)}${
            o.includeModelLabels && m.model ? ` <small>${escapeHtml(m.model)}</small>` : ''
          }${o.includeTimestamps && m.createdAt ? ` <small>${escapeHtml(m.createdAt)}</small>` : ''}</div>`
        : '';
      return `<div class="msg ${m.role}">${roleLine}${blocksToHtml(m.blocks, o)}</div>`;
    })
    .join('\n');
}
