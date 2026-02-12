import { ASTNode } from '../types/ast';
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
  IDMHorizontalRule,
  IDMImage,
  IDMText,
  IDMBold,
  IDMItalic,
  IDMStrikethrough,
  IDMUnderline,
  IDMInlineCode,
  IDMLink,
  IDMSoftBreak,
  IDMHardBreak,
} from '../types/idm';
import { StyleMapping } from '../types/settings';
import { DiagnosticMessage } from '../types/diagnostics';

/**
 * Transforms an AST (Abstract Syntax Tree) produced by the parser into
 * an Intermediate Document Model (IDM) suitable for the renderer.
 *
 * This function is pure — no side effects, deterministic output.
 * The `settings` parameter is accepted for future style-mapping use
 * but does not affect the structural transformation.
 */
export function transformToIDM(
  ast: ASTNode,
  _settings: StyleMapping
): { document: IDMDocument; diagnostics: DiagnosticMessage[] } {
  const diagnostics: DiagnosticMessage[] = [];
  const nodes = transformBlockChildren(ast.children ?? [], diagnostics);
  return {
    document: { nodes },
    diagnostics,
  };
}

// ---------------------------------------------------------------------------
// Block-level transformation
// ---------------------------------------------------------------------------

function transformBlockChildren(
  children: ASTNode[],
  diagnostics: DiagnosticMessage[]
): IDMNode[] {
  const result: IDMNode[] = [];
  for (const child of children) {
    const node = transformBlockNode(child, diagnostics);
    if (node !== null) {
      result.push(node);
    }
  }
  return result;
}

