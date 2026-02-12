import { renderToOoxml } from '../index';
import { IDMDocument, IDMNode } from '../../../types/idm';
import { StyleMapping } from '../../../types/settings';

// ─── Test Helpers ───────────────────────────────────────────────────────────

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

function makeDoc(nodes: IDMNode[]): IDMDocument {
  return { nodes };
}

function render(nodes: IDMNode[], settings?: StyleMapping) {
  return renderToOoxml(makeDoc(nodes), settings ?? defaultSettings);
}

// ─── Package Envelope ───────────────────────────────────────────────────────

describe('OOXML Package Envelope', () => {
  it('wraps output in pkg:package envelope', () => {
    const result = render([]);
    expect(result.ooxml).toBeDefined();
    expect(result.ooxml!).toContain(
      '<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">'
    );
    expect(result.ooxml!).toContain('</pkg:package>');
  });

  it('contains the document.xml part', () => {
    const result = render([]);
    expect(result.ooxml!).toContain(
      'pkg:name="/word/document.xml"'
    );
    expect(result.ooxml!).toContain(
      'pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"'
    );
  });

  it('contains w:document with correct namespaces', () => {
    const result = render([]);
    expect(result.ooxml!).toContain(
      'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
    );
    expect(result.ooxml!).toContain(
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
    );
  });

  it('contains w:body element', () => {
    const result = render([]);
    expect(result.ooxml!).toContain('<w:body>');
    expect(result.ooxml!).toContain('</w:body>');
  });

  it('returns html as undefined', () => {
    const result = render([]);
    expect(result.html).toBeUndefined();
  });
});

// ─── Empty Document ─────────────────────────────────────────────────────────

describe('Empty Document', () => {
  it('renders valid OOXML for empty document', () => {
    const result = render([]);
    expect(result.ooxml).toBeDefined();
    expect(result.ooxml!).toContain('<w:body></w:body>');
    expect(result.diagnostics).toEqual([]);
  });
});

// ─── Headings ───────────────────────────────────────────────────────────────

describe('Headings', () => {
  it('renders heading with correct style from settings', () => {
    const result = render([
      {
        type: 'heading',
        level: 1,
        children: [{ type: 'text', content: 'Hello' }],
      },
    ]);
    expect(result.ooxml!).toContain('<w:pStyle w:val="Heading 1"/>');
    expect(result.ooxml!).toContain('Hello');
  });

  it('renders heading level 2', () => {
    const result = render([
      {
        type: 'heading',
        level: 2,
        children: [{ type: 'text', content: 'Subtitle' }],
      },
    ]);
    expect(result.ooxml!).toContain('<w:pStyle w:val="Heading 2"/>');
  });

  it('renders all heading levels 1-6', () => {
    for (let level = 1; level <= 6; level++) {
      const result = render([
        {
          type: 'heading',
          level: level as 1 | 2 | 3 | 4 | 5 | 6,
          children: [{ type: 'text', content: `Level ${level}` }],
        },
      ]);
      expect(result.ooxml!).toContain(
        `<w:pStyle w:val="Heading ${level}"/>`
      );
    }
  });

  it('applies custom style mapping for headings', () => {
    const customSettings: StyleMapping = {
      ...defaultSettings,
      heading: {
        '1': 'MyCustomTitle',
        '2': 'MyCustomSubtitle',
      },
    };
    const result = render(
      [
        {
          type: 'heading',
          level: 1,
          children: [{ type: 'text', content: 'Custom' }],
        },
      ],
      customSettings
    );
    expect(result.ooxml!).toContain('<w:pStyle w:val="MyCustomTitle"/>');
  });
});

// ─── Paragraphs ─────────────────────────────────────────────────────────────

describe('Paragraphs', () => {
  it('renders paragraph with Normal style', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [{ type: 'text', content: 'Some text' }],
      },
    ]);
    expect(result.ooxml!).toContain('<w:pStyle w:val="Normal"/>');
    expect(result.ooxml!).toContain('Some text');
  });

  it('wraps text in w:r and w:t elements', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [{ type: 'text', content: 'Test' }],
      },
    ]);
    expect(result.ooxml!).toContain('<w:r>');
    expect(result.ooxml!).toContain('<w:t xml:space="preserve">Test</w:t>');
    expect(result.ooxml!).toContain('</w:r>');
  });
});

