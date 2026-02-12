# Architecture

## Overview
The add-in is a Word Task Pane application built on Office.js. It separates concerns into UI, parsing, transformation, and Word rendering layers.

## Key components
- UI: Task pane for input, preview, settings, and actions.
- Parser: Converts Markdown text into an AST.
- Transformer: Converts AST into an Intermediate Document Model (IDM).
- Renderer: Converts IDM into Word content using OOXML or HTML.
- Settings: Stores style mappings and preferences (document-level and user-level).
- Diagnostics: Error reporting and validation messages.

## Data flow
1. User enters markup or imports a file.
2. Parser generates AST.
3. Transformer converts AST to IDM.
4. Renderer inserts Word content at the cursor.
5. UI displays preview and errors.

## Suggested folder structure
- `src/ui/` UI components and styling
- `src/parser/` Markdown parser wrapper
- `src/transform/` AST to IDM transformation
- `src/renderer/` Word rendering logic
- `src/settings/` persistence utilities
- `src/tests/` unit and golden tests

## Rendering strategy
- Prefer OOXML for precise control of styles, tables, and lists.
- Use HTML insertion for fast initial implementation and as a fallback.
- Keep the renderer deterministic and pure wherever possible to ease testing.

## Platform constraints
- Word on the web has some limitations compared to desktop.
- Large documents should be chunked for insertion to avoid API timeouts.
