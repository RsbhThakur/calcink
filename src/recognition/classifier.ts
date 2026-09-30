import * as ort from 'onnxruntime-web';
import type { Stroke, BoundingBox } from '../canvas/types';
import { extractStrokeFeatures } from './tensor';
import { isIntersectingCross } from './segmentation';

export interface SymbolPrediction {
  symbol: string;
  confidence: number;
  source: 'onnx' | 'operator' | 'geometric';
  top3: Array<{ symbol: string; prob: number }>;
}

let onnxSession: ort.InferenceSession | null = null;
let sessionPromise: Promise<ort.InferenceSession | null> | null = null;

/**
 * Configure and initialize ONNX Runtime Web session for MNIST digit recognition.
 * Works seamlessly in both Main UI Thread and Web Worker contexts.
 */
export async function getOrInitOnnxSession(customBaseUrl?: string): Promise<ort.InferenceSession | null> {
  if (onnxSession) return onnxSession;
  if (sessionPromise) return sessionPromise;

  // In Node.js test runners (Vitest), skip browser WASM
  const isNode =
    typeof (globalThis as unknown as { process?: { versions?: { node?: string } } }).process
      ?.versions?.node !== 'undefined';
  if (isNode) {
    return null;
  }

  sessionPromise = (async () => {
    try {
      let baseUrl = customBaseUrl;
      if (!baseUrl) {
        baseUrl =
          typeof self !== 'undefined' && self.location && self.location.origin
            ? self.location.origin + '/'
            : '/';
      }
      if (!baseUrl.endsWith('/')) baseUrl += '/';

      ort.env.wasm.wasmPaths = `${baseUrl}wasm/`;
      ort.env.wasm.numThreads = 1;

      const modelUrl = `${baseUrl}models/mnist.onnx`;
      const res = await fetch(modelUrl);
      if (!res.ok) {
        throw new Error(`Failed to fetch ${modelUrl}: HTTP ${res.status}`);
      }
      const modelBuffer = await res.arrayBuffer();

      const session = await ort.InferenceSession.create(modelBuffer, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
      });

      onnxSession = session;
      console.log('✅ ONNX Model Loaded Successfully in Worker:', modelUrl);
      return session;
    } catch (err) {
      console.warn('⚠️ ONNX Model initialization error (falling back to topological classifier):', err);
      sessionPromise = null;
      return null;
    }
  })();

  return sessionPromise;
}

/**
 * Executes the ONNX neural network on a 28x28 normalized float tensor.
 */
export async function predictWithOnnx(tensor: Float32Array): Promise<SymbolPrediction | null> {
  const session = await getOrInitOnnxSession();
  if (!session) return null;

  try {
    const inputTensor = new ort.Tensor('float32', tensor, [1, 1, 28, 28]);
    const inputName = session.inputNames[0] || 'Input3';
    const feeds: Record<string, ort.Tensor> = { [inputName]: inputTensor };
    const results = await session.run(feeds);
    const outputName = session.outputNames[0] || 'Plus214_Output_0';
    const output = results[outputName];

    const logits = Array.from(output.data as Float32Array);
    const probs = softmax(logits);

    // Sort predictions descending
    const ranked = probs
      .map((prob, digit) => ({ symbol: String(digit), prob }))
      .sort((a, b) => b.prob - a.prob);

    return {
      symbol: ranked[0].symbol,
      confidence: ranked[0].prob,
      source: 'onnx',
      top3: ranked.slice(0, 3),
    };
  } catch (err) {
    console.warn('ONNX inference error:', err);
    return null;
  }
}

