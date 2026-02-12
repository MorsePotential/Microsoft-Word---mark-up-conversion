import {
  IDMDocument,
  IDMNode,
  IDMInline,
  IDMHeading,
  IDMParagraph,
  IDMList,
  IDMListItem,
  IDMTable,
  IDMTableCell,
  IDMCodeBlock,
  IDMBlockQuote,
  IDMImage,
  IDMText,
  IDMBold,
  IDMItalic,
  IDMStrikethrough,
  IDMUnderline,
  IDMInlineCode,
  IDMLink,
} from '../../types/idm';
import { StyleMapping } from '../../types/settings';
import { RenderResult } from '../../types/renderer';
import { DiagnosticMessage } from '../../types/diagnostics';

// ---------- Security Utilities ----------

const ALLOWED_URL_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:'];
const DANGEROUS_URL_PROTOCOLS = ['javascript:', 'data:', 'vbscript:'];

/**
 * HTML-escape all special characters to prevent XSS.
 * Handles &, <, >, ", and '.
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validate a URL for safe use in href/src attributes.
 * Returns the sanitized URL if safe, or null if dangerous.
 */
function validateUrl(url: string): string | null {
  const trimmed = url.trim();

  // Reject empty URLs
  if (!trimmed) {
    return null;
  }

  // Check for dangerous protocols (case-insensitive)
  const lower = trimmed.toLowerCase();
  for (const protocol of DANGEROUS_URL_PROTOCOLS) {
    if (lower.startsWith(protocol)) {
      return null;
    }
  }

  // Try to parse as absolute URL
  try {
    const parsed = new URL(trimmed);
    if (ALLOWED_URL_PROTOCOLS.includes(parsed.protocol)) {
      return trimmed;
    }
    // Unknown protocol - reject
    return null;
  } catch {
    // Not a valid absolute URL - treat as relative URL (allowed)
    // But still reject if it looks like it has a dangerous scheme
    if (/^[a-zA-Z][a-zA-Z0-9+\-.]*:/.test(trimmed)) {
      // Has a scheme but not one we allow
      const colonIndex = trimmed.indexOf(':');
      const scheme = trimmed.substring(0, colonIndex + 1).toLowerCase();
      if (!ALLOWED_URL_PROTOCOLS.includes(scheme)) {
        return null;
      }
    }
    return trimmed;
  }
}

/**
 * Escape a string for use in an HTML attribute value.
 * The value will be placed inside double quotes.
 */
function escapeAttribute(value: string): string {
  return escapeHtml(value);
}

// ---------- Rendering Context ----------

interface RenderContext {
  diagnostics: DiagnosticMessage[];
}

// ---------- Node Rendering ----------

function renderInline(node: IDMInline, ctx: RenderContext): string {
  switch (node.type) {
    case 'text':
      return renderText(node);
    case 'bold':
      return renderBold(node, ctx);
    case 'italic':
      return renderItalic(node, ctx);
    case 'strikethrough':
      return renderStrikethrough(node, ctx);
    case 'underline':
      return renderUnderline(node, ctx);
    case 'inlineCode':
      return renderInlineCode(node);
    case 'link':
      return renderLink(node, ctx);
    case 'softBreak':
      return renderSoftBreak();
    case 'hardBreak':
      return renderHardBreak();
    default: {
      // Exhaustive check - should never happen with proper types
      const _exhaustive: never = node;
      ctx.diagnostics.push({
        severity: 'warning',
        message: `Unknown inline node type: ${((_exhaustive) as { type: string }).type}`,
      });
      return '';
    }
  }
}

function renderInlineChildren(children: IDMInline[], ctx: RenderContext): string {
  return children.map((child) => renderInline(child, ctx)).join('');
}

function renderText(node: IDMText): string {
  return escapeHtml(node.content);
}

function renderBold(node: IDMBold, ctx: RenderContext): string {
  return `<strong>${renderInlineChildren(node.children, ctx)}</strong>`;
}

function renderItalic(node: IDMItalic, ctx: RenderContext): string {
  return `<em>${renderInlineChildren(node.children, ctx)}</em>`;
}

function renderStrikethrough(node: IDMStrikethrough, ctx: RenderContext): string {
  return `<s>${renderInlineChildren(node.children, ctx)}</s>`;
}

function renderUnderline(node: IDMUnderline, ctx: RenderContext): string {
  return `<u>${renderInlineChildren(node.children, ctx)}</u>`;
}

function renderInlineCode(node: IDMInlineCode): string {
  return `<code>${escapeHtml(node.content)}</code>`;
}

function renderLink(node: IDMLink, ctx: RenderContext): string {
  const safeUrl = validateUrl(node.href);
  if (safeUrl === null) {
    ctx.diagnostics.push({
      severity: 'warning',
      message: `Rejected unsafe URL in link: ${node.href}`,
    });
    // Render the link text as plain content with a safe href
    const content = renderInlineChildren(node.children, ctx);
    return `<a href="#">${content}</a>`;
  }

  const titleAttr = node.title ? ` title="${escapeAttribute(node.title)}"` : '';
  const content = renderInlineChildren(node.children, ctx);
  return `<a href="${escapeAttribute(safeUrl)}"${titleAttr}>${content}</a>`;
}

function renderSoftBreak(): string {
  return '\n';
}

function renderHardBreak(): string {
  return '<br/>';
}

