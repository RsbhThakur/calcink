import type { Point, Stroke } from './types';
import { distanceToStroke, distanceToSegment } from './geometry';

export interface EraserResult {
  remainingStrokes: Stroke[];
  erasedStrokes: Stroke[];
}

export function eraseStrokesByPoint(
  strokes: Stroke[],
  eraserPoint: Point,
  eraserRadius: number = 14
): EraserResult {
  const remainingStrokes: Stroke[] = [];
  const erasedStrokes: Stroke[] = [];

  for (const stroke of strokes) {
    // Quick bounding box rejection test with radius
    if (
      eraserPoint.x < stroke.box.minX - eraserRadius ||
      eraserPoint.x > stroke.box.maxX + eraserRadius ||
      eraserPoint.y < stroke.box.minY - eraserRadius ||
      eraserPoint.y > stroke.box.maxY + eraserRadius
    ) {
      remainingStrokes.push(stroke);
      continue;
    }

    const dist = distanceToStroke(eraserPoint, stroke);
    if (dist <= eraserRadius + stroke.width / 2) {
      erasedStrokes.push(stroke);
    } else {
      remainingStrokes.push(stroke);
    }
  }

  return { remainingStrokes, erasedStrokes };
}

export function eraseStrokesByPath(
  strokes: Stroke[],
  eraserPath: Point[],
  eraserRadius: number = 14
): EraserResult {
  if (eraserPath.length === 0) return { remainingStrokes: strokes, erasedStrokes: [] };

  const erasedIds = new Set<string>();

  for (const stroke of strokes) {
    let erased = false;
    for (let i = 0; i < eraserPath.length; i++) {
      const ep = eraserPath[i];

      if (i > 0) {
        const prev = eraserPath[i - 1];
        // Bounding box of the eraser segment with radius
        const segMinX = Math.min(prev.x, ep.x) - eraserRadius;
        const segMaxX = Math.max(prev.x, ep.x) + eraserRadius;
        const segMinY = Math.min(prev.y, ep.y) - eraserRadius;
        const segMaxY = Math.max(prev.y, ep.y) + eraserRadius;

        // Skip if segment box doesn't intersect stroke box
        if (
          segMaxX < stroke.box.minX ||
          segMinX > stroke.box.maxX ||
          segMaxY < stroke.box.minY ||
          segMinY > stroke.box.maxY
        ) {
          continue;
        }

        // Test segment between consecutive eraser points
        for (let j = 0; j < stroke.points.length - 1; j++) {
          const d = segmentToSegmentDistance(
            prev,
            ep,
            stroke.points[j],
            stroke.points[j + 1]
          );
          if (d <= eraserRadius + stroke.width / 2) {
            erased = true;
            break;
          }
        }
      } else {
        // Point test on first point
        const d = distanceToStroke(ep, stroke);
        if (d <= eraserRadius + stroke.width / 2) {
          erased = true;
        }
      }

      if (erased) {
        erasedIds.add(stroke.id);
        break;
      }
    }
  }

  const remainingStrokes = strokes.filter(s => !erasedIds.has(s.id));
  const erasedStrokes = strokes.filter(s => erasedIds.has(s.id));

  return { remainingStrokes, erasedStrokes };
}

// Distance between two line segments [p1, p2] and [q1, q2]
function segmentToSegmentDistance(p1: Point, p2: Point, q1: Point, q2: Point): number {
  if (doSegmentsIntersect(p1, p2, q1, q2)) {
    return 0;
  }
  const d1 = distanceToSegment(p1, q1, q2);
  const d2 = distanceToSegment(p2, q1, q2);
  const d3 = distanceToSegment(q1, p1, p2);
  const d4 = distanceToSegment(q2, p1, p2);
  return Math.min(d1, d2, d3, d4);
}

function doSegmentsIntersect(p1: Point, p2: Point, p3: Point, p4: Point): boolean {
  const ccw = (a: Point, b: Point, c: Point) =>
    (c.y - a.y) * (b.x - a.x) > (b.y - a.y) * (c.x - a.x);
  return (
    ccw(p1, p3, p4) !== ccw(p2, p3, p4) &&
    ccw(p1, p2, p3) !== ccw(p1, p2, p4)
  );
}