// ─── Bold ───────────────────────────────────────────────────────────────────

describe('Bold', () => {
  it('has <w:b/> in run properties', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'bold',
            children: [{ type: 'text', content: 'bold text' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:b/>');
    expect(result.ooxml!).toContain('bold text');
  });

  it('wraps <w:b/> inside <w:rPr>', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'bold',
            children: [{ type: 'text', content: 'test' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:rPr><w:b/></w:rPr>');
  });
});

// ─── Italic ─────────────────────────────────────────────────────────────────

describe('Italic', () => {
  it('has <w:i/> in run properties', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'italic',
            children: [{ type: 'text', content: 'italic text' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:i/>');
    expect(result.ooxml!).toContain('italic text');
  });

  it('wraps <w:i/> inside <w:rPr>', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'italic',
            children: [{ type: 'text', content: 'test' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:rPr><w:i/></w:rPr>');
  });
});

// ─── Combined Bold + Italic ─────────────────────────────────────────────────

describe('Combined Bold and Italic', () => {
  it('has both <w:b/> and <w:i/> in run properties', () => {
    const result = render([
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
    ]);
    expect(result.ooxml!).toContain('<w:b/>');
    expect(result.ooxml!).toContain('<w:i/>');
    expect(result.ooxml!).toContain('bold italic');
  });

  it('places both in the same <w:rPr>', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'bold',
            children: [
              {
                type: 'italic',
                children: [{ type: 'text', content: 'test' }],
              },
            ],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:rPr><w:b/><w:i/></w:rPr>');
  });

  it('handles italic wrapping bold', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'italic',
            children: [
              {
                type: 'bold',
                children: [{ type: 'text', content: 'test' }],
              },
            ],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:b/>');
    expect(result.ooxml!).toContain('<w:i/>');
  });
});

// ─── Strikethrough ──────────────────────────────────────────────────────────

describe('Strikethrough', () => {
  it('has <w:strike/> in run properties', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'strikethrough',
            children: [{ type: 'text', content: 'deleted' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:strike/>');
    expect(result.ooxml!).toContain('deleted');
  });

  it('wraps <w:strike/> inside <w:rPr>', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'strikethrough',
            children: [{ type: 'text', content: 'test' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:rPr><w:strike/></w:rPr>');
  });
});

// ─── Underline ──────────────────────────────────────────────────────────────

describe('Underline', () => {
  it('has <w:u w:val="single"/> in run properties', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'underline',
            children: [{ type: 'text', content: 'underlined' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:u w:val="single"/>');
    expect(result.ooxml!).toContain('underlined');
  });
});

// ─── Inline Code ────────────────────────────────────────────────────────────

describe('Inline Code', () => {
  it('uses Code style and monospace font', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [{ type: 'inlineCode', content: 'console.log()' }],
      },
    ]);
    expect(result.ooxml!).toContain('<w:rStyle w:val="Code"/>');
    expect(result.ooxml!).toContain(
      '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>'
    );
    expect(result.ooxml!).toContain('console.log()');
  });

  it('applies custom inlineCode style', () => {
    const customSettings: StyleMapping = {
      ...defaultSettings,
      inlineCode: 'MyCodeStyle',
    };
    const result = render(
      [
        {
          type: 'paragraph',
          children: [{ type: 'inlineCode', content: 'x' }],
        },
      ],
      customSettings
    );
    expect(result.ooxml!).toContain('<w:rStyle w:val="MyCodeStyle"/>');
  });
});

// ─── Links ──────────────────────────────────────────────────────────────────

describe('Links', () => {
  it('renders as hyperlink with r:id', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'link',
            href: 'https://example.com',
            children: [{ type: 'text', content: 'Example' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:hyperlink r:id="rId1">');
    expect(result.ooxml!).toContain('Example');
  });

  it('includes relationship part for hyperlinks', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'link',
            href: 'https://example.com',
            children: [{ type: 'text', content: 'Link' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('document.xml.rels');
    expect(result.ooxml!).toContain('https://example.com');
    expect(result.ooxml!).toContain('TargetMode="External"');
  });

  it('generates unique rId for multiple links', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'link',
            href: 'https://one.com',
            children: [{ type: 'text', content: 'One' }],
          },
          {
            type: 'link',
            href: 'https://two.com',
            children: [{ type: 'text', content: 'Two' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('r:id="rId1"');
    expect(result.ooxml!).toContain('r:id="rId2"');
  });

  it('does not include relationship part when no links exist', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [{ type: 'text', content: 'No links' }],
      },
    ]);
    expect(result.ooxml!).not.toContain('document.xml.rels');
  });
});