function renderNode(node: IDMNode, ctx: RenderContext): string {
  switch (node.type) {
    case 'heading':
      return renderHeading(node, ctx);
    case 'paragraph':
      return renderParagraph(node, ctx);
    case 'list':
      return renderList(node, ctx);
    case 'table':
      return renderTable(node, ctx);
    case 'codeBlock':
      return renderCodeBlock(node);
    case 'blockquote':
      return renderBlockQuote(node, ctx);
    case 'horizontalRule':
      return renderHorizontalRule();
    case 'image':
      return renderImage(node, ctx);
    default: {
      const _exhaustive: never = node;
      ctx.diagnostics.push({
        severity: 'warning',
        message: `Unknown node type: ${((_exhaustive) as { type: string }).type}`,
      });
      return '';
    }
  }
}

function renderHeading(node: IDMHeading, ctx: RenderContext): string {
  const tag = `h${node.level}`;
  const content = renderInlineChildren(node.children, ctx);
  return `<${tag}>${content}</${tag}>`;
}

function renderParagraph(node: IDMParagraph, ctx: RenderContext): string {
  const content = renderInlineChildren(node.children, ctx);
  return `<p>${content}</p>`;
}

function renderList(node: IDMList, ctx: RenderContext): string {
  const tag = node.ordered ? 'ol' : 'ul';
  const startAttr = node.ordered && node.start !== undefined && node.start !== 1
    ? ` start="${node.start}"`
    : '';
  const items = node.items.map((item) => renderListItem(item, ctx)).join('');
  return `<${tag}${startAttr}>${items}</${tag}>`;
}

function renderListItem(node: IDMListItem, ctx: RenderContext): string {
  const checkbox = renderCheckbox(node);
  const content = node.children.map((child) => renderNode(child, ctx)).join('');
  return `<li>${checkbox}${content}</li>`;
}

function renderCheckbox(node: IDMListItem): string {
  if (node.checked === undefined) {
    return '';
  }
  if (node.checked) {
    return '<input type="checkbox" disabled checked/> ';
  }
  return '<input type="checkbox" disabled/> ';
}

function renderTable(node: IDMTable, ctx: RenderContext): string {
  let html = '<table>';

  // Render thead
  if (node.headers.length > 0) {
    html += '<thead>';
    for (const headerRow of node.headers) {
      html += '<tr>';
      for (let i = 0; i < headerRow.length; i++) {
        const alignAttr = getAlignmentAttr(node.columnAlignments, i);
        const content = renderTableCellContent(headerRow[i], ctx);
        html += `<th${alignAttr}>${content}</th>`;
      }
      html += '</tr>';
    }
    html += '</thead>';
  }

  // Render tbody
  if (node.rows.length > 0) {
    html += '<tbody>';
    for (const row of node.rows) {
      html += '<tr>';
      for (let i = 0; i < row.length; i++) {
        const alignAttr = getAlignmentAttr(node.columnAlignments, i);
        const content = renderTableCellContent(row[i], ctx);
        html += `<td${alignAttr}>${content}</td>`;
      }
      html += '</tr>';
    }
    html += '</tbody>';
  }

  html += '</table>';
  return html;
}

function getAlignmentAttr(alignments: ('left' | 'center' | 'right' | null)[] | undefined, index: number): string {
  if (!alignments || index >= alignments.length || alignments[index] === null) {
    return '';
  }
  return ` style="text-align: ${alignments[index]}"`;
}

function renderTableCellContent(cell: IDMTableCell, ctx: RenderContext): string {
  return renderInlineChildren(cell.children, ctx);
}

function renderCodeBlock(node: IDMCodeBlock): string {
  const langClass = node.language ? ` class="language-${escapeAttribute(node.language)}"` : '';
  const content = escapeHtml(node.content);
  return `<pre><code${langClass}>${content}</code></pre>`;
}

function renderBlockQuote(node: IDMBlockQuote, ctx: RenderContext): string {
  const content = node.children.map((child) => renderNode(child, ctx)).join('');
  return `<blockquote>${content}</blockquote>`;
}

function renderHorizontalRule(): string {
  return '<hr/>';
}

function renderImage(node: IDMImage, ctx: RenderContext): string {
  const safeUrl = validateUrl(node.src);
  if (safeUrl === null) {
    ctx.diagnostics.push({
      severity: 'warning',
      message: `Rejected unsafe URL in image: ${node.src}`,
    });
    return '';
  }

  const altAttr = ` alt="${escapeAttribute(node.alt)}"`;
  const titleAttr = node.title ? ` title="${escapeAttribute(node.title)}"` : '';
  return `<img src="${escapeAttribute(safeUrl)}"${altAttr}${titleAttr}/>`;
}

// ---------- Main Export ----------

/**
 * Renders an IDM document to sanitized HTML string.
 * This is a pure, deterministic function with no side effects.
 *
 * @param document - The intermediate document model to render
 * @param _settings - Style mapping configuration (reserved for future use in HTML mode)
 * @returns RenderResult with html field set and diagnostics
 */
export function renderToHtml(document: IDMDocument, _settings?: StyleMapping): RenderResult {
  const ctx: RenderContext = {
    diagnostics: [],
  };

  const html = document.nodes.map((node) => renderNode(node, ctx)).join('');

  return {
    html: html,
    ooxml: undefined,
    diagnostics: ctx.diagnostics,
  };
}
