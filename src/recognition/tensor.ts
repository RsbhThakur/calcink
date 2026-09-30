import type { Stroke, BoundingBox } from '../canvas/types';
import { mergeBoxes } from '../canvas/geometry';

export interface StrokeFeatures {
  aspectRatio: number; // width / height
  strokeCount: number;
  totalLength: number;
  density: number;
  isDot: boolean;
  isHorizontalBar: boolean;
  isVerticalBar: boolean;
  startEndDistRatio: number; // For single stroke: distance between start and end / path length (loops have ~0)
  hasLoop: boolean;
}

/**
 * Renders a set of strokes onto an offscreen canvas and returns a normalized 28x28 Float32Array tensor.
 */
export function strokesToTensor(
  strokes: Stroke[],
  targetSize: number = 28,
  padding: number = 4
): Float32Array {
  const tensor = new Float32Array(targetSize * targetSize);
  if (strokes.length === 0) return tensor;

  const box = mergeBoxes(strokes.map(s => s.box));
  const maxDim = Math.max(box.width, box.height, 1);
  const scale = (targetSize - padding * 2) / maxDim;

  // Offsets to center the strokes inside the 28x28 box
  const offsetX = padding + (targetSize - padding * 2 - box.width * scale) / 2 - box.minX * scale;
  const offsetY = padding + (targetSize - padding * 2 - box.height * scale) / 2 - box.minY * scale;

  // Software rasterizer: draws anti-aliased lines directly into the float buffer
  for (const stroke of strokes) {
    const pts = stroke.points;
    if (pts.length === 0) continue;

    const strokeRadius = Math.max(1, (stroke.width * scale) / 2);

    if (pts.length === 1) {
      const px = pts[0].x * scale + offsetX;
      const py = pts[0].y * scale + offsetY;
      drawPointToTensor(tensor, targetSize, px, py, strokeRadius);
      continue;
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const p1x = pts[i].x * scale + offsetX;
      const p1y = pts[i].y * scale + offsetY;
      const p2x = pts[i + 1].x * scale + offsetX;
      const p2y = pts[i + 1].y * scale + offsetY;
      drawLineToTensor(tensor, targetSize, p1x, p1y, p2x, p2y, strokeRadius);
    }
  }

  return tensor;
}

function drawPointToTensor(
  tensor: Float32Array,
  size: number,
  cx: number,
  cy: number,
  radius: number
): void {
  const rCeil = Math.ceil(radius) + 1;
  const minX = Math.max(0, Math.floor(cx - rCeil));
  const maxX = Math.min(size - 1, Math.ceil(cx + rCeil));
  const minY = Math.max(0, Math.floor(cy - rCeil));
  const maxY = Math.min(size - 1, Math.ceil(cy + rCeil));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      if (dist <= radius) {
        const val = Math.min(1.0, 1.0 - (dist - (radius - 0.5)));
        const idx = y * size + x;
        tensor[idx] = Math.max(tensor[idx], val);
      }
    }
  }
}

function drawLineToTensor(
  tensor: Float32Array,
  size: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  radius: number
): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(len / 0.75));

  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const px = x1 + t * (x2 - x1);
    const py = y1 + t * (y2 - y1);
    drawPointToTensor(tensor, size, px, py, radius);
  }
}

/**
 * Extracts geometric & topological features from strokes for deterministic heuristic classification & fallback.
 */
export function extractStrokeFeatures(strokes: Stroke[], box: BoundingBox): StrokeFeatures {
  const strokeCount = strokes.length;
  const aspectRatio = box.width / Math.max(box.height, 1);

  let totalLength = 0;
  for (const s of strokes) {
    for (let i = 1; i < s.points.length; i++) {
      totalLength += Math.hypot(
        s.points[i].x - s.points[i - 1].x,
        s.points[i].y - s.points[i - 1].y
      );
    }
  }

  const boxArea = Math.max(box.width * box.height, 1);
  const density = totalLength / Math.sqrt(boxArea);

  let isStraight = false;
  if (strokeCount === 1 && strokes[0].points.length >= 2) {
    const pts = strokes[0].points;
    const euclideanDist = Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].y - pts[0].y);
    isStraight = totalLength / Math.max(euclideanDist, 1) < 1.20;
  }

  const isDot = box.width < 14 && box.height < 14 && totalLength < 35;
  const isHorizontalBar = aspectRatio > 1.8 && box.height < 25;
  const isVerticalBar = aspectRatio < 0.4 && box.width < 25 && isStraight;

  let startEndDistRatio = 1;
  let hasLoop = false;

  if (strokeCount === 1 && strokes[0].points.length >= 4) {
    const pts = strokes[0].points;
    const startPt = pts[0];
    const endPt = pts[pts.length - 1];
    const seDist = Math.hypot(startPt.x - endPt.x, startPt.y - endPt.y);
    startEndDistRatio = seDist / Math.max(totalLength, 1);
    hasLoop = startEndDistRatio < 0.25 && totalLength > 40;
  }

  return {
    aspectRatio,
    strokeCount,
    totalLength,
    density,
    isDot,
    isHorizontalBar,
    isVerticalBar,
    startEndDistRatio,
    hasLoop,
  };
}
