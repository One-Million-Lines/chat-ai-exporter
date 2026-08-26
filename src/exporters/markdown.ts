import type { ExportOptions } from '../core/options';
import { baseNameFor } from '../core/filename';
import { t } from '../core/i18n';
import type { ContentBlock, ConversationExport } from '../core/schema';
import { buildMeta, makeResult, titleFor, type ExportResult } from './types';

/** Renders the canonical model to GitHub-Flavored Markdown. */
export function exportMarkdown(data: ConversationExport, o: ExportOptions): ExportResult {
  const out: string[] = [];

  // Optional YAML front matter.
  const fm: string[] = ['---'];
  fm.push(`title: ${yaml(titleFor(data, o))}`);
  fm.push(`provider: ${data.source.provider}`);
  if (o.includeSourceUrl) fm.push(`source: ${yaml(data.source.url)}`);
  if (o.includeModelLabels && data.models.length) fm.push(`models: [${data.models.map(yaml).join(', ')}]`);
  if (o.includeExportDate) fm.push(`exported: ${data.source.exportedAt}`);
  fm.push('---', '');
  out.push(fm.join('\n'));

  out.push(`# ${titleFor(data, o)}\n`);

  for (const meta of buildMeta(data, o)) {
    out.push(`> **${meta.label}:** ${meta.value}`);
  }
  out.push('');

  data.messages.forEach((m, i) => {
    if (o.includeRoles) {
      const modelTag = o.includeModelLabels && m.model ? ` · ${m.model}` : '';
      out.push(`## ${m.authorLabel ?? m.role}${modelTag}`);
    }
    if (o.includeTimestamps && m.createdAt) out.push(`*${m.createdAt}*\n`);
    out.push(renderBlocks(m.blocks, o));
    if (i < data.messages.length - 1) out.push('\n---\n');
  });

  const base = baseNameFor(data, o.filenameTemplate);
  return makeResult([out.join('\n')], 'text/markdown;charset=utf-8', `${base}.md`);
}

function renderBlocks(blocks: ContentBlock[], o: ExportOptions, depth = 0): string {
  return blocks
    .map((b) => renderBlock(b, o, depth))
    .filter((s) => s.trim() !== '')
    .join('\n\n');
}

function renderBlock(block: ContentBlock, o: ExportOptions, depth: number): string {
  switch (block.type) {
    case 'paragraph':
      return block.text;
    case 'heading':
      return `${'#'.repeat(Math.min(6, block.level + 2))} ${block.text}`;
    case 'quote':
      return block.text
        .split('\n')
        .map((l) => `> ${l}`)
        .join('\n');
    case 'code':
      return '```' + (block.language ?? '') + '\n' + block.code + '\n```';
    case 'list':
      return renderList(block, o, depth);
    case 'table':
      return renderTable(block.header, block.rows);
    case 'math':
      return block.display ? `$$\n${block.tex}\n$$` : `$${block.tex}$`;
    case 'image':
      return o.includeImages ? `![${block.alt ?? ''}](${block.src})` : '';
    case 'file':
      return o.includeAttachments ? `📎 [${block.name}](${block.src ?? '#'})` : '';
    case 'citation':
      if (!o.includeCitations) return '';
      return block.citations
        .map((c, i) => `[${c.label ?? i + 1}] [${c.title ?? c.url}](${c.url})`)
        .join('\n');
    case 'artifact':
      return `> **${t('blockArtifact')}${block.title ? ': ' + block.title : ''}**\n\n` + renderBlocks(block.blocks, o, depth);
    case 'tool_call':
      return o.includeToolOutput ? '```\n' + `${t('blockTool')}: ${block.name ?? ''}\n${block.input ?? ''}` + '\n```' : '';
    case 'tool_result':
      return o.includeToolOutput ? renderBlocks(block.blocks, o, depth) : '';
    case 'reasoning':
      return o.includeReasoning
        ? `<details><summary>${block.label ?? t('reasoning')}</summary>\n\n${renderBlocks(block.blocks, o, depth)}\n\n</details>`
        : '';
    case 'divider':
      return '---';
    case 'unknown':
      return block.text;
    default:
      return '';
  }
}

function renderList(
  block: Extract<ContentBlock, { type: 'list' }>,
  o: ExportOptions,
  depth: number,
): string {
  const pad = '  '.repeat(depth);
  return block.items
    .map((it, i) => {
      const marker = block.ordered ? `${i + 1}.` : '-';
      let line = `${pad}${marker} ${it.text}`;
      if (it.children?.length) {
        line += '\n' + it.children.map((c) => renderList(c, o, depth + 1)).join('\n');
      }
      return line;
    })
    .join('\n');
}

function renderTable(header: string[], rows: string[][]): string {
  const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const head = `| ${header.map(esc).join(' | ')} |`;
  const sep = `| ${header.map(() => '---').join(' | ')} |`;
  const body = rows.map((r) => `| ${r.map(esc).join(' | ')} |`).join('\n');
  return [head, sep, body].join('\n');
}

function yaml(v: string): string {
  if (/[:#\-?\[\]{}&*!|>'"%@`]/.test(v) || v.includes('\n')) {
    return JSON.stringify(v);
  }
  return v;
}
