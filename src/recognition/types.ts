import type { BoundingBox, Stroke } from '../canvas/types';

export interface SymbolCluster {
  id: string;
  strokes: Stroke[];
  box: BoundingBox;
  predictedSymbol?: string;
  confidence?: number;
  isTerminalEquals?: boolean;
}

export interface RecognizedExpression {
  id: string;
  clusters: SymbolCluster[];
  expressionString: string;
  hasTerminalEquals: boolean;
  equalsBox?: BoundingBox;
  equalsCenter?: { x: number; y: number };
  projectionPoint?: { x: number; y: number };
}
