# UX Specification

## Primary user flows
- Paste markup -> Preview -> Insert into document.
- Import file -> Preview -> Insert.
- Adjust style mapping -> Re-render preview -> Insert.
- Update existing converted block -> Replace in document.

## Task pane layout
- Header: add-in title and document status.
- Input area: text editor with basic controls.
- Preview area: rendered output view.
- Actions: Convert, Update, Clear.
- Settings: style mapping and advanced options.

## Error handling
- Inline error list with line numbers if possible.
- Clear warnings for unsupported syntax.
- Provide a fallback to insert plain text.

## Accessibility
- Full keyboard navigation.
- ARIA labels for buttons and editor.
- High-contrast mode support.
