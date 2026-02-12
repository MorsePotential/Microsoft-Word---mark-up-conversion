import { DiagnosticMessage } from './diagnostics';

export interface RenderResult {
  ooxml?: string;
  html?: string;
  diagnostics: DiagnosticMessage[];
}
