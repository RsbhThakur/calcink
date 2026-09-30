import { getStroke } from 'perfect-freehand';
import type { Point, BoundingBox, Stroke } from './types';

export function computeBoundingBox(points: Point[]): BoundingBox {
  if (points.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
  };
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) {
    const dpx = p.x - a.x;
    const dpy = p.y - a.y;
    return Math.sqrt(dpx * dpx + dpy * dpy);
  }

  // Projection scalar t on line segment [a, b]
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
  t = Math.max(0, Math.min(1, t));

  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  const ex = p.x - projX;
  const ey = p.y - projY;

  return Math.sqrt(ex * ex + ey * ey);
}

export function distanceToStroke(p: Point, stroke: Stroke): number {
  if (stroke.points.length === 0) return Infinity;
  if (stroke.points.length === 1) {
    const pt = stroke.points[0];
    const dx = p.x - pt.x;
    const dy = p.y - pt.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  let minDistance = Infinity;
  for (let i = 0; i < stroke.points.length - 1; i++) {
    const d = distanceToSegment(p, stroke.points[i], stroke.points[i + 1]);
    if (d < minDistance) {
      minDistance = d;
      if (d <= stroke.width / 2) return 0; // Inside stroke width
    }
  }
  return minDistance;
}

export function boxesIntersect(
  a: BoundingBox,
  b: BoundingBox,
  padding: number = 0
): boolean {
  return !(
    a.maxX + padding < b.minX ||
    a.minX - padding > b.maxX ||
    a.maxY + padding < b.minY ||
    a.minY - padding > b.maxY
  );
}

export function mergeBoxes(boxes: BoundingBox[]): BoundingBox {
  if (boxes.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const b of boxes) {
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
  };
}

export function drawStrokeToCanvas(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  overrideColor?: string
): void {
  if (stroke.points.length === 0) return;

  const outline = getStroke(
    stroke.points.map(p => [p.x, p.y, p.pressure ?? 0.5]),
    {
      size: stroke.width,
      thinning: 0.5,
      smoothing: 0.5,
      streamline: 0.55,
      simulatePressure: stroke.points[0].pressure === undefined,
    }
  );

  if (outline.length === 0) return;

  ctx.fillStyle = overrideColor || stroke.color;
  ctx.beginPath();
  ctx.moveTo(outline[0][0], outline[0][1]);

  for (let i = 1; i < outline.length; i++) {
    ctx.lineTo(outline[i][0], outline[i][1]);
  }

  ctx.closePath();
  ctx.fill();
}
