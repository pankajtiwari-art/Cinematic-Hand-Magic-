import React from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Circle,
  Eraser,
  FlipHorizontal2,
  HelpCircle,
  Image as ImageIcon,
  Mic,
  MicOff,
  Orbit,
  Paintbrush,
  Palette,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Square,
  Sun,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  AtmospherePreset,
  BrushStyle,
  MODE_CONFIGS,
  MODE_ORDER,
  PowerMode,
  QualityPreset,
} from '../engine/modes';
import { BackdropLevel, InputSource } from '../engine/magicScene';

interface ControlDockProps {
  mode: PowerMode;
  source: InputSource;
  audioEnabled: boolean;
  audioVolume: number;
  timeFrozen: boolean;
  brushStyle: BrushStyle;
  atmosphere: AtmospherePreset;
  satellitesEnabled: boolean;
  fusionEnabled: boolean;
  showreelEnabled: boolean;
  micEnabled: boolean;
  mirrored: boolean;
  quality: QualityPreset;
  effectiveQuality: 'low' | 'high' | 'ultra';
  backdropLevel: BackdropLevel;
  isRecording: boolean;
  recordingSec: number;
  collapsed: boolean;
  studioOpen: boolean;
  onSelectMode: (mode: PowerMode) => void;
  onToggleSource: () => void;
  onToggleAudio: () => void;
  onChangeVolume: (vol: number) => void;
  onToggleTimeFreeze: () => void;
  onCycleBrush: () => void;
  onCycleAtmosphere: () => void;
  onToggleSatellites: () => void;
  onToggleFusion: () => void;
  onToggleShowreel: () => void;
  onToggleMic: () => void;
  onFlipCamera: () => void;
  onToggleMirror: () => void;
  onCycleQuality: () => void;
  onCycleBackdrop: () => void;
  onClearTrails: () => void;
  onTriggerShockwave: () => void;
  onSnapshot: () => void;
  onToggleRecord: () => void;
  onOpenGuide: () => void;
  onToggleStudio: () => void;
  onToggleCollapsed: () => void;
}

function formatRecTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const BRUSH_LABELS: Record<BrushStyle, string> = {
  stardust: 'Stardust',
  plasma_ink: 'Plasma Ink',
  crystal: 'Crystal',
};

const ATMOSPHERE_LABELS: Record<AtmospherePreset, string> = {
  obsidian: 'Obsidian',
  cyber_dusk: 'Cyber Dusk',
  solar_warmth: 'Solar',
  natural: 'Natural',
};

