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

// ─── XML Escaping ───────────────────────────────────────────────────────────

/**
 * Escape special XML characters in text content.
 */
function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ─── Run Properties ─────────────────────────────────────────────────────────

/**
 * Accumulated run properties that can be combined from nested inline formatting.
 */
interface RunProperties {
  bold: boolean;
  italic: boolean;
  strikethrough: boolean;
  underline: boolean;
  inlineCode: boolean;
  inlineCodeStyle: string;
  hyperlink?: { href: string; title?: string };
}

function defaultRunProperties(): RunProperties {
  return {
    bold: false,
    italic: false,
    strikethrough: false,
    underline: false,
    inlineCode: false,
    inlineCodeStyle: '',
  };
}

/**
 * Serialize accumulated run properties into <w:rPr> XML.
 * Returns empty string if no properties are set.
 */
function renderRunProperties(props: RunProperties): string {
  const parts: string[] = [];

  if (props.inlineCode) {
    parts.push(`<w:rStyle w:val="${escapeXml(props.inlineCodeStyle)}"/>`);
    parts.push('<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>');
  }
  if (props.bold) {
    parts.push('<w:b/>');
  }
  if (props.italic) {
    parts.push('<w:i/>');
  }
  if (props.strikethrough) {
    parts.push('<w:strike/>');
  }
  if (props.underline) {
    parts.push('<w:u w:val="single"/>');
  }

  if (parts.length === 0) {
    return '';
  }
  return `<w:rPr>${parts.join('')}</w:rPr>`;
}

// ─── Context for rendering ──────────────────────────────────────────────────

interface RenderContext {
  settings: StyleMapping;
  diagnostics: DiagnosticMessage[];
  /** Counter for generating unique relationship IDs for hyperlinks */
  relationshipCounter: number;
  /** Collected hyperlink relationships for the relationships part */
  relationships: Array<{ id: string; href: string }>;
  /** Counter for numbering definitions (lists) */
  numberingCounter: number;
  /** Collected numbering definitions */
  numberingDefinitions: Array<{
    numId: number;
    ordered: boolean;
    start?: number;
  }>;
}

// ─── Inline Rendering ───────────────────────────────────────────────────────

/**
 * Render an array of inline nodes to OOXML runs, accumulating run properties
 * from parent formatting nodes.
 */
function renderInlines(
  inlines: IDMInline[],
  props: RunProperties,
  ctx: RenderContext
): string {
  return inlines.map((inline) => renderInline(inline, props, ctx)).join('');
}

/**
 * Render a single inline node.
 */
function renderInline(
  inline: IDMInline,
  props: RunProperties,
  ctx: RenderContext
): string {
  switch (inline.type) {
    case 'text':
      return renderTextRun(inline, props, ctx);
    case 'bold':
      return renderBold(inline, props, ctx);
    case 'italic':
      return renderItalic(inline, props, ctx);
    case 'strikethrough':
      return renderStrikethroughInline(inline, props, ctx);
    case 'underline':
      return renderUnderlineInline(inline, props, ctx);
    case 'inlineCode':
      return renderInlineCode(inline, props, ctx);
    case 'link':
      return renderLink(inline, props, ctx);
    case 'softBreak':
      return renderSoftBreak(props);
    case 'hardBreak':
      return renderHardBreak(props);
    default:
      return '';
  }
}

function renderTextRun(
  node: IDMText,
  props: RunProperties,
  _ctx: RenderContext
): string {
  const rPr = renderRunProperties(props);
  return `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(node.content)}</w:t></w:r>`;
}

function renderBold(
  node: IDMBold,
  props: RunProperties,
  ctx: RenderContext
): string {
  const newProps = { ...props, bold: true };
  return renderInlines(node.children, newProps, ctx);
}

function renderItalic(
  node: IDMItalic,
  props: RunProperties,
  ctx: RenderContext
): string {
  const newProps = { ...props, italic: true };
  return renderInlines(node.children, newProps, ctx);
}

function renderStrikethroughInline(
  node: IDMStrikethrough,
  props: RunProperties,
  ctx: RenderContext
): string {
  const newProps = { ...props, strikethrough: true };
  return renderInlines(node.children, newProps, ctx);
}

function renderUnderlineInline(
  node: IDMUnderline,
  props: RunProperties,
  ctx: RenderContext
): string {
  const newProps = { ...props, underline: true };
  return renderInlines(node.children, newProps, ctx);
}

function renderInlineCode(
  node: IDMInlineCode,
  props: RunProperties,
  _ctx: RenderContext
): string {
  const newProps = {
    ...props,
    inlineCode: true,
    inlineCodeStyle: _ctx.settings.inlineCode,
  };
  const rPr = renderRunProperties(newProps);
  return `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(node.content)}</w:t></w:r>`;
}

