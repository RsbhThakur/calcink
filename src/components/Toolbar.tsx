import React from 'react';
import {
  PenTool,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  Grid,
  FileText,
  Square,
  Sparkles,
} from 'lucide-react';
import type { CanvasTool, PaperStyle } from '../canvas/types';

interface ToolbarProps {
  currentTool: CanvasTool;
  onSelectTool: (tool: CanvasTool) => void;
  strokeColor: string;
  onChangeColor: (color: string) => void;
  strokeWidth: number;
  onChangeWidth: (width: number) => void;
  paperStyle: PaperStyle;
  onChangePaperStyle: (style: PaperStyle) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
}

const INK_COLORS = [
  { name: 'Charcoal', value: '#1e293b' },
  { name: 'Royal Blue', value: '#2563eb' },
  { name: 'Crimson', value: '#dc2626' },
  { name: 'Emerald', value: '#059669' },
];

const STROKE_WIDTHS = [
  { label: 'Fine', value: 3 },
  { label: 'Medium', value: 5 },
  { label: 'Bold', value: 8 },
];

export const Toolbar: React.FC<ToolbarProps> = ({
  currentTool,
  onSelectTool,
  strokeColor,
  onChangeColor,
  strokeWidth,
  onChangeWidth,
  paperStyle,
  onChangePaperStyle,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClear,
}) => {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 p-1.5 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200/80 transition-all select-none">
      {/* Tool Selection */}
      <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl">
        <button
          onClick={() => onSelectTool('pen')}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            currentTool === 'pen'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
          title="Pen (Stylus / Mouse)"
        >
          <PenTool className="w-4 h-4" />
          <span>Pen</span>
        </button>

        <button
          onClick={() => onSelectTool('stroke-eraser')}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            currentTool === 'stroke-eraser'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
          title="Stroke Eraser (Erases full character/stroke on touch)"
        >
          <Eraser className="w-4 h-4" />
          <span>Stroke Eraser</span>
        </button>

        <button
          onClick={() => onSelectTool('pixel-eraser')}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            currentTool === 'pixel-eraser'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
          title="Precision Pixel Eraser"
        >
          <Square className="w-4 h-4" />
          <span>Pixel</span>
        </button>
      </div>

      <div className="h-6 w-[1px] bg-slate-200 mx-1" />

      {/* Colors (When Pen Active) */}
      {currentTool === 'pen' && (
        <div className="flex items-center gap-1.5 px-1">
          {INK_COLORS.map(c => (
            <button
              key={c.value}
              onClick={() => onChangeColor(c.value)}
              className={`w-5 h-5 rounded-full transition-transform ${
                strokeColor === c.value
                  ? 'scale-125 ring-2 ring-indigo-500 ring-offset-2'
                  : 'hover:scale-110 opacity-80 hover:opacity-100'
              }`}
              style={{ backgroundColor: c.value }}
              title={c.name}
            />
          ))}
        </div>
      )}

      {/* Stroke Widths */}
      {currentTool === 'pen' && (
        <div className="flex items-center gap-1 bg-slate-100/80 p-0.5 rounded-lg">
          {STROKE_WIDTHS.map(w => (
            <button
              key={w.value}
              onClick={() => onChangeWidth(w.value)}
              className={`px-2 py-1 rounded text-[11px] font-medium transition ${
                strokeWidth === w.value
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
      )}

      <div className="h-6 w-[1px] bg-slate-200 mx-1" />

      {/* Paper Style Selector */}
      <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl">
        <button
          onClick={() => onChangePaperStyle('ruled')}
          className={`p-1.5 rounded-lg transition ${
            paperStyle === 'ruled'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
          title="Ruled Notebook Lines"
        >
          <FileText className="w-4 h-4" />
        </button>
        <button
          onClick={() => onChangePaperStyle('grid')}
          className={`p-1.5 rounded-lg transition ${
            paperStyle === 'grid'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
          title="Engineering Grid Paper"
        >
          <Grid className="w-4 h-4" />
        </button>
        <button
          onClick={() => onChangePaperStyle('blank')}
          className={`p-1.5 rounded-lg transition ${
            paperStyle === 'blank'
              ? 'bg-white text-indigo-600 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
          title="Blank Parchment"
        >
          <Square className="w-4 h-4" />
        </button>
      </div>

      <div className="h-6 w-[1px] bg-slate-200 mx-1" />

      {/* History Controls (Undo / Redo / Clear) */}
      <div className="flex items-center gap-1">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent transition"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4" />
        </button>

        <button
          onClick={onRedo}
          disabled={!canRedo}
          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent transition"
          title="Redo (Ctrl+Y)"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <button
          onClick={onClear}
          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition"
          title="Clear Canvas"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Scratch gesture hint pill */}
      <div className="hidden xl:flex items-center gap-1 text-[11px] text-indigo-600 bg-indigo-50/80 px-2 py-1 rounded-lg border border-indigo-100">
        <Sparkles className="w-3.5 h-3.5" />
        <span>Scratch scribble to erase</span>
      </div>
    </div>
  );
};
