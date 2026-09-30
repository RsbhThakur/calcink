import { describe, it, expect } from 'vitest';
import {
  clusterStrokesIntoSymbols,
  groupClustersIntoLines,
} from '../../src/recognition/segmentation';
import type { Stroke } from '../../src/canvas/types';
import { computeBoundingBox } from '../../src/canvas/geometry';

function createStroke(id: string, x1: number, y1: number, x2: number, y2: number): Stroke {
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

describe('Stroke Segmentation & Clustering', () => {
  it('correctly clusters two parallel horizontal bars into a single equals sign (=)', () => {
    // Top bar of equals sign at y = 50
    const topBar = createStroke('top', 200, 50, 240, 50);
    // Bottom bar of equals sign at y = 62
    const bottomBar = createStroke('bottom', 200, 62, 240, 62);

    const clusters = clusterStrokesIntoSymbols([topBar, bottomBar]);

    expect(clusters.length).toBe(1);
    expect(clusters[0].predictedSymbol).toBe('=');
    expect(clusters[0].isTerminalEquals).toBe(true);
    expect(clusters[0].strokes.length).toBe(2);
  });

  it('correctly clusters two intersecting strokes into a single plus sign (+)', () => {
    // Horizontal bar
    const hBar = createStroke('hbar', 100, 50, 130, 50);
    // Vertical bar intersecting in the center
    const vBar = createStroke('vbar', 115, 35, 115, 65);

    const clusters = clusterStrokesIntoSymbols([hBar, vBar]);

    expect(clusters.length).toBe(1);
    expect(clusters[0].predictedSymbol).toBe('+');
    expect(clusters[0].strokes.length).toBe(2);
  });

  it('correctly groups symbols into a line and computes the projection point adjacent to equals', () => {
    // Digit '1'
    const digit1 = createStroke('d1', 20, 30, 20, 70);
    // Plus '+'
    const plusH = createStroke('ph', 50, 50, 70, 50);
    const plusV = createStroke('pv', 60, 40, 60, 60);
    // Digit '2'
    const digit2 = createStroke('d2', 90, 30, 110, 70);
    // Equals '='
    const eqTop = createStroke('eq1', 130, 45, 160, 45);
    const eqBot = createStroke('eq2', 130, 55, 160, 55);

    const clusters = clusterStrokesIntoSymbols([digit1, plusH, plusV, digit2, eqTop, eqBot]);
    const lines = groupClustersIntoLines(clusters);

    expect(lines.length).toBe(1);
    const line = lines[0];
    expect(line.hasTerminalEquals).toBe(true);
    expect(line.equalsBox).toBeDefined();

    // Projection point should be positioned to the right of the equals sign (maxX + 14)
    expect(line.projectionPoint).toBeDefined();
    expect(line.projectionPoint!.x).toBeGreaterThan(160);
    expect(line.projectionPoint!.y).toBeCloseTo(50, 2);
  });
});
