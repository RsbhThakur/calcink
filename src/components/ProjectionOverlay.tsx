import React from 'react';
import confetti from 'canvas-confetti';
import { Copy, Check, Info } from 'lucide-react';
import type { EvaluatedLineResult } from '../worker/inference.worker';
import { sound } from '../audio/soundEngine';

interface ProjectionOverlayProps {
  lines: EvaluatedLineResult[];
  onPlotFunction?: (expr: string) => void;
}

export const ProjectionOverlay: React.FC<ProjectionOverlayProps> = ({
  lines,
  onPlotFunction,
}) => {
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const celebratedSet = React.useRef<Set<string>>(new Set());

  // Trigger celebration chime & confetti once when a new terminal calculation completes successfully
  React.useEffect(() => {
    lines.forEach(line => {
      if (
        line.hasTerminalEquals &&
        line.evaluation.success &&
        line.projectionPoint &&
        line.evaluation.formatted !== 'Undefined' &&
        !celebratedSet.current.has(line.expressionId)
      ) {
        celebratedSet.current.add(line.expressionId);
        sound.playSuccessChime();

        // Subtle targeted confetti near the answer coordinates
        try {
          const normX = Math.min(0.9, Math.max(0.1, line.projectionPoint.x / window.innerWidth));
          const normY = Math.min(0.9, Math.max(0.1, line.projectionPoint.y / window.innerHeight));
          confetti({
            particleCount: 25,
            spread: 45,
            origin: { x: normX, y: normY },
            colors: ['#4f46e5', '#10b981', '#f59e0b'],
            disableForReducedMotion: true,
          });
        } catch {
          // ignore
        }
      }
    });
  }, [lines]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden">
      {lines.map(line => {
        if (!line.hasTerminalEquals || !line.projectionPoint) return null;

        const isUndefined = line.evaluation.formatted === 'Undefined';
        const isError = !line.evaluation.success || isUndefined;
        const displayText = isUndefined
          ? 'Undefined'
          : line.evaluation.formatted || line.evaluation.error || '';

        if (!displayText) return null;

        return (
          <div
            key={line.expressionId}
            className="absolute pointer-events-auto flex items-center gap-2 group animate-answer-pop"
            style={{
              left: `${line.projectionPoint.x}px`,
              top: `${line.projectionPoint.y}px`,
              transform: 'translateY(-50%)',
            }}
          >
            {/* Answer Pill */}
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border shadow-lg backdrop-blur-md transition-all hover:scale-105 ${
                isUndefined
                  ? 'bg-amber-50/95 border-amber-300 text-amber-900 shadow-amber-100'
                  : isError
                  ? 'bg-rose-50/95 border-rose-300 text-rose-900 shadow-rose-100'
                  : 'bg-white/95 border-indigo-200 text-indigo-950 shadow-indigo-100/60'
              }`}
            >
              {/* Computed Value */}
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-semibold opacity-60 font-mono select-none">=</span>
                <span
                  className={`text-xl font-bold tracking-tight ${
                    isUndefined
                      ? 'text-amber-700 italic font-serif'
                      : isError
                      ? 'text-rose-600 font-mono text-sm'
                      : 'text-indigo-600 font-mono'
                  }`}
                >
                  {displayText}
                </span>
              </div>

              {/* Confidence & Details Pill */}
              <div
                className="hidden group-hover:flex items-center gap-1 text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-mono"
                title={`Recognized: "${line.recognizedText}" | Model Confidence: ${Math.round(
                  line.confidence * 100
                )}%`}
              >
                <Info className="w-3 h-3 text-slate-400" />
                <span>{Math.round(line.confidence * 100)}%</span>
              </div>

              {/* Copy Button */}
              <button
                onClick={() =>
                  handleCopy(
                    line.expressionId,
                    `${line.recognizedText} ${displayText}`
                  )
                }
                className="p-1 text-slate-400 hover:text-indigo-600 rounded transition opacity-80 hover:opacity-100"
                title="Copy equation & answer"
              >
                {copiedId === line.expressionId ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>

              {/* 2D Plot Option if expression has variables */}
              {onPlotFunction && /[a-zA-Z]/.test(line.recognizedText) && (
                <button
                  onClick={() => onPlotFunction(line.recognizedText)}
                  className="text-[10px] font-semibold text-indigo-600 hover:underline px-1 py-0.5 bg-indigo-50 rounded"
                  title="Plot in 2D Curve Plotter"
                >
                  Plot
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
