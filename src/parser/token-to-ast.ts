import type MarkdownIt from 'markdown-it';
import type { ASTNode } from '../types/ast';
import type { DiagnosticMessage } from '../types/diagnostics';

type Token = MarkdownIt.Token;

/**
 * Helper to extract an attribute value from a markdown-it token.
 */
function getAttr(token: Token, name: string): string | null {
  if (!token.attrs) return null;
  for (const [key, value] of token.attrs) {
    if (key === name) return value;
  }
  return null;
}

/**
 * Extract alignment from a th_open or td_open token's style attribute.
 * Returns 'left', 'center', 'right', or null.
 */
function extractAlign(token: Token): 'left' | 'center' | 'right' | null {
  const style = getAttr(token, 'style');
  if (!style) return null;
  if (style.includes('text-align:left')) return 'left';
  if (style.includes('text-align:center')) return 'center';
  if (style.includes('text-align:right')) return 'right';
  return null;
}

/**
 * Determine if a list_item token represents a task list item.
 * The markdown-it-task-lists plugin adds class="task-list-item" to list items.
 */
function isTaskListItem(token: Token): boolean {
  const cls = getAttr(token, 'class');
  return cls !== null && cls.includes('task-list-item');
}

/**
 * Determine if a task list item is checked.
 * The plugin inserts an html_inline token with checked="" for checked items.
 */
function isTaskChecked(inlineChildren: Token[]): boolean {
  for (const child of inlineChildren) {
    if (child.type === 'html_inline' && child.content.includes('checked')) {
      return true;
    }
  }
  return false;
}

/**
 * Build position object from a token's map property.
 * markdown-it map is [startLine, endLine] (0-based).
 * We convert to 1-based line numbers.
 */
function buildPosition(token: Token): ASTNode['position'] | undefined {
  if (token.map) {
    return {
      start: { line: token.map[0] + 1, column: 1 },
      end: { line: token.map[1] + 1, column: 1 },
    };
  }
  return undefined;
}

/**
 * Convert markdown-it inline token children to an array of ASTNode.
 * Handles text, strong, em, s (strikethrough), code_inline, link, image, softbreak, hardbreak.
 */
export function convertInlineTokens(
  tokens: Token[],
  diagnostics: DiagnosticMessage[],
  sourceLine?: number,
): ASTNode[] {
  const result: ASTNode[] = [];
  let i = 0;

  while (i < tokens.length) {
    const token = tokens[i];

    switch (token.type) {
      case 'text': {
        result.push({ type: 'text', content: token.content });
        i++;
        break;
      }

      case 'code_inline': {
        result.push({ type: 'inlineCode', content: token.content });
        i++;
        break;
      }

      case 'softbreak': {
        result.push({ type: 'softBreak' });
        i++;
        break;
      }

      case 'hardbreak': {
        result.push({ type: 'hardBreak' });
        i++;
        break;
      }

      case 'strong_open': {
        const children: Token[] = [];
        i++;
        while (i < tokens.length && tokens[i].type !== 'strong_close') {
          children.push(tokens[i]);
          i++;
        }
        i++; // skip strong_close
        result.push({
          type: 'strong',
          children: convertInlineTokens(children, diagnostics, sourceLine),
        });
        break;
      }

      case 'em_open': {
        const children: Token[] = [];
        i++;
        while (i < tokens.length && tokens[i].type !== 'em_close') {
          children.push(tokens[i]);
          i++;
        }
        i++; // skip em_close
        result.push({
          type: 'emphasis',
          children: convertInlineTokens(children, diagnostics, sourceLine),
        });
        break;
      }

      case 's_open': {
        const children: Token[] = [];
        i++;
        while (i < tokens.length && tokens[i].type !== 's_close') {
          children.push(tokens[i]);
          i++;
        }
        i++; // skip s_close
        result.push({
          type: 'strikethrough',
          children: convertInlineTokens(children, diagnostics, sourceLine),
        });
        break;
      }

      case 'link_open': {
        const href = getAttr(token, 'href') || '';
        const title = getAttr(token, 'title') || undefined;
        const children: Token[] = [];
        i++;
        while (i < tokens.length && tokens[i].type !== 'link_close') {
          children.push(tokens[i]);
          i++;
        }
        i++; // skip link_close
        const linkNode: ASTNode = {
          type: 'link',
          href,
          children: convertInlineTokens(children, diagnostics, sourceLine),
        };
        if (title) linkNode.title = title;
        result.push(linkNode);
        break;
      }

      case 'image': {
        const src = getAttr(token, 'src') || '';
        const alt = token.content || getAttr(token, 'alt') || '';
        const title = getAttr(token, 'title') || undefined;
        const imgNode: ASTNode = {
          type: 'image',
          src,
          alt,
        };
        if (title) imgNode.title = title;
        result.push(imgNode);
        i++;
        break;
      }

      case 'html_inline': {
        // Task list checkbox HTML is handled at the list item level.
        // Skip html_inline tokens silently here (they are part of task list rendering).
        i++;
        break;
      }

      default: {
        // Unknown inline token: emit a warning and insert content as plain text
        diagnostics.push({
          severity: 'warning',
          message: `Unknown inline token type: ${token.type}`,
          line: sourceLine,
        });
        if (token.content) {
          result.push({ type: 'text', content: token.content });
        }
        i++;
        break;
      }
    }
  }

  return result;
}

