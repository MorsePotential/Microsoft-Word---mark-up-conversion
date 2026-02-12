import { parseMarkdown } from './parser';
import { transformToIDM } from './transform';
import { renderToOoxml } from './renderer/ooxml';
import { renderToHtml } from './renderer/html';
import { getMergedSettings } from './settings';
import { mergeDiagnostics } from './diagnostics';
import { RenderResult } from './types/renderer';
import { DiagnosticMessage } from './types/diagnostics';
import { StyleMapping } from './types/settings';

export interface ConversionResult {
  renderResult: RenderResult;
  diagnostics: DiagnosticMessage[];
}

/**
 * Full conversion pipeline: Markdown string → parsed → transformed → rendered.
 *
 * 1. Loads merged settings (document > user > defaults)
 * 2. Parses Markdown to AST
 * 3. Transforms AST to IDM
 * 4. Renders IDM to both OOXML and HTML
 * 5. Merges diagnostics from all stages
 */
export async function convertMarkup(input: string): Promise<ConversionResult> {
  const settings = await getMergedSettings();
  return convertMarkupWithSettings(input, settings);
}

/**
 * Conversion pipeline with explicit settings (useful for testing and preview).
 * This is a synchronous, pure function once settings are provided.
 */
export function convertMarkupWithSettings(
  input: string,
  settings: StyleMapping
): ConversionResult {
  // Stage 1: Parse
  const { ast, diagnostics: parseDiagnostics } = parseMarkdown(input);

  // Stage 2: Transform
  const { document, diagnostics: transformDiagnostics } = transformToIDM(ast, settings);

  // Stage 3: Render (both OOXML and HTML)
  const ooxmlResult = renderToOoxml(document, settings);
  const htmlResult = renderToHtml(document, settings);

  // Combine render results
  const renderResult: RenderResult = {
    ooxml: ooxmlResult.ooxml,
    html: htmlResult.html,
    diagnostics: mergeDiagnostics(ooxmlResult.diagnostics, htmlResult.diagnostics),
  };

  // Merge all diagnostics
  const allDiagnostics = mergeDiagnostics(
    parseDiagnostics,
    transformDiagnostics,
    renderResult.diagnostics
  );

  return {
    renderResult,
    diagnostics: allDiagnostics,
  };
}
