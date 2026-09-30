import { describe, it, expect } from 'vitest';
import {
  computeBoundingBox,
  distanceToSegment,
  distanceToStroke,
  boxesIntersect,
  mergeBoxes,
} from '../../src/canvas/geometry';
import type { Stroke } from '../../src/canvas/types';

describe('Canvas Geometry Utilities', () => {
  it('computes exact bounding box from stroke points', () => {
    const points = [
      { x: 10, y: 20 },
      { x: 50, y: 10 },
      { x: 30, y: 80 },
    ];
    const box = computeBoundingBox(points);

    expect(box).toEqual({
      minX: 10,
      minY: 10,
      maxX: 50,
      maxY: 80,
      width: 40,
      height: 70,
    });
  });

  it('calculates orthogonal and endpoint distances from a point to a segment', () => {
    const a = { x: 0, y: 0 };
    const b = { x: 10, y: 0 };

    // Point directly above segment center (5, 5) -> distance should be 5
    const distAbove = distanceToSegment({ x: 5, y: 5 }, a, b);
    expect(distAbove).toBeCloseTo(5, 5);

    // Point beyond end point (14, 3) -> distance to (10, 0) is 5
    const distBeyond = distanceToSegment({ x: 14, y: 3 }, a, b);
    expect(distBeyond).toBeCloseTo(5, 5);
  });

  it('calculates distance from point to polyline stroke', () => {
    const stroke: Stroke = {
      id: 's1',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      color: '#000',
      width: 4,
      box: { minX: 0, minY: 0, maxX: 100, maxY: 0, width: 100, height: 0 },
      timestamp: 100,
    };

    // Point inside stroke width (within width / 2 = 2px)
    const distInside = distanceToStroke({ x: 50, y: 1 }, stroke);
    expect(distInside).toBe(0);

    // Point outside stroke width
    const distOutside = distanceToStroke({ x: 50, y: 10 }, stroke);
    expect(distOutside).toBeCloseTo(10, 5);
  });

  it('accurately detects bounding box intersection and padding tolerance', () => {
    const b1 = { minX: 10, minY: 10, maxX: 50, maxY: 50, width: 40, height: 40 };
    const b2 = { minX: 45, minY: 45, maxX: 90, maxY: 90, width: 45, height: 45 };
    const b3 = { minX: 100, minY: 100, maxX: 150, maxY: 150, width: 50, height: 50 };

    expect(boxesIntersect(b1, b2)).toBe(true);
    expect(boxesIntersect(b1, b3)).toBe(false);

    // With 60px padding, b1 and b3 should intersect
    expect(boxesIntersect(b1, b3, 60)).toBe(true);
  });

  it('correctly merges multiple bounding boxes', () => {
    const b1 = { minX: 10, minY: 20, maxX: 40, maxY: 50, width: 30, height: 30 };
    const b2 = { minX: 30, minY: 10, maxX: 80, maxY: 70, width: 50, height: 60 };

    const merged = mergeBoxes([b1, b2]);
    expect(merged).toEqual({
      minX: 10,
      minY: 10,
      maxX: 80,
      maxY: 70,
      width: 70,
      height: 60,
    });
  });
});
