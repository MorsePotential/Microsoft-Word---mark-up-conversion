import { convertMarkupWithSettings } from '../../pipeline';
import { DEFAULT_STYLE_MAPPING } from '../../settings';
import { StyleMapping } from '../../types/settings';

const settings = DEFAULT_STYLE_MAPPING;

describe('Pipeline integration', () => {
  // -------------------------------------------------------------------------
  // End-to-end: Markdown → OOXML + HTML
  // -------------------------------------------------------------------------

  it('converts a heading to both OOXML and HTML', () => {
    const result = convertMarkupWithSettings('# Hello World', settings);
    expect(result.renderResult.ooxml).toBeDefined();
    expect(result.renderResult.html).toBeDefined();
    expect(result.renderResult.ooxml).toContain('Hello World');
    expect(result.renderResult.html).toContain('<h1>');
    expect(result.renderResult.html).toContain('Hello World');
  });

  it('converts a paragraph with inline formatting', () => {
    const result = convertMarkupWithSettings(
      'This is **bold** and *italic* text.',
      settings
    );
    expect(result.renderResult.html).toContain('<strong>bold</strong>');
    expect(result.renderResult.html).toContain('<em>italic</em>');
    expect(result.renderResult.ooxml).toContain('<w:b/>');
    expect(result.renderResult.ooxml).toContain('<w:i/>');
  });

  it('converts an unordered list', () => {
    const input = '- Item 1\n- Item 2\n- Item 3';
    const result = convertMarkupWithSettings(input, settings);
    expect(result.renderResult.html).toContain('<ul>');
    expect(result.renderResult.html).toContain('Item 1');
    expect(result.renderResult.html).toContain('Item 2');
    expect(result.renderResult.html).toContain('Item 3');
  });

  it('converts an ordered list', () => {
    const input = '1. First\n2. Second\n3. Third';
    const result = convertMarkupWithSettings(input, settings);
    expect(result.renderResult.html).toContain('<ol>');
    expect(result.renderResult.html).toContain('First');
  });

  it('converts a link', () => {
    const input = '[Click here](https://example.com)';
    const result = convertMarkupWithSettings(input, settings);
    expect(result.renderResult.html).toContain('href="https://example.com"');
    expect(result.renderResult.html).toContain('Click here');
  });

  it('converts a code block with language', () => {
    const input = '```javascript\nconst x = 1;\n```';
    const result = convertMarkupWithSettings(input, settings);
    expect(result.renderResult.html).toContain('<pre>');
    expect(result.renderResult.html).toContain('language-javascript');
    expect(result.renderResult.html).toContain('const x = 1;');
  });

  it('converts a blockquote', () => {
    const input = '> This is a quote';
    const result = convertMarkupWithSettings(input, settings);
    expect(result.renderResult.html).toContain('<blockquote>');
    expect(result.renderResult.html).toContain('This is a quote');
  });

  it('converts a horizontal rule', () => {
    const input = '---';
    const result = convertMarkupWithSettings(input, settings);
    expect(result.renderResult.html).toContain('<hr/>');
  });

  it('converts a table', () => {
    const input = '| A | B |\n| --- | --- |\n| 1 | 2 |';
    const result = convertMarkupWithSettings(input, settings);
    expect(result.renderResult.html).toContain('<table>');
    expect(result.renderResult.html).toContain('<th>');
    expect(result.renderResult.html).toContain('<td>');
    expect(result.renderResult.ooxml).toContain('<w:tbl>');
  });

  it('converts inline code', () => {
    const input = 'Use `console.log()` here';
    const result = convertMarkupWithSettings(input, settings);
    expect(result.renderResult.html).toContain('<code>console.log()</code>');
  });

  it('converts strikethrough', () => {
    const input = '~~deleted~~';
    const result = convertMarkupWithSettings(input, settings);
    expect(result.renderResult.html).toContain('<s>deleted</s>');
  });

  // -------------------------------------------------------------------------
  // Settings applied through the pipeline
  // -------------------------------------------------------------------------

  it('applies custom style mapping to OOXML output', () => {
    const customSettings: StyleMapping = {
      ...DEFAULT_STYLE_MAPPING,
      heading: { ...DEFAULT_STYLE_MAPPING.heading, '1': 'MyCustomH1' },
    };
    const result = convertMarkupWithSettings('# Title', customSettings);
    expect(result.renderResult.ooxml).toContain('MyCustomH1');
  });

  // -------------------------------------------------------------------------
  // Diagnostics propagation
  // -------------------------------------------------------------------------

  it('propagates diagnostics from all pipeline stages', () => {
    // A simple heading should produce minimal diagnostics
    const result = convertMarkupWithSettings('# Hello', settings);
    // diagnostics array exists and is an array
    expect(Array.isArray(result.diagnostics)).toBe(true);
  });

  // -------------------------------------------------------------------------
  // Edge cases
  // -------------------------------------------------------------------------

  it('handles empty input gracefully', () => {
    const result = convertMarkupWithSettings('', settings);
    expect(result.renderResult.html).toBe('');
    expect(result.renderResult.ooxml).toBeDefined();
    expect(Array.isArray(result.diagnostics)).toBe(true);
  });

  it('handles whitespace-only input', () => {
    const result = convertMarkupWithSettings('   \n\n  ', settings);
    expect(result.renderResult.html).toBeDefined();
    expect(Array.isArray(result.diagnostics)).toBe(true);
  });

  // -------------------------------------------------------------------------
  // Determinism
  // -------------------------------------------------------------------------

  it('produces identical output for identical input', () => {
    const input = '# Title\n\nParagraph with **bold**.\n\n- Item 1\n- Item 2';
    const result1 = convertMarkupWithSettings(input, settings);
    const result2 = convertMarkupWithSettings(input, settings);
    expect(result1.renderResult.html).toBe(result2.renderResult.html);
    expect(result1.renderResult.ooxml).toBe(result2.renderResult.ooxml);
  });
});

