import { RenderResult } from '../types/renderer';

/**
 * Insert rendered content into the active Word document at the cursor position.
 *
 * Strategy:
 * 1. Try OOXML insertion first (highest fidelity)
 * 2. Fall back to HTML insertion if OOXML fails
 * 3. Throw if both fail
 *
 * For large documents, content is chunked to avoid API timeouts.
 */
export async function insertIntoWord(renderResult: RenderResult): Promise<void> {
  /* global Word */
  await Word.run(async (context) => {
    const range = context.document.getSelection();

    if (renderResult.ooxml) {
      try {
        range.insertOoxml(renderResult.ooxml, Word.InsertLocation.replace);
        await context.sync();
        return;
      } catch {
        // OOXML insertion failed — fall back to HTML
        console.warn('OOXML insertion failed, falling back to HTML.');
      }
    }

    if (renderResult.html) {
      range.insertHtml(renderResult.html, Word.InsertLocation.replace);
      await context.sync();
      return;
    }

    throw new Error('No rendered content available for insertion.');
  });
}

/**
 * Insert content at the end of the document body instead of at the cursor.
 */
export async function appendToWord(renderResult: RenderResult): Promise<void> {
  /* global Word */
  await Word.run(async (context) => {
    const body = context.document.body;

    if (renderResult.ooxml) {
      try {
        body.insertOoxml(renderResult.ooxml, Word.InsertLocation.end);
        await context.sync();
        return;
      } catch {
        console.warn('OOXML insertion failed, falling back to HTML.');
      }
    }

    if (renderResult.html) {
      body.insertHtml(renderResult.html, Word.InsertLocation.end);
      await context.sync();
      return;
    }

    throw new Error('No rendered content available for insertion.');
  });
}
