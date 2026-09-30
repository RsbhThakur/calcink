import { describe, it, expect } from 'vitest';
import { detectScratchGesture } from '../../src/canvas/gestures';
import type { Stroke } from '../../src/canvas/types';
import { computeBoundingBox } from '../../src/canvas/geometry';

function createMockStroke(id: string, points: { x: number; y: number }[]): Stroke {
  return {
    id,
    points,
    color: '#000',
    width: 4,
    box: computeBoundingBox(points),
    timestamp: Date.now(),
  };
}

describe('Scratch-to-Erase Gesture', () => {
  it('detects rapid zigzag oscillations over existing strokes as a scratch gesture', () => {
    // Existing target stroke underneath
    const target = createMockStroke('target', [
      { x: 50, y: 50 },
      { x: 50, y: 100 },
    ]);

    // Scratch scribble stroke with 5 horizontal direction reversals
    const scratchPoints = [
      { x: 30, y: 60 },
      { x: 70, y: 62 },
      { x: 32, y: 65 },
      { x: 68, y: 68 },
      { x: 34, y: 70 },
      { x: 72, y: 72 },
      { x: 30, y: 75 },
      { x: 70, y: 78 },
    ];
    const scratchStroke = createMockStroke('scratch', scratchPoints);

    const result = detectScratchGesture(scratchStroke, [target, scratchStroke]);

    expect(result.isScratch).toBe(true);
    expect(result.strokesToErase.map(s => s.id)).toContain('target');
  });

  it('does NOT trigger scratch gesture on normal straight or curved drawing strokes', () => {
    const target = createMockStroke('target', [
      { x: 10, y: 10 },
      { x: 100, y: 10 },
    ]);

    // Smooth digit 1 stroke (vertical downwards)
    const normalStroke = createMockStroke('digit1', [
      { x: 50, y: 10 },
      { x: 50, y: 30 },
      { x: 50, y: 50 },
      { x: 50, y: 70 },
      { x: 50, y: 90 },
      { x: 50, y: 110 },
      { x: 50, y: 130 },
      { x: 50, y: 150 },
    ]);

    const result = detectScratchGesture(normalStroke, [target, normalStroke]);
    expect(result.isScratch).toBe(false);
  });
});