// =============================================================================
// Golden tests: full document conversion snapshots
// =============================================================================

describe('Golden tests', () => {
  // Golden 1: Simple document
  it('Golden 1: headings + paragraphs + inline formatting', () => {
    const input = [
      '# Main Title',
      '',
      'This is a paragraph with **bold**, *italic*, and `inline code`.',
      '',
      '## Subtitle',
      '',
      'Another paragraph with [a link](https://example.com).',
    ].join('\n');

    const result = convertMarkupWithSettings(input, settings);

    // HTML checks
    expect(result.renderResult.html).toContain('<h1>Main Title</h1>');
    expect(result.renderResult.html).toContain('<strong>bold</strong>');
    expect(result.renderResult.html).toContain('<em>italic</em>');
    expect(result.renderResult.html).toContain('<code>inline code</code>');
    expect(result.renderResult.html).toContain('<h2>Subtitle</h2>');
    expect(result.renderResult.html).toContain('href="https://example.com"');

    // OOXML checks
    expect(result.renderResult.ooxml).toContain('Heading 1');
    expect(result.renderResult.ooxml).toContain('Heading 2');
    expect(result.renderResult.ooxml).toContain('<w:b/>');
    expect(result.renderResult.ooxml).toContain('<w:i/>');
  });

  // Golden 2: Lists
  it('Golden 2: ordered, unordered, nested, and task lists', () => {
    const input = [
      '- Apple',
      '- Banana',
      '  - Cavendish',
      '  - Plantain',
      '- Cherry',
      '',
      '1. First',
      '2. Second',
      '3. Third',
      '',
      '- [x] Done task',
      '- [ ] Pending task',
    ].join('\n');

    const result = convertMarkupWithSettings(input, settings);

    // HTML
    expect(result.renderResult.html).toContain('<ul>');
    expect(result.renderResult.html).toContain('<ol>');
    expect(result.renderResult.html).toContain('Apple');
    expect(result.renderResult.html).toContain('Cavendish');
    expect(result.renderResult.html).toContain('First');

    // OOXML
    expect(result.renderResult.ooxml).toBeDefined();
    expect(result.renderResult.ooxml!.length).toBeGreaterThan(100);
  });

  // Golden 3: Tables
  it('Golden 3: tables with headers', () => {
    const input = [
      '| Name | Age | City |',
      '| --- | --- | --- |',
      '| Alice | 30 | London |',
      '| Bob | 25 | Paris |',
    ].join('\n');

    const result = convertMarkupWithSettings(input, settings);

    // HTML
    expect(result.renderResult.html).toContain('<table>');
    expect(result.renderResult.html).toContain('<thead>');
    expect(result.renderResult.html).toContain('<th>Name</th>');
    expect(result.renderResult.html).toContain('<td>Alice</td>');
    expect(result.renderResult.html).toContain('<td>30</td>');

    // OOXML
    expect(result.renderResult.ooxml).toContain('<w:tbl>');
    expect(result.renderResult.ooxml).toContain('Alice');
  });

  // Golden 4: Code blocks + block quotes + horizontal rules
  it('Golden 4: code blocks, block quotes, and horizontal rules', () => {
    const input = [
      '```python',
      'def hello():',
      '    print("Hello, World!")',
      '```',
      '',
      '> This is a block quote.',
      '> It spans multiple lines.',
      '',
      '---',
    ].join('\n');

    const result = convertMarkupWithSettings(input, settings);

    // HTML
    expect(result.renderResult.html).toContain('language-python');
    expect(result.renderResult.html).toContain('def hello():');
    expect(result.renderResult.html).toContain('<blockquote>');
    expect(result.renderResult.html).toContain('<hr/>');

    // OOXML
    expect(result.renderResult.ooxml).toContain('def hello():');
  });

  // Golden 5: Mixed document with all element types
  it('Golden 5: mixed document with all element types', () => {
    const input = [
      '# Project Report',
      '',
      'This report covers **Q4 results** with *important* findings.',
      '',
      '## Summary',
      '',
      '- Revenue increased by 15%',
      '- Customer satisfaction: 4.5/5',
      '- New features deployed:',
      '  1. Dashboard redesign',
      '  2. API v2 launch',
      '',
      '### Data Table',
      '',
      '| Metric | Q3 | Q4 |',
      '| --- | --- | --- |',
      '| Revenue | $1M | $1.15M |',
      '| Users | 10K | 12K |',
      '',
      '> "The best quarter we\'ve ever had." — CEO',
      '',
      '```sql',
      'SELECT * FROM metrics WHERE quarter = \'Q4\';',
      '```',
      '',
      '---',
      '',
      'For more details, visit [the dashboard](https://dashboard.example.com).',
    ].join('\n');

    const result = convertMarkupWithSettings(input, settings);

    // Verify all element types are present in HTML
    expect(result.renderResult.html).toContain('<h1>');
    expect(result.renderResult.html).toContain('<h2>');
    expect(result.renderResult.html).toContain('<h3>');
    expect(result.renderResult.html).toContain('<strong>');
    expect(result.renderResult.html).toContain('<em>');
    expect(result.renderResult.html).toContain('<ul>');
    expect(result.renderResult.html).toContain('<ol>');
    expect(result.renderResult.html).toContain('<table>');
    expect(result.renderResult.html).toContain('<blockquote>');
    expect(result.renderResult.html).toContain('<pre>');
    expect(result.renderResult.html).toContain('<hr/>');
    expect(result.renderResult.html).toContain('href=');

    // Verify OOXML is substantial
    expect(result.renderResult.ooxml).toBeDefined();
    expect(result.renderResult.ooxml!.length).toBeGreaterThan(500);
    expect(result.renderResult.ooxml).toContain('Heading 1');
    expect(result.renderResult.ooxml).toContain('<w:tbl>');

    // No errors
    const errors = result.diagnostics.filter((d) => d.severity === 'error');
    expect(errors).toHaveLength(0);
  });
});
