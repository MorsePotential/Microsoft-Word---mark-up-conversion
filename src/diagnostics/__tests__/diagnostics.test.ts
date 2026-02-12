import {
  createDiagnostic,
  mergeDiagnostics,
  formatDiagnostics,
  formatSingleDiagnostic,
  hasErrors,
  hasWarnings,
  filterBySeverity,
  sortByPosition,
  MESSAGES,
} from '../index';

describe('createDiagnostic', () => {
  it('creates diagnostic with all fields', () => {
    const d = createDiagnostic('error', 'Something broke', 5, 10);
    expect(d.severity).toBe('error');
    expect(d.message).toBe('Something broke');
    expect(d.line).toBe(5);
    expect(d.column).toBe(10);
  });

  it('creates diagnostic without line/column', () => {
    const d = createDiagnostic('info', 'Done');
    expect(d.severity).toBe('info');
    expect(d.message).toBe('Done');
    expect(d.line).toBeUndefined();
    expect(d.column).toBeUndefined();
  });

  it('creates diagnostic with line but no column', () => {
    const d = createDiagnostic('warning', 'Check this', 3);
    expect(d.line).toBe(3);
    expect(d.column).toBeUndefined();
  });
});

describe('mergeDiagnostics', () => {
  it('returns empty array for no arguments', () => {
    expect(mergeDiagnostics()).toEqual([]);
  });

  it('returns empty array for empty arrays', () => {
    expect(mergeDiagnostics([], [])).toEqual([]);
  });

  it('returns copy of single array', () => {
    const list = [createDiagnostic('error', 'E1')];
    const result = mergeDiagnostics(list);
    expect(result).toEqual(list);
    expect(result).not.toBe(list); // different reference
  });

  it('preserves order: first array items come first', () => {
    const a = [createDiagnostic('error', 'A1'), createDiagnostic('error', 'A2')];
    const b = [createDiagnostic('warning', 'B1')];
    const result = mergeDiagnostics(a, b);
    expect(result).toHaveLength(3);
    expect(result[0].message).toBe('A1');
    expect(result[1].message).toBe('A2');
    expect(result[2].message).toBe('B1');
  });
});

describe('formatSingleDiagnostic', () => {
  it('formats error with line number', () => {
    const d = createDiagnostic('error', 'Bad syntax', 5);
    expect(formatSingleDiagnostic(d)).toBe('Error (Line 5): Bad syntax');
  });

  it('formats warning with line and column', () => {
    const d = createDiagnostic('warning', 'Image issue', 3, 10);
    expect(formatSingleDiagnostic(d)).toBe('Warning (Line 3, Col 10): Image issue');
  });

  it('formats info without position', () => {
    const d = createDiagnostic('info', 'All good');
    expect(formatSingleDiagnostic(d)).toBe('Info: All good');
  });
});

describe('formatDiagnostics', () => {
  it('returns empty string for empty array', () => {
    expect(formatDiagnostics([])).toBe('');
  });

  it('formats single diagnostic', () => {
    const result = formatDiagnostics([createDiagnostic('error', 'Fail', 1)]);
    expect(result).toBe('Error (Line 1): Fail');
  });

  it('formats multiple diagnostics separated by newlines', () => {
    const result = formatDiagnostics([
      createDiagnostic('error', 'E1', 1),
      createDiagnostic('warning', 'W1', 2),
      createDiagnostic('info', 'I1'),
    ]);
    const lines = result.split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe('Error (Line 1): E1');
    expect(lines[1]).toBe('Warning (Line 2): W1');
    expect(lines[2]).toBe('Info: I1');
  });
});

describe('hasErrors', () => {
  it('returns true when errors exist', () => {
    expect(hasErrors([createDiagnostic('error', 'E')])).toBe(true);
  });

  it('returns false when only warnings exist', () => {
    expect(hasErrors([createDiagnostic('warning', 'W')])).toBe(false);
  });

  it('returns false when only info exists', () => {
    expect(hasErrors([createDiagnostic('info', 'I')])).toBe(false);
  });

  it('returns false for empty array', () => {
    expect(hasErrors([])).toBe(false);
  });

  it('returns true when mixed with warnings and info', () => {
    expect(
      hasErrors([
        createDiagnostic('warning', 'W'),
        createDiagnostic('error', 'E'),
        createDiagnostic('info', 'I'),
      ])
    ).toBe(true);
  });
});

describe('hasWarnings', () => {
  it('returns true when warnings exist', () => {
    expect(hasWarnings([createDiagnostic('warning', 'W')])).toBe(true);
  });

  it('returns false when only errors exist', () => {
    expect(hasWarnings([createDiagnostic('error', 'E')])).toBe(false);
  });

  it('returns false when only info exists', () => {
    expect(hasWarnings([createDiagnostic('info', 'I')])).toBe(false);
  });

  it('returns false for empty array', () => {
    expect(hasWarnings([])).toBe(false);
  });
});

