export interface Point {
  x: number;
  y: number;
  pressure?: number;
  time?: number;
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface Stroke {
  id: string;
  points: Point[];
  color: string;
  width: number;
  box: BoundingBox;
  timestamp: number;
}

export type CanvasTool = 'pen' | 'stroke-eraser' | 'pixel-eraser';

export type PaperStyle = 'ruled' | 'grid' | 'blank';

export interface InlineProjection {
  id: string;
  expression: string;
  result: string;
  formattedText: string;
  isError: boolean;
  box: BoundingBox;
  equalsCenter: { x: number; y: number };
  projectionPoint: { x: number; y: number };
  confidence: number;
  timestamp: number;
}
