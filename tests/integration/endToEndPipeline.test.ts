import { describe, it, expect } from 'vitest';
import { processStrokes } from '../../src/worker/inference.worker';
import type { Stroke } from '../../src/canvas/types';
import { computeBoundingBox } from '../../src/canvas/geometry';

function makeStroke(id: string, x1: number, y1: number, x2: number, y2: number): Stroke {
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

describe('End-to-End Recognition & Math Pipeline', () => {
  it('processes complete handwritten equation (1 + 1 =) and calculates 2 with projection adjacent to equals', async () => {
    // Digit '1' at x=20
    const d1 = makeStroke('d1', 20, 30, 20, 70);
    // Plus '+' at x=50
    const plusH = makeStroke('ph', 40, 50, 60, 50);
    const plusV = makeStroke('pv', 50, 40, 50, 60);
    // Digit '1' at x=80
    const d2 = makeStroke('d2', 80, 30, 80, 70);
    // Equals '=' at x=110
    const eqTop = makeStroke('eq1', 110, 45, 140, 45);
    const eqBot = makeStroke('eq2', 110, 55, 140, 55);

    const strokes = [d1, plusH, plusV, d2, eqTop, eqBot];
    const results = await processStrokes(strokes);

    expect(results.length).toBe(1);
    const line = results[0];

    expect(line.hasTerminalEquals).toBe(true);
    expect(line.evaluation.success).toBe(true);
    expect(line.evaluation.formatted).toBe('2');
    expect(line.projectionPoint).toBeDefined();
    // Projection coordinate must be adjacent to the right of equals
    expect(line.projectionPoint!.x).toBeGreaterThan(140);
  });

  it('handles division by zero end-to-end by yielding formatted Undefined', async () => {
    // Digit '1'
    const d1 = makeStroke('d1', 20, 30, 20, 70);
    // Divide '/' (forward slash)
    const slash = makeStroke('slash', 45, 70, 55, 30);
    // Zero '0' (loop)
    const pts0 = [
      { x: 80, y: 30 },
      { x: 100, y: 30 },
      { x: 100, y: 70 },
      { x: 80, y: 70 },
      { x: 80, y: 30 },
    ];
    const zeroStroke: Stroke = {
      id: 'z0',
      points: pts0,
      color: '#000',
      width: 4,
      box: computeBoundingBox(pts0),
      timestamp: Date.now(),
    };
    // Equals '='
    const eqTop = makeStroke('eq1', 130, 45, 160, 45);
    const eqBot = makeStroke('eq2', 130, 55, 160, 55);

    const strokes = [d1, slash, zeroStroke, eqTop, eqBot];
    const results = await processStrokes(strokes);

    expect(results.length).toBe(1);
    const line = results[0];
    expect(line.hasTerminalEquals).toBe(true);
    expect(line.evaluation.formatted).toBe('Undefined');
  });

  it('correctly handles multi-line expressions independently', async () => {
    // Line 1: at y ~ 50: 1 + 1 =
    const line1 = [
      makeStroke('l1_d1', 20, 30, 20, 70),
      makeStroke('l1_ph', 40, 50, 60, 50),
      makeStroke('l1_pv', 50, 40, 50, 60),
      makeStroke('l1_d2', 80, 30, 80, 70),
      makeStroke('l1_eq1', 110, 45, 140, 45),
      makeStroke('l1_eq2', 110, 55, 140, 55),
    ];

    // Line 2: at y ~ 200: 1 - 1 =
    const line2 = [
      makeStroke('l2_d1', 20, 180, 20, 220),
      makeStroke('l2_minus', 40, 200, 65, 200),
      makeStroke('l2_d2', 80, 180, 80, 220),
      makeStroke('l2_eq1', 110, 195, 140, 195),
      makeStroke('l2_eq2', 110, 205, 140, 205),
    ];

    const results = await processStrokes([...line1, ...line2]);
    expect(results.length).toBe(2);

    // Both lines should be evaluated correctly
    const line1Result = results.find(r => r.projectionPoint && r.projectionPoint.y < 100);
    const line2Result = results.find(r => r.projectionPoint && r.projectionPoint.y > 150);

    expect(line1Result).toBeDefined();
    expect(line2Result).toBeDefined();
    expect(line1Result!.evaluation.formatted).toBe('2');
    expect(line2Result!.evaluation.formatted).toBe('0');
  });

  it('correctly recognizes handwritten 3 + 3 = and evaluates to 6 (not 14)', async () => {
    // Digit 3 #1: Top arc, middle waist, bottom arc
    const pts3_1 = [
      { x: 20, y: 30 },
      { x: 30, y: 28 },
      { x: 42, y: 34 },
      { x: 38, y: 44 },
      { x: 26, y: 50 }, // middle waist indentation
      { x: 38, y: 56 },
      { x: 44, y: 64 }, // bottom lobe bump
      { x: 36, y: 74 },
      { x: 22, y: 72 },
    ];
    const d3_1: Stroke = {
      id: 'd3_1',
      points: pts3_1,
      color: '#000',
      width: 4,
      box: computeBoundingBox(pts3_1),
      timestamp: Date.now(),
    };

    // Plus '+' at x ~ 65
    const plusH = makeStroke('p_h', 55, 52, 75, 52);
    const plusV = makeStroke('p_v', 65, 42, 65, 62);

    // Digit 3 #2 at x ~ 100
    const pts3_2 = [
      { x: 90, y: 30 },
      { x: 100, y: 28 },
      { x: 112, y: 34 },
      { x: 108, y: 44 },
      { x: 96, y: 50 }, // middle waist indentation
      { x: 108, y: 56 },
      { x: 114, y: 64 }, // bottom lobe bump
      { x: 106, y: 74 },
      { x: 92, y: 72 },
    ];
    const d3_2: Stroke = {
      id: 'd3_2',
      points: pts3_2,
      color: '#000',
      width: 4,
      box: computeBoundingBox(pts3_2),
      timestamp: Date.now(),
    };

    // Equals '=' at x ~ 135
    const eq1 = makeStroke('eq1', 130, 48, 160, 48);
    const eq2 = makeStroke('eq2', 130, 58, 160, 58);

    const results = await processStrokes([d3_1, plusH, plusV, d3_2, eq1, eq2]);

    expect(results.length).toBe(1);
    const line = results[0];
    expect(line.hasTerminalEquals).toBe(true);
    expect(line.recognizedText).toBe('3+3=');
    expect(line.evaluation.success).toBe(true);
    expect(line.evaluation.formatted).toBe('6');
  });

  it('correctly recognizes handwritten 9 + 4 = and evaluates to 13', async () => {
    // Digit 9: Top loop (starts at mid, loops around top) and stem going down
    const pts9 = [
      { x: 35, y: 45 },
      { x: 22, y: 40 },
      { x: 20, y: 28 },
      { x: 32, y: 24 },
      { x: 42, y: 32 },
      { x: 38, y: 45 }, // loop closed
      { x: 38, y: 60 },
      { x: 40, y: 75 }, // stem down
      { x: 30, y: 78 }, // bottom tail
    ];
    const d9: Stroke = {
      id: 'd9',
      points: pts9,
      color: '#000',
      width: 4,
      box: computeBoundingBox(pts9),
      timestamp: Date.now(),
    };

    // Plus '+' at x ~ 65
    const plusH = makeStroke('p_h2', 55, 50, 75, 50);
    const plusV = makeStroke('p_v2', 65, 40, 65, 60);

    // Digit 4: L-stroke + vertical stroke
    const pts4_1 = [
      { x: 92, y: 35 },
      { x: 90, y: 55 },
      { x: 112, y: 55 },
    ];
    const d4_part1: Stroke = {
      id: 'd4_1',
      points: pts4_1,
      color: '#000',
      width: 4,
      box: computeBoundingBox(pts4_1),
      timestamp: Date.now(),
    };

    const pts4_2 = [
      { x: 108, y: 30 },
      { x: 108, y: 72 },
    ];
    const d4_part2: Stroke = {
      id: 'd4_2',
      points: pts4_2,
      color: '#000',
      width: 4,
      box: computeBoundingBox(pts4_2),
      timestamp: Date.now(),
    };

    // Equals '=' at x ~ 135
    const eq1 = makeStroke('eq1_2', 130, 48, 160, 48);
    const eq2 = makeStroke('eq2_2', 130, 58, 160, 58);

    const results = await processStrokes([d9, plusH, plusV, d4_part1, d4_part2, eq1, eq2]);

    expect(results.length).toBe(1);
    const line = results[0];
    expect(line.hasTerminalEquals).toBe(true);
    expect(line.recognizedText).toBe('9+4=');
    expect(line.evaluation.success).toBe(true);
    expect(line.evaluation.formatted).toBe('13');
  });

  it('correctly recognizes handwritten 3 + 9 + 4 = with tall descender on 9 and evaluates to 16', async () => {
    // Digit 3 at x ~ 20..44
    const pts3 = [
      { x: 24, y: 38 },
      { x: 36, y: 36 },
      { x: 42, y: 44 },
      { x: 38, y: 52 },
      { x: 28, y: 56 }, // waist
      { x: 38, y: 62 },
      { x: 44, y: 70 },
      { x: 36, y: 78 },
      { x: 22, y: 76 },
    ];
    const d3: Stroke = {
      id: 'test_d3',
      points: pts3,
      color: '#000',
      width: 4,
      box: computeBoundingBox(pts3),
      timestamp: Date.now(),
    };

    // Plus #1 at x ~ 58..78
    const p1_h = makeStroke('p1_h', 58, 56, 78, 56);
    const p1_v = makeStroke('p1_v', 68, 46, 68, 66);

    // Digit 9 with tall descender at x ~ 90..115, y ~ 20..110 (tall height 90px!)
    const pts9 = [
      { x: 105, y: 42 },
      { x: 92, y: 36 },
      { x: 90, y: 24 },
      { x: 102, y: 20 },
      { x: 114, y: 28 },
      { x: 110, y: 42 }, // loop
      { x: 110, y: 60 },
      { x: 112, y: 85 },
      { x: 114, y: 110 }, // tall descender reaching down to 110!
    ];
    const d9: Stroke = {
      id: 'test_d9',
      points: pts9,
      color: '#000',
      width: 4,
      box: computeBoundingBox(pts9),
      timestamp: Date.now(),
    };

    // Plus #2 at x ~ 125..145
    const p2_h = makeStroke('p2_h', 125, 56, 145, 56);
    const p2_v = makeStroke('p2_v', 135, 46, 135, 66);

    // Single-stroke Digit 4 at x ~ 155..185
    const pts4 = [
      { x: 162, y: 36 },
      { x: 156, y: 58 },
      { x: 182, y: 58 },
      { x: 178, y: 32 },
      { x: 178, y: 80 },
    ];
    const d4: Stroke = {
      id: 'test_d4',
      points: pts4,
      color: '#000',
      width: 4,
      box: computeBoundingBox(pts4),
      timestamp: Date.now(),
    };

    // Equals '=' at x ~ 195..225
    const eq1 = makeStroke('test_eq1', 195, 52, 225, 52);
    const eq2 = makeStroke('test_eq2', 195, 62, 225, 62);

    const results = await processStrokes([d3, p1_h, p1_v, d9, p2_h, p2_v, d4, eq1, eq2]);

    expect(results.length).toBe(1);
    const line = results[0];
    expect(line.hasTerminalEquals).toBe(true);
    expect(line.recognizedText).toBe('3+9+4=');
    expect(line.evaluation.success).toBe(true);
    expect(line.evaluation.formatted).toBe('16');
  });
});
