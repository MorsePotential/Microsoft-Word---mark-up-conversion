export type Severity = 'error' | 'warning' | 'info';

export interface DiagnosticMessage {
  severity: Severity;
  message: string;
  line?: number;
  column?: number;
}
