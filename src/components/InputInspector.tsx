import React, { useRef, useEffect } from 'react';
import { X, Eye, Cpu, Crosshair } from 'lucide-react';
import type { EvaluatedLineResult, DetectedClusterResult } from '../worker/inference.worker';

interface InputInspectorProps {
  lines: EvaluatedLineResult[];
  showBoundingBoxes: boolean;
  onToggleBoundingBoxes: () => void;
  onClose: () => void;
}

export const InputInspector: React.FC<InputInspectorProps> = ({
  lines,
  showBoundingBoxes,
  onToggleBoundingBoxes,
  onClose,
}) => {
  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-11/12 max-w-4xl bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/90 p-4 transition-all select-none animate-answer-pop">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-md bg-indigo-50 text-indigo-600">
            <Eye className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              Neural Input & Detection Inspector
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                Live 28×28 Tensor Stream
              </span>
            </h3>
            <p className="text-[11px] text-slate-500">
              Real-time inspection of stroke segmentation, normalized tensors, and ONNX classification
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Toggle Bounding Boxes on Canvas */}
          <button
            onClick={onToggleBoundingBoxes}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
              showBoundingBoxes
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
            title="Toggle Bounding Boxes on Canvas"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Show Boxes</span>
          </button>

          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="mt-3 space-y-4 max-h-72 overflow-y-auto pr-1">
        {lines.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Write on the canvas (e.g. <span className="font-mono text-slate-600">3 + 3 =</span>) to see live input segmentation and tensors.
          </div>
        ) : (
          lines.map(line => (
            <div key={line.expressionId} className="p-3 bg-slate-50/80 rounded-xl border border-slate-150">
              {/* Expression Summary Row */}
              <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-200/60">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500">Detected Equation:</span>
                  <span className="font-mono text-sm font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                    {line.recognizedText || '(empty)'}
                  </span>
                  <span className="text-xs font-semibold text-indigo-600">
                    = {line.evaluation.formatted}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
                  <span className="flex items-center gap-1">
                    <Cpu className="w-3 h-3 text-indigo-500" />
                    <span>Avg Confidence: {Math.round(line.confidence * 100)}%</span>
                  </span>
                </div>
              </div>

              {/* Segmented Symbol Clusters Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {line.clusters.map((cluster, cIdx) => (
                  <SymbolCard key={cluster.id || cIdx} cluster={cluster} index={cIdx} />
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const SymbolCard: React.FC<{ cluster: DetectedClusterResult; index: number }> = ({ cluster, index }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Render 28x28 normalized tensor into the mini thumbnail canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !cluster.tensorData || cluster.tensorData.length !== 784) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.createImageData(28, 28);
    for (let i = 0; i < 784; i++) {
      const val = Math.min(255, Math.max(0, Math.round(cluster.tensorData[i] * 255)));
      // Invert for display: black stroke on white paper preview
      const pixelVal = 255 - val;
      const idx = i * 4;
      imgData.data[idx] = pixelVal;
      imgData.data[idx + 1] = pixelVal;
      imgData.data[idx + 2] = pixelVal;
      imgData.data[idx + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  }, [cluster.tensorData]);

  return (
    <div className="p-2 bg-white rounded-lg border border-slate-200 flex flex-col items-center gap-1 shadow-2xs hover:border-indigo-300 transition">
      {/* Thumbnail of exact 28x28 neural input tensor */}
      <div className="relative w-14 h-14 bg-slate-100 rounded border border-slate-300 overflow-hidden flex items-center justify-center">
        {cluster.tensorData && cluster.tensorData.length === 784 ? (
          <canvas ref={canvasRef} width={28} height={28} className="w-full h-full image-pixelated block" />
        ) : (
          <span className="text-xl font-bold font-mono text-slate-700">{cluster.symbol}</span>
        )}
        <span className="absolute bottom-0.5 right-0.5 text-[8px] font-mono px-1 rounded bg-black/60 text-white">
          #{index + 1}
        </span>
      </div>

      {/* Symbol & Source */}
      <div className="w-full flex items-center justify-between text-xs mt-1">
        <span className="font-mono text-base font-bold text-slate-900">{cluster.symbol}</span>
        <span
          className={`text-[9px] px-1 py-0.5 rounded font-semibold uppercase ${
            cluster.source === 'onnx'
              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          }`}
        >
          {cluster.source}
        </span>
      </div>

      {/* Confidence */}
      <div className="w-full text-[10px] text-slate-500 flex justify-between font-mono">
        <span>Conf:</span>
        <span className="font-semibold text-slate-700">{Math.round(cluster.confidence * 100)}%</span>
      </div>

      {/* Top Candidates */}
      {cluster.top3 && cluster.top3.length > 1 && (
        <div className="w-full pt-1 border-t border-slate-100 text-[9px] font-mono text-slate-400 space-y-0.5">
          {cluster.top3.slice(0, 2).map((cand, idx) => (
            <div key={idx} className="flex justify-between">
              <span>{cand.symbol}</span>
              <span>{Math.round(cand.prob * 100)}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
