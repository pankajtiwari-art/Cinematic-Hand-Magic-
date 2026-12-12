import React from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Circle,
  Eraser,
  HelpCircle,
  Image as ImageIcon,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { MODE_CONFIGS, MODE_ORDER, PowerMode, QualityPreset } from '../engine/modes';
import { BackdropLevel, InputSource } from '../engine/magicScene';

interface ControlDockProps {
  mode: PowerMode;
  source: InputSource;
  audioEnabled: boolean;
  quality: QualityPreset;
  effectiveQuality: 'low' | 'high' | 'ultra';
  backdropLevel: BackdropLevel;
  isRecording: boolean;
  recordingSec: number;
  collapsed: boolean;
  onSelectMode: (mode: PowerMode) => void;
  onToggleSource: () => void;
  onToggleAudio: () => void;
  onCycleQuality: () => void;
  onCycleBackdrop: () => void;
  onClearTrails: () => void;
  onTriggerShockwave: () => void;
  onSnapshot: () => void;
  onToggleRecord: () => void;
  onOpenGuide: () => void;
  onToggleCollapsed: () => void;
}

function formatRecTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  mode,
  source,
  audioEnabled,
  quality,
  effectiveQuality,
  backdropLevel,
  isRecording,
  recordingSec,
  collapsed,
  onSelectMode,
  onToggleSource,
  onToggleAudio,
  onCycleQuality,
  onCycleBackdrop,
  onClearTrails,
  onTriggerShockwave,
  onSnapshot,
  onToggleRecord,
  onOpenGuide,
  onToggleCollapsed,
}) => {
  const qualityLabel =
    quality === 'auto'
      ? `Auto (${effectiveQuality})`
      : quality.charAt(0).toUpperCase() + quality.slice(1);

  return (
    <div
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[min(960px,96vw)] pointer-events-none"
      data-testid="control-dock-wrapper"
    >
      {/* Attached Collapse / Expand Zen Mode Tab */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show Controls' : 'Hide Controls'}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0a0d15]/90 hover:bg-[#131826] border border-white/12 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Unified Horizontal Control Dock (No backdrop-blur over WebGL!) */}
      {!collapsed && (
        <nav
          aria-label="Magic mode and studio controls"
          className="pointer-events-auto w-full rounded-2xl bg-[#090c14]/92 border border-white/12 px-2 py-1.5 sm:px-2.5 sm:py-2 shadow-2xl flex flex-col gap-1.5 sm:gap-2"
        >
          {/* Row 1: 6 Elemental Mode Buttons */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:justify-center"
            role="group"
            aria-label="Elemental power modes"
          >
            {MODE_ORDER.map((id) => {
              const cfg = MODE_CONFIGS[id];
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectMode(id)}
                  aria-pressed={active}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                    active
                      ? 'bg-white/14 text-white border-white/30'
                      : 'bg-white/[0.03] text-slate-300 border-transparent hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: cfg.accentHex }}
                    aria-hidden="true"
                  />
                  <span>{cfg.shortName}</span>
                  <span className="hidden md:inline text-[10px] text-slate-400 font-mono">
                    {cfg.key}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Row 2: Studio Utility Controls */}
          <div className="flex items-center justify-between sm:justify-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pt-1.5 border-t border-white/8">
            <button
              type="button"
              onClick={onToggleSource}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/12 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {source === 'camera' ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                  <span>Demo Mode</span>
                </>
              ) : (
                <>
                  <Camera className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                  <span>Use Camera</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={audioEnabled}
              aria-label={audioEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                audioEnabled
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                  : 'bg-white/[0.05] hover:bg-white/12 text-slate-300 border border-transparent'
              }`}
            >
              {audioEnabled ? (
                <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{audioEnabled ? 'Sound On' : 'Sound Off'}</span>
            </button>

            {source === 'demo' && (
              <button
                type="button"
                onClick={onTriggerShockwave}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/12 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Clap Blast</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClearTrails}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/12 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Eraser className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Clear Trails</span>
            </button>

            <button
              type="button"
              onClick={onSnapshot}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/12 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Snapshot</span>
            </button>

            <button
              type="button"
              onClick={onToggleRecord}
              aria-pressed={isRecording}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                isRecording
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-white/[0.05] hover:bg-white/12 text-slate-200'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                  <span className="font-mono tabular-nums">{formatRecTime(recordingSec)}</span>
                </>
              ) : (
                <>
                  <Circle className="w-3 h-3 fill-red-500 text-red-500 shrink-0" aria-hidden="true" />
                  <span>Record</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onCycleBackdrop}
              aria-label="Adjust camera brightness"
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/12 text-slate-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span>
                {backdropLevel === 'dark'
                  ? 'Cam: Dim'
                  : backdropLevel === 'balanced'
                    ? 'Cam: Balanced'
                    : 'Cam: Clear'}
              </span>
            </button>

            <button
              type="button"
              onClick={onCycleQuality}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/12 text-slate-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{qualityLabel}</span>
            </button>

            <button
              type="button"
              onClick={onOpenGuide}
              aria-label="Open gestures and shortcuts guide"
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/12 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Guide</span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
};
