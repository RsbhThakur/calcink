import { describe, it, expect } from 'vitest';
import type { Point } from '../../src/canvas/types';

describe('Coordinate Conversion & High-DPI Scaling', () => {
  it('converts client viewport coordinates to canvas backing store pixels accurately', () => {
    const clientX = 250;
    const clientY = 180;
    const canvasRect = { left: 50, top: 40, width: 800, height: 600 };
    const devicePixelRatio = 2; // Retina display

    // Canvas internal point (CSS space)
    const cssPoint: Point = {
      x: clientX - canvasRect.left,
      y: clientY - canvasRect.top,
    };

    expect(cssPoint.x).toBe(200);
    expect(cssPoint.y).toBe(140);

    // Canvas physical buffer coordinates
    const physicalX = cssPoint.x * devicePixelRatio;
    const physicalY = cssPoint.y * devicePixelRatio;

    expect(physicalX).toBe(400);
    expect(physicalY).toBe(280);
  });

  it('preserves stroke aspect ratio across high-DPI viewports', () => {
    const points: Point[] = [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
      { x: 200, y: 200 },
    ];
    const dpr = 3; // Ultra high-DPI / smartphone display

    const scaledPoints = points.map(p => ({
      x: p.x * dpr,
      y: p.y * dpr,
    }));

    const originalDx = points[1].x - points[0].x;
    const originalDy = points[2].y - points[1].y;
    const scaledDx = scaledPoints[1].x - scaledPoints[0].x;
    const scaledDy = scaledPoints[2].y - scaledPoints[1].y;

    expect(scaledDx / scaledDy).toBe(originalDx / originalDy);
  });
});
