# Markup Converter for Microsoft Word

A Word add-in that converts Markdown into native Word content — headings, lists, tables, links, images, and inline formatting — all inserted with proper Word styles.

## Features

- **Full Markdown support** — headings, bold, italic, strikethrough, underline, inline code, links, images
- **Tables** — GitHub-flavoured Markdown tables with header rows and column alignment
- **Code blocks** — fenced code blocks with language tags, preserved whitespace
- **Block quotes** — nested block quote support
- **Lists** — ordered and unordered with nesting, plus task lists (`- [x]`)
- **Horizontal rules** — converted to paragraph borders
- **Bare URL detection** — URLs pasted without Markdown link syntax are auto-linked
- **Live preview** — see the converted output before inserting
- **Style mapping** — configure which Word styles are used for each element
- **Dual rendering** — OOXML for high-fidelity output, HTML as fallback
- **Offline-first** — all processing happens locally, nothing leaves your machine

## Quick Start

### Prerequisites

- Node.js (LTS)
- Microsoft Word (desktop or web)
- `mkcert` for local HTTPS certificates (`npm install -g mkcert`)

### Setup

```bash
git clone <repo-url>
cd Microsoft-Word---mark-up-conversion
npm install
```

### Generate HTTPS certificates

Word requires HTTPS for add-in loading. Generate locally-trusted certs:

```bash
mkdir -p .cert
npx mkcert create-ca --key .cert/ca.key --cert .cert/ca.crt
npx mkcert create-cert \
  --ca-key .cert/ca.key --ca-cert .cert/ca.crt \
  --key .cert/localhost.key --cert .cert/localhost.crt \
  --domains localhost 127.0.0.1

# Trust the CA (macOS)
security add-trusted-cert -d -r trustRoot \
  -k ~/Library/Keychains/login.keychain-db .cert/ca.crt
```

### Run the dev server

```bash
npm run dev
```

### Load in Word (macOS)

```bash
cp manifest.xml ~/Library/Containers/com.microsoft.Word/Data/Documents/wef/
```

Then restart Word. The **Markup Converter** panel appears in the ribbon.

### Load in Word (Windows)

1. Open Word
2. Go to **Insert** > **My Add-ins** > **Upload My Add-in**
3. Browse to `manifest.xml` and upload

## Usage

1. Open the Markup Converter task pane
2. Paste or type Markdown in the **Input** tab
3. Switch to **Preview** to check the output
4. Click **Convert** to insert into your document
5. Use the **Settings** tab to customise style mappings

## Available Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run test` | Run test suite |
| `npm run lint` | Lint source files |
| `npm run format` | Format with Prettier |

## Project Structure

```
src/
├── parser/        # Markdown → AST (using markdown-it)
├── transform/     # AST → Intermediate Document Model
├── renderer/
│   ├── ooxml/     # IDM → Word OOXML
│   └── html/      # IDM → sanitised HTML (fallback)
├── settings/      # Style mapping configuration
├── diagnostics/   # Error and warning reporting
├── pipeline.ts    # Conversion orchestrator
└── ui/            # React task pane
```

## Supported Markup

| Markdown | Word Output |
|----------|-------------|
| `# Heading` | Heading 1–6 styles |
| `**bold**` | Bold |
| `*italic*` | Italic |
| `~~strike~~` | Strikethrough |
| `` `code` `` | Inline code style |
| `[text](url)` | Hyperlink |
| `![alt](url)` | Inserted image |
| `- item` | Bullet list |
| `1. item` | Numbered list |
| `- [x] task` | Task list |
| GFM tables | Native Word tables |
| Fenced code blocks | Code Block style |
| `> quote` | Block quote style |
| `---` | Horizontal rule |

## Docs

Detailed specs live in the `docs/` folder:

- [`requirements.md`](docs/requirements.md) — what the add-in must do
- [`architecture.md`](docs/architecture.md) — component design and data flow
- [`conversion-spec.md`](docs/conversion-spec.md) — exact markup-to-Word mapping rules
- [`ux.md`](docs/ux.md) — task pane layout and user flows
- [`feature-spec.md`](docs/feature-spec.md) — feature breakdown by phase
- [`testing.md`](docs/testing.md) — testing strategy
- [`security-privacy.md`](docs/security-privacy.md) — security constraints

## License

See [LICENSE](LICENSE) for details.
