import { parseMarkdown } from '../index';
import type { ASTNode } from '../../types/ast';

/**
 * Helper to find all nodes of a given type in the AST tree.
 */
function findNodes(node: ASTNode, type: ASTNode['type']): ASTNode[] {
  const found: ASTNode[] = [];
  if (node.type === type) found.push(node);
  if (node.children) {
    for (const child of node.children) {
      found.push(...findNodes(child, type));
    }
  }
  return found;
}

/**
 * Helper to extract all text content from an AST subtree.
 */
function extractText(node: ASTNode): string {
  if (node.content !== undefined && node.type === 'text') return node.content;
  if (node.content !== undefined && !node.children) return node.content;
  if (node.children) return node.children.map(extractText).join('');
  return '';
}

describe('parseMarkdown', () => {
  // ─────────────────────────────────────────────
  // Headings
  // ─────────────────────────────────────────────
  describe('headings', () => {
    it('parses headings 1 through 6 with correct levels', () => {
      const input = [
        '# Heading 1',
        '## Heading 2',
        '### Heading 3',
        '#### Heading 4',
        '##### Heading 5',
        '###### Heading 6',
      ].join('\n\n');

      const { ast, diagnostics } = parseMarkdown(input);

      expect(ast.type).toBe('document');
      const headings = findNodes(ast, 'heading');
      expect(headings).toHaveLength(6);

      for (let i = 0; i < 6; i++) {
        expect(headings[i].level).toBe(i + 1);
        expect(extractText(headings[i])).toBe(`Heading ${i + 1}`);
      }

      // No errors should be generated
      const errors = diagnostics.filter((d) => d.severity === 'error');
      expect(errors).toHaveLength(0);
    });

    it('heading nodes have position information', () => {
      const { ast } = parseMarkdown('# Title');
      const headings = findNodes(ast, 'heading');
      expect(headings).toHaveLength(1);
      expect(headings[0].position).toBeDefined();
      expect(headings[0].position!.start.line).toBe(1);
    });
  });

  // ─────────────────────────────────────────────
  // Paragraphs with inline formatting
  // ─────────────────────────────────────────────
  describe('paragraphs with inline formatting', () => {
    it('parses bold text', () => {
      const { ast } = parseMarkdown('This is **bold** text');
      const strongs = findNodes(ast, 'strong');
      expect(strongs).toHaveLength(1);
      expect(extractText(strongs[0])).toBe('bold');
    });

    it('parses italic text', () => {
      const { ast } = parseMarkdown('This is *italic* text');
      const emphasis = findNodes(ast, 'emphasis');
      expect(emphasis).toHaveLength(1);
      expect(extractText(emphasis[0])).toBe('italic');
    });

    it('parses strikethrough text', () => {
      const { ast } = parseMarkdown('This is ~~deleted~~ text');
      const strikes = findNodes(ast, 'strikethrough');
      expect(strikes).toHaveLength(1);
      expect(extractText(strikes[0])).toBe('deleted');
    });

    it('parses inline code', () => {
      const { ast } = parseMarkdown('Use `const x = 1` in code');
      const codes = findNodes(ast, 'inlineCode');
      expect(codes).toHaveLength(1);
      expect(codes[0].content).toBe('const x = 1');
    });

    it('parses mixed inline formatting in a single paragraph', () => {
      const { ast } = parseMarkdown(
        'Text with **bold**, *italic*, ~~strike~~, and `code`.',
      );
      expect(findNodes(ast, 'strong')).toHaveLength(1);
      expect(findNodes(ast, 'emphasis')).toHaveLength(1);
      expect(findNodes(ast, 'strikethrough')).toHaveLength(1);
      expect(findNodes(ast, 'inlineCode')).toHaveLength(1);
    });
  });

  // ─────────────────────────────────────────────
  // Lists (ordered and unordered, with nesting)
  // ─────────────────────────────────────────────
  describe('lists', () => {
    it('parses an unordered list', () => {
      const input = '- Item 1\n- Item 2\n- Item 3';
      const { ast } = parseMarkdown(input);

      const lists = findNodes(ast, 'unorderedList');
      expect(lists).toHaveLength(1);

      const items = findNodes(ast, 'listItem');
      expect(items).toHaveLength(3);
      expect(extractText(items[0])).toBe('Item 1');
      expect(extractText(items[1])).toBe('Item 2');
      expect(extractText(items[2])).toBe('Item 3');
    });

    it('parses an ordered list', () => {
      const input = '1. First\n2. Second\n3. Third';
      const { ast } = parseMarkdown(input);

      const lists = findNodes(ast, 'orderedList');
      expect(lists).toHaveLength(1);
      expect(lists[0].ordered).toBe(true);
      expect(lists[0].start).toBe(1);
    });

    it('parses ordered list with custom start number', () => {
      const input = '3. Third\n4. Fourth';
      const { ast } = parseMarkdown(input);

      const lists = findNodes(ast, 'orderedList');
      expect(lists).toHaveLength(1);
      expect(lists[0].start).toBe(3);
    });

    it('parses nested lists (3 levels deep)', () => {
      const input = [
        '- Level 1',
        '  - Level 2',
        '    - Level 3',
      ].join('\n');
      const { ast } = parseMarkdown(input);

      // There should be 3 unordered lists (outer, nested, deeply nested)
      const ulists = findNodes(ast, 'unorderedList');
      expect(ulists.length).toBeGreaterThanOrEqual(3);

      // Each level should have at least one list item
      const items = findNodes(ast, 'listItem');
      expect(items.length).toBeGreaterThanOrEqual(3);
    });

    it('parses mixed ordered and unordered nested lists', () => {
      const input = [
        '1. Ordered',
        '   - Unordered nested',
        '     1. Ordered deeply nested',
      ].join('\n');
      const { ast } = parseMarkdown(input);

      const oLists = findNodes(ast, 'orderedList');
      const uLists = findNodes(ast, 'unorderedList');
      expect(oLists.length).toBeGreaterThanOrEqual(1);
      expect(uLists.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ─────────────────────────────────────────────
  // Links
  // ─────────────────────────────────────────────
  describe('links', () => {
    it('parses standard markdown links', () => {
      const { ast } = parseMarkdown('[Click here](https://example.com)');
      const links = findNodes(ast, 'link');
      expect(links).toHaveLength(1);
      expect(links[0].href).toBe('https://example.com');
      expect(extractText(links[0])).toBe('Click here');
    });

    it('parses links with title attribute', () => {
      const { ast } = parseMarkdown(
        '[Link](https://example.com "A title")',
      );
      const links = findNodes(ast, 'link');
      expect(links).toHaveLength(1);
      expect(links[0].href).toBe('https://example.com');
      expect(links[0].title).toBe('A title');
    });

    it('parses auto-linked URLs', () => {
      const { ast } = parseMarkdown('Visit https://example.com for info');
      const links = findNodes(ast, 'link');
      expect(links).toHaveLength(1);
      expect(links[0].href).toBe('https://example.com');
    });

    it('parses bare URLs glued to preceding text (no space before https://)', () => {
      const { ast } = parseMarkdown('end datehttps://example.com/page');
      const links = findNodes(ast, 'link');
      expect(links).toHaveLength(1);
      expect(links[0].href).toBe('https://example.com/page');
      // The preceding text should be separate from the link
      const texts = findNodes(ast, 'text');
      const textContents = texts.map((t) => t.content);
      expect(textContents.some((c) => c?.includes('end date'))).toBe(true);
    });

    it('parses bare URLs glued to text with http://', () => {
      const { ast } = parseMarkdown('see alsohttp://example.com/info');
      const links = findNodes(ast, 'link');
      expect(links).toHaveLength(1);
      expect(links[0].href).toBe('http://example.com/info');
    });

    it('does not break standard markdown links with preprocessing', () => {
      const { ast } = parseMarkdown('[click](https://example.com)');
      const links = findNodes(ast, 'link');
      expect(links).toHaveLength(1);
      expect(links[0].href).toBe('https://example.com');
      expect(extractText(links[0])).toBe('click');
    });

    it('does not break URLs that already have a space before them', () => {
      const { ast } = parseMarkdown('visit https://example.com today');
      const links = findNodes(ast, 'link');
      expect(links).toHaveLength(1);
      expect(links[0].href).toBe('https://example.com');
    });

    it('handles multiple glued URLs in the same paragraph', () => {
      const input = 'firsthttps://a.com and secondhttps://b.com done';
      const { ast } = parseMarkdown(input);
      const links = findNodes(ast, 'link');
      expect(links).toHaveLength(2);
      expect(links[0].href).toBe('https://a.com');
      expect(links[1].href).toBe('https://b.com');
    });

    it('handles a long URL with fragment glued to text (real-world case)', () => {
      const input = 'applies without a set end datehttps://www.government.se/page#:~:text=some%20text';
      const { ast } = parseMarkdown(input);
      const links = findNodes(ast, 'link');
      expect(links.length).toBeGreaterThanOrEqual(1);
      // Should contain the government.se URL
      expect(links.some((l) => l.href?.includes('government.se'))).toBe(true);
    });
  });

  // ─────────────────────────────────────────────
  // Tables
  // ─────────────────────────────────────────────
  describe('tables', () => {
    it('parses a basic GFM table with header and rows', () => {
      const input = [
        '| Name | Age |',
        '| --- | --- |',
        '| Alice | 30 |',
        '| Bob | 25 |',
      ].join('\n');

      const { ast } = parseMarkdown(input);

      const tables = findNodes(ast, 'table');
      expect(tables).toHaveLength(1);

      const rows = findNodes(ast, 'tableRow');
      expect(rows).toHaveLength(3); // header + 2 data rows

      const cells = findNodes(ast, 'tableCell');
      expect(cells).toHaveLength(6); // 3 rows x 2 columns

      // Check header content
      expect(extractText(cells[0])).toBe('Name');
      expect(extractText(cells[1])).toBe('Age');

      // Check data content
      expect(extractText(cells[2])).toBe('Alice');
      expect(extractText(cells[3])).toBe('30');
    });

    it('parses table with alignment', () => {
      const input = [
        '| Left | Center | Right |',
        '|:-----|:------:|------:|',
        '| a    | b      | c     |',
      ].join('\n');

      const { ast } = parseMarkdown(input);

      const tables = findNodes(ast, 'table');
      expect(tables).toHaveLength(1);
      expect(tables[0].align).toEqual(['left', 'center', 'right']);
    });
  });

  // ─────────────────────────────────────────────
  // Fenced code blocks
  // ─────────────────────────────────────────────
  describe('code blocks', () => {
    it('parses a fenced code block with language tag', () => {
      const input = '```javascript\nconsole.log("hello");\n```';
      const { ast } = parseMarkdown(input);

      const codeBlocks = findNodes(ast, 'codeBlock');
      expect(codeBlocks).toHaveLength(1);
      expect(codeBlocks[0].language).toBe('javascript');
      expect(codeBlocks[0].content).toBe('console.log("hello");\n');
    });

    it('parses a fenced code block without language tag', () => {
      const input = '```\nplain code\n```';
      const { ast } = parseMarkdown(input);

      const codeBlocks = findNodes(ast, 'codeBlock');
      expect(codeBlocks).toHaveLength(1);
      expect(codeBlocks[0].language).toBeUndefined();
      expect(codeBlocks[0].content).toBe('plain code\n');
    });

    it('preserves whitespace in code blocks', () => {
      const input = '```\n  indented\n    more indented\n```';
      const { ast } = parseMarkdown(input);

      const codeBlocks = findNodes(ast, 'codeBlock');
      expect(codeBlocks[0].content).toBe(
        '  indented\n    more indented\n',
      );
    });
  });

  // ─────────────────────────────────────────────
  // Block quotes
  // ─────────────────────────────────────────────
  describe('block quotes', () => {
    it('parses a block quote', () => {
      const { ast } = parseMarkdown('> This is a quote');

      const blockquotes = findNodes(ast, 'blockquote');
      expect(blockquotes).toHaveLength(1);

      // The blockquote should contain a paragraph with the text
      const paragraphs = findNodes(blockquotes[0], 'paragraph');
      expect(paragraphs.length).toBeGreaterThanOrEqual(1);
      expect(extractText(blockquotes[0])).toContain('This is a quote');
    });

    it('parses nested block quotes', () => {
      const input = '> Outer\n>\n> > Inner';
      const { ast } = parseMarkdown(input);

      const blockquotes = findNodes(ast, 'blockquote');
      // Should have at least 2 blockquotes (outer and inner)
      expect(blockquotes.length).toBeGreaterThanOrEqual(2);
    });
  });

  // ─────────────────────────────────────────────
  // Horizontal rules
  // ─────────────────────────────────────────────
  describe('horizontal rules', () => {
    it('parses horizontal rules (---)', () => {
      const input = 'Before\n\n---\n\nAfter';
      const { ast } = parseMarkdown(input);

      const hrs = findNodes(ast, 'horizontalRule');
      expect(hrs).toHaveLength(1);
    });

    it('parses horizontal rules (***)', () => {
      const { ast } = parseMarkdown('***');
      const hrs = findNodes(ast, 'horizontalRule');
      expect(hrs).toHaveLength(1);
    });

    it('parses horizontal rules (___)', () => {
      const { ast } = parseMarkdown('___');
      const hrs = findNodes(ast, 'horizontalRule');
      expect(hrs).toHaveLength(1);
    });
  });

  // ─────────────────────────────────────────────
  // Images
  // ─────────────────────────────────────────────
  describe('images', () => {
    it('parses images with alt text and URL', () => {
      const { ast } = parseMarkdown(
        '![Alt text](https://example.com/image.png)',
      );

      const images = findNodes(ast, 'image');
      expect(images).toHaveLength(1);
      expect(images[0].src).toBe('https://example.com/image.png');
      expect(images[0].alt).toBe('Alt text');
    });

    it('parses images with title', () => {
      const { ast } = parseMarkdown(
        '![Alt](https://example.com/img.png "Image title")',
      );

      const images = findNodes(ast, 'image');
      expect(images).toHaveLength(1);
      expect(images[0].title).toBe('Image title');
    });

    it('parses images with empty alt text', () => {
      const { ast } = parseMarkdown('![](https://example.com/img.png)');

      const images = findNodes(ast, 'image');
      expect(images).toHaveLength(1);
      expect(images[0].src).toBe('https://example.com/img.png');
      expect(images[0].alt).toBe('');
    });
  });

  // ─────────────────────────────────────────────
  // Task lists
  // ─────────────────────────────────────────────
  describe('task lists', () => {
    it('parses checked and unchecked task list items', () => {
      const input = '- [x] Done task\n- [ ] Todo task';
      const { ast } = parseMarkdown(input);

      const taskItems = findNodes(ast, 'taskListItem');
      expect(taskItems).toHaveLength(2);

      // First item should be checked
      expect(taskItems[0].checked).toBe(true);
      // The text content should include "Done task" (possibly with leading space)
      const text0 = extractText(taskItems[0]).trim();
      expect(text0).toContain('Done task');

      // Second item should be unchecked
      expect(taskItems[1].checked).toBe(false);
      const text1 = extractText(taskItems[1]).trim();
      expect(text1).toContain('Todo task');
    });
  });

  // ─────────────────────────────────────────────
  // Empty input
  // ─────────────────────────────────────────────
  describe('empty input', () => {
    it('returns document with empty children and no diagnostics for empty string', () => {
      const { ast, diagnostics } = parseMarkdown('');

      expect(ast.type).toBe('document');
      expect(ast.children).toEqual([]);
      expect(diagnostics).toHaveLength(0);
    });

    it('returns document with empty children for whitespace-only input', () => {
      const { ast, diagnostics } = parseMarkdown('   \n\n  \t  ');

      expect(ast.type).toBe('document');
      expect(ast.children).toEqual([]);
      expect(diagnostics).toHaveLength(0);
    });
  });

  // ─────────────────────────────────────────────
  // Malformed / unusual input
  // ─────────────────────────────────────────────
  describe('malformed and unusual input', () => {
    it('does not crash on deeply nested content', () => {
      const input = '> '.repeat(20) + 'Deep';
      expect(() => parseMarkdown(input)).not.toThrow();
      const { ast } = parseMarkdown(input);
      expect(ast.type).toBe('document');
    });

    it('does not crash on unclosed formatting', () => {
      const input = '**bold without close';
      expect(() => parseMarkdown(input)).not.toThrow();
      const { ast } = parseMarkdown(input);
      expect(ast.type).toBe('document');
      // The text should still be present somewhere in the AST
      const texts = findNodes(ast, 'text');
      const allText = texts.map((t) => t.content).join('');
      expect(allText).toContain('bold without close');
    });

    it('does not crash on a very long input', () => {
      const input = 'word '.repeat(10000);
      expect(() => parseMarkdown(input)).not.toThrow();
      const { ast } = parseMarkdown(input);
      expect(ast.type).toBe('document');
    });

    it('handles code blocks containing backticks', () => {
      const input = '````\n```\nsome code\n```\n````';
      expect(() => parseMarkdown(input)).not.toThrow();
      const { ast } = parseMarkdown(input);
      const codeBlocks = findNodes(ast, 'codeBlock');
      expect(codeBlocks.length).toBeGreaterThanOrEqual(1);
    });

    it('handles table with uneven column counts', () => {
      const input =
        '| A | B | C |\n| --- | --- | --- |\n| 1 | 2 |\n| 3 | 4 | 5 | 6 |';
      expect(() => parseMarkdown(input)).not.toThrow();
      const { ast } = parseMarkdown(input);
      expect(ast.type).toBe('document');
    });

    it('handles special characters gracefully', () => {
      const input = '< > & " \' \\ / @ # $ % ^ &';
      expect(() => parseMarkdown(input)).not.toThrow();
      const { ast } = parseMarkdown(input);
      expect(ast.type).toBe('document');
    });
  });

  // ─────────────────────────────────────────────
  // Root document structure
  // ─────────────────────────────────────────────
  describe('root document structure', () => {
    it('root node is always of type document', () => {
      const { ast } = parseMarkdown('# Hello\n\nWorld');
      expect(ast.type).toBe('document');
      expect(ast.children).toBeDefined();
      expect(ast.children!.length).toBeGreaterThan(0);
    });

    it('document children are block-level nodes', () => {
      const input = '# Title\n\nParagraph\n\n- List item';
      const { ast } = parseMarkdown(input);

      const childTypes = ast.children!.map((c) => c.type);
      expect(childTypes).toContain('heading');
      expect(childTypes).toContain('paragraph');
      expect(childTypes).toContain('unorderedList');
    });
  });

  // ─────────────────────────────────────────────
  // Soft breaks and hard breaks
  // ─────────────────────────────────────────────
  describe('breaks', () => {
    it('parses soft breaks (newlines within a paragraph)', () => {
      const { ast } = parseMarkdown('Line one\nLine two');
      const softBreaks = findNodes(ast, 'softBreak');
      expect(softBreaks).toHaveLength(1);
    });

    it('parses hard breaks (two trailing spaces + newline)', () => {
      const { ast } = parseMarkdown('Line one  \nLine two');
      const hardBreaks = findNodes(ast, 'hardBreak');
      expect(hardBreaks).toHaveLength(1);
    });
  });
});
