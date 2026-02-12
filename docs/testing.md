# Testing Strategy

## Unit tests
- Parser tests for supported syntax.
- Transformer tests for AST to IDM conversion.
- Renderer tests for OOXML or HTML output.

## Golden tests
- Store markup input and expected Word output snapshots.
- Validate that output remains stable after changes.

## Integration tests
- Run end-to-end tests in Word where possible.
- Validate insertion, update, and style mapping behavior.

## Performance tests
- Benchmark conversion time for large documents.
- Validate that conversion remains under target thresholds.
