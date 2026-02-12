export interface IDMDocument {
  nodes: IDMNode[];
}

export type IDMNode =
  | IDMHeading
  | IDMParagraph
  | IDMList
  | IDMTable
  | IDMCodeBlock
  | IDMBlockQuote
  | IDMHorizontalRule
  | IDMImage;

export interface IDMHeading {
  type: 'heading';
  level: 1 | 2 | 3 | 4 | 5 | 6;
  children: IDMInline[];
}

export interface IDMParagraph {
  type: 'paragraph';
  children: IDMInline[];
}

export interface IDMList {
  type: 'list';
  ordered: boolean;
  start?: number;
  items: IDMListItem[];
}

export interface IDMListItem {
  type: 'listItem';
  children: IDMNode[];
  checked?: boolean;
}

export interface IDMTable {
  type: 'table';
  headers: IDMTableCell[][];
  rows: IDMTableCell[][];
  columnAlignments?: ('left' | 'center' | 'right' | null)[];
}

export interface IDMTableCell {
  type: 'tableCell';
  children: IDMInline[];
}

export interface IDMCodeBlock {
  type: 'codeBlock';
  language?: string;
  content: string;
}

export interface IDMBlockQuote {
  type: 'blockquote';
  children: IDMNode[];
}

export interface IDMHorizontalRule {
  type: 'horizontalRule';
}

export interface IDMImage {
  type: 'image';
  src: string;
  alt: string;
  title?: string;
}

export type IDMInline =
  | IDMText
  | IDMBold
  | IDMItalic
  | IDMStrikethrough
  | IDMUnderline
  | IDMInlineCode
  | IDMLink
  | IDMSoftBreak
  | IDMHardBreak;

export interface IDMText {
  type: 'text';
  content: string;
}

export interface IDMBold {
  type: 'bold';
  children: IDMInline[];
}

export interface IDMItalic {
  type: 'italic';
  children: IDMInline[];
}

export interface IDMStrikethrough {
  type: 'strikethrough';
  children: IDMInline[];
}

export interface IDMUnderline {
  type: 'underline';
  children: IDMInline[];
}

export interface IDMInlineCode {
  type: 'inlineCode';
  content: string;
}

export interface IDMLink {
  type: 'link';
  href: string;
  title?: string;
  children: IDMInline[];
}

export interface IDMSoftBreak {
  type: 'softBreak';
}

export interface IDMHardBreak {
  type: 'hardBreak';
}
