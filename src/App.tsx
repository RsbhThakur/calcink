import React, { useState, useEffect, useCallback } from 'react';
import type { Stroke, CanvasTool, PaperStyle } from './canvas/types';
import type { EvaluatedLineResult } from './worker/inference.worker';
import { Header } from './components/Header';
import { Toolbar } from './components/Toolbar';
import { Canvas } from './components/Canvas';
import { FunctionPlotter } from './components/FunctionPlotter';
import { InputInspector } from './components/InputInspector';
import { HelpModal } from './components/HelpModal';
import { sound } from './audio/soundEngine';

export const App: React.FC = () => {
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [history, setHistory] = useState<Stroke[][]>([]);
  const [redoStack, setRedoStack] = useState<Stroke[][]>([]);

  const [currentTool, setCurrentTool] = useState<CanvasTool>('pen');
  const [strokeColor, setStrokeColor] = useState<string>('#1e293b');
  const [strokeWidth, setStrokeWidth] = useState<number>(5);
  const [paperStyle, setPaperStyle] = useState<PaperStyle>('ruled');

  const [fps, setFps] = useState<number>(60);
  const [latencyMs, setLatencyMs] = useState<number>(2);
  const [variables, setVariables] = useState<Record<string, number>>({});

  const [lines, setLines] = useState<EvaluatedLineResult[]>([]);
  const [showInspector, setShowInspector] = useState<boolean>(false);
  const [showBoundingBoxes, setShowBoundingBoxes] = useState<boolean>(false);

  const [showPlotter, setShowPlotter] = useState<boolean>(false);
  const [plotterExpr, setPlotterExpr] = useState<string>('2*x + 1');
  const [showHelp, setShowHelp] = useState<boolean>(false);

  // Update strokes with history recording
  const handleStrokesChange = useCallback(
    (newStrokes: Stroke[]) => {
      setHistory(prev => [...prev, strokes]);
      setRedoStack([]);
      setStrokes(newStrokes);
    },
    [strokes]
  );

  // Undo
  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setRedoStack(r => [...r, strokes]);
    setHistory(h => h.slice(0, h.length - 1));
    setStrokes(prev);
    sound.playWhoosh();
  }, [history, strokes]);

  // Redo
  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistory(h => [...h, strokes]);
    setRedoStack(r => r.slice(0, r.length - 1));
    setStrokes(next);
    sound.playWhoosh();
  }, [redoStack, strokes]);

  // Clear Canvas
  const handleClear = useCallback(() => {
    if (strokes.length === 0) return;
    setHistory(prev => [...prev, strokes]);
    setRedoStack([]);
    setStrokes([]);
    setLines([]);
    sound.playWhoosh();
  }, [strokes]);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if typing in an input
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;

      const isCtrl = e.ctrlKey || e.metaKey;

      if (isCtrl && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if (isCtrl && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (isCtrl && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        handleClear();
      } else if (e.key.toLowerCase() === 'p') {
        setCurrentTool('pen');
      } else if (e.key.toLowerCase() === 'e') {
        setCurrentTool('stroke-eraser');
      } else if (e.key.toLowerCase() === 'i') {
        setShowInspector(s => !s);
      } else if (e.key.toLowerCase() === 'b') {
        setShowBoundingBoxes(b => !b);
      } else if (e.key.toLowerCase() === 'm') {
        sound.toggleMute();
      } else if (e.key === '?') {
        setShowHelp(h => !h);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo, handleClear]);

  const handleOpenPlotterWithExpr = (expr: string) => {
    setPlotterExpr(expr);
    setShowPlotter(true);
  };

  const activeExpression = lines.length > 0 ? lines[lines.length - 1].recognizedText : undefined;

  return (
    <div className="flex flex-col w-screen h-screen overflow-hidden bg-slate-100 select-none">
      {/* Top Header */}
      <Header
        fps={fps}
        latencyMs={latencyMs}
        variables={variables}
        onClearVariables={() => setVariables({})}
        showPlotter={showPlotter}
        onTogglePlotter={() => setShowPlotter(s => !s)}
        showInspector={showInspector}
        onToggleInspector={() => setShowInspector(s => !s)}
        onOpenHelp={() => setShowHelp(true)}
        activeExpression={activeExpression}
      />

      {/* Main Digital Ink Canvas */}
      <main className="flex-1 relative overflow-hidden">
        <Canvas
          currentTool={currentTool}
          strokeColor={strokeColor}
          strokeWidth={strokeWidth}
          paperStyle={paperStyle}
          strokes={strokes}
          onStrokesChange={handleStrokesChange}
          onFpsUpdate={setFps}
          onLatencyUpdate={setLatencyMs}
          onLinesUpdate={setLines}
          lines={lines}
          showBoundingBoxes={showBoundingBoxes}
          onOpenPlotterWithExpr={handleOpenPlotterWithExpr}
        />
      </main>

      {/* Floating Toolbar */}
      <Toolbar
        currentTool={currentTool}
        onSelectTool={setCurrentTool}
        strokeColor={strokeColor}
        onChangeColor={setStrokeColor}
        strokeWidth={strokeWidth}
        onChangeWidth={setStrokeWidth}
        paperStyle={paperStyle}
        onChangePaperStyle={setPaperStyle}
        canUndo={history.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClear={handleClear}
      />

      {/* Live Input & Detection Inspector */}
      {showInspector && (
        <InputInspector
          lines={lines}
          showBoundingBoxes={showBoundingBoxes}
          onToggleBoundingBoxes={() => setShowBoundingBoxes(b => !b)}
          onClose={() => setShowInspector(false)}
        />
      )}

      {/* 2D Function Plotter Drawer */}
      {showPlotter && (
        <FunctionPlotter
          initialExpression={plotterExpr}
          onClose={() => setShowPlotter(false)}
        />
      )}

      {/* Help & Guide Modal */}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </div>
  );
};

export default App;
