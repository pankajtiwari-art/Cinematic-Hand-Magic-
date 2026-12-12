import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { EntryOverlay } from './components/EntryOverlay';
import { GestureGuideModal } from './components/GestureGuideModal';
import { BackdropLevel, InputSource, MagicEngine, SceneTelemetry } from './engine/magicScene';
import {
  AtmospherePreset,
  BrushStyle,
  MODE_CONFIGS,
  MODE_ORDER,
  PowerMode,
  QualityPreset,
} from './engine/modes';
import { CanvasMediaRecorder } from './engine/recorder';

const QUALITY_CYCLE: QualityPreset[] = ['auto', 'low', 'high', 'ultra'];
const BACKDROP_CYCLE: BackdropLevel[] = ['balanced', 'dark', 'clear'];
const BRUSH_CYCLE: BrushStyle[] = ['stardust', 'plasma_ink', 'crystal'];
const ATMOSPHERE_CYCLE: AtmospherePreset[] = ['obsidian', 'cyber_dusk', 'solar_warmth', 'natural'];

const INITIAL_TELEMETRY: SceneTelemetry = {
  fps: 60,
  activeParticles: 0,
  handsDetected: 0,
  modeSwitchProgress: 0,
  orbCharge: 0,
  isRecording: false,
  recordingSec: 0,
  effectiveQuality: 'high',
  activeGestureLabel: 'Ready',
  combo: {
    count: 0,
    multiplier: 1,
    timerRatio: 0,
    rankLabel: '',
    lastEvent: null,
  },
  micEnergy: 0,
  fusionActive: false,
};