/**
 * Convert markdown-it's top-level token array into an ASTNode tree.
 * Returns the root document node and any diagnostics generated.
 */
export function tokensToAST(
  tokens: Token[],
  diagnostics: DiagnosticMessage[],
): ASTNode {
  const root: ASTNode = {
    type: 'document',
    children: [],
  };

  // Use a stack to handle nesting (blockquotes, lists, list items, tables, etc.)
  const stack: ASTNode[] = [root];

  function current(): ASTNode {
    return stack[stack.length - 1];
  }

  function pushChild(node: ASTNode): void {
    if (!current().children) {
      current().children = [];
    }
    current().children!.push(node);
  }

  // Track table alignment for the current table
  let currentTableAligns: ('left' | 'center' | 'right' | null)[] = [];
  let collectingAligns = false;

  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i];

    switch (token.type) {
      // --- Headings ---
      case 'heading_open': {
        const level = parseInt(token.tag.substring(1), 10); // h1 -> 1, h2 -> 2, etc.
        const headingNode: ASTNode = {
          type: 'heading',
          level,
          children: [],
          position: buildPosition(token),
        };
        pushChild(headingNode);
        stack.push(headingNode);
        i++;
        break;
      }

      case 'heading_close': {
        stack.pop();
        i++;
        break;
      }

      // --- Paragraphs ---
      case 'paragraph_open': {
        const paragraphNode: ASTNode = {
          type: 'paragraph',
          children: [],
          position: buildPosition(token),
        };
        pushChild(paragraphNode);
        stack.push(paragraphNode);
        i++;
        break;
      }

      case 'paragraph_close': {
        stack.pop();
        i++;
        break;
      }

      // --- Inline content ---
      case 'inline': {
        if (token.children && token.children.length > 0) {
          const sourceLine = token.map ? token.map[0] + 1 : undefined;
          const inlineNodes = convertInlineTokens(
            token.children,
            diagnostics,
            sourceLine,
          );
          for (const node of inlineNodes) {
            pushChild(node);
          }
        }
        i++;
        break;
      }

      // --- Bullet list ---
      case 'bullet_list_open': {
        // Check if this is a task list (has class "contains-task-list")
        const cls = getAttr(token, 'class');
        const isTaskList = cls !== null && cls.includes('contains-task-list');
        const listNode: ASTNode = {
          type: 'unorderedList',
          children: [],
          position: buildPosition(token),
        };
        // Mark as task list for child processing (we use a property on the stack item)
        (listNode as any)._isTaskList = isTaskList;
        pushChild(listNode);
        stack.push(listNode);
        i++;
        break;
      }

      case 'bullet_list_close': {
        stack.pop();
        i++;
        break;
      }

      // --- Ordered list ---
      case 'ordered_list_open': {
        const startAttr = getAttr(token, 'start');
        const start = startAttr ? parseInt(startAttr, 10) : 1;
        const listNode: ASTNode = {
          type: 'orderedList',
          ordered: true,
          start,
          children: [],
          position: buildPosition(token),
        };
        pushChild(listNode);
        stack.push(listNode);
        i++;
        break;
      }

      case 'ordered_list_close': {
        stack.pop();
        i++;
        break;
      }

      // --- List items ---
      case 'list_item_open': {
        const parentList = current();
        const isTask =
          isTaskListItem(token) || (parentList as any)._isTaskList === true;

        if (isTask && isTaskListItem(token)) {
          // We'll determine checked state when we encounter inline children
          const taskItem: ASTNode = {
            type: 'taskListItem',
            checked: false, // will be updated when we process inline children
            children: [],
            position: buildPosition(token),
          };
          (taskItem as any)._isTaskItem = true;
          pushChild(taskItem);
          stack.push(taskItem);
        } else {
          const listItem: ASTNode = {
            type: 'listItem',
            children: [],
            position: buildPosition(token),
          };
          pushChild(listItem);
          stack.push(listItem);
        }
        i++;
        break;
      }

      case 'list_item_close': {
        stack.pop();
        i++;
        break;
      }

      // --- Blockquotes ---
      case 'blockquote_open': {
        const bqNode: ASTNode = {
          type: 'blockquote',
          children: [],
          position: buildPosition(token),
        };
        pushChild(bqNode);
        stack.push(bqNode);
        i++;
        break;
      }

      case 'blockquote_close': {
        stack.pop();
        i++;
        break;
      }

      // --- Code blocks (fenced) ---
      case 'fence': {
        const language = token.info ? token.info.trim() : undefined;
        const codeNode: ASTNode = {
          type: 'codeBlock',
          content: token.content,
          position: buildPosition(token),
        };
        if (language) codeNode.language = language;
        pushChild(codeNode);
        i++;
        break;
      }

      // --- Code blocks (indented) ---
      case 'code_block': {
        const codeNode: ASTNode = {
          type: 'codeBlock',
          content: token.content,
          position: buildPosition(token),
        };
        pushChild(codeNode);
        i++;
        break;
      }

      // --- Horizontal rules ---
      case 'hr': {
        pushChild({
          type: 'horizontalRule',
          position: buildPosition(token),
        });
        i++;
        break;
      }

      // --- Tables ---
      case 'table_open': {
        currentTableAligns = [];
        collectingAligns = true;
        const tableNode: ASTNode = {
          type: 'table',
          children: [],
          position: buildPosition(token),
        };
        pushChild(tableNode);
        stack.push(tableNode);
        i++;
        break;
      }

      case 'table_close': {
        // Set the align property on the table node
        const tableNode = current();
        if (currentTableAligns.length > 0) {
          tableNode.align = currentTableAligns;
        }
        stack.pop();
        currentTableAligns = [];
        i++;
        break;
      }

      case 'thead_open':
      case 'thead_close':
      case 'tbody_open':
      case 'tbody_close': {
        // These are structural tokens we don't need as separate AST nodes
        i++;
        break;
      }

      case 'tr_open': {
        const rowNode: ASTNode = {
          type: 'tableRow',
          children: [],
        };
        pushChild(rowNode);
        stack.push(rowNode);
        i++;
        break;
      }

      case 'tr_close': {
        stack.pop();
        i++;
        break;
      }

      case 'th_open':
      case 'td_open': {
        // Collect alignment from header cells
        if (token.type === 'th_open' && collectingAligns) {
          currentTableAligns.push(extractAlign(token));
        }

        const cellNode: ASTNode = {
          type: 'tableCell',
          children: [],
        };
        pushChild(cellNode);
        stack.push(cellNode);
        i++;
        break;
      }

      case 'th_close':
      case 'td_close': {
        // After processing first row of th_close, stop collecting aligns
        if (token.type === 'th_close') {
          // We'll stop collecting once we hit thead_close
        }
        stack.pop();
        i++;
        break;
      }

      // --- HTML blocks (from task list plugin or other sources) ---
      case 'html_block': {
        // Silently skip HTML blocks; they aren't part of our AST model
        diagnostics.push({
          severity: 'info',
          message: 'HTML block skipped during parsing',
          line: token.map ? token.map[0] + 1 : undefined,
        });
        i++;
        break;
      }

      default: {
        diagnostics.push({
          severity: 'warning',
          message: `Unknown block token type: ${token.type}`,
          line: token.map ? token.map[0] + 1 : undefined,
        });
        i++;
        break;
      }
    }

    // After processing an inline token, check if any ancestor on the stack
    // is a task list item and update its checked state from the inline children.
    if (token.type === 'inline' && stack.length > 0) {
      for (let s = stack.length - 1; s >= 0; s--) {
        if ((stack[s] as any)._isTaskItem) {
          if (token.children && isTaskChecked(token.children)) {
            stack[s].checked = true;
          }
          break;
        }
      }
    }
  }

  // After building the AST, clean up any internal markers
  cleanInternalMarkers(root);

  // For task list items, the plugin wraps content in a paragraph inside the list item.
  // We should flatten single-paragraph task/list items for a cleaner AST.
  flattenSingleParagraphListItems(root);

  return root;
}

/**
 * Remove internal markers (_isTaskItem, _isTaskList) from AST nodes.
 */
function cleanInternalMarkers(node: ASTNode): void {
  delete (node as any)._isTaskItem;
  delete (node as any)._isTaskList;
  if (node.children) {
    for (const child of node.children) {
      cleanInternalMarkers(child);
    }
  }
}

/**
 * For list items and task list items that contain a single paragraph child,
 * replace the paragraph with its children directly.
 * This produces a cleaner AST that's easier for downstream consumers.
 */
function flattenSingleParagraphListItems(node: ASTNode): void {
  if (node.children) {
    for (const child of node.children) {
      flattenSingleParagraphListItems(child);
    }

    if (node.type === 'listItem' || node.type === 'taskListItem') {
      // If the only child is a paragraph, lift the paragraph's children up
      if (
        node.children.length === 1 &&
        node.children[0].type === 'paragraph' &&
        node.children[0].children
      ) {
        node.children = node.children[0].children;
      }
    }
  }
}
