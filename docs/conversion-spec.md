# Conversion Specification

## Supported markup syntax
Base: CommonMark Markdown.
Extensions (initial):
- GitHub-style tables
- Strikethrough
- Task lists (converted to checkbox or plain list)
- Fenced code blocks with language tags
- Auto-linking for URLs

## Mapping to Word
| Markup element | Word output | Notes |
| --- | --- | --- |
| `# Heading 1` | Style: Heading 1 | Levels 1-6 map to Heading 1-6 |
| Paragraph | Normal style | Preserves inline formatting |
| **Bold** | Bold | Inline |
| *Italic* | Italic | Inline |
| `Inline code` | Character style: Code | Default monospace |
| ~~Strikethrough~~ | Strikethrough | Inline |
| `-` or `*` list | Bullet list | Nested lists supported |
| `1.` list | Numbered list | Nested lists supported |
| `> Blockquote` | Quote style | Optional indentation |
| ``` code ``` | Code block style | Preserve whitespace |
| Table | Word table | Header row, borders by style |
| Horizontal rule (`---`) | Horizontal line | Insert as paragraph border |
| Link `[text](url)` | Hyperlink | Preserve text |
| Image `![alt](url)` | Insert image | Prefer file import for local |
| Task list `- [x]` | Checkbox list | Fallback to [x]/[ ] text |

## Style mapping
Style mapping is configurable and stored per document and per user. Example format:

```json
{
  "heading": {
    "1": "Heading 1",
    "2": "Heading 2",
    "3": "Heading 3",
    "4": "Heading 4",
    "5": "Heading 5",
    "6": "Heading 6"
  },
  "paragraph": "Normal",
  "codeBlock": "Code Block",
  "inlineCode": "Code",
  "blockquote": "Quote",
  "table": "Table Grid"
}
```

## Conversion pipeline
1. Parse markup into an AST.
2. Normalize into an Intermediate Document Model (IDM).
3. Render IDM to Word using OOXML or HTML insertion.
4. Apply style mapping.

## Edge cases
- Mixed inline formatting inside list items.
- Tables with uneven column counts.
- Large images that exceed page width.
- Code blocks containing backticks.
- Unsupported extensions should warn but still insert plain text.
