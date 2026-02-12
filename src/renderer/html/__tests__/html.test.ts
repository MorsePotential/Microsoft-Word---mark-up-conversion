import { renderToHtml } from '../index';
import { IDMDocument } from '../../../types/idm';
import { StyleMapping } from '../../../types/settings';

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

function render(doc: IDMDocument) {
  return renderToHtml(doc, defaultSettings);
}

describe('renderToHtml', () => {
  // -------------------------------------------------------------------------
  // Empty document
  // -------------------------------------------------------------------------

  it('renders empty document as empty string with no diagnostics', () => {
    const result = render({ nodes: [] });
    expect(result.html).toBe('');
    expect(result.ooxml).toBeUndefined();
    expect(result.diagnostics).toEqual([]);
  });

  // -------------------------------------------------------------------------
  // Headings
  // -------------------------------------------------------------------------

  it('renders heading levels 1-6', () => {
    for (let level = 1; level <= 6; level++) {
      const doc: IDMDocument = {
        nodes: [
          {
            type: 'heading',
            level: level as 1 | 2 | 3 | 4 | 5 | 6,
            children: [{ type: 'text', content: `Heading ${level}` }],
          },
        ],
      };
      const result = render(doc);
      expect(result.html).toBe(`<h${level}>Heading ${level}</h${level}>`);
    }
  });

  // -------------------------------------------------------------------------
  // Paragraphs
  // -------------------------------------------------------------------------

  it('renders paragraph with text', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [{ type: 'text', content: 'Hello world' }],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toBe('<p>Hello world</p>');
  });

  // -------------------------------------------------------------------------
  // Inline formatting
  // -------------------------------------------------------------------------

  it('renders bold as <strong>', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [
            { type: 'bold', children: [{ type: 'text', content: 'bold' }] },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toBe('<p><strong>bold</strong></p>');
  });

  it('renders italic as <em>', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [
            { type: 'italic', children: [{ type: 'text', content: 'italic' }] },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toBe('<p><em>italic</em></p>');
  });

  it('renders strikethrough as <s>', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [
            { type: 'strikethrough', children: [{ type: 'text', content: 'deleted' }] },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toBe('<p><s>deleted</s></p>');
  });

  it('renders underline as <u>', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [
            { type: 'underline', children: [{ type: 'text', content: 'underlined' }] },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toBe('<p><u>underlined</u></p>');
  });

  it('renders inline code as <code>', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [{ type: 'inlineCode', content: 'const x = 1' }],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toBe('<p><code>const x = 1</code></p>');
  });

  it('renders combined bold+italic', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'bold',
              children: [
                {
                  type: 'italic',
                  children: [{ type: 'text', content: 'bold italic' }],
                },
              ],
            },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toBe('<p><strong><em>bold italic</em></strong></p>');
  });

  it('renders soft break as newline', () => {
    const doc: IDMDocument = {
      nodes: [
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
    const result = render(doc);
    expect(result.html).toBe('<p>Line 1\nLine 2</p>');
  });

  it('renders hard break as <br/>', () => {
    const doc: IDMDocument = {
      nodes: [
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
    const result = render(doc);
    expect(result.html).toBe('<p>Line 1<br/>Line 2</p>');
  });

  // -------------------------------------------------------------------------
  // Links
  // -------------------------------------------------------------------------

  it('renders link with href', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'link',
              href: 'https://example.com',
              children: [{ type: 'text', content: 'Click' }],
            },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toBe('<p><a href="https://example.com">Click</a></p>');
  });

  it('renders link with title', () => {
    const doc: IDMDocument = {
      nodes: [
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
    const result = render(doc);
    expect(result.html).toContain('title="Example"');
  });

  it('sanitizes javascript: URL in link', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'link',
              href: 'javascript:alert(1)',
              children: [{ type: 'text', content: 'XSS' }],
            },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).not.toContain('javascript:');
    expect(result.html).toContain('href="#"');
    expect(result.diagnostics.length).toBeGreaterThanOrEqual(1);
  });

  it('sanitizes data: URL in link', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'link',
              href: 'data:text/html,<script>alert(1)</script>',
              children: [{ type: 'text', content: 'Data' }],
            },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).not.toContain('data:');
    expect(result.diagnostics.length).toBeGreaterThanOrEqual(1);
  });

  it('sanitizes vbscript: URL in link', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'link',
              href: 'vbscript:MsgBox("XSS")',
              children: [{ type: 'text', content: 'VBS' }],
            },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).not.toContain('vbscript:');
  });

  // -------------------------------------------------------------------------
  // Lists
  // -------------------------------------------------------------------------

  it('renders unordered list as <ul>', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'list',
          ordered: false,
          items: [
            {
              type: 'listItem',
              children: [
                { type: 'paragraph', children: [{ type: 'text', content: 'A' }] },
              ],
            },
            {
              type: 'listItem',
              children: [
                { type: 'paragraph', children: [{ type: 'text', content: 'B' }] },
              ],
            },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toContain('<ul>');
    expect(result.html).toContain('<li>');
    expect(result.html).toContain('</ul>');
  });

  it('renders ordered list as <ol>', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'list',
          ordered: true,
          items: [
            {
              type: 'listItem',
              children: [
                { type: 'paragraph', children: [{ type: 'text', content: 'First' }] },
              ],
            },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toContain('<ol>');
    expect(result.html).toContain('</ol>');
  });

  it('renders nested lists', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'list',
          ordered: false,
          items: [
            {
              type: 'listItem',
              children: [
                { type: 'paragraph', children: [{ type: 'text', content: 'Top' }] },
                {
                  type: 'list',
                  ordered: false,
                  items: [
                    {
                      type: 'listItem',
                      children: [
                        { type: 'paragraph', children: [{ type: 'text', content: 'Nested' }] },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toContain('<ul>');
    // Should have nested <ul> inside <li>
    const ulCount = (result.html!.match(/<ul>/g) || []).length;
    expect(ulCount).toBe(2);
  });

  it('renders task list items with checkboxes', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'list',
          ordered: false,
          items: [
            {
              type: 'listItem',
              checked: true,
              children: [
                { type: 'paragraph', children: [{ type: 'text', content: 'Done' }] },
              ],
            },
            {
              type: 'listItem',
              checked: false,
              children: [
                { type: 'paragraph', children: [{ type: 'text', content: 'Todo' }] },
              ],
            },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toContain('<input type="checkbox" disabled checked/>');
    expect(result.html).toContain('<input type="checkbox" disabled/>');
  });

  // -------------------------------------------------------------------------
  // Tables
  // -------------------------------------------------------------------------

  it('renders table with thead and tbody', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'table',
          headers: [
            [
              { type: 'tableCell', children: [{ type: 'text', content: 'A' }] },
              { type: 'tableCell', children: [{ type: 'text', content: 'B' }] },
            ],
          ],
          rows: [
            [
              { type: 'tableCell', children: [{ type: 'text', content: '1' }] },
              { type: 'tableCell', children: [{ type: 'text', content: '2' }] },
            ],
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toContain('<table>');
    expect(result.html).toContain('<thead>');
    expect(result.html).toContain('<th>A</th>');
    expect(result.html).toContain('<th>B</th>');
    expect(result.html).toContain('<tbody>');
    expect(result.html).toContain('<td>1</td>');
    expect(result.html).toContain('<td>2</td>');
    expect(result.html).toContain('</table>');
  });

  it('renders table with column alignment', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'table',
          headers: [
            [
              { type: 'tableCell', children: [{ type: 'text', content: 'Left' }] },
              { type: 'tableCell', children: [{ type: 'text', content: 'Center' }] },
            ],
          ],
          rows: [],
          columnAlignments: ['left', 'center'],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toContain('style="text-align: left"');
    expect(result.html).toContain('style="text-align: center"');
  });

  // -------------------------------------------------------------------------
  // Code blocks
  // -------------------------------------------------------------------------

  it('renders code block with language class', () => {
    const doc: IDMDocument = {
      nodes: [
        { type: 'codeBlock', language: 'javascript', content: 'const x = 1;' },
      ],
    };
    const result = render(doc);
    expect(result.html).toBe('<pre><code class="language-javascript">const x = 1;</code></pre>');
  });

  it('renders code block without language', () => {
    const doc: IDMDocument = {
      nodes: [{ type: 'codeBlock', content: 'plain code' }],
    };
    const result = render(doc);
    expect(result.html).toBe('<pre><code>plain code</code></pre>');
  });

  it('HTML-escapes code block content', () => {
    const doc: IDMDocument = {
      nodes: [{ type: 'codeBlock', content: '<script>alert("xss")</script>' }],
    };
    const result = render(doc);
    expect(result.html).toContain('&lt;script&gt;');
    expect(result.html).not.toContain('<script>');
  });

  // -------------------------------------------------------------------------
  // Block quotes
  // -------------------------------------------------------------------------

  it('renders block quote as <blockquote>', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'blockquote',
          children: [
            {
              type: 'paragraph',
              children: [{ type: 'text', content: 'Quoted' }],
            },
          ],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toBe('<blockquote><p>Quoted</p></blockquote>');
  });

  // -------------------------------------------------------------------------
  // Horizontal rule
  // -------------------------------------------------------------------------

  it('renders horizontal rule as <hr/>', () => {
    const doc: IDMDocument = {
      nodes: [{ type: 'horizontalRule' }],
    };
    const result = render(doc);
    expect(result.html).toBe('<hr/>');
  });

  // -------------------------------------------------------------------------
  // Images
  // -------------------------------------------------------------------------

  it('renders image with src and alt', () => {
    const doc: IDMDocument = {
      nodes: [
        { type: 'image', src: 'https://example.com/img.png', alt: 'Example' },
      ],
    };
    const result = render(doc);
    expect(result.html).toContain('<img');
    expect(result.html).toContain('src="https://example.com/img.png"');
    expect(result.html).toContain('alt="Example"');
  });

  it('renders image with title', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'image',
          src: 'https://example.com/img.png',
          alt: 'Example',
          title: 'My image',
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toContain('title="My image"');
  });

  it('rejects image with javascript: src', () => {
    const doc: IDMDocument = {
      nodes: [
        { type: 'image', src: 'javascript:alert(1)', alt: 'XSS' },
      ],
    };
    const result = render(doc);
    expect(result.html).not.toContain('javascript:');
    expect(result.diagnostics.length).toBeGreaterThanOrEqual(1);
  });

  // -------------------------------------------------------------------------
  // Security: HTML escaping
  // -------------------------------------------------------------------------

  it('escapes & < > in text content', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [{ type: 'text', content: 'A & B < C > D' }],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toBe('<p>A &amp; B &lt; C &gt; D</p>');
  });

  it('escapes script tags in text content', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [{ type: 'text', content: '<script>alert("xss")</script>' }],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toContain('&lt;script&gt;');
    expect(result.html).not.toContain('<script>');
  });

  it('escapes quotes in inline code', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'paragraph',
          children: [{ type: 'inlineCode', content: 'a "b" & c' }],
        },
      ],
    };
    const result = render(doc);
    expect(result.html).toContain('&amp;');
    expect(result.html).toContain('&quot;');
  });

  // -------------------------------------------------------------------------
  // Determinism
  // -------------------------------------------------------------------------

  it('produces identical output for same input', () => {
    const doc: IDMDocument = {
      nodes: [
        {
          type: 'heading',
          level: 1,
          children: [{ type: 'text', content: 'Title' }],
        },
        {
          type: 'paragraph',
          children: [
            { type: 'text', content: 'Hello ' },
            { type: 'bold', children: [{ type: 'text', content: 'world' }] },
          ],
        },
        {
          type: 'list',
          ordered: false,
          items: [
            {
              type: 'listItem',
              children: [
                { type: 'paragraph', children: [{ type: 'text', content: 'A' }] },
              ],
            },
          ],
        },
      ],
    };
    const result1 = render(doc);
    const result2 = render(doc);
    expect(result1.html).toBe(result2.html);
    expect(result1.diagnostics).toEqual(result2.diagnostics);
  });
});
