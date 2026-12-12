import React from 'react';
import { Camera, Sparkles, AlertCircle } from 'lucide-react';

interface EntryOverlayProps {
  loadingStage: string | null;
  cameraError: string | null;
  onStartCamera: () => void;
  onStartDemo: () => void;
}

export const EntryOverlay: React.FC<EntryOverlayProps> = ({
  loadingStage,
  cameraError,
  onStartCamera,
  onStartDemo,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-5 bg-[#05060a]/72"
      role="region"
      aria-label="Start Cinematic Hand Magic"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0b0e16]/95 border border-white/12 p-7 shadow-2xl">
        <p className="text-xs font-medium tracking-wider text-amber-400/90 mb-2">
          Real-Time 3D Hand Spell Engine
        </p>
        <h1
          className="text-3xl font-bold tracking-tight text-white mb-2.5"
          style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
        >
          Cinematic Hand Magic
        </h1>
        <p className="text-sm leading-relaxed text-slate-300 mb-6">
          Control 6 elemental 3D effects with your bare hands — curl-noise fire &amp; crystalline ice,
          inter-hand Tesla arcs, Eldritch rune shields, gravity wells, and procedural sound.
        </p>

        {cameraError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl bg-red-950/75 border border-red-500/35 px-3.5 py-3 text-xs text-red-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" aria-hidden="true" />
            <div>
              <p className="font-semibold text-red-100 mb-0.5">Camera unavailable</p>
              <p className="text-red-200/90">{cameraError}</p>
            </div>
          </div>
        )}

        {loadingStage ? (
          <div className="py-4 text-center" aria-live="polite">
            <div className="mx-auto mb-3 h-7 w-7 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
            <p className="text-sm font-medium text-slate-200">{loadingStage}</p>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onStartCamera}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Start Camera</span>
            </button>
            <button
              type="button"
              onClick={onStartDemo}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 active:bg-white/18 text-white border border-white/15 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Sparkles className="w-4 h-4 shrink-0 text-sky-400" aria-hidden="true" />
              <span>Interactive Demo</span>
            </button>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
          <span>Keys 1–6: Switch modes</span>
          <span aria-hidden="true">·</span>
          <span>3 Fingers: Next mode</span>
          <span aria-hidden="true">·</span>
          <span>Pinch: Air draw</span>
        </div>
      </div>
    </div>
  );
};
