import { transformToIDM } from '../index';
import { ASTNode } from '../../types/ast';
import { StyleMapping } from '../../types/settings';

const defaultSettings: StyleMapping = {
  heading: {
    '1': 'Heading 1',
    '2': 'Heading 2',
    '3': 'Heading 3',
    '4': 'Heading 4',
    '5': 'Heading 5',
    '6': 'Heading 6',
  },
  paragraph: 'Normal',
  codeBlock: 'Code Block',
  inlineCode: 'Code',
  blockquote: 'Quote',
  table: 'Table Grid',
};

describe('transformToIDM', () => {
  // -------------------------------------------------------------------------
  // Empty / basic document
  // -------------------------------------------------------------------------

  it('returns empty document for empty AST', () => {
    const ast: ASTNode = { type: 'document', children: [] };
    const { document, diagnostics } = transformToIDM(ast, defaultSettings);
    expect(document.nodes).toEqual([]);
    expect(diagnostics).toEqual([]);
  });

  it('returns empty document for AST with no children', () => {
    const ast: ASTNode = { type: 'document' };
    const { document, diagnostics } = transformToIDM(ast, defaultSettings);
    expect(document.nodes).toEqual([]);
    expect(diagnostics).toEqual([]);
  });

  // -------------------------------------------------------------------------
  // Headings
  // -------------------------------------------------------------------------

  it('transforms heading level 1', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'heading',
          level: 1,
          children: [{ type: 'text', content: 'Hello' }],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    expect(document.nodes).toHaveLength(1);
    expect(document.nodes[0]).toEqual({
      type: 'heading',
      level: 1,
      children: [{ type: 'text', content: 'Hello' }],
    });
  });

  it('transforms headings levels 1-6', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [1, 2, 3, 4, 5, 6].map((level) => ({
        type: 'heading' as const,
        level,
        children: [{ type: 'text' as const, content: `H${level}` }],
      })),
    };
    const { document } = transformToIDM(ast, defaultSettings);
    expect(document.nodes).toHaveLength(6);
    for (let i = 0; i < 6; i++) {
      const node = document.nodes[i];
      expect(node.type).toBe('heading');
      if (node.type === 'heading') {
        expect(node.level).toBe(i + 1);
      }
    }
  });

  it('clamps heading level to valid range', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        { type: 'heading', level: 0, children: [{ type: 'text', content: 'Low' }] },
        { type: 'heading', level: 9, children: [{ type: 'text', content: 'High' }] },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    if (document.nodes[0].type === 'heading') {
      expect(document.nodes[0].level).toBe(1);
    }
    if (document.nodes[1].type === 'heading') {
      expect(document.nodes[1].level).toBe(6);
    }
  });

  // -------------------------------------------------------------------------
  // Paragraphs
  // -------------------------------------------------------------------------

  it('transforms paragraph with text', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'paragraph',
          children: [{ type: 'text', content: 'Hello world' }],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    expect(document.nodes).toHaveLength(1);
    expect(document.nodes[0]).toEqual({
      type: 'paragraph',
      children: [{ type: 'text', content: 'Hello world' }],
    });
  });

  // -------------------------------------------------------------------------
  // Lists
  // -------------------------------------------------------------------------

  it('transforms unordered list', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'unorderedList',
          children: [
            {
              type: 'listItem',
              children: [{ type: 'text', content: 'Item 1' }],
            },
            {
              type: 'listItem',
              children: [{ type: 'text', content: 'Item 2' }],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    expect(document.nodes).toHaveLength(1);
    const list = document.nodes[0];
    expect(list.type).toBe('list');
    if (list.type === 'list') {
      expect(list.ordered).toBe(false);
      expect(list.items).toHaveLength(2);
    }
  });

  it('transforms ordered list with start number', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'orderedList',
          ordered: true,
          start: 3,
          children: [
            {
              type: 'listItem',
              children: [{ type: 'text', content: 'Item 3' }],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const list = document.nodes[0];
    if (list.type === 'list') {
      expect(list.ordered).toBe(true);
      expect(list.start).toBe(3);
    }
  });

  it('transforms nested lists', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'unorderedList',
          children: [
            {
              type: 'listItem',
              children: [
                { type: 'text', content: 'Top' },
                {
                  type: 'unorderedList',
                  children: [
                    {
                      type: 'listItem',
                      children: [{ type: 'text', content: 'Nested' }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const list = document.nodes[0];
    if (list.type === 'list') {
      expect(list.items).toHaveLength(1);
      const firstItem = list.items[0];
      // Should have a paragraph (from inline text) and a nested list
      expect(firstItem.children).toHaveLength(2);
      expect(firstItem.children[0].type).toBe('paragraph');
      expect(firstItem.children[1].type).toBe('list');
    }
  });

  it('transforms task list items with checked=true', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'unorderedList',
          children: [
            {
              type: 'taskListItem',
              checked: true,
              children: [{ type: 'text', content: 'Done' }],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const list = document.nodes[0];
    if (list.type === 'list') {
      expect(list.items[0].checked).toBe(true);
    }
  });

  it('transforms task list items with checked=false', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'unorderedList',
          children: [
            {
              type: 'taskListItem',
              checked: false,
              children: [{ type: 'text', content: 'Todo' }],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const list = document.nodes[0];
    if (list.type === 'list') {
      expect(list.items[0].checked).toBe(false);
    }
  });

  // -------------------------------------------------------------------------
  // Tables
  // -------------------------------------------------------------------------

  it('transforms table with headers and rows', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'table',
          children: [
            {
              type: 'tableRow',
              children: [
                { type: 'tableCell', children: [{ type: 'text', content: 'A' }] },
                { type: 'tableCell', children: [{ type: 'text', content: 'B' }] },
              ],
            },
            {
              type: 'tableRow',
              children: [
                { type: 'tableCell', children: [{ type: 'text', content: '1' }] },
                { type: 'tableCell', children: [{ type: 'text', content: '2' }] },
              ],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const table = document.nodes[0];
    expect(table.type).toBe('table');
    if (table.type === 'table') {
      expect(table.headers).toHaveLength(1);
      expect(table.headers[0]).toHaveLength(2);
      expect(table.rows).toHaveLength(1);
      expect(table.rows[0]).toHaveLength(2);
    }
  });

  it('pads tables with uneven column counts', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'table',
          children: [
            {
              type: 'tableRow',
              children: [
                { type: 'tableCell', children: [{ type: 'text', content: 'A' }] },
                { type: 'tableCell', children: [{ type: 'text', content: 'B' }] },
                { type: 'tableCell', children: [{ type: 'text', content: 'C' }] },
              ],
            },
            {
              type: 'tableRow',
              children: [
                { type: 'tableCell', children: [{ type: 'text', content: '1' }] },
              ],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const table = document.nodes[0];
    if (table.type === 'table') {
      expect(table.headers[0]).toHaveLength(3);
      expect(table.rows[0]).toHaveLength(3);
      // Last two cells should be empty padding
      expect(table.rows[0][1].children).toEqual([]);
      expect(table.rows[0][2].children).toEqual([]);
    }
  });

  it('preserves table column alignments', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'table',
          align: ['left', 'center', 'right'],
          children: [
            {
              type: 'tableRow',
              children: [
                { type: 'tableCell', children: [{ type: 'text', content: 'A' }] },
                { type: 'tableCell', children: [{ type: 'text', content: 'B' }] },
                { type: 'tableCell', children: [{ type: 'text', content: 'C' }] },
              ],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const table = document.nodes[0];
    if (table.type === 'table') {
      expect(table.columnAlignments).toEqual(['left', 'center', 'right']);
    }
  });

  // -------------------------------------------------------------------------
  // Code blocks
  // -------------------------------------------------------------------------

  it('transforms code block with language', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        { type: 'codeBlock', language: 'typescript', content: 'const x = 1;' },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    expect(document.nodes[0]).toEqual({
      type: 'codeBlock',
      language: 'typescript',
      content: 'const x = 1;',
    });
  });

  it('transforms code block without language', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [{ type: 'codeBlock', content: 'plain code' }],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const block = document.nodes[0];
    if (block.type === 'codeBlock') {
      expect(block.language).toBeUndefined();
      expect(block.content).toBe('plain code');
    }
  });

  // -------------------------------------------------------------------------
  // Block quotes
  // -------------------------------------------------------------------------

  it('transforms block quote', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'blockquote',
          children: [
            {
              type: 'paragraph',
              children: [{ type: 'text', content: 'Quoted text' }],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    expect(document.nodes[0].type).toBe('blockquote');
    if (document.nodes[0].type === 'blockquote') {
      expect(document.nodes[0].children).toHaveLength(1);
      expect(document.nodes[0].children[0].type).toBe('paragraph');
    }
  });

  it('transforms nested block quotes', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'blockquote',
          children: [
            {
              type: 'blockquote',
              children: [
                {
                  type: 'paragraph',
                  children: [{ type: 'text', content: 'Deep' }],
                },
              ],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const outer = document.nodes[0];
    expect(outer.type).toBe('blockquote');
    if (outer.type === 'blockquote') {
      expect(outer.children[0].type).toBe('blockquote');
      if (outer.children[0].type === 'blockquote') {
        expect(outer.children[0].children[0].type).toBe('paragraph');
      }
    }
  });

  // -------------------------------------------------------------------------
  // Horizontal rule
  // -------------------------------------------------------------------------

  it('transforms horizontal rule', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [{ type: 'horizontalRule' }],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    expect(document.nodes[0]).toEqual({ type: 'horizontalRule' });
  });

  // -------------------------------------------------------------------------
  // Image
  // -------------------------------------------------------------------------

  it('transforms image with src, alt, and title', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'image',
          src: 'https://example.com/img.png',
          alt: 'Example',
          title: 'An image',
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    expect(document.nodes[0]).toEqual({
      type: 'image',
      src: 'https://example.com/img.png',
      alt: 'Example',
      title: 'An image',
    });
  });

  it('transforms image without title', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        { type: 'image', src: 'img.png', alt: 'Alt text' },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const img = document.nodes[0];
    if (img.type === 'image') {
      expect(img.title).toBeUndefined();
    }
  });

  // -------------------------------------------------------------------------
  // Inline formatting
  // -------------------------------------------------------------------------

  it('transforms bold text', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'strong',
              children: [{ type: 'text', content: 'bold' }],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const para = document.nodes[0];
    if (para.type === 'paragraph') {
      expect(para.children[0]).toEqual({
        type: 'bold',
        children: [{ type: 'text', content: 'bold' }],
      });
    }
  });

  it('transforms italic text', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'emphasis',
              children: [{ type: 'text', content: 'italic' }],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const para = document.nodes[0];
    if (para.type === 'paragraph') {
      expect(para.children[0].type).toBe('italic');
    }
  });

  it('transforms strikethrough', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'strikethrough',
              children: [{ type: 'text', content: 'deleted' }],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const para = document.nodes[0];
    if (para.type === 'paragraph') {
      expect(para.children[0].type).toBe('strikethrough');
    }
  });

  it('transforms underline', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'underline',
              children: [{ type: 'text', content: 'underlined' }],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const para = document.nodes[0];
    if (para.type === 'paragraph') {
      expect(para.children[0].type).toBe('underline');
    }
  });

  it('transforms inline code', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'paragraph',
          children: [{ type: 'inlineCode', content: 'code()' }],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const para = document.nodes[0];
    if (para.type === 'paragraph') {
      expect(para.children[0]).toEqual({ type: 'inlineCode', content: 'code()' });
    }
  });

  it('transforms link with href and title', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'link',
              href: 'https://example.com',
              title: 'Example',
              children: [{ type: 'text', content: 'Click' }],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const para = document.nodes[0];
    if (para.type === 'paragraph') {
      expect(para.children[0]).toEqual({
        type: 'link',
        href: 'https://example.com',
        title: 'Example',
        children: [{ type: 'text', content: 'Click' }],
      });
    }
  });

  it('transforms soft break', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'text', content: 'Line 1' },
            { type: 'softBreak' },
            { type: 'text', content: 'Line 2' },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const para = document.nodes[0];
    if (para.type === 'paragraph') {
      expect(para.children[1]).toEqual({ type: 'softBreak' });
    }
  });

  it('transforms hard break', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'text', content: 'Line 1' },
            { type: 'hardBreak' },
            { type: 'text', content: 'Line 2' },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const para = document.nodes[0];
    if (para.type === 'paragraph') {
      expect(para.children[1]).toEqual({ type: 'hardBreak' });
    }
  });

  // -------------------------------------------------------------------------
  // Mixed inline in list items
  // -------------------------------------------------------------------------

  it('preserves mixed inline formatting in list items', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'unorderedList',
          children: [
            {
              type: 'listItem',
              children: [
                { type: 'text', content: 'Normal ' },
                {
                  type: 'strong',
                  children: [{ type: 'text', content: 'bold' }],
                },
                { type: 'text', content: ' and ' },
                {
                  type: 'emphasis',
                  children: [{ type: 'text', content: 'italic' }],
                },
              ],
            },
          ],
        },
      ],
    };
    const { document } = transformToIDM(ast, defaultSettings);
    const list = document.nodes[0];
    if (list.type === 'list') {
      const item = list.items[0];
      // Inlines should be wrapped in a paragraph
      expect(item.children).toHaveLength(1);
      const para = item.children[0];
      if (para.type === 'paragraph') {
        expect(para.children).toHaveLength(4);
        expect(para.children[0].type).toBe('text');
        expect(para.children[1].type).toBe('bold');
        expect(para.children[2].type).toBe('text');
        expect(para.children[3].type).toBe('italic');
      }
    }
  });

  // -------------------------------------------------------------------------
  // Unknown node types
  // -------------------------------------------------------------------------

  it('skips unknown block node types and produces warning', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        { type: 'document' as any, children: [] },
      ],
    };
    const { document, diagnostics } = transformToIDM(ast, defaultSettings);
    expect(document.nodes).toHaveLength(0);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].severity).toBe('warning');
    expect(diagnostics[0].message).toContain('Unknown AST node type');
  });

  it('skips unknown inline node types and produces warning', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'document' as any },
          ],
        },
      ],
    };
    const { diagnostics } = transformToIDM(ast, defaultSettings);
    expect(diagnostics.length).toBeGreaterThanOrEqual(1);
    expect(diagnostics.some((d) => d.message.includes('Unknown'))).toBe(true);
  });

  // -------------------------------------------------------------------------
  // Determinism
  // -------------------------------------------------------------------------

  it('is deterministic: same input produces identical output', () => {
    const ast: ASTNode = {
      type: 'document',
      children: [
        {
          type: 'heading',
          level: 1,
          children: [{ type: 'text', content: 'Title' }],
        },
        {
          type: 'paragraph',
          children: [
            { type: 'text', content: 'Hello ' },
            { type: 'strong', children: [{ type: 'text', content: 'world' }] },
          ],
        },
        {
          type: 'unorderedList',
          children: [
            { type: 'listItem', children: [{ type: 'text', content: 'A' }] },
            { type: 'listItem', children: [{ type: 'text', content: 'B' }] },
          ],
        },
        {
          type: 'table',
          children: [
            {
              type: 'tableRow',
              children: [
                { type: 'tableCell', children: [{ type: 'text', content: 'H1' }] },
              ],
            },
            {
              type: 'tableRow',
              children: [
                { type: 'tableCell', children: [{ type: 'text', content: 'V1' }] },
              ],
            },
          ],
        },
      ],
    };

    const result1 = transformToIDM(ast, defaultSettings);
    const result2 = transformToIDM(ast, defaultSettings);
    expect(result1).toEqual(result2);
  });
});