describe('filterBySeverity', () => {
  const mixed = [
    createDiagnostic('error', 'E1'),
    createDiagnostic('warning', 'W1'),
    createDiagnostic('info', 'I1'),
    createDiagnostic('error', 'E2'),
    createDiagnostic('warning', 'W2'),
  ];

  it('filters errors only', () => {
    const result = filterBySeverity(mixed, 'error');
    expect(result).toHaveLength(2);
    expect(result.every((d) => d.severity === 'error')).toBe(true);
  });

  it('filters warnings only', () => {
    const result = filterBySeverity(mixed, 'warning');
    expect(result).toHaveLength(2);
    expect(result.every((d) => d.severity === 'warning')).toBe(true);
  });

  it('filters info only', () => {
    const result = filterBySeverity(mixed, 'info');
    expect(result).toHaveLength(1);
    expect(result[0].message).toBe('I1');
  });

  it('returns empty for no matches', () => {
    const errors = [createDiagnostic('error', 'E')];
    expect(filterBySeverity(errors, 'info')).toEqual([]);
  });
});

describe('sortByPosition', () => {
  it('sorts by line number ascending', () => {
    const unsorted = [
      createDiagnostic('error', 'E3', 10),
      createDiagnostic('error', 'E1', 1),
      createDiagnostic('error', 'E2', 5),
    ];
    const sorted = sortByPosition(unsorted);
    expect(sorted[0].line).toBe(1);
    expect(sorted[1].line).toBe(5);
    expect(sorted[2].line).toBe(10);
  });

  it('puts diagnostics without line numbers at end', () => {
    const unsorted = [
      createDiagnostic('info', 'NoLine'),
      createDiagnostic('error', 'HasLine', 2),
    ];
    const sorted = sortByPosition(unsorted);
    expect(sorted[0].line).toBe(2);
    expect(sorted[1].line).toBeUndefined();
  });

  it('sorts by column when lines are equal', () => {
    const unsorted = [
      createDiagnostic('error', 'Col20', 5, 20),
      createDiagnostic('error', 'Col5', 5, 5),
      createDiagnostic('error', 'Col10', 5, 10),
    ];
    const sorted = sortByPosition(unsorted);
    expect(sorted[0].column).toBe(5);
    expect(sorted[1].column).toBe(10);
    expect(sorted[2].column).toBe(20);
  });

  it('does not mutate original array', () => {
    const original = [
      createDiagnostic('error', 'B', 2),
      createDiagnostic('error', 'A', 1),
    ];
    const sorted = sortByPosition(original);
    expect(original[0].line).toBe(2); // unchanged
    expect(sorted[0].line).toBe(1);
  });

  it('handles empty array', () => {
    expect(sortByPosition([])).toEqual([]);
  });
});

describe('MESSAGES', () => {
  it('UNSUPPORTED_SYNTAX without detail', () => {
    expect(MESSAGES.UNSUPPORTED_SYNTAX()).toBe('Unsupported syntax');
  });

  it('UNSUPPORTED_SYNTAX with detail', () => {
    expect(MESSAGES.UNSUPPORTED_SYNTAX('custom block')).toBe(
      'Unsupported syntax: custom block'
    );
  });

  it('MALFORMED_TABLE is a string', () => {
    expect(typeof MESSAGES.MALFORMED_TABLE).toBe('string');
    expect(MESSAGES.MALFORMED_TABLE).toContain('column counts');
  });

  it('INVALID_IMAGE_URL includes the URL', () => {
    expect(MESSAGES.INVALID_IMAGE_URL('http://test.com')).toContain('http://test.com');
  });

  it('INVALID_LINK_URL includes the URL', () => {
    expect(MESSAGES.INVALID_LINK_URL('http://bad.com')).toContain('http://bad.com');
  });

  it('UNKNOWN_NODE_TYPE includes the type', () => {
    expect(MESSAGES.UNKNOWN_NODE_TYPE('foobar')).toContain('foobar');
  });

  it('IMAGE_PLACEHOLDER is a string', () => {
    expect(typeof MESSAGES.IMAGE_PLACEHOLDER).toBe('string');
  });

  it('EMPTY_INPUT is a string', () => {
    expect(typeof MESSAGES.EMPTY_INPUT).toBe('string');
  });

  it('CONVERSION_SUCCESS is a string', () => {
    expect(typeof MESSAGES.CONVERSION_SUCCESS).toBe('string');
  });
});
