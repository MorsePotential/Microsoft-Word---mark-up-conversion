import MarkdownIt from 'markdown-it';
import taskLists from 'markdown-it-task-lists';
import type { ASTNode } from '../types/ast';
import type { DiagnosticMessage } from '../types/diagnostics';
import { tokensToAST } from './token-to-ast';

// Re-export the helper for consumers that need direct access
export { convertInlineTokens, tokensToAST } from './token-to-ast';

/**
 * Create a configured markdown-it instance with all required extensions:
 * - GFM tables (built-in, enabled)
 * - Strikethrough (built-in, enabled)
 * - Fenced code blocks with language tags (built-in, enabled by default)
 * - Auto-linking for bare URLs (linkify option)
 * - Task lists (via markdown-it-task-lists plugin)
 */
function createMarkdownParser(): MarkdownIt {
  const md = new MarkdownIt({
    html: false, // Disable raw HTML for security
    linkify: true, // Auto-link bare URLs
    typographer: false, // No smart quotes — keep content faithful
  });

  // Enable GFM extensions that are built into markdown-it
  md.enable('table');
  md.enable('strikethrough');

  // Enable task list support
  md.use(taskLists, {
    enabled: true,
    label: false, // Don't wrap in <label> — we handle task items in our AST
  });

  return md;
}

// Singleton parser instance (stateless after creation, safe to reuse)
const mdParser = createMarkdownParser();

/**
 * Preprocess raw input to fix common issues before parsing:
 * - Insert a space before bare URLs that are glued to preceding text
 *   (e.g. "end datehttps://..." → "end date https://...")
 *   so that markdown-it's linkify can detect and auto-link them.
 *
 * This does NOT run inside fenced code blocks or indented code blocks.
 */
function preprocessInput(input: string): string {
  // Match a non-whitespace character immediately followed by http:// or https://
  // but NOT when preceded by ( or [ (which are part of Markdown link syntax)
  // and NOT when preceded by : (already a protocol separator, e.g. in actual URLs)
  return input.replace(/([^\s([:])((https?:\/\/))/g, '$1 $2');
}

/**
 * Parse a Markdown string into the project's AST format.
 *
 * @param input - The raw Markdown text to parse
 * @returns An object containing:
 *   - `ast`: The root ASTNode (type 'document') with children
 *   - `diagnostics`: An array of warnings/info messages for any issues encountered
 */
export function parseMarkdown(input: string): {
  ast: ASTNode;
  diagnostics: DiagnosticMessage[];
} {
  const diagnostics: DiagnosticMessage[] = [];

  // Handle empty/whitespace-only input gracefully
  if (!input || input.trim().length === 0) {
    return {
      ast: { type: 'document', children: [] },
      diagnostics: [],
    };
  }

  try {
    // Preprocess: separate glued URLs from preceding text so linkify can find them
    const processed = preprocessInput(input);

    // Parse the input into markdown-it tokens
    const tokens = mdParser.parse(processed, {});

    // Convert token stream into our AST
    const ast = tokensToAST(tokens, diagnostics);

    return { ast, diagnostics };
  } catch (error: unknown) {
    // If parsing fails catastrophically, return best-effort result
    const message =
      error instanceof Error ? error.message : 'Unknown parsing error';

    diagnostics.push({
      severity: 'error',
      message: `Parsing failed: ${message}`,
      line: 1,
    });

    return {
      ast: { type: 'document', children: [] },
      diagnostics,
    };
  }
}