function renderLink(
  node: IDMLink,
  props: RunProperties,
  ctx: RenderContext
): string {
  ctx.relationshipCounter++;
  const rId = `rId${ctx.relationshipCounter}`;
  ctx.relationships.push({ id: rId, href: node.href });

  // Style link text with underline and blue color, plus any inherited properties
  const linkProps = { ...props, underline: true };
  const rPrParts: string[] = [];

  // Build rPr for hyperlink runs
  if (linkProps.inlineCode) {
    rPrParts.push(
      `<w:rStyle w:val="${escapeXml(linkProps.inlineCodeStyle)}"/>`
    );
    rPrParts.push(
      '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>'
    );
  }
  if (linkProps.bold) {
    rPrParts.push('<w:b/>');
  }
  if (linkProps.italic) {
    rPrParts.push('<w:i/>');
  }
  if (linkProps.strikethrough) {
    rPrParts.push('<w:strike/>');
  }
  rPrParts.push('<w:u w:val="single"/>');
  rPrParts.push('<w:color w:val="0563C1"/>');

  const rPrXml = `<w:rPr>${rPrParts.join('')}</w:rPr>`;

  // Render children inside the hyperlink, applying link styling
  const childRuns = node.children
    .map((child) => {
      if (child.type === 'text') {
        return `<w:r>${rPrXml}<w:t xml:space="preserve">${escapeXml(child.content)}</w:t></w:r>`;
      }
      // For nested formatting inside links, render normally but inherit link props
      return renderInline(child, linkProps, ctx);
    })
    .join('');

  return `<w:hyperlink r:id="${rId}">${childRuns}</w:hyperlink>`;
}

function renderSoftBreak(_props: RunProperties): string {
  // Soft break typically rendered as a space
  return `<w:r><w:t xml:space="preserve"> </w:t></w:r>`;
}

function renderHardBreak(_props: RunProperties): string {
  return `<w:r><w:br/></w:r>`;
}

// ─── Block Node Rendering ───────────────────────────────────────────────────

function renderNode(node: IDMNode, ctx: RenderContext, depth: number): string {
  switch (node.type) {
    case 'heading':
      return renderHeading(node, ctx);
    case 'paragraph':
      return renderParagraph(node, ctx);
    case 'list':
      return renderList(node, ctx, depth);
    case 'table':
      return renderTable(node, ctx);
    case 'codeBlock':
      return renderCodeBlock(node, ctx);
    case 'blockquote':
      return renderBlockQuote(node, ctx, depth);
    case 'horizontalRule':
      return renderHorizontalRule();
    case 'image':
      return renderImage(node, ctx);
    default:
      return '';
  }
}

function renderHeading(node: IDMHeading, ctx: RenderContext): string {
  const styleName =
    ctx.settings.heading[String(node.level)] || `Heading ${node.level}`;
  const runs = renderInlines(node.children, defaultRunProperties(), ctx);
  return `<w:p><w:pPr><w:pStyle w:val="${escapeXml(styleName)}"/></w:pPr>${runs}</w:p>`;
}

function renderParagraph(node: IDMParagraph, ctx: RenderContext): string {
  const styleName = ctx.settings.paragraph || 'Normal';
  const runs = renderInlines(node.children, defaultRunProperties(), ctx);
  return `<w:p><w:pPr><w:pStyle w:val="${escapeXml(styleName)}"/></w:pPr>${runs}</w:p>`;
}

// ─── Lists ──────────────────────────────────────────────────────────────────

function renderList(
  node: IDMList,
  ctx: RenderContext,
  depth: number
): string {
  // Allocate a numbering ID for this list
  ctx.numberingCounter++;
  const numId = ctx.numberingCounter;
  ctx.numberingDefinitions.push({
    numId,
    ordered: node.ordered,
    start: node.start,
  });

  return renderListItems(node.items, numId, node.ordered, 0, ctx, depth);
}

function renderListItems(
  items: IDMListItem[],
  numId: number,
  ordered: boolean,
  ilvl: number,
  ctx: RenderContext,
  depth: number
): string {
  let result = '';

  for (const item of items) {
    // Determine task list prefix
    let taskPrefix = '';
    if (item.checked === true) {
      taskPrefix = '\u2611 '; // checked box
    } else if (item.checked === false) {
      taskPrefix = '\u2610 '; // unchecked box
    }

    // Separate inline content (from paragraphs) and nested sublists
    for (const child of item.children) {
      if (child.type === 'paragraph') {
        const runs = renderInlines(
          child.children,
          defaultRunProperties(),
          ctx
        );
        const taskRun = taskPrefix
          ? `<w:r><w:t xml:space="preserve">${escapeXml(taskPrefix)}</w:t></w:r>`
          : '';
        result += `<w:p><w:pPr><w:pStyle w:val="${escapeXml(ctx.settings.paragraph || 'Normal')}"/><w:numPr><w:ilvl w:val="${ilvl}"/><w:numId w:val="${numId}"/></w:numPr></w:pPr>${taskRun}${runs}</w:p>`;
        // Only add task prefix to the first paragraph
        taskPrefix = '';
      } else if (child.type === 'list') {
        // Nested list: increment indent level
        result += renderListItems(
          child.items,
          numId,
          child.ordered,
          ilvl + 1,
          ctx,
          depth + 1
        );
      } else {
        // Other block-level content inside list items
        result += renderNode(child, ctx, depth + 1);
      }
    }
  }

  return result;
}

