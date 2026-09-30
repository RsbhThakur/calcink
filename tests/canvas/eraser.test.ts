import { describe, it, expect } from 'vitest';
import { eraseStrokesByPoint, eraseStrokesByPath } from '../../src/canvas/eraser';
import type { Stroke } from '../../src/canvas/types';
import { computeBoundingBox } from '../../src/canvas/geometry';

function createMockStroke(id: string, x1: number, y1: number, x2: number, y2: number): Stroke {
  const points = [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ];
  return {
    id,
    points,
    color: '#000',
    width: 4,
    box: computeBoundingBox(points),
    timestamp: Date.now(),
  };
}

describe('Eraser Logic', () => {
  it('erases target stroke when touched by point eraser', () => {
    const s1 = createMockStroke('s1', 10, 10, 100, 10);
    const s2 = createMockStroke('s2', 10, 80, 100, 80);

    // Eraser touches s1 at (50, 12)
    const result = eraseStrokesByPoint([s1, s2], { x: 50, y: 12 }, 10);

    expect(result.erasedStrokes.map(s => s.id)).toEqual(['s1']);
    expect(result.remainingStrokes.map(s => s.id)).toEqual(['s2']);
  });

  it('erases strokes crossed by continuous eraser path', () => {
    const s1 = createMockStroke('s1', 50, 0, 50, 100); // vertical stroke at x=50
    const s2 = createMockStroke('s2', 150, 0, 150, 100); // vertical stroke at x=150

    // Eraser path sweeps horizontally from (20, 50) to (80, 50)
    const eraserPath = [
      { x: 20, y: 50 },
      { x: 80, y: 50 },
    ];

    const result = eraseStrokesByPath([s1, s2], eraserPath, 10);

    expect(result.erasedStrokes.map(s => s.id)).toEqual(['s1']);
    expect(result.remainingStrokes.map(s => s.id)).toEqual(['s2']);
  });
});