function softmax(logits: number[]): number[] {
  const max = Math.max(...logits);
  const exps = logits.map(l => Math.exp(l - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map(e => e / Math.max(sum, 1e-12));
}

/**
 * Master classification function:
 * 1. Checks strict mathematical operators (=, +, -, *, /, .)
 * 2. Runs ONNX Neural Network for all digit candidates (0–9)
 * 3. Falls back to enhanced topological classifier if ONNX is unavailable
 */
export async function classifySymbol(
  strokes: Stroke[],
  box: BoundingBox,
  tensor: Float32Array
): Promise<SymbolPrediction> {
  const feat = extractStrokeFeatures(strokes, box);

  // 1. Decimal point (.): Tiny single dot stroke
  if (feat.isDot) {
    return {
      symbol: '.',
      confidence: 0.99,
      source: 'operator',
      top3: [{ symbol: '.', prob: 0.99 }],
    };
  }

  // 2. Equals sign (=): Two horizontal parallel bars
  if (strokes.length === 2) {
    const s1 = strokes[0];
    const s2 = strokes[1];
    const bothHoriz =
      s1.box.width >= s1.box.height * 0.9 && s2.box.width >= s2.box.height * 0.9;
    const verticalGap = Math.abs(s1.box.minY - s2.box.minY);

    if (bothHoriz && verticalGap > 4 && verticalGap < 45) {
      return {
        symbol: '=',
        confidence: 0.99,
        source: 'operator',
        top3: [{ symbol: '=', prob: 0.99 }],
      };
    }
  }

  // 3. Plus sign (+): Two perpendicular intersecting strokes
  if (strokes.length === 2 && isIntersectingCross(strokes[0], strokes[1])) {
    return {
      symbol: '+',
      confidence: 0.98,
      source: 'operator',
      top3: [{ symbol: '+', prob: 0.98 }],
    };
  }

  // Multiply sign (x or *): Two diagonal crossed strokes
  if (strokes.length === 2) {
    const s1 = strokes[0];
    const s2 = strokes[1];
    const bothDiagonal =
      Math.abs(s1.box.width - s1.box.height) < 22 &&
      Math.abs(s2.box.width - s2.box.height) < 22;
    if (bothDiagonal) {
      return {
        symbol: '*',
        confidence: 0.95,
        source: 'operator',
        top3: [{ symbol: '*', prob: 0.95 }, { symbol: '+', prob: 0.05 }],
      };
    }
  }

  // 4. Division sign (÷): 1 bar + 2 dots
  if (strokes.length === 3) {
    const dots = strokes.filter(s => s.box.width < 18 && s.box.height < 18);
    const bars = strokes.filter(s => s.box.width >= s.box.height * 1.4);
    if (dots.length === 2 && bars.length === 1) {
      return {
        symbol: '/',
        confidence: 0.99,
        source: 'operator',
        top3: [{ symbol: '/', prob: 0.99 }],
      };
    }
  }

  // 5. Minus sign (-): Single strictly horizontal stroke
  // Must have aspect ratio > 1.8, low height (< 22px), and no vertical hook
  if (strokes.length === 1 && feat.isHorizontalBar && feat.aspectRatio > 1.8 && box.height < 22) {
    const pts = strokes[0].points;
    const dy = Math.abs(pts[pts.length - 1].y - pts[0].y);
    if (dy < 12) {
      return {
        symbol: '-',
        confidence: 0.98,
        source: 'operator',
        top3: [{ symbol: '-', prob: 0.98 }],
      };
    }
  }

  // 6. Forward Slash (/): Single straight diagonal stroke
  // Must slope top-right to bottom-left (dx * dy < 0), slope 0.40 - 2.2, straight line
  if (strokes.length === 1 && feat.aspectRatio < 0.75) {
    const pts = strokes[0].points;
    const startPt = pts[0];
    const endPt = pts[pts.length - 1];
    const dx = endPt.x - startPt.x;
    const dy = endPt.y - startPt.y;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    const euclideanDist = Math.hypot(dx, dy);

    // Straight line check: path length should be very close to straight distance
    const isStraightLine = feat.totalLength / Math.max(euclideanDist, 1) < 1.20;
    // Directional check: forward slash slopes top-right to bottom-left (opposite signs for dx, dy)
    const isForwardSlashSlope = dx * dy < 0;
    const slopeRatio = absDx / Math.max(absDy, 1);

    if (
      isStraightLine &&
      isForwardSlashSlope &&
      slopeRatio >= 0.22 &&
      slopeRatio <= 2.2 &&
      absDx >= 8 &&
      absDy >= 18
    ) {
      return {
        symbol: '/',
        confidence: 0.95,
        source: 'operator',
        top3: [{ symbol: '/', prob: 0.95 }, { symbol: '1', prob: 0.05 }],
      };
    }
  }

  // 7. PRIMARY DIGIT CLASSIFIER: ONNX Neural Network
  const onnxPred = await predictWithOnnx(tensor);
  if (onnxPred && onnxPred.confidence >= 0.35) {
    return onnxPred;
  }

  // 8. Robust High-Accuracy Topological Fallback
  return classifyDigitTopologically(strokes, box, feat);
}

/**
 * Enhanced topological classifier with accurate discrimination for 0-9.
 */
export function classifyDigitTopologically(
  strokes: Stroke[],
  box: BoundingBox,
  feat = extractStrokeFeatures(strokes, box)
): SymbolPrediction {
  const pts = strokes[0]?.points || [];

  // Digit 1: Straight vertical line with small width
  if (strokes.length === 1 && feat.isVerticalBar && feat.aspectRatio < 0.35) {
    return {
      symbol: '1',
      confidence: 0.96,
      source: 'geometric',
      top3: [{ symbol: '1', prob: 0.96 }, { symbol: '7', prob: 0.03 }],
    };
  }

  // Digit 0 or 8: Closed loop spanning the whole height
  if (strokes.length === 1 && feat.hasLoop) {
    const startPt = pts[0];
    const endPt = pts[pts.length - 1];
    const seDist = Math.hypot(startPt.x - endPt.x, startPt.y - endPt.y);

    if (seDist < box.height * 0.45) {
      if (feat.density > 6.0) {
        return {
          symbol: '8',
          confidence: 0.92,
          source: 'geometric',
          top3: [{ symbol: '8', prob: 0.92 }, { symbol: '0', prob: 0.06 }],
        };
      }
      return {
        symbol: '0',
        confidence: 0.95,
        source: 'geometric',
        top3: [{ symbol: '0', prob: 0.95 }, { symbol: '6', prob: 0.03 }],
      };
    }
  }

  // Single stroke digits with loops or curves
  if (strokes.length === 1 && pts.length >= 4) {
    const startPt = pts[0];
    const endPt = pts[pts.length - 1];

    // Digit '9': Upper loop with descending stem to bottom
    if (isDigit9(pts, box)) {
      return {
        symbol: '9',
        confidence: 0.95,
        source: 'geometric',
        top3: [{ symbol: '9', prob: 0.95 }, { symbol: '4', prob: 0.03 }],
      };
    }

    // Digit '6': Descending stroke from top with lower closed loop
    if (isDigit6(pts, box)) {
      return {
        symbol: '6',
        confidence: 0.95,
        source: 'geometric',
        top3: [{ symbol: '6', prob: 0.95 }, { symbol: '0', prob: 0.03 }],
      };
    }

    // Digit '3': Two rightward lobes with middle waist indent
    if (isDigit3(pts, box)) {
      return {
        symbol: '3',
        confidence: 0.96,
        source: 'geometric',
        top3: [{ symbol: '3', prob: 0.96 }, { symbol: '8', prob: 0.03 }],
      };
    }

    // Digit '4': Single stroke with L-bend + vertical stem
    if (isDigit4(strokes, box)) {
      return {
        symbol: '4',
        confidence: 0.95,
        source: 'geometric',
        top3: [{ symbol: '4', prob: 0.95 }, { symbol: '9', prob: 0.03 }],
      };
    }

    // Digit '7': Top horizontal stroke going right, then diagonal sloping down-left
    const upperPts = pts.slice(0, Math.floor(pts.length * 0.4));
    const upperMovesRight = upperPts.some(p => p.x > startPt.x + box.width * 0.4);
    const maxLowerX = Math.max(...pts.slice(Math.floor(pts.length / 2)).map(p => p.x));
    const lowerHalfMonotonicLeft = maxLowerX < box.minX + box.width * 0.7;

    if (upperMovesRight && lowerHalfMonotonicLeft && endPt.y > box.maxY - box.height * 0.3) {
      return {
        symbol: '7',
        confidence: 0.94,
        source: 'geometric',
        top3: [{ symbol: '7', prob: 0.94 }, { symbol: '1', prob: 0.05 }],
      };
    }

    // Digit '2': Curved top, down-left slope, flat base to bottom-right
    if (
      startPt.y < box.minY + box.height * 0.35 &&
      endPt.x > box.maxX - box.width * 0.35 &&
      endPt.y > box.maxY - box.height * 0.25
    ) {
      return {
        symbol: '2',
        confidence: 0.92,
        source: 'geometric',
        top3: [{ symbol: '2', prob: 0.92 }, { symbol: '3', prob: 0.05 }],
      };
    }
  }

  // Digit 4: Multi-stroke (2 strokes)
  if (strokes.length === 2) {
    return {
      symbol: '4',
      confidence: 0.95,
      source: 'geometric',
      top3: [{ symbol: '4', prob: 0.95 }, { symbol: '9', prob: 0.03 }],
    };
  }

  // Default fallback
  if (feat.aspectRatio > 1.3) {
    return {
      symbol: '-',
      confidence: 0.75,
      source: 'geometric',
      top3: [{ symbol: '-', prob: 0.75 }],
    };
  }

  return {
    symbol: '4',
    confidence: 0.75,
    source: 'geometric',
    top3: [{ symbol: '4', prob: 0.75 }, { symbol: '9', prob: 0.15 }],
  };
}

function isDigit4(strokes: Stroke[], box: BoundingBox): boolean {
  if (strokes.length === 2) return true;
  if (strokes.length !== 1) return false;

  const pts = strokes[0].points;
  if (pts.length < 5) return false;

  const startPt = pts[0];
  const endPt = pts[pts.length - 1];

  // In a single-stroke 4: starts top-left / mid-left, ends bottom
  const startsLeft = startPt.x <= box.minX + box.width * 0.65;
  const startsTopOrMid = startPt.y <= box.minY + box.height * 0.6;
  const endsBottom = endPt.y >= box.maxY - box.height * 0.35;

  if (startsLeft && startsTopOrMid && endsBottom) {
    const midPts = pts.slice(1, pts.length - 1);
    const hasRightwardArm = midPts.some(p => p.x >= box.minX + box.width * 0.62);

    if (hasRightwardArm) {
      return true;
    }
  }

  return false;
}

function isDigit9(pts: { x: number; y: number }[], box: BoundingBox): boolean {
  if (pts.length < 5) return false;
  const midY = box.minY + box.height * 0.55;
  const startPt = pts[0];
  const endPt = pts[pts.length - 1];

  // Must terminate near bottom
  if (endPt.y < box.maxY - box.height * 0.3) return false;

  // A 9 does not start on the far-left with an open sky like a 4
  const startsFarLeft = startPt.x < box.minX + box.width * 0.35 && startPt.y < box.minY + box.height * 0.45;
  if (startsFarLeft) return false;

  // Must have points in the lower stem
  const lowerStemPts = pts.filter(p => p.y > midY);
  if (lowerStemPts.length < 2) return false;

  // Check for upper loop (closure in top half)
  const loopThreshold = Math.max(box.width * 0.45, 14);
  for (let i = 0; i < pts.length - 3; i++) {
    for (let j = i + 3; j < pts.length; j++) {
      if (pts[i].y <= midY + 4 && pts[j].y <= midY + 4) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d <= loopThreshold) {
          return true;
        }
      }
    }
  }
  return false;
}