export function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const engineRef = useRef<MagicEngine | null>(null);

  const [started, setStarted] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  });
  const [source, setSource] = useState<InputSource>('demo');
  const [mode, setMode] = useState<PowerMode>('fire_ice');
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [audioVolume, setAudioVolume] = useState(0.75);
  const [timeFrozen, setTimeFrozen] = useState(false);
  const [brushStyle, setBrushStyle] = useState<BrushStyle>('stardust');
  const [atmosphere, setAtmosphere] = useState<AtmospherePreset>('obsidian');
  const [satellitesEnabled, setSatellitesEnabled] = useState(true);
  const [fusionEnabled, setFusionEnabled] = useState(true);
  const [showreelEnabled, setShowreelEnabled] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [mirrored, setMirrored] = useState(true);

  const [quality, setQuality] = useState<QualityPreset>(() => {
    const saved = window.localStorage.getItem('chm_quality') as QualityPreset | null;
    return saved && QUALITY_CYCLE.includes(saved) ? saved : 'auto';
  });
  const [backdropLevel, setBackdropLevel] = useState<BackdropLevel>(() => {
    const saved = window.localStorage.getItem('chm_backdrop') as BackdropLevel | null;
    return saved && BACKDROP_CYCLE.includes(saved) ? saved : 'balanced';
  });
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [loadingStage, setLoadingStage] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<SceneTelemetry>(INITIAL_TELEMETRY);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Mount WebGL MagicEngine ONCE (never torn down by React HUD state updates)
  useEffect(() => {
    const container = canvasMountRef.current;
    const videoEl = videoRef.current;
    if (!container || !videoEl) return;

    const engine = new MagicEngine(container, videoEl, {
      onModeChange: (nextMode) => setMode(nextMode),
      onTelemetry: (nextTel) => setTelemetry(nextTel),
      onCameraError: (errMsg) => {
        setCameraError(errMsg);
        setSource('demo');
      },
      onLoadingStage: (stage) => setLoadingStage(stage),
    });

    engine.setQuality(quality);
    engine.setBackdropLevel(backdropLevel);
    engine.setAtmosphere(atmosphere);
    engine.setBrushStyle(brushStyle);
    engine.setSatellitesEnabled(satellitesEnabled);
    engine.setFusionEnabled(fusionEnabled);
    engine.audio.setVolume(audioVolume);
    engine.start();
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectMode = useCallback((next: PowerMode) => {
    engineRef.current?.setMode(next, true);
    setMode(next);
  }, []);

  const unlockAudioOnEntry = useCallback(() => {
    const engine = engineRef.current;
    if (!engine || engine.audio.isEnabled()) return;
    const ok = engine.audio.setEnabled(true);
    if (ok) {
      setAudioEnabled(true);
    }
  }, []);

  const handleStartCamera = useCallback(async () => {
    setCameraError(null);
    unlockAudioOnEntry();
    const ok = await engineRef.current?.enableCamera();
    if (ok) {
      setSource('camera');
      setStarted(true);
      showToast('Live camera tracking & sound active');
    }
  }, [showToast, unlockAudioOnEntry]);

  const handleStartDemo = useCallback(() => {
    setCameraError(null);
    unlockAudioOnEntry();
    engineRef.current?.enableDemoMode();
    setSource('demo');
    setStarted(true);
  }, [unlockAudioOnEntry]);

  const handleToggleSource = useCallback(() => {
    if (source === 'camera') {
      engineRef.current?.enableDemoMode();
      setSource('demo');
      showToast('Switched to Interactive Demo');
    } else {
      void handleStartCamera();
    }
  }, [source, handleStartCamera, showToast]);

  const handleToggleAudio = useCallback(() => {
    const next = !audioEnabled;
    const ok = engineRef.current?.audio.setEnabled(next) ?? false;
    setAudioEnabled(ok);
    showToast(ok ? 'Procedural sound enabled' : 'Sound muted');
  }, [audioEnabled, showToast]);

  const handleChangeVolume = useCallback((vol: number) => {
    setAudioVolume(vol);
    const engine = engineRef.current;
    if (!engine) return;
    engine.audio.setVolume(vol);
    if (vol > 0 && !engine.audio.isEnabled()) {
      const ok = engine.audio.setEnabled(true);
      setAudioEnabled(ok);
    }
  }, []);

  const handleToggleTimeFreeze = useCallback(() => {
    setTimeFrozen((prev) => {
      const next = !prev;
      engineRef.current?.setTimeFrozen(next);
      showToast(next ? 'Time-Freeze active (0.06× physics)' : 'Time resumed');
      return next;
    });
  }, [showToast]);

  const handleCycleBrush = useCallback(() => {
    const idx = BRUSH_CYCLE.indexOf(brushStyle);
    const next = BRUSH_CYCLE[(idx + 1) % BRUSH_CYCLE.length];
    setBrushStyle(next);
    engineRef.current?.setBrushStyle(next);
    const label = next === 'plasma_ink' ? 'Plasma Ink' : next.charAt(0).toUpperCase() + next.slice(1);
    showToast(`Pinch brush: ${label}`);
  }, [brushStyle, showToast]);

  const handleCycleAtmosphere = useCallback(() => {
    const idx = ATMOSPHERE_CYCLE.indexOf(atmosphere);
    const next = ATMOSPHERE_CYCLE[(idx + 1) % ATMOSPHERE_CYCLE.length];
    setAtmosphere(next);
    engineRef.current?.setAtmosphere(next);
    const labels: Record<AtmospherePreset, string> = {
      obsidian: 'Obsidian',
      cyber_dusk: 'Cyber Dusk',
      solar_warmth: 'Solar Warmth',
      natural: 'Natural',
    };
    showToast(`Atmosphere: ${labels[next]}`);
  }, [atmosphere, showToast]);

  const handleToggleSatellites = useCallback(() => {
    setSatellitesEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setSatellitesEnabled(next);
      showToast(next ? 'Orbital Runes enabled' : 'Orbital Runes hidden');
      return next;
    });
  }, [showToast]);

  const handleToggleFusion = useCallback(() => {
    setFusionEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setFusionEnabled(next);
      showToast(next ? 'Dual-Hand Spell Fusion enabled' : 'Spell Fusion paused');
      return next;
    });
  }, [showToast]);

  const handleToggleShowreel = useCallback(() => {
    setShowreelEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setShowreelEnabled(next);
      showToast(next ? 'Auto-Showreel cycling all 10 modes' : 'Auto-Showreel stopped');
      return next;
    });
  }, [showToast]);

  const handleToggleMic = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !micEnabled;
    const active = await engine.audio.setMicReactivity(next);
    setMicEnabled(active);
    if (next && !active) {
      showToast('Microphone unavailable or permission denied');
    } else {
      showToast(active ? 'Live Mic Audio-Reactive VFX active' : 'Mic Reactivity turned off');
    }
  }, [micEnabled, showToast]);

  const handleFlipCamera = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    const nextFacing = await engine.flipCamera();
    setMirrored(nextFacing === 'user');
    showToast(nextFacing === 'user' ? 'Front camera (mirrored)' : 'Rear camera');
  }, [showToast]);

  const handleToggleMirror = useCallback(() => {
    setMirrored((prev) => {
      const next = !prev;
      engineRef.current?.setMirrored(next);
      showToast(next ? 'Camera mirrored' : 'Mirror off');
      return next;
    });
  }, [showToast]);

  const handleCycleQuality = useCallback(() => {
    const idx = QUALITY_CYCLE.indexOf(quality);
    const next = QUALITY_CYCLE[(idx + 1) % QUALITY_CYCLE.length];
    setQuality(next);
    window.localStorage.setItem('chm_quality', next);
    engineRef.current?.setQuality(next);
    showToast(`Quality: ${next.toUpperCase()}`);
  }, [quality, showToast]);

  const handleCycleBackdrop = useCallback(() => {
    const idx = BACKDROP_CYCLE.indexOf(backdropLevel);
    const next = BACKDROP_CYCLE[(idx + 1) % BACKDROP_CYCLE.length];
    setBackdropLevel(next);
    window.localStorage.setItem('chm_backdrop', next);
    engineRef.current?.setBackdropLevel(next);
    showToast(`Camera lighting: ${next.charAt(0).toUpperCase() + next.slice(1)}`);
  }, [backdropLevel, showToast]);

  const handleClearTrails = useCallback(() => {
    engineRef.current?.clearTrails();
    showToast('Air trails cleared');
  }, [showToast]);

  const handleTriggerShockwave = useCallback(() => {
    engineRef.current?.triggerClapDemo();
  }, []);

  const handleSnapshot = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const dataUrl = engine.captureSnapshot();
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    CanvasMediaRecorder.downloadDataUrl(dataUrl, `cinematic-hand-magic-${ts}.png`);
    showToast('Snapshot saved as PNG');
  }, [showToast]);

  const handleToggleRecord = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.recorder.isRecording()) {
      engine.recorder.stop();
      showToast('Recording saved as WebM');
    } else {
      const startedRec = engine.recorder.start(engine.getCanvas(), () => {
        showToast('Video clip downloaded');
      });
      if (startedRec) {
        showToast('Recording started');
      } else {
        showToast('Video recording unsupported in this browser');
      }
    }
  }, [showToast]);

  // Global keyboard shortcuts (1-9, 0 for all 10 modes + T/X/B/S/H/M/C/Space/F/Shift)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (MODE_ORDER[idx]) {
          handleSelectMode(MODE_ORDER[idx]);
        }
        return;
      }
      if (e.key === '0') {
        handleSelectMode('prism');
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'h') {
        setDockCollapsed((prev) => !prev);
      } else if (lower === 'm') {
        handleToggleAudio();
      } else if (lower === 'c') {
        handleClearTrails();
      } else if (lower === 't' && started) {
        handleToggleTimeFreeze();
      } else if (lower === 'x' && started) {
        setStudioOpen((prev) => !prev);
      } else if (lower === 'b' && started) {
        handleCycleBrush();
      } else if (lower === 's' && started) {
        handleToggleShowreel();
      } else if (e.code === 'Space' && started && !guideOpen) {
        e.preventDefault();
        engineRef.current?.triggerClapDemo();
      } else if (lower === 'f') {
        engineRef.current?.setDemoModifier('fist', true);
      } else if (e.key === 'Shift') {
        engineRef.current?.setDemoModifier('pinch', true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const lower = e.key.toLowerCase();
      if (lower === 'f') {
        engineRef.current?.setDemoModifier('fist', false);
      } else if (e.key === 'Shift') {
        engineRef.current?.setDemoModifier('pinch', false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    handleSelectMode,
    handleToggleAudio,
    handleClearTrails,
    handleToggleTimeFreeze,
    handleCycleBrush,
    handleToggleShowreel,
    started,
    guideOpen,
  ]);

  const activeCfg = MODE_CONFIGS[mode];
  const progressCirc = 2 * Math.PI * 26;

  return (
    <main
      className="relative w-full h-full overflow-hidden bg-[#05060a]"
      data-state={started ? 'active' : 'entry'}
      data-mode={mode}
      data-source={source}
      data-frozen={timeFrozen ? '1' : '0'}
    >
      {/* Hidden Webcam Video Element (iOS Safari compliant attributes!) */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="hidden"
        aria-hidden="true"
      />

      {/* Isolated 100% Full-Viewport WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="3D Hand Magic interactive viewport"
      />

      {/* Minimal Top-Left Mode Readout (Clean typography, zero pill sandwiches) */}
      {started && (
        <header className="fixed top-4 left-4 z-20 pointer-events-none max-w-[min(370px,88vw)]">
          <div className="rounded-xl bg-[#090c14]/88 border border-white/10 px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: activeCfg.accentHex }}
                aria-hidden="true"
              />
              <h1
                className="text-base sm:text-lg font-bold tracking-tight text-white leading-none"
                style={{ fontFamily: 'var(--font-display)' }}
                data-testid="active-mode-title"
              >
                {activeCfg.name}
              </h1>
              <span className="text-xs text-slate-400 font-normal">
                · {source === 'camera' ? 'Live Camera' : 'Interactive Demo'}
              </span>
            </div>
            <p className="text-xs text-slate-300/90 mt-1 leading-snug">
              {activeCfg.subtitle}
            </p>

            {/* Active Mode State Lines: Time-Freeze / Fusion / Combo Streak / Orb Charge */}
            {(timeFrozen || telemetry.fusionActive) && (
              <div className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold">
                {timeFrozen && <span className="text-sky-300">Time Frozen · 0.06×</span>}
                {telemetry.fusionActive && (
                  <span style={{ color: activeCfg.fusionHex }}>
                    {activeCfg.fusionLabel} Active
                  </span>
                )}
              </div>
            )}

            {telemetry.combo.count >= 2 && (
              <div className="mt-2" data-testid="combo-meter">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-amber-300">
                    {telemetry.combo.count}× {telemetry.combo.rankLabel}
                  </span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {telemetry.combo.multiplier.toFixed(1)}× power
                  </span>
                </div>
                <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${Math.round(telemetry.combo.timerRatio * 100)}%`,
                      backgroundColor: activeCfg.accentHex,
                    }}
                  />
                </div>
              </div>
            )}

            {telemetry.orbCharge > 0.12 && (
              <div className="mt-2">
                <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
                  <span>Energy Orb Charge</span>
                  <span className="font-mono tabular-nums">
                    {Math.round(telemetry.orbCharge * 100)}%
                  </span>
                </div>
                <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${Math.round(telemetry.orbCharge * 100)}%`,
                      backgroundColor: activeCfg.accentHex,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </header>
      )}

      {/* 3-Finger Gesture Hold Progress Ring (Center-Top, visible only while holding 3 fingers) */}
      {started && telemetry.modeSwitchProgress > 0.05 && (
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center gap-1.5"
          aria-live="polite"
        >
          <svg className="w-16 h-16 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
            <circle
              cx="30"
              cy="30"
              r="26"
              fill="rgba(9,12,20,0.75)"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="4"
            />
            <circle
              cx="30"
              cy="30"
              r="26"
              fill="none"
              stroke={activeCfg.accentHex}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={progressCirc}
              strokeDashoffset={progressCirc * (1 - telemetry.modeSwitchProgress)}
            />
          </svg>
          <span className="text-xs font-medium text-white bg-[#090c14]/90 px-2.5 py-0.5 rounded-md border border-white/10">
            Hold 3 fingers to switch mode
          </span>
        </div>
      )}

      {/* Subtle Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 right-4 z-30 rounded-xl bg-[#0b0f18]/94 border border-white/14 px-3.5 py-2 text-xs font-medium text-slate-100 shadow-lg pointer-events-none"
        >
          {toast}
        </div>
      )}

      {/* Loading Indicator when switching into Camera mid-session */}
      {started && loadingStage && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#05060a]/75"
          aria-live="polite"
        >
          <div className="rounded-2xl bg-[#0b0e16]/95 border border-white/12 px-6 py-5 text-center shadow-2xl">
            <div className="mx-auto mb-3 h-7 w-7 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
            <p className="text-sm font-medium text-white">{loadingStage}</p>
          </div>
        </div>
      )}

      {/* Initial Entry Overlay (skipped via ?autostart=1) */}
      {!started && (
        <EntryOverlay
          loadingStage={loadingStage}
          cameraError={cameraError}
          onStartCamera={handleStartCamera}
          onStartDemo={handleStartDemo}
        />
      )}

      {/* Unified Collapsible Bottom Control Dock + Studio FX Tray */}
      {started && (
        <ControlDock
          mode={mode}
          source={source}
          audioEnabled={audioEnabled}
          audioVolume={audioVolume}
          timeFrozen={timeFrozen}
          brushStyle={brushStyle}
          atmosphere={atmosphere}
          satellitesEnabled={satellitesEnabled}
          fusionEnabled={fusionEnabled}
          showreelEnabled={showreelEnabled}
          micEnabled={micEnabled}
          mirrored={mirrored}
          quality={quality}
          effectiveQuality={telemetry.effectiveQuality}
          backdropLevel={backdropLevel}
          isRecording={telemetry.isRecording}
          recordingSec={telemetry.recordingSec}
          collapsed={dockCollapsed}
          studioOpen={studioOpen}
          onSelectMode={handleSelectMode}
          onToggleSource={handleToggleSource}
          onToggleAudio={handleToggleAudio}
          onChangeVolume={handleChangeVolume}
          onToggleTimeFreeze={handleToggleTimeFreeze}
          onCycleBrush={handleCycleBrush}
          onCycleAtmosphere={handleCycleAtmosphere}
          onToggleSatellites={handleToggleSatellites}
          onToggleFusion={handleToggleFusion}
          onToggleShowreel={handleToggleShowreel}
          onToggleMic={handleToggleMic}
          onFlipCamera={handleFlipCamera}
          onToggleMirror={handleToggleMirror}
          onCycleQuality={handleCycleQuality}
          onCycleBackdrop={handleCycleBackdrop}
          onClearTrails={handleClearTrails}
          onTriggerShockwave={handleTriggerShockwave}
          onSnapshot={handleSnapshot}
          onToggleRecord={handleToggleRecord}
          onOpenGuide={() => setGuideOpen(true)}
          onToggleStudio={() => setStudioOpen((o) => !o)}
          onToggleCollapsed={() => setDockCollapsed((c) => !c)}
        />
      )}

      {/* Accessible Gestures & Shortcuts Dialog */}
      <GestureGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </main>
  );
}

export default App;
