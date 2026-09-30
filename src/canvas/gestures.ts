import type { Stroke } from './types';
import { boxesIntersect } from './geometry';

export interface ScratchGestureResult {
  isScratch: boolean;
  strokesToErase: Stroke[];
}

export function detectScratchGesture(
  candidateStroke: Stroke,
  existingStrokes: Stroke[]
): ScratchGestureResult {
  const points = candidateStroke.points;
  if (points.length < 8) {
    return { isScratch: false, strokesToErase: [] };
  }

  // Count horizontal reversals (direction changes in dx)
  let reversals = 0;
  let lastDirection = 0; // -1 for left, +1 for right
  let totalPathLength = 0;

  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    totalPathLength += Math.sqrt(dx * dx + dy * dy);

    // Filter small micro-jitters
    if (Math.abs(dx) > 3) {
      const currentDirection = dx > 0 ? 1 : -1;
      if (lastDirection !== 0 && currentDirection !== lastDirection) {
        reversals++;
      }
      lastDirection = currentDirection;
    }
  }

  const box = candidateStroke.box;
  const diagonal = Math.sqrt(box.width * box.width + box.height * box.height);

  // A scratch has at least 4 horizontal oscillations and high density (pathLength / diagonal >= 2.5)
  const isScratch = reversals >= 4 && diagonal > 15 && totalPathLength / Math.max(diagonal, 1) >= 2.2;

  if (!isScratch) {
    return { isScratch: false, strokesToErase: [] };
  }

  // Find existing strokes whose bounding box overlaps with the scratch bounding box
  const targetStrokes = existingStrokes.filter(
    s => s.id !== candidateStroke.id && boxesIntersect(s.box, box, 4)
  );

  return {
    isScratch: targetStrokes.length > 0,
    strokesToErase: targetStrokes,
  };
}