function isDigit6(pts: { x: number; y: number }[], box: BoundingBox): boolean {
  if (pts.length < 5) return false;
  const midY = box.minY + box.height * 0.45;
  const startPt = pts[0];

  // Must begin near top
  if (startPt.y > box.minY + box.height * 0.35) return false;

  // Check for lower loop (closure in bottom half)
  const loopThreshold = Math.max(box.width * 0.45, 14);
  for (let i = 0; i < pts.length - 3; i++) {
    for (let j = i + 3; j < pts.length; j++) {
      if (pts[i].y >= midY - 4 && pts[j].y >= midY - 4) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d <= loopThreshold) {
          return true;
        }
      }
    }
  }
  return false;
}

function isDigit3(pts: { x: number; y: number }[], box: BoundingBox): boolean {
  if (pts.length < 5) return false;
  const midY = box.minY + box.height * 0.5;

  let topMaxX = -Infinity;
  let topMaxIdx = -1;
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].y <= midY && pts[i].x > topMaxX) {
      topMaxX = pts[i].x;
      topMaxIdx = i;
    }
  }

  let botMaxX = -Infinity;
  let botMaxIdx = -1;
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].y > midY && pts[i].x > botMaxX) {
      botMaxX = pts[i].x;
      botMaxIdx = i;
    }
  }

  if (topMaxIdx === -1 || botMaxIdx === -1 || botMaxIdx <= topMaxIdx) return false;

  // Both lobes must reach into the right half
  if (topMaxX < box.minX + box.width * 0.55 || botMaxX < box.minX + box.width * 0.55) {
    return false;
  }

  // Waist indent between lobes
  let minMidX = Infinity;
  for (let i = topMaxIdx; i <= botMaxIdx; i++) {
    if (pts[i].x < minMidX) {
      minMidX = pts[i].x;
    }
  }

  const minLobeX = Math.min(topMaxX, botMaxX);
  return minMidX <= minLobeX - box.width * 0.18;
}
