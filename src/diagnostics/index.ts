import { Severity, DiagnosticMessage } from '../types/diagnostics';

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

/**
 * Create a diagnostic message.
 */
export function createDiagnostic(
  severity: Severity,
  message: string,
  line?: number,
  column?: number
): DiagnosticMessage {
  const diag: DiagnosticMessage = { severity, message };
  if (line !== undefined) diag.line = line;
  if (column !== undefined) diag.column = column;
  return diag;
}

// ---------------------------------------------------------------------------
// Merge
// ---------------------------------------------------------------------------

/**
 * Concatenate multiple diagnostic arrays into one, preserving order.
 */
export function mergeDiagnostics(...lists: DiagnosticMessage[][]): DiagnosticMessage[] {
  const result: DiagnosticMessage[] = [];
  for (const list of lists) {
    for (const item of list) {
      result.push(item);
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

/**
 * Format a single diagnostic as a human-readable string.
 *
 * Examples:
 * - "Error (Line 5): Something went wrong"
 * - "Warning (Line 3, Col 10): Image URL could not be validated"
 * - "Info: Conversion completed successfully"
 */
export function formatSingleDiagnostic(diagnostic: DiagnosticMessage): string {
  const label = severityLabel(diagnostic.severity);
  const position = formatPosition(diagnostic.line, diagnostic.column);
  if (position) {
    return `${label} (${position}): ${diagnostic.message}`;
  }
  return `${label}: ${diagnostic.message}`;
}

/**
 * Format all diagnostics as a newline-separated string.
 * Returns empty string for an empty array.
 */
export function formatDiagnostics(diagnostics: DiagnosticMessage[]): string {
  if (diagnostics.length === 0) return '';
  return diagnostics.map(formatSingleDiagnostic).join('\n');
}

function severityLabel(severity: Severity): string {
  switch (severity) {
    case 'error':
      return 'Error';
    case 'warning':
      return 'Warning';
    case 'info':
      return 'Info';
  }
}

function formatPosition(line?: number, column?: number): string {
  if (line === undefined) return '';
  if (column !== undefined) return `Line ${line}, Col ${column}`;
  return `Line ${line}`;
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/**
 * Returns true if any diagnostic has severity 'error'.
 */
export function hasErrors(diagnostics: DiagnosticMessage[]): boolean {
  return diagnostics.some((d) => d.severity === 'error');
}

/**
 * Returns true if any diagnostic has severity 'warning'.
 */
export function hasWarnings(diagnostics: DiagnosticMessage[]): boolean {
  return diagnostics.some((d) => d.severity === 'warning');
}

/**
 * Return only diagnostics matching the given severity.
 */
export function filterBySeverity(
  diagnostics: DiagnosticMessage[],
  severity: Severity
): DiagnosticMessage[] {
  return diagnostics.filter((d) => d.severity === severity);
}

/**
 * Sort diagnostics by line number (ascending), then column.
 * Diagnostics without line numbers are placed at the end.
 */
export function sortByPosition(diagnostics: DiagnosticMessage[]): DiagnosticMessage[] {
  return [...diagnostics].sort((a, b) => {
    const aLine = a.line ?? Number.MAX_SAFE_INTEGER;
    const bLine = b.line ?? Number.MAX_SAFE_INTEGER;
    if (aLine !== bLine) return aLine - bLine;
    const aCol = a.column ?? 0;
    const bCol = b.column ?? 0;
    return aCol - bCol;
  });
}

// ---------------------------------------------------------------------------
// Standard message templates
// ---------------------------------------------------------------------------

export const MESSAGES = {
  UNSUPPORTED_SYNTAX: (detail?: string) =>
    `Unsupported syntax${detail ? ': ' + detail : ''}`,
  MALFORMED_TABLE: 'Table has inconsistent column counts and was normalized',
  INVALID_IMAGE_URL: (url: string) => `Invalid image URL: ${url}`,
  INVALID_LINK_URL: (url: string) => `Invalid link URL: ${url}`,
  UNKNOWN_NODE_TYPE: (type: string) => `Unknown node type "${type}" was skipped`,
  IMAGE_PLACEHOLDER:
    'Image requires runtime insertion and was replaced with placeholder text',
  EMPTY_INPUT: 'Input is empty, nothing to convert',
  CONVERSION_SUCCESS: 'Conversion completed successfully',
};