function transformBlockNode(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMNode | null {
  switch (node.type) {
    case 'heading':
      return transformHeading(node, diagnostics);
    case 'paragraph':
      return transformParagraph(node, diagnostics);
    case 'orderedList':
      return transformList(node, true, diagnostics);
    case 'unorderedList':
      return transformList(node, false, diagnostics);
    case 'table':
      return transformTable(node, diagnostics);
    case 'codeBlock':
      return transformCodeBlock(node);
    case 'blockquote':
      return transformBlockQuote(node, diagnostics);
    case 'horizontalRule':
      return transformHorizontalRule();
    case 'image':
      return transformImage(node);
    default:
      diagnostics.push({
        severity: 'warning',
        message: `Unknown AST node type "${node.type}" — skipping.`,
        line: node.position?.start.line,
        column: node.position?.start.column,
      });
      return null;
  }
}

// ---------------------------------------------------------------------------
// Heading
// ---------------------------------------------------------------------------

function transformHeading(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMHeading {
  const level = clampHeadingLevel(node.level ?? 1);
  return {
    type: 'heading',
    level,
    children: transformInlineChildren(node.children ?? [], diagnostics),
  };
}

function clampHeadingLevel(level: number): 1 | 2 | 3 | 4 | 5 | 6 {
  const clamped = Math.max(1, Math.min(6, Math.round(level)));
  return clamped as 1 | 2 | 3 | 4 | 5 | 6;
}

// ---------------------------------------------------------------------------
// Paragraph
// ---------------------------------------------------------------------------

function transformParagraph(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMParagraph {
  return {
    type: 'paragraph',
    children: transformInlineChildren(node.children ?? [], diagnostics),
  };
}

// ---------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------

function transformList(
  node: ASTNode,
  ordered: boolean,
  diagnostics: DiagnosticMessage[]
): IDMList {
  const items: IDMListItem[] = [];
  for (const child of node.children ?? []) {
    if (child.type === 'listItem' || child.type === 'taskListItem') {
      items.push(transformListItem(child, diagnostics));
    }
  }
  const list: IDMList = {
    type: 'list',
    ordered,
    items,
  };
  if (ordered && node.start !== undefined) {
    list.start = node.start;
  }
  return list;
}

function transformListItem(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMListItem {
  const blockChildren: IDMNode[] = [];
  const pendingInlines: ASTNode[] = [];

  for (const child of node.children ?? []) {
    if (isInlineType(child.type)) {
      pendingInlines.push(child);
    } else {
      // Flush any accumulated inlines as a paragraph before the block node
      if (pendingInlines.length > 0) {
        blockChildren.push({
          type: 'paragraph',
          children: transformInlineChildren(pendingInlines, diagnostics),
        } as IDMParagraph);
        pendingInlines.length = 0;
      }
      const blockNode = transformBlockNode(child, diagnostics);
      if (blockNode !== null) {
        blockChildren.push(blockNode);
      }
    }
  }

  // Flush remaining inlines
  if (pendingInlines.length > 0) {
    blockChildren.push({
      type: 'paragraph',
      children: transformInlineChildren(pendingInlines, diagnostics),
    } as IDMParagraph);
  }

  const item: IDMListItem = {
    type: 'listItem',
    children: blockChildren,
  };
  if (node.type === 'taskListItem') {
    item.checked = node.checked ?? false;
  }
  return item;
}

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

function transformTable(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMTable {
  const rows = node.children ?? [];

  // Determine maximum column count across all rows
  let maxCols = 0;
  for (const row of rows) {
    const cellCount = (row.children ?? []).length;
    if (cellCount > maxCols) maxCols = cellCount;
  }

  // First row is the header row; remaining rows are body rows
  const headers: IDMTableCell[][] = [];
  const bodyRows: IDMTableCell[][] = [];

  for (let i = 0; i < rows.length; i++) {
    const cells = transformTableRow(rows[i], maxCols, diagnostics);
    if (i === 0) {
      headers.push(cells);
    } else {
      bodyRows.push(cells);
    }
  }

  const table: IDMTable = {
    type: 'table',
    headers,
    rows: bodyRows,
  };

  if (node.align) {
    table.columnAlignments = node.align;
  }

  return table;
}

function transformTableRow(
  row: ASTNode,
  maxCols: number,
  diagnostics: DiagnosticMessage[]
): IDMTableCell[] {
  const cells: IDMTableCell[] = [];
  for (const cellNode of row.children ?? []) {
    cells.push(transformTableCell(cellNode, diagnostics));
  }
  // Pad short rows with empty cells
  while (cells.length < maxCols) {
    cells.push({ type: 'tableCell', children: [] });
  }
  return cells;
}

function transformTableCell(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMTableCell {
  return {
    type: 'tableCell',
    children: transformInlineChildren(node.children ?? [], diagnostics),
  };
}

// ---------------------------------------------------------------------------
// Code block
// ---------------------------------------------------------------------------

function transformCodeBlock(node: ASTNode): IDMCodeBlock {
  const block: IDMCodeBlock = {
    type: 'codeBlock',
    content: node.content ?? '',
  };
  if (node.language) {
    block.language = node.language;
  }
  return block;
}

// ---------------------------------------------------------------------------
// Block quote
// ---------------------------------------------------------------------------

function transformBlockQuote(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMBlockQuote {
  return {
    type: 'blockquote',
    children: transformBlockChildren(node.children ?? [], diagnostics),
  };
}

// ---------------------------------------------------------------------------
// Horizontal rule
// ---------------------------------------------------------------------------

function transformHorizontalRule(): IDMHorizontalRule {
  return { type: 'horizontalRule' };
}

// ---------------------------------------------------------------------------
// Image (block-level)
// ---------------------------------------------------------------------------

function transformImage(node: ASTNode): IDMImage {
  const img: IDMImage = {
    type: 'image',
    src: node.src ?? '',
    alt: node.alt ?? '',
  };
  if (node.title) {
    img.title = node.title;
  }
  return img;
}

// ---------------------------------------------------------------------------
// Inline-level transformation
// ---------------------------------------------------------------------------

function transformInlineChildren(
  children: ASTNode[],
  diagnostics: DiagnosticMessage[]
): IDMInline[] {
  const result: IDMInline[] = [];
  for (const child of children) {
    const inline = transformInlineNode(child, diagnostics);
    if (inline !== null) {
      result.push(inline);
    }
  }
  return result;
}

function transformInlineNode(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMInline | null {
  switch (node.type) {
    case 'text':
      return transformText(node);
    case 'strong':
      return transformBold(node, diagnostics);
    case 'emphasis':
      return transformItalic(node, diagnostics);
    case 'strikethrough':
      return transformStrikethrough(node, diagnostics);
    case 'underline':
      return transformUnderline(node, diagnostics);
    case 'inlineCode':
      return transformInlineCode(node);
    case 'link':
      return transformLink(node, diagnostics);
    case 'softBreak':
      return transformSoftBreak();
    case 'hardBreak':
      return transformHardBreak();
    case 'image':
      // Image can appear inline in some parsers; emit info diagnostic
      // and render alt text as a fallback.
      diagnostics.push({
        severity: 'info',
        message: `Inline image encountered — images are best handled as block-level nodes.`,
        line: node.position?.start.line,
        column: node.position?.start.column,
      });
      return {
        type: 'text',
        content: node.alt ?? '',
      };
    default:
      diagnostics.push({
        severity: 'warning',
        message: `Unknown inline AST node type "${node.type}" — skipping.`,
        line: node.position?.start.line,
        column: node.position?.start.column,
      });
      return null;
  }
}

// ---------------------------------------------------------------------------
// Individual inline transformers
// ---------------------------------------------------------------------------

function transformText(node: ASTNode): IDMText {
  return {
    type: 'text',
    content: node.content ?? '',
  };
}

function transformBold(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMBold {
  return {
    type: 'bold',
    children: transformInlineChildren(node.children ?? [], diagnostics),
  };
}

function transformItalic(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMItalic {
  return {
    type: 'italic',
    children: transformInlineChildren(node.children ?? [], diagnostics),
  };
}

function transformStrikethrough(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMStrikethrough {
  return {
    type: 'strikethrough',
    children: transformInlineChildren(node.children ?? [], diagnostics),
  };
}

function transformUnderline(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMUnderline {
  return {
    type: 'underline',
    children: transformInlineChildren(node.children ?? [], diagnostics),
  };
}

function transformInlineCode(node: ASTNode): IDMInlineCode {
  return {
    type: 'inlineCode',
    content: node.content ?? '',
  };
}

function transformLink(
  node: ASTNode,
  diagnostics: DiagnosticMessage[]
): IDMLink {
  const link: IDMLink = {
    type: 'link',
    href: node.href ?? '',
    children: transformInlineChildren(node.children ?? [], diagnostics),
  };
  if (node.title) {
    link.title = node.title;
  }
  return link;
}

function transformSoftBreak(): IDMSoftBreak {
  return { type: 'softBreak' };
}

function transformHardBreak(): IDMHardBreak {
  return { type: 'hardBreak' };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const INLINE_TYPES = new Set([
  'text',
  'strong',
  'emphasis',
  'strikethrough',
  'underline',
  'inlineCode',
  'link',
  'softBreak',
  'hardBreak',
  'image',
]);

function isInlineType(type: string): boolean {
  return INLINE_TYPES.has(type);
}
