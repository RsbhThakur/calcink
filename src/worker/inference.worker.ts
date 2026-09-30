import type { Stroke, BoundingBox } from '../canvas/types';
import { clusterStrokesIntoSymbols, groupClustersIntoLines } from '../recognition/segmentation';
import { strokesToTensor } from '../recognition/tensor';
import { classifySymbol, getOrInitOnnxSession } from '../recognition/classifier';
import { MathEvaluator } from '../math/evaluator';
import type { MathEvaluationResult } from '../math/types';
import type { RecognizedExpression } from '../recognition/types';

const mathEvaluator = new MathEvaluator();

// Pre-initialize ONNX model in background worker
getOrInitOnnxSession().catch(err => {
  console.warn('Worker background ONNX init:', err);
});

export interface WorkerRequest {
  type: 'INIT' | 'RECOGNIZE';
  requestId?: number;
  baseUrl?: string;
  strokes?: Stroke[];
}

export interface DetectedClusterResult {
  id: string;
  box: BoundingBox;
  symbol: string;
  confidence: number;
  source: 'onnx' | 'operator' | 'geometric';
  top3: Array<{ symbol: string; prob: number }>;
  tensorData: number[];
}

export interface EvaluatedLineResult {
  expressionId: string;
  recognizedText: string;
  evaluation: MathEvaluationResult;
  hasTerminalEquals: boolean;
  equalsCenter?: { x: number; y: number };
  projectionPoint?: { x: number; y: number };
  confidence: number;
  clusters: DetectedClusterResult[];
}

export interface WorkerResponse {
  type: 'RESULT';
  requestId: number;
  lines: EvaluatedLineResult[];
}

// Listen for messages from main thread
self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const { type, requestId, baseUrl, strokes } = e.data;

  if (type === 'INIT') {
    if (baseUrl) {
      getOrInitOnnxSession(baseUrl).catch(err => {
        console.warn('Worker background ONNX init error:', err);
      });
    }
    return;
  }

  if (type === 'RECOGNIZE' && requestId !== undefined && strokes) {
    const results = await processStrokes(strokes);
    const response: WorkerResponse = {
      type: 'RESULT',
      requestId,
      lines: results,
    };
    self.postMessage(response);
  }
};

export async function processStrokes(strokes: Stroke[]): Promise<EvaluatedLineResult[]> {
  if (strokes.length === 0) return [];

  // Step 1: Cluster strokes into isolated symbols
  const rawClusters = clusterStrokesIntoSymbols(strokes);
  const clusterDetailsMap = new Map<string, DetectedClusterResult>();

  // Step 2: Classify each symbol (using ONNX neural net or structural detector)
  for (const cluster of rawClusters) {
    const tensor = strokesToTensor(cluster.strokes, 28, 4);

    if (cluster.predictedSymbol === '=' && cluster.isTerminalEquals) {
      cluster.confidence = 0.99;
      clusterDetailsMap.set(cluster.id, {
        id: cluster.id,
        box: cluster.box,
        symbol: '=',
        confidence: 0.99,
        source: 'operator',
        top3: [{ symbol: '=', prob: 0.99 }],
        tensorData: Array.from(tensor),
      });
      continue;
    }

    if (cluster.predictedSymbol === '+' || cluster.predictedSymbol === '/') {
      cluster.confidence = cluster.confidence || 0.98;
      clusterDetailsMap.set(cluster.id, {
        id: cluster.id,
        box: cluster.box,
        symbol: cluster.predictedSymbol,
        confidence: cluster.confidence,
        source: 'operator',
        top3: [{ symbol: cluster.predictedSymbol, prob: cluster.confidence }],
        tensorData: Array.from(tensor),
      });
      continue;
    }

    const prediction = await classifySymbol(cluster.strokes, cluster.box, tensor);
    cluster.predictedSymbol = prediction.symbol;
    cluster.confidence = prediction.confidence;

    clusterDetailsMap.set(cluster.id, {
      id: cluster.id,
      box: cluster.box,
      symbol: prediction.symbol,
      confidence: prediction.confidence,
      source: prediction.source,
      top3: prediction.top3,
      tensorData: Array.from(tensor),
    });
  }

  // Step 3: Group into expression lines
  const expressionLines: RecognizedExpression[] = groupClustersIntoLines(rawClusters);

  const evaluatedLines: EvaluatedLineResult[] = [];

  for (const line of expressionLines) {
    // Build expression string with intelligent spacing and multi-digit grouping
    const symbols = line.clusters.map(c => c.predictedSymbol || '');
    const exprString = symbols.join('');

    // Check if line ends with equals sign
    const hasEquals = line.hasTerminalEquals || exprString.endsWith('=');

    // Run safe BODMAS math evaluator
    const evalResult = mathEvaluator.evaluate(exprString);

    const avgConfidence =
      line.clusters.reduce((acc, c) => acc + (c.confidence ?? 0.9), 0) /
      Math.max(line.clusters.length, 1);

    const detailedClusters: DetectedClusterResult[] = line.clusters.map(c => {
      return (
        clusterDetailsMap.get(c.id) || {
          id: c.id,
          box: c.box,
          symbol: c.predictedSymbol || '?',
          confidence: c.confidence || 0.9,
          source: 'geometric',
          top3: [{ symbol: c.predictedSymbol || '?', prob: c.confidence || 0.9 }],
          tensorData: [],
        }
      );
    });

    evaluatedLines.push({
      expressionId: line.id,
      recognizedText: exprString,
      evaluation: evalResult,
      hasTerminalEquals: hasEquals,
      equalsCenter: line.equalsCenter,
      projectionPoint: line.projectionPoint,
      confidence: avgConfidence,
      clusters: detailedClusters,
    });
  }

  return evaluatedLines;
}
