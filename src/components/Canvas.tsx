import React, { useRef, useEffect, useCallback } from 'react';
import type { Stroke, Point, CanvasTool, PaperStyle } from '../canvas/types';
import { computeBoundingBox, drawStrokeToCanvas } from '../canvas/geometry';
import { eraseStrokesByPath } from '../canvas/eraser';
import { detectScratchGesture } from '../canvas/gestures';
import { sound } from '../audio/soundEngine';
import { InferenceClient } from '../worker/workerClient';
import type { EvaluatedLineResult } from '../worker/inference.worker';
import { ProjectionOverlay } from './ProjectionOverlay';

interface CanvasProps {
  currentTool: CanvasTool;
  strokeColor: string;
  strokeWidth: number;
  paperStyle: PaperStyle;
  strokes: Stroke[];
  onStrokesChange: (strokes: Stroke[]) => void;
  onFpsUpdate: (fps: number) => void;
  onLatencyUpdate: (ms: number) => void;
  onLinesUpdate?: (lines: EvaluatedLineResult[]) => void;
  lines: EvaluatedLineResult[];
  showBoundingBoxes?: boolean;
  onOpenPlotterWithExpr?: (expr: string) => void;
}

export const Canvas: React.FC<CanvasProps> = ({
  currentTool,
  strokeColor,
  strokeWidth,
  paperStyle,
  strokes,
  onStrokesChange,
  onFpsUpdate,
  onLatencyUpdate,
  onLinesUpdate,
  lines,
  showBoundingBoxes = false,
  onOpenPlotterWithExpr,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<Point[]>([]);
  const isDrawingRef = useRef<boolean>(false);
  const eraserPathRef = useRef<Point[]>([]);

  const inferenceClientRef = useRef<InferenceClient | null>(null);
  const recognitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 60 FPS counter tracking
  useEffect(() => {
    let frameCount = 0;
    let lastTime = performance.now();
    let animId: number;

    const measureFps = () => {
      frameCount++;
      const now = performance.now();
      if (now - lastTime >= 1000) {
        const currentFps = (frameCount * 1000) / (now - lastTime);
        onFpsUpdate(currentFps);
        frameCount = 0;
        lastTime = now;
      }
      animId = requestAnimationFrame(measureFps);
    };

    animId = requestAnimationFrame(measureFps);
    return () => cancelAnimationFrame(animId);
  }, [onFpsUpdate]);

  // Initialize inference client
  useEffect(() => {
    inferenceClientRef.current = new InferenceClient();
    return () => {
      inferenceClientRef.current?.destroy();
    };
  }, []);

  // Dispatch strokes to worker for recognition
  const triggerRecognition = useCallback(
    (currentStrokes: Stroke[]) => {
      if (recognitionTimerRef.current) {
        clearTimeout(recognitionTimerRef.current);
      }

      recognitionTimerRef.current = setTimeout(async () => {
        if (!inferenceClientRef.current) return;
        const startTime = performance.now();
        const results = await inferenceClientRef.current.recognize(currentStrokes);
        const elapsed = Math.round(performance.now() - startTime);
        onLatencyUpdate(elapsed);
        if (onLinesUpdate) {
          onLinesUpdate(results);
        }
      }, 130); // 130ms debounce after pen up
    },
    [onLatencyUpdate, onLinesUpdate]
  );

  // Re-run recognition whenever strokes array changes externally
  useEffect(() => {
    triggerRecognition(strokes);
  }, [strokes, triggerRecognition]);

  // High-DPI Redraw of all committed strokes and optional detection boxes
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);

    // 1. Draw all permanent user strokes
    for (const stroke of strokes) {
      drawStrokeToCanvas(ctx, stroke);
    }

    // 2. If Show Bounding Boxes is active, render detection boxes
    if (showBoundingBoxes && lines.length > 0) {
      ctx.save();
      for (const line of lines) {
        for (const cluster of line.clusters) {
          const b = cluster.box;
          const pad = 4;
          const bx = b.minX - pad;
          const by = b.minY - pad;
          const bw = b.width + pad * 2;
          const bh = b.height + pad * 2;

          // Dashed box
          ctx.strokeStyle = cluster.source === 'onnx' ? '#6366f1' : '#10b981';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(bx, by, bw, bh);

          // Label chip
          ctx.setLineDash([]);
          ctx.fillStyle = cluster.source === 'onnx' ? '#6366f1' : '#10b981';
          ctx.fillRect(bx, Math.max(0, by - 16), 34, 15);

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(cluster.symbol, bx + 4, Math.max(0, by - 16) + 11);
        }
      }
      ctx.restore();
    }
  }, [strokes, showBoundingBoxes, lines]);

  // Handle Resize & DPI Scaling
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();

      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
      }

      redrawCanvas();
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [redrawCanvas]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  // Pointer Down
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;

    const rect = e.currentTarget.getBoundingClientRect();
    const point: Point = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pressure && e.pressure > 0 ? e.pressure : 0.5,
      time: performance.now(),
    };

    if (currentTool === 'pen') {
      activeStrokeRef.current = [point];
      sound.playPencilSound(point.pressure);
    } else {
      eraserPathRef.current = [point];
      performErasing([point]);
    }
  };

  // Pointer Move
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const point: Point = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      pressure: e.pressure && e.pressure > 0 ? e.pressure : 0.5,
      time: performance.now(),
    };

    if (currentTool === 'pen') {
      activeStrokeRef.current.push(point);
      sound.playPencilSound(point.pressure);

      // Render active in-progress stroke
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const tempStroke: Stroke = {
            id: 'temp',
            points: activeStrokeRef.current,
            color: strokeColor,
            width: strokeWidth,
            box: computeBoundingBox(activeStrokeRef.current),
            timestamp: performance.now(),
          };
          redrawCanvas();
          drawStrokeToCanvas(ctx, tempStroke);
        }
      }
    } else {
      // Eraser in action
      eraserPathRef.current.push(point);
      performErasing(eraserPathRef.current);
    }
  };

  // Perform Erasing along path
  const performErasing = (path: Point[]) => {
    const radius = currentTool === 'pixel-eraser' ? 10 : 18;
    const { remainingStrokes, erasedStrokes } = eraseStrokesByPath(strokes, path, radius);
    if (erasedStrokes.length > 0) {
      sound.playWhoosh();
      onStrokesChange(remainingStrokes);
    }
  };

  // Pointer Up / Cancel
  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture was already released
    }

    if (currentTool === 'pen' && activeStrokeRef.current.length > 1) {
      const newStroke: Stroke = {
        id: `stroke-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        points: [...activeStrokeRef.current],
        color: strokeColor,
        width: strokeWidth,
        box: computeBoundingBox(activeStrokeRef.current),
        timestamp: Date.now(),
      };

      // Check for scratch-to-erase gesture
      const scratchCheck = detectScratchGesture(newStroke, strokes);
      if (scratchCheck.isScratch && scratchCheck.strokesToErase.length > 0) {
        sound.playScratchEraseSound();
        const toEraseIds = new Set(scratchCheck.strokesToErase.map(s => s.id));
        const kept = strokes.filter(s => !toEraseIds.has(s.id));
        onStrokesChange(kept);
      } else {
        // Normal stroke commit
        const updated = [...strokes, newStroke];
        onStrokesChange(updated);
      }
    }

    activeStrokeRef.current = [];
    eraserPathRef.current = [];
    redrawCanvas();
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-[calc(100vh-3.5rem)] overflow-hidden cursor-crosshair ${
        paperStyle === 'ruled'
          ? 'paper-ruled'
          : paperStyle === 'grid'
          ? 'paper-grid'
          : 'paper-blank'
      }`}
    >
      {/* HTML5 Digital Ink Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="absolute inset-0 w-full h-full touch-none block"
      />

      {/* Dynamic Inline Projection Overlay (adjacent to '=') */}
      <ProjectionOverlay
        lines={lines}
        onPlotFunction={onOpenPlotterWithExpr}
      />
    </div>
  );
};
