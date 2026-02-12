export type ASTNodeType =
  | 'document'
  | 'heading'
  | 'paragraph'
  | 'text'
  | 'strong'
  | 'emphasis'
  | 'strikethrough'
  | 'underline'
  | 'inlineCode'
  | 'link'
  | 'image'
  | 'orderedList'
  | 'unorderedList'
  | 'listItem'
  | 'taskListItem'
  | 'table'
  | 'tableRow'
  | 'tableCell'
  | 'codeBlock'
  | 'blockquote'
  | 'horizontalRule'
  | 'softBreak'
  | 'hardBreak';

export interface ASTNode {
  type: ASTNodeType;
  children?: ASTNode[];
  content?: string;
  level?: number;
  href?: string;
  src?: string;
  alt?: string;
  title?: string;
  language?: string;
  ordered?: boolean;
  start?: number;
  checked?: boolean;
  align?: ('left' | 'center' | 'right' | null)[];
  position?: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  };
}