// ─── Lists ──────────────────────────────────────────────────────────────────

describe('Lists', () => {
  it('renders unordered list with numPr', () => {
    const result = render([
      {
        type: 'list',
        ordered: false,
        items: [
          {
            type: 'listItem',
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', content: 'Item 1' }],
              },
            ],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:numPr>');
    expect(result.ooxml!).toContain('<w:ilvl w:val="0"/>');
    expect(result.ooxml!).toContain('<w:numId w:val="1"/>');
    expect(result.ooxml!).toContain('Item 1');
  });

  it('renders ordered list with numPr', () => {
    const result = render([
      {
        type: 'list',
        ordered: true,
        items: [
          {
            type: 'listItem',
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', content: 'Step 1' }],
              },
            ],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:numPr>');
    expect(result.ooxml!).toContain('Step 1');
  });

  it('includes numbering.xml part for lists', () => {
    const result = render([
      {
        type: 'list',
        ordered: false,
        items: [
          {
            type: 'listItem',
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', content: 'Item' }],
              },
            ],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('numbering.xml');
    expect(result.ooxml!).toContain('<w:abstractNum');
  });

  it('renders nested lists with increasing ilvl', () => {
    const result = render([
      {
        type: 'list',
        ordered: false,
        items: [
          {
            type: 'listItem',
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', content: 'Parent' }],
              },
              {
                type: 'list',
                ordered: false,
                items: [
                  {
                    type: 'listItem',
                    children: [
                      {
                        type: 'paragraph',
                        children: [{ type: 'text', content: 'Child' }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:ilvl w:val="0"/>');
    expect(result.ooxml!).toContain('<w:ilvl w:val="1"/>');
  });

  it('uses bullet format for unordered lists in numbering definitions', () => {
    const result = render([
      {
        type: 'list',
        ordered: false,
        items: [
          {
            type: 'listItem',
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', content: 'Bullet' }],
              },
            ],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:numFmt w:val="bullet"/>');
  });

  it('uses decimal format for ordered lists in numbering definitions', () => {
    const result = render([
      {
        type: 'list',
        ordered: true,
        items: [
          {
            type: 'listItem',
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', content: 'Number' }],
              },
            ],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:numFmt w:val="decimal"/>');
  });

  it('does not include numbering part when no lists exist', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [{ type: 'text', content: 'No lists here' }],
      },
    ]);
    expect(result.ooxml!).not.toContain('numbering.xml');
  });
});

// ─── Task Lists ─────────────────────────────────────────────────────────────

describe('Task Lists', () => {
  it('renders checked task item with checkbox character', () => {
    const result = render([
      {
        type: 'list',
        ordered: false,
        items: [
          {
            type: 'listItem',
            checked: true,
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', content: 'Done' }],
              },
            ],
          },
        ],
      },
    ]);
    // Checked box: U+2611
    expect(result.ooxml!).toContain('\u2611');
    expect(result.ooxml!).toContain('Done');
  });

  it('renders unchecked task item with empty checkbox character', () => {
    const result = render([
      {
        type: 'list',
        ordered: false,
        items: [
          {
            type: 'listItem',
            checked: false,
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', content: 'Todo' }],
              },
            ],
          },
        ],
      },
    ]);
    // Unchecked box: U+2610
    expect(result.ooxml!).toContain('\u2610');
    expect(result.ooxml!).toContain('Todo');
  });

  it('does not add checkbox for regular list items', () => {
    const result = render([
      {
        type: 'list',
        ordered: false,
        items: [
          {
            type: 'listItem',
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', content: 'Regular' }],
              },
            ],
          },
        ],
      },
    ]);
    expect(result.ooxml!).not.toContain('\u2611');
    expect(result.ooxml!).not.toContain('\u2610');
  });
});

// ─── Tables ─────────────────────────────────────────────────────────────────

describe('Tables', () => {
  it('renders table with correct rows and cells', () => {
    const result = render([
      {
        type: 'table',
        headers: [
          [
            {
              type: 'tableCell' as const,
              children: [{ type: 'text' as const, content: 'Header 1' }],
            },
            {
              type: 'tableCell' as const,
              children: [{ type: 'text' as const, content: 'Header 2' }],
            },
          ],
        ],
        rows: [
          [
            {
              type: 'tableCell' as const,
              children: [{ type: 'text' as const, content: 'Cell 1' }],
            },
            {
              type: 'tableCell' as const,
              children: [{ type: 'text' as const, content: 'Cell 2' }],
            },
          ],
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:tbl>');
    expect(result.ooxml!).toContain('</w:tbl>');
    expect(result.ooxml!).toContain('<w:tr>');
    expect(result.ooxml!).toContain('<w:tc>');
    expect(result.ooxml!).toContain('Header 1');
    expect(result.ooxml!).toContain('Header 2');
    expect(result.ooxml!).toContain('Cell 1');
    expect(result.ooxml!).toContain('Cell 2');
  });

  it('applies table style from settings', () => {
    const result = render([
      {
        type: 'table',
        headers: [
          [
            {
              type: 'tableCell' as const,
              children: [{ type: 'text' as const, content: 'H' }],
            },
          ],
        ],
        rows: [],
      },
    ]);
    expect(result.ooxml!).toContain(
      '<w:tblStyle w:val="Table Grid"/>'
    );
  });

  it('marks header rows with tblHeader', () => {
    const result = render([
      {
        type: 'table',
        headers: [
          [
            {
              type: 'tableCell' as const,
              children: [{ type: 'text' as const, content: 'H' }],
            },
          ],
        ],
        rows: [],
      },
    ]);
    expect(result.ooxml!).toContain('<w:tblHeader/>');
  });

  it('renders header cells with bold text', () => {
    const result = render([
      {
        type: 'table',
        headers: [
          [
            {
              type: 'tableCell' as const,
              children: [{ type: 'text' as const, content: 'Bold Header' }],
            },
          ],
        ],
        rows: [],
      },
    ]);
    expect(result.ooxml!).toContain('<w:b/>');
    expect(result.ooxml!).toContain('Bold Header');
  });

  it('applies custom table style', () => {
    const customSettings: StyleMapping = {
      ...defaultSettings,
      table: 'MyTableStyle',
    };
    const result = render(
      [
        {
          type: 'table',
          headers: [
            [
              {
                type: 'tableCell' as const,
                children: [{ type: 'text' as const, content: 'H' }],
              },
            ],
          ],
          rows: [],
        },
      ],
      customSettings
    );
    expect(result.ooxml!).toContain(
      '<w:tblStyle w:val="MyTableStyle"/>'
    );
  });
});

// ─── Code Blocks ────────────────────────────────────────────────────────────

describe('Code Blocks', () => {
  it('preserves whitespace with line breaks', () => {
    const result = render([
      {
        type: 'codeBlock',
        content: 'line 1\nline 2\nline 3',
        language: 'javascript',
      },
    ]);
    expect(result.ooxml!).toContain('<w:pStyle w:val="Code Block"/>');
    expect(result.ooxml!).toContain('line 1');
    expect(result.ooxml!).toContain('line 2');
    expect(result.ooxml!).toContain('line 3');
    expect(result.ooxml!).toContain('<w:br/>');
  });

  it('uses monospace font for code content', () => {
    const result = render([
      {
        type: 'codeBlock',
        content: 'code',
      },
    ]);
    expect(result.ooxml!).toContain(
      '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>'
    );
  });

  it('emits info diagnostic for language tag', () => {
    const result = render([
      {
        type: 'codeBlock',
        content: 'print("hi")',
        language: 'python',
      },
    ]);
    expect(result.diagnostics.length).toBeGreaterThanOrEqual(1);
    const langDiag = result.diagnostics.find((d) =>
      d.message.includes('python')
    );
    expect(langDiag).toBeDefined();
    expect(langDiag!.severity).toBe('info');
  });

  it('does not emit language diagnostic when no language specified', () => {
    const result = render([
      {
        type: 'codeBlock',
        content: 'plain code',
      },
    ]);
    const langDiag = result.diagnostics.find((d) =>
      d.message.includes('language')
    );
    expect(langDiag).toBeUndefined();
  });

  it('preserves xml:space="preserve" for whitespace', () => {
    const result = render([
      {
        type: 'codeBlock',
        content: '  indented',
      },
    ]);
    expect(result.ooxml!).toContain('xml:space="preserve"');
    expect(result.ooxml!).toContain('  indented');
  });
});

// ─── Block Quotes ───────────────────────────────────────────────────────────

describe('Block Quotes', () => {
  it('has indentation with w:ind', () => {
    const result = render([
      {
        type: 'blockquote',
        children: [
          {
            type: 'paragraph',
            children: [{ type: 'text', content: 'Quoted text' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:ind w:left="720"/>');
    expect(result.ooxml!).toContain('Quoted text');
  });

  it('applies Quote style from settings', () => {
    const result = render([
      {
        type: 'blockquote',
        children: [
          {
            type: 'paragraph',
            children: [{ type: 'text', content: 'Quote' }],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:pStyle w:val="Quote"/>');
  });

  it('applies custom blockquote style', () => {
    const customSettings: StyleMapping = {
      ...defaultSettings,
      blockquote: 'CustomQuote',
    };
    const result = render(
      [
        {
          type: 'blockquote',
          children: [
            {
              type: 'paragraph',
              children: [{ type: 'text', content: 'Quote' }],
            },
          ],
        },
      ],
      customSettings
    );
    expect(result.ooxml!).toContain('<w:pStyle w:val="CustomQuote"/>');
  });
});

// ─── Horizontal Rules ───────────────────────────────────────────────────────

describe('Horizontal Rules', () => {
  it('has bottom border', () => {
    const result = render([{ type: 'horizontalRule' }]);
    expect(result.ooxml!).toContain('<w:pBdr>');
    expect(result.ooxml!).toContain(
      '<w:bottom w:val="single" w:sz="6" w:space="1" w:color="auto"/>'
    );
    expect(result.ooxml!).toContain('</w:pBdr>');
  });
});

// ─── Images ─────────────────────────────────────────────────────────────────

describe('Images', () => {
  it('produces placeholder text', () => {
    const result = render([
      {
        type: 'image',
        src: 'https://example.com/img.png',
        alt: 'Example image',
      },
    ]);
    expect(result.ooxml!).toContain('[Image: Example image]');
  });

  it('emits warning diagnostic for images', () => {
    const result = render([
      {
        type: 'image',
        src: 'https://example.com/img.png',
        alt: 'My image',
      },
    ]);
    const imgDiag = result.diagnostics.find((d) =>
      d.message.includes('My image')
    );
    expect(imgDiag).toBeDefined();
    expect(imgDiag!.severity).toBe('warning');
    expect(imgDiag!.message).toContain('runtime insertion');
    expect(imgDiag!.message).toContain('Office.js');
  });

  it('includes source URL in diagnostic message', () => {
    const result = render([
      {
        type: 'image',
        src: 'https://example.com/photo.jpg',
        alt: 'Photo',
      },
    ]);
    const imgDiag = result.diagnostics.find((d) =>
      d.message.includes('photo.jpg')
    );
    expect(imgDiag).toBeDefined();
  });
});

// ─── Soft Break and Hard Break ──────────────────────────────────────────────

describe('Breaks', () => {
  it('renders soft break as space', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          { type: 'text', content: 'before' },
          { type: 'softBreak' },
          { type: 'text', content: 'after' },
        ],
      },
    ]);
    // Soft break renders as a space character in a run
    expect(result.ooxml!).toContain('before');
    expect(result.ooxml!).toContain('after');
    // The space character in a run between the two text nodes
    const spaceRunRegex = /<w:t xml:space="preserve"> <\/w:t>/;
    expect(result.ooxml!).toMatch(spaceRunRegex);
  });

  it('renders hard break as <w:br/>', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          { type: 'text', content: 'line 1' },
          { type: 'hardBreak' },
          { type: 'text', content: 'line 2' },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:br/>');
  });
});

// ─── XML Escaping ───────────────────────────────────────────────────────────

describe('XML Escaping', () => {
  it('escapes ampersand in text content', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [{ type: 'text', content: 'A & B' }],
      },
    ]);
    expect(result.ooxml!).toContain('A &amp; B');
    expect(result.ooxml!).not.toContain('A & B');
  });

  it('escapes less-than in text content', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [{ type: 'text', content: 'a < b' }],
      },
    ]);
    expect(result.ooxml!).toContain('a &lt; b');
  });

  it('escapes greater-than in text content', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [{ type: 'text', content: 'a > b' }],
      },
    ]);
    expect(result.ooxml!).toContain('a &gt; b');
  });

  it('escapes quotes in text content', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [{ type: 'text', content: 'say "hello"' }],
      },
    ]);
    expect(result.ooxml!).toContain('say &quot;hello&quot;');
  });

  it('escapes apostrophes in text content', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [{ type: 'text', content: "it's" }],
      },
    ]);
    expect(result.ooxml!).toContain('it&apos;s');
  });

  it('escapes special characters in code blocks', () => {
    const result = render([
      {
        type: 'codeBlock',
        content: 'if (a < b && c > d) {}',
      },
    ]);
    expect(result.ooxml!).toContain('&lt;');
    expect(result.ooxml!).toContain('&amp;&amp;');
    expect(result.ooxml!).toContain('&gt;');
  });

  it('escapes special characters in image alt text', () => {
    const result = render([
      {
        type: 'image',
        src: 'img.png',
        alt: 'A & B <img>',
      },
    ]);
    expect(result.ooxml!).toContain('&amp;');
    expect(result.ooxml!).toContain('&lt;');
    expect(result.ooxml!).toContain('&gt;');
  });
});

// ─── Determinism ────────────────────────────────────────────────────────────

describe('Deterministic Output', () => {
  it('produces identical output for same input twice', () => {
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
            {
              type: 'bold',
              children: [{ type: 'text', content: 'world' }],
            },
          ],
        },
        {
          type: 'list',
          ordered: true,
          items: [
            {
              type: 'listItem',
              children: [
                {
                  type: 'paragraph',
                  children: [{ type: 'text', content: 'Item 1' }],
                },
              ],
            },
          ],
        },
        {
          type: 'paragraph',
          children: [
            {
              type: 'link',
              href: 'https://test.com',
              children: [{ type: 'text', content: 'Link' }],
            },
          ],
        },
      ],
    };

    const result1 = renderToOoxml(doc, defaultSettings);
    const result2 = renderToOoxml(doc, defaultSettings);

    expect(result1.ooxml).toBe(result2.ooxml);
    expect(result1.diagnostics).toEqual(result2.diagnostics);
  });
});

// ─── Custom Style Mapping ───────────────────────────────────────────────────

describe('Custom Style Mapping', () => {
  it('applies non-default heading names', () => {
    const custom: StyleMapping = {
      heading: {
        '1': 'Title',
        '2': 'Subtitle',
        '3': 'Section',
      },
      paragraph: 'Body Text',
      codeBlock: 'Source Code',
      inlineCode: 'Monospace',
      blockquote: 'Indented',
      table: 'Fancy Table',
    };

    const result = render(
      [
        {
          type: 'heading',
          level: 1,
          children: [{ type: 'text', content: 'Test' }],
        },
        {
          type: 'heading',
          level: 2,
          children: [{ type: 'text', content: 'Sub' }],
        },
        {
          type: 'paragraph',
          children: [{ type: 'text', content: 'Body' }],
        },
        {
          type: 'codeBlock',
          content: 'code',
        },
        {
          type: 'paragraph',
          children: [{ type: 'inlineCode', content: 'x' }],
        },
        {
          type: 'blockquote',
          children: [
            {
              type: 'paragraph',
              children: [{ type: 'text', content: 'quoted' }],
            },
          ],
        },
      ],
      custom
    );

    expect(result.ooxml!).toContain('<w:pStyle w:val="Title"/>');
    expect(result.ooxml!).toContain('<w:pStyle w:val="Subtitle"/>');
    expect(result.ooxml!).toContain('<w:pStyle w:val="Body Text"/>');
    expect(result.ooxml!).toContain('<w:pStyle w:val="Source Code"/>');
    expect(result.ooxml!).toContain('<w:rStyle w:val="Monospace"/>');
    expect(result.ooxml!).toContain('<w:pStyle w:val="Indented"/>');
  });
});

// ─── Well-Formed XML ────────────────────────────────────────────────────────

describe('Well-Formed XML', () => {
  it('produces well-formed XML for a complex document', () => {
    const result = render([
      {
        type: 'heading',
        level: 1,
        children: [{ type: 'text', content: 'Title' }],
      },
      {
        type: 'paragraph',
        children: [
          { type: 'text', content: 'Normal ' },
          {
            type: 'bold',
            children: [
              {
                type: 'italic',
                children: [{ type: 'text', content: 'bold italic' }],
              },
            ],
          },
          { type: 'text', content: ' end' },
        ],
      },
      {
        type: 'list',
        ordered: false,
        items: [
          {
            type: 'listItem',
            children: [
              {
                type: 'paragraph',
                children: [{ type: 'text', content: 'Item' }],
              },
            ],
          },
        ],
      },
      { type: 'horizontalRule' },
      {
        type: 'codeBlock',
        content: 'const x = 1;\nconst y = 2;',
        language: 'ts',
      },
      {
        type: 'blockquote',
        children: [
          {
            type: 'paragraph',
            children: [{ type: 'text', content: 'A quote' }],
          },
        ],
      },
      {
        type: 'table',
        headers: [
          [
            {
              type: 'tableCell' as const,
              children: [{ type: 'text' as const, content: 'H' }],
            },
          ],
        ],
        rows: [
          [
            {
              type: 'tableCell' as const,
              children: [{ type: 'text' as const, content: 'C' }],
            },
          ],
        ],
      },
      {
        type: 'image',
        src: 'img.png',
        alt: 'alt',
      },
    ]);

    // Basic well-formedness checks: every open tag should have a close tag
    const xml = result.ooxml!;

    // Check paired tags
    const tagPairs = [
      ['<pkg:package', '</pkg:package>'],
      ['<pkg:part', '</pkg:part>'],
      ['<pkg:xmlData>', '</pkg:xmlData>'],
      ['<w:document', '</w:document>'],
      ['<w:body>', '</w:body>'],
    ];

    for (const [open, close] of tagPairs) {
      expect(xml).toContain(open);
      expect(xml).toContain(close);
    }

    // Verify no obviously broken nesting: </w:body> before </w:document>
    const bodyCloseIdx = xml.indexOf('</w:body>');
    const docCloseIdx = xml.indexOf('</w:document>');
    expect(bodyCloseIdx).toBeLessThan(docCloseIdx);
  });
});

// ─── Multiple Inline Formatting Combinations ────────────────────────────────

describe('Complex Inline Formatting', () => {
  it('handles bold + strikethrough', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'bold',
            children: [
              {
                type: 'strikethrough',
                children: [{ type: 'text', content: 'deleted bold' }],
              },
            ],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:b/>');
    expect(result.ooxml!).toContain('<w:strike/>');
  });

  it('handles italic + underline + bold', () => {
    const result = render([
      {
        type: 'paragraph',
        children: [
          {
            type: 'italic',
            children: [
              {
                type: 'underline',
                children: [
                  {
                    type: 'bold',
                    children: [
                      { type: 'text', content: 'all three' },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ]);
    expect(result.ooxml!).toContain('<w:b/>');
    expect(result.ooxml!).toContain('<w:i/>');
    expect(result.ooxml!).toContain('<w:u w:val="single"/>');
  });
});
