import React from 'react';
import {
  Volume2,
  VolumeX,
  LineChart,
  HelpCircle,
  Cpu,
  Zap,
  Variable,
  Trash2,
} from 'lucide-react';
import { sound } from '../audio/soundEngine';

interface HeaderProps {
  fps: number;
  latencyMs: number;
  variables: Record<string, number>;
  onClearVariables: () => void;
  showPlotter: boolean;
  onTogglePlotter: () => void;
  showInspector: boolean;
  onToggleInspector: () => void;
  onOpenHelp: () => void;
  activeExpression?: string;
}

export const Header: React.FC<HeaderProps> = ({
  fps,
  latencyMs,
  variables,
  onClearVariables,
  showPlotter,
  onTogglePlotter,
  showInspector,
  onToggleInspector,
  onOpenHelp,
  activeExpression,
}) => {
  const [isMuted, setIsMuted] = React.useState(sound.getMuted());

  const handleToggleSound = () => {
    const next = sound.toggleMute();
    setIsMuted(next);
  };

  const varEntries = Object.entries(variables);

  return (
    <header className="h-14 px-4 bg-white/90 backdrop-blur-md border-b border-slate-200/80 flex items-center justify-between select-none z-30 shadow-xs">
      {/* Brand & Subtitle */}
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold shadow-sm shadow-indigo-200">
          <span className="text-lg">✍️</span>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
              CalcInk
              <span className="text-[10px] uppercase font-semibold tracking-wider px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                100% On-Device
              </span>
            </h1>
          </div>
          <p className="text-[11px] text-slate-500 font-medium">
            Handwritten Digital Paper & Deterministic Math Engine
          </p>
        </div>
      </div>

      {/* Middle: Active Variable Memory */}
      <div className="hidden md:flex items-center gap-2">
        {varEntries.length > 0 ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 border border-amber-200 rounded-full text-xs text-amber-800">
            <Variable className="w-3.5 h-3.5 text-amber-600" />
            <span className="font-semibold">Memory:</span>
            <div className="flex items-center gap-1 font-mono">
              {varEntries.map(([k, v]) => (
                <span key={k} className="bg-amber-100/80 px-1.5 py-0.5 rounded text-[11px]">
                  {k} = {v}
                </span>
              ))}
            </div>
            <button
              onClick={onClearVariables}
              title="Clear variable memory"
              className="ml-1 p-0.5 hover:bg-amber-200/60 rounded text-amber-700 transition"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Variable className="w-3.5 h-3.5" />
            <span>Variables: write e.g. <span className="font-mono text-slate-600">x = 10</span></span>
          </div>
        )}
      </div>

      {/* Right Controls: Diagnostics & Action buttons */}
      <div className="flex items-center gap-3">
        {/* Real-time Diagnostics (60 FPS & Latency) */}
        <div className="hidden lg:flex items-center gap-2 text-[11px] font-mono bg-slate-100/90 px-2 py-1 rounded-md border border-slate-200/70 text-slate-600">
          <div className="flex items-center gap-1">
            <Zap className={`w-3 h-3 ${fps >= 55 ? 'text-emerald-500' : 'text-amber-500'}`} />
            <span>{Math.round(fps)} FPS</span>
          </div>
          <span className="text-slate-300">|</span>
          <div className="flex items-center gap-1">
            <Cpu className="w-3 h-3 text-indigo-500" />
            <span>{latencyMs > 0 ? `${latencyMs}ms` : '< 3ms'}</span>
          </div>
        </div>

        {/* Live Detected Expression Pill */}
        {activeExpression && (
          <div className="hidden sm:flex items-center gap-1 px-2.5 py-1 bg-indigo-50/80 border border-indigo-200/70 rounded-md font-mono text-xs text-indigo-900">
            <span className="text-[10px] text-indigo-500 font-sans uppercase font-bold">Input:</span>
            <span className="font-bold">{activeExpression}</span>
          </div>
        )}

        {/* Neural Input Inspector Button */}
        <button
          onClick={onToggleInspector}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
            showInspector
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
          title="Live Neural Input & Tensor Inspector"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Input Inspector</span>
        </button>

        {/* 2D Function Plotter Button */}
        <button
          onClick={onTogglePlotter}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
            showPlotter
              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
          title="Interactive 2D Curve Plotter"
        >
          <LineChart className="w-4 h-4 text-indigo-600" />
          <span className="hidden sm:inline">2D Plotter</span>
        </button>

        {/* Sound Toggle */}
        <button
          onClick={handleToggleSound}
          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition"
          title={isMuted ? 'Unmute Audio' : 'Mute Pencil & Chime Audio'}
        >
          {isMuted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-indigo-600" />}
        </button>

        {/* Help Button */}
        <button
          onClick={onOpenHelp}
          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition"
          title="Help & Shortcuts"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