// ─── Tables ─────────────────────────────────────────────────────────────────

function renderTable(node: IDMTable, ctx: RenderContext): string {
  const tableStyle = ctx.settings.table || 'Table Grid';

  // Table properties
  const tblPr = `<w:tblPr><w:tblStyle w:val="${escapeXml(tableStyle)}"/><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/></w:tblBorders><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr>`;

  // Render header rows
  let headerXml = '';
  for (const headerRow of node.headers) {
    headerXml += renderTableRow(headerRow, ctx, true, node.columnAlignments);
  }

  // Render body rows
  let bodyXml = '';
  for (const row of node.rows) {
    bodyXml += renderTableRow(row, ctx, false, node.columnAlignments);
  }

  return `<w:tbl>${tblPr}${headerXml}${bodyXml}</w:tbl>`;
}

function renderTableRow(
  cells: IDMTableCell[],
  ctx: RenderContext,
  isHeader: boolean,
  columnAlignments?: ('left' | 'center' | 'right' | null)[]
): string {
  let trPr = '';
  if (isHeader) {
    trPr = '<w:trPr><w:tblHeader/></w:trPr>';
  }

  const cellsXml = cells
    .map((cell, index) => renderTableCell(cell, ctx, isHeader, columnAlignments, index))
    .join('');

  return `<w:tr>${trPr}${cellsXml}</w:tr>`;
}

function renderTableCell(
  cell: IDMTableCell,
  ctx: RenderContext,
  isHeader: boolean,
  columnAlignments?: ('left' | 'center' | 'right' | null)[],
  colIndex?: number
): string {
  const tcPr = '<w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>';

  // Determine paragraph alignment from column alignment
  let alignXml = '';
  if (columnAlignments && colIndex !== undefined && columnAlignments[colIndex]) {
    const align = columnAlignments[colIndex];
    if (align === 'center') {
      alignXml = '<w:jc w:val="center"/>';
    } else if (align === 'right') {
      alignXml = '<w:jc w:val="right"/>';
    } else if (align === 'left') {
      alignXml = '<w:jc w:val="left"/>';
    }
  }

  const baseProps = isHeader
    ? { ...defaultRunProperties(), bold: true }
    : defaultRunProperties();
  const runs = renderInlines(cell.children, baseProps, ctx);

  const pPr = alignXml
    ? `<w:pPr>${alignXml}</w:pPr>`
    : '';

  return `<w:tc>${tcPr}<w:p>${pPr}${runs}</w:p></w:tc>`;
}

// ─── Code Block ─────────────────────────────────────────────────────────────

