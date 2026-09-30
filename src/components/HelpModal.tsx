import React from 'react';
import { X, Sparkles, Variable, ShieldCheck } from 'lucide-react';

interface HelpModalProps {
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs select-none">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">✍️</span>
            <h2 className="text-base font-bold text-slate-900">How to use CalcInk</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-sm text-slate-600">
          {/* Feature 1 */}
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 font-bold">
              1
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 mb-0.5">Write Equations Freehand</h3>
              <p className="text-xs text-slate-500">
                Use your mouse, stylus, or touchscreen to sketch mathematical expressions such as{' '}
                <span className="font-mono font-semibold text-slate-800">18 + 4 × 3 =</span>.
                End with an equals sign (<span className="font-mono text-indigo-600 font-bold">=</span>) to trigger instant evaluation!
              </p>
            </div>
          </div>

          {/* Feature 2 */}
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 font-bold">
              2
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 mb-0.5">Dynamic Inline Projection</h3>
              <p className="text-xs text-slate-500">
                The computed answer appears automatically on the canvas directly adjacent to the equals sign. Erase or replace any number, and the result updates in real time.
              </p>
            </div>
          </div>

          {/* Feature 3: Scratch-to-Erase */}
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 mb-0.5">Scratch-to-Erase Gesture</h3>
              <p className="text-xs text-slate-500">
                Quickly scribble back-and-forth horizontally over any digit or operator to erase it naturally, just like a pencil on paper.
              </p>
            </div>
          </div>

          {/* Feature 4: Variable Memory */}
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <Variable className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 mb-0.5">Variable Memory Store</h3>
              <p className="text-xs text-slate-500">
                Store values by writing <span className="font-mono text-purple-700 font-semibold">x = 10</span>. Then use them in future equations: <span className="font-mono text-purple-700 font-semibold">x * 3 =</span> will output <span className="font-mono font-bold">30</span>!
              </p>
            </div>
          </div>

          {/* Feature 5: 100% Offline Assurance */}
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 mb-0.5">100% On-Device & Zero Cloud APIs</h3>
              <p className="text-xs text-slate-500">
                All stroke captures, token clustering, neural inference, and BODMAS parsing execute completely inside your browser. Works seamlessly in airplane mode with zero network requests.
              </p>
            </div>
          </div>

          {/* Keyboard shortcuts table */}
          <div className="pt-3 border-t border-slate-100">
            <h4 className="text-xs font-semibold text-slate-900 mb-2">Keyboard Shortcuts</h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center justify-between p-2 rounded bg-slate-50">
                <span className="text-slate-500">Undo</span>
                <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-[10px]">Ctrl+Z</kbd>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-slate-50">
                <span className="text-slate-500">Redo</span>
                <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-[10px]">Ctrl+Y</kbd>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-slate-50">
                <span className="text-slate-500">Clear All</span>
                <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-[10px]">Ctrl+L</kbd>
              </div>
              <div className="flex items-center justify-between p-2 rounded bg-slate-50">
                <span className="text-slate-500">Pen / Eraser</span>
                <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-[10px]">P / E</kbd>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold transition"
          >
            Got it, Let's Write!
          </button>
        </div>
      </div>
    </div>
  );
};