export const ControlDock: React.FC<ControlDockProps> = ({
  mode,
  source,
  audioEnabled,
  audioVolume,
  timeFrozen,
  brushStyle,
  atmosphere,
  satellitesEnabled,
  fusionEnabled,
  showreelEnabled,
  micEnabled,
  mirrored,
  quality,
  effectiveQuality,
  backdropLevel,
  isRecording,
  recordingSec,
  collapsed,
  studioOpen,
  onSelectMode,
  onToggleSource,
  onToggleAudio,
  onChangeVolume,
  onToggleTimeFreeze,
  onCycleBrush,
  onCycleAtmosphere,
  onToggleSatellites,
  onToggleFusion,
  onToggleShowreel,
  onToggleMic,
  onFlipCamera,
  onToggleMirror,
  onCycleQuality,
  onCycleBackdrop,
  onClearTrails,
  onTriggerShockwave,
  onSnapshot,
  onToggleRecord,
  onOpenGuide,
  onToggleStudio,
  onToggleCollapsed,
}) => {
  const qualityLabel =
    quality === 'auto'
      ? `Auto (${effectiveQuality})`
      : quality.charAt(0).toUpperCase() + quality.slice(1);

  return (
    <div
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[min(1040px,96vw)] pointer-events-none"
      data-testid="control-dock-wrapper"
    >
      {/* Attached Collapse / Expand Zen Mode Tab */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show Controls' : 'Hide Controls'}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0a0d15]/92 hover:bg-[#131826] border border-white/12 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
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

      {/* Collapsible Studio FX Tray (Opens cleanly above the dock — zero backdrop-blur over WebGL!) */}
      {!collapsed && studioOpen && (
        <section
          aria-label="Studio FX and creative controls"
          data-testid="studio-fx-tray"
          className="pointer-events-auto mb-2 w-full rounded-2xl bg-[#090c14]/96 border border-white/14 px-3 py-2.5 shadow-2xl flex flex-col gap-2.5"
        >
          {/* Studio Row A: Sound Volume Slider + Visual Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-[180px] flex-1 max-w-[260px]">
              <label
                htmlFor="chm-volume-slider"
                className="text-xs font-medium text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <Volume2 className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Volume</span>
              </label>
              <input
                id="chm-volume-slider"
                type="range"
                min={0}
                max={100}
                value={Math.round(audioVolume * 100)}
                onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
                className="w-full accent-amber-400 cursor-pointer h-1.5"
              />
              <span className="text-[11px] font-mono tabular-nums text-slate-400 w-8 text-right shrink-0">
                {Math.round(audioVolume * 100)}%
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={onCycleBackdrop}
                aria-label="Adjust camera brightness"
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/12 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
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
                onClick={onCycleAtmosphere}
                aria-label="Cycle atmosphere color filter"
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/12 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <Palette className="w-3.5 h-3.5 text-violet-300 shrink-0" aria-hidden="true" />
                <span>Mood: {ATMOSPHERE_LABELS[atmosphere]}</span>
              </button>

              <button
                type="button"
                onClick={onCycleBrush}
                aria-label="Cycle pinch air-sculpting brush"
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/12 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <Paintbrush className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
                <span>Brush: {BRUSH_LABELS[brushStyle]}</span>
              </button>

              <button
                type="button"
                onClick={onCycleQuality}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/12 text-slate-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{qualityLabel}</span>
              </button>
            </div>
          </div>

          {/* Studio Row B: Invented Interactive FX Toggles & Camera Tools */}
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pt-2 border-t border-white/8">
            <button
              type="button"
              onClick={onToggleSatellites}
              aria-pressed={satellitesEnabled}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border focus-visible:outline-2 focus-visible:outline-amber-400 ${
                satellitesEnabled
                  ? 'bg-sky-500/20 text-sky-200 border-sky-400/35'
                  : 'bg-white/[0.04] hover:bg-white/10 text-slate-300 border-transparent'
              }`}
            >
              <Orbit className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Orbital Runes</span>
            </button>

            <button
              type="button"
              onClick={onToggleFusion}
              aria-pressed={fusionEnabled}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border focus-visible:outline-2 focus-visible:outline-amber-400 ${
                fusionEnabled
                  ? 'bg-amber-500/20 text-amber-200 border-amber-400/35'
                  : 'bg-white/[0.04] hover:bg-white/10 text-slate-300 border-transparent'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Spell Fusion</span>
            </button>

            <button
              type="button"
              onClick={onToggleMic}
              aria-pressed={micEnabled}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border focus-visible:outline-2 focus-visible:outline-amber-400 ${
                micEnabled
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35'
                  : 'bg-white/[0.04] hover:bg-white/10 text-slate-300 border-transparent'
              }`}
            >
              {micEnabled ? (
                <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <MicOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{micEnabled ? 'Mic Live' : 'Mic Reactive'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleShowreel}
              aria-pressed={showreelEnabled}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border focus-visible:outline-2 focus-visible:outline-amber-400 ${
                showreelEnabled
                  ? 'bg-violet-500/25 text-violet-200 border-violet-400/40'
                  : 'bg-white/[0.04] hover:bg-white/10 text-slate-300 border-transparent'
              }`}
            >
              <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Auto Showreel</span>
            </button>

            <button
              type="button"
              onClick={onFlipCamera}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/10 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Flip Cam</span>
            </button>

            <button
              type="button"
              onClick={onToggleMirror}
              aria-pressed={mirrored}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border focus-visible:outline-2 focus-visible:outline-amber-400 ${
                mirrored
                  ? 'bg-white/12 text-white border-white/25'
                  : 'bg-white/[0.04] hover:bg-white/10 text-slate-300 border-transparent'
              }`}
            >
              <FlipHorizontal2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Mirror</span>
            </button>

            <button
              type="button"
              onClick={onClearTrails}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/10 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              <Eraser className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Clear Trails</span>
            </button>
          </div>
        </section>
      )}

      {/* Unified Horizontal Control Dock (No backdrop-blur over WebGL!) */}
      {!collapsed && (
        <nav
          aria-label="Magic mode and studio controls"
          className="pointer-events-auto w-full rounded-2xl bg-[#090c14]/94 border border-white/12 px-2 py-1.5 sm:px-2.5 sm:py-2 shadow-2xl flex flex-col gap-1.5 sm:gap-2"
        >
          {/* Row 1: 10 Elemental Mode Buttons (1-9, 0) */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:justify-center"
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
                  className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                    active
                      ? 'bg-white/15 text-white border-white/30'
                      : 'bg-white/[0.03] text-slate-300 border-transparent hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: cfg.accentHex }}
                    aria-hidden="true"
                  />
                  <span>{cfg.shortName}</span>
                  <span className="hidden xl:inline text-[10px] text-slate-400 font-mono">
                    {cfg.key}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Row 2: Core Quick Studio Controls */}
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
              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border focus-visible:outline-2 focus-visible:outline-amber-400 ${
                audioEnabled
                  ? 'bg-amber-500/20 text-amber-200 border-amber-400/35'
                  : 'bg-white/[0.05] hover:bg-white/12 text-slate-300 border-transparent'
              }`}
            >
              {audioEnabled ? (
                <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{audioEnabled ? 'Sound On' : 'Sound Off'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTimeFreeze}
              aria-pressed={timeFrozen}
              aria-label={timeFrozen ? 'Resume normal time' : 'Activate Time-Freeze bullet time'}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border focus-visible:outline-2 focus-visible:outline-amber-400 ${
                timeFrozen
                  ? 'bg-sky-500/25 text-sky-200 border-sky-400/45'
                  : 'bg-white/[0.05] hover:bg-white/12 text-slate-200 border-transparent'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{timeFrozen ? 'Unfreeze' : 'Time Freeze'}</span>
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
              onClick={onToggleStudio}
              aria-expanded={studioOpen}
              data-testid="studio-fx-toggle"
              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border focus-visible:outline-2 focus-visible:outline-amber-400 ${
                studioOpen
                  ? 'bg-white/15 text-white border-white/30'
                  : 'bg-white/[0.05] hover:bg-white/12 text-slate-200 border-transparent'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span>Studio FX</span>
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
