export type AnnotationType = 'rect' | 'oval' | 'arrow' | 'cloud' | 'text' | 'ink';

export interface BaseAnnotation {
  id: string;
  pageNumber: number;
  type: AnnotationType;
  strokeColor: string;
  strokeWidth: number;
  fillColor: string;
  opacity: number;
  createdAt: number;
}

export interface RectAnnotation extends BaseAnnotation {
  type: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OvalAnnotation extends BaseAnnotation {
  type: 'oval';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CloudAnnotation extends BaseAnnotation {
  type: 'cloud';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ArrowAnnotation extends BaseAnnotation {
  type: 'arrow';
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export interface TextAnnotation extends BaseAnnotation {
  type: 'text';
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
}

export interface InkAnnotation extends BaseAnnotation {
  type: 'ink';
  points: Array<{ x: number; y: number }>;
}

export type Annotation =
  | RectAnnotation
  | OvalAnnotation
  | CloudAnnotation
  | ArrowAnnotation
  | TextAnnotation
  | InkAnnotation;

export type ToolType = 'select' | 'pan' | 'rect' | 'oval' | 'arrow' | 'cloud' | 'text' | 'ink';

export interface PDFPageDimensions {
  width: number;
  height: number;
  rotation: number;
}