function renderCodeBlock(node: IDMCodeBlock, ctx: RenderContext): string {
  const styleName = ctx.settings.codeBlock || 'Code Block';

  // Split content by newlines and render each line, using <w:br/> for line breaks
  // within a single paragraph to preserve whitespace.
  const lines = node.content.split('\n');

  // Remove trailing empty line if present (common in code blocks)
  if (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  let runsXml = '';
  for (let i = 0; i < lines.length; i++) {
    if (i > 0) {
      runsXml += '<w:r><w:br/></w:r>';
    }
    runsXml += `<w:r><w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/></w:rPr><w:t xml:space="preserve">${escapeXml(lines[i])}</w:t></w:r>`;
  }

  if (node.language) {
    ctx.diagnostics.push({
      severity: 'info',
      message: `Code block language "${node.language}" noted; syntax highlighting is not supported in OOXML output.`,
    });
  }

  return `<w:p><w:pPr><w:pStyle w:val="${escapeXml(styleName)}"/></w:pPr>${runsXml}</w:p>`;
}

// ─── Block Quote ────────────────────────────────────────────────────────────

function renderBlockQuote(
  node: IDMBlockQuote,
  ctx: RenderContext,
  depth: number
): string {
  const styleName = ctx.settings.blockquote || 'Quote';

  // Render each child node. For paragraphs, apply blockquote style and indentation.
  // For other block types, render them normally (they appear within the blockquote).
  let result = '';
  for (const child of node.children) {
    if (child.type === 'paragraph') {
      const runs = renderInlines(
        child.children,
        defaultRunProperties(),
        ctx
      );
      result += `<w:p><w:pPr><w:pStyle w:val="${escapeXml(styleName)}"/><w:ind w:left="720"/></w:pPr>${runs}</w:p>`;
    } else {
      result += renderNode(child, ctx, depth + 1);
    }
  }
  return result;
}

// ─── Horizontal Rule ────────────────────────────────────────────────────────

function renderHorizontalRule(): string {
  return '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="auto"/></w:pBdr></w:pPr></w:p>';
}

// ─── Image ──────────────────────────────────────────────────────────────────

function renderImage(node: IDMImage, ctx: RenderContext): string {
  const alt = node.alt || 'image';

  ctx.diagnostics.push({
    severity: 'warning',
    message: `Image "${alt}" (src: ${node.src}) requires runtime insertion via Office.js. A placeholder has been generated.`,
  });

  return `<w:p><w:r><w:t xml:space="preserve">[Image: ${escapeXml(alt)}]</w:t></w:r></w:p>`;
}

// ─── Numbering Definitions Part ─────────────────────────────────────────────

function renderNumberingPart(
  definitions: Array<{ numId: number; ordered: boolean; start?: number }>
): string {
  if (definitions.length === 0) {
    return '';
  }

  let abstractNums = '';
  let nums = '';

  for (const def of definitions) {
    const abstractNumId = def.numId;

    // Generate 9 levels of numbering (0-8 for deep nesting)
    let levels = '';
    for (let lvl = 0; lvl <= 8; lvl++) {
      if (def.ordered) {
        const start = lvl === 0 && def.start !== undefined ? def.start : 1;
        levels += `<w:lvl w:ilvl="${lvl}"><w:start w:val="${start}"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%${lvl + 1}."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 * (lvl + 1)}" w:hanging="360"/></w:pPr></w:lvl>`;
      } else {
        levels += `<w:lvl w:ilvl="${lvl}"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\u2022"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 * (lvl + 1)}" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Symbol" w:hAnsi="Symbol" w:hint="default"/></w:rPr></w:lvl>`;
      }
    }

    abstractNums += `<w:abstractNum w:abstractNumId="${abstractNumId}">${levels}</w:abstractNum>`;
    nums += `<w:num w:numId="${def.numId}"><w:abstractNumId w:val="${abstractNumId}"/></w:num>`;
  }

  return `<pkg:part pkg:name="/word/numbering.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"><pkg:xmlData><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${abstractNums}${nums}</w:numbering></pkg:xmlData></pkg:part>`;
}

// ─── Relationships Part ─────────────────────────────────────────────────────

function renderRelationshipsPart(
  relationships: Array<{ id: string; href: string }>
): string {
  if (relationships.length === 0) {
    return '';
  }

  const rels = relationships
    .map(
      (rel) =>
        `<Relationship Id="${escapeXml(rel.id)}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escapeXml(rel.href)}" TargetMode="External"/>`
    )
    .join('');

  return `<pkg:part pkg:name="/word/_rels/document.xml.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships></pkg:xmlData></pkg:part>`;
}

// ─── Main Export ────────────────────────────────────────────────────────────

/**
 * Render an IDM document to OOXML (Office Open XML WordprocessingML) suitable
 * for insertion into a Word document via `Word.Range.insertOoxml()`.
 *
 * This function is pure and deterministic: the same input document and settings
 * will always produce the same output string.
 *
 * @param document - The intermediate document model to render
 * @param settings - Style mapping configuration
 * @returns RenderResult with the ooxml field set
 */
export function renderToOoxml(
  document: IDMDocument,
  settings: StyleMapping
): RenderResult {
  const ctx: RenderContext = {
    settings,
    diagnostics: [],
    relationshipCounter: 0,
    relationships: [],
    numberingCounter: 0,
    numberingDefinitions: [],
  };

  // Render all block-level nodes
  let bodyContent = '';
  for (const node of document.nodes) {
    bodyContent += renderNode(node, ctx, 0);
  }

  // Build the relationships part if any hyperlinks exist
  const relsPart = renderRelationshipsPart(ctx.relationships);

  // Build the numbering part if any lists exist
  const numberingPart = renderNumberingPart(ctx.numberingDefinitions);

  // Assemble the complete OOXML package
  const ooxml =
    `<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">` +
    relsPart +
    numberingPart +
    `<pkg:part pkg:name="/word/document.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml">` +
    `<pkg:xmlData>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<w:body>` +
    bodyContent +
    `</w:body>` +
    `</w:document>` +
    `</pkg:xmlData>` +
    `</pkg:part>` +
    `</pkg:package>`;

  return {
    ooxml,
    html: undefined,
    diagnostics: ctx.diagnostics,
  };
}
