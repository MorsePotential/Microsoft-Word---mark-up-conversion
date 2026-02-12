# Requirements

## Functional requirements
FR-1: Accept markup input from paste, clipboard, or file import.
FR-2: Parse Markdown (CommonMark) with an explicitly defined extension set.
FR-3: Preserve headings, paragraphs, emphasis, strong, inline code, links, and lists.
FR-4: Support tables, block quotes, code blocks, horizontal rules, and images.
FR-5: Map markup headings to Word styles (Heading 1..6) with user overrides.
FR-6: Insert converted content into the active Word document at the cursor.
FR-7: Provide a live preview that matches the output mapping.
FR-8: Show clear errors for unsupported or invalid markup.
FR-9: Allow re-running conversion to update a previously inserted block.
FR-10: Persist user settings per document and per user.

## Non-functional requirements
NFR-1: All conversion runs locally; no external network calls by default.
NFR-2: Conversion should complete in under 3 seconds for a 5-page document.
NFR-3: Must run on Word for Windows, macOS, and Word on the web.
NFR-4: Deterministic output for the same input and settings.
NFR-5: Secure handling of HTML/markup to prevent script injection.
NFR-6: Accessible UI (keyboard-friendly, screen-reader labels).

## Out of scope (initially)
- Full Markdown round-trip editing.
- Complex math rendering (LaTeX) unless explicitly required.
- Track changes integration.
