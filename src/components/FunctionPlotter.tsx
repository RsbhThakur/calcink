import React, { useRef, useEffect, useState } from 'react';
import { X, ZoomIn, ZoomOut, RefreshCw } from 'lucide-react';
import { MathEvaluator } from '../math/evaluator';

interface FunctionPlotterProps {
  initialExpression?: string;
  onClose: () => void;
}

export const FunctionPlotter: React.FC<FunctionPlotterProps> = ({
  initialExpression = '2*x + 1',
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [expr, setExpr] = useState(
    initialExpression.replace(/=/g, '').trim() || '2*x + 1'
  );
  const [range, setRange] = useState<number>(10); // x and y from -range to +range
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    drawPlot();
  }, [expr, range]);

  const drawPlot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    // Background
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);

    // Center origin
    const originX = width / 2;
    const originY = height / 2;
    const scale = (width / 2) / range;

    // Draw Grid
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;

    for (let x = -range; x <= range; x += (range > 15 ? 5 : 1)) {
      if (x === 0) continue;
      const px = originX + x * scale;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.stroke();
    }

    for (let y = -range; y <= range; y += (range > 15 ? 5 : 1)) {
      if (y === 0) continue;
      const py = originY - y * scale;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;

    // X Axis
    ctx.beginPath();
    ctx.moveTo(0, originY);
    ctx.lineTo(width, originY);
    ctx.stroke();

    // Y Axis
    ctx.beginPath();
    ctx.moveTo(originX, 0);
    ctx.lineTo(originX, height);
    ctx.stroke();

    // Tick labels
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';

    for (let x = -range; x <= range; x += (range > 15 ? 5 : 2)) {
      if (x === 0) continue;
      const px = originX + x * scale;
      ctx.fillText(x.toString(), px, originY + 14);
    }

    ctx.textAlign = 'right';
    for (let y = -range; y <= range; y += (range > 15 ? 5 : 2)) {
      if (y === 0) continue;
      const py = originY - y * scale;
      ctx.fillText(y.toString(), originX - 6, py + 3);
    }

    // Evaluate and plot function f(x)
    const evaluator = new MathEvaluator();
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 2.5;
    ctx.beginPath();

    let started = false;

    for (let px = 0; px <= width; px += 2) {
      const xVal = -range + (px / width) * (range * 2);
      evaluator.setVariable('x', xVal);

      const res = evaluator.evaluate(expr);
      if (res.success && res.value !== undefined && isFinite(res.value)) {
        const py = originY - res.value * scale;

        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      } else {
        started = false;
      }
    }

    ctx.stroke();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const originX = canvas.width / 2;
    const scale = (canvas.width / 2) / range;

    const xVal = (px - originX) / scale;
    const evaluator = new MathEvaluator();
    evaluator.setVariable('x', xVal);
    const res = evaluator.evaluate(expr);

    if (res.success && res.value !== undefined) {
      setHoverCoord({ x: Number(xVal.toFixed(2)), y: Number(res.value.toFixed(2)) });
    }
  };

  return (
    <div className="fixed top-16 right-6 z-40 w-96 bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/80 p-4 select-none">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-slate-800">2D Function Plotter</span>
          <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-mono font-semibold">
            f(x)
          </span>
        </div>
        <button
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Expression Input */}
      <div className="my-3">
        <label className="text-xs font-semibold text-slate-500 mb-1 block">Expression f(x):</label>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={expr}
            onChange={e => setExpr(e.target.value)}
            placeholder="e.g. 2*x + 1 or x^2 - 4"
            className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
          <button
            onClick={() => setRange(10)}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500"
            title="Reset zoom"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Plot Canvas */}
      <div className="relative border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
        <canvas
          ref={canvasRef}
          width={350}
          height={260}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverCoord(null)}
          className="w-full h-auto cursor-crosshair block"
        />

        {/* Hover coordinate badge */}
        {hoverCoord && (
          <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-slate-900/80 backdrop-blur-xs text-white rounded text-[10px] font-mono pointer-events-none">
            x: {hoverCoord.x}, y: {hoverCoord.y}
          </div>
        )}
      </div>

      {/* Zoom Controls */}
      <div className="flex items-center justify-between mt-3 text-xs text-slate-500">
        <span className="font-mono text-[11px]">Domain: [-{range}, +{range}]</span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setRange(r => Math.max(2, r - 3))}
            className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setRange(r => Math.min(50, r + 5))}
            className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
