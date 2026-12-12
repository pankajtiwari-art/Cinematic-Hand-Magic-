import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface GestureGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const GESTURES = [
  {
    name: 'Open Palm',
    detail: 'Unleash elemental energy — throw fast to fling fire, ice shards, and sparks.',
  },
  {
    name: 'Fist → Open Palm',
    detail: 'In Cosmic mode, fist implodes the nebula; opening triggers a Supernova shockwave.',
  },
  {
    name: 'Pinch (Thumb + Index)',
    detail: 'Air-draw floating glowing calligraphy ribbons in all 6 modes. Press C to clear.',
  },
  {
    name: 'Hold 3 Fingers (0.65s)',
    detail: 'Cycle to the next elemental mode with circular hold feedback and cooldown protection.',
  },
  {
    name: 'Two-Hand Energy Orb',
    detail: 'Hold both open palms facing each other to charge a plasma core, then pull apart to blast.',
  },
  {
    name: 'Hand Clap',
    detail: 'Bring separated open palms together for a screen-shaking 3D shockwave ring & bass boom.',
  },
];

const SHORTCUTS = [
  { key: '1 – 6', action: 'Switch elemental mode directly' },
  { key: 'Space', action: 'Trigger Clap Shockwave (Demo mode)' },
  { key: 'Shift + Move', action: 'Pinch Air-Draw (Demo mode)' },
  { key: 'Hold F', action: 'Close Fists / Implode (Demo mode)' },
  { key: 'C', action: 'Clear air-drawn trails' },
  { key: 'M', action: 'Toggle procedural sound' },
  { key: 'H', action: 'Hide / show control dock (Zen mode)' },
];

export const GestureGuideModal: React.FC<GestureGuideModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gesture-guide-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-[#0b0f18] border border-white/14 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2
              id="gesture-guide-title"
              className="text-xl font-bold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Gestures &amp; Controls
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Works with live webcam hand tracking or pointer-driven Interactive Demo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gesture guide"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5">
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Hand Gestures</h3>
            <ul className="space-y-3">
              {GESTURES.map((g) => (
                <li key={g.name} className="pb-2.5 border-b border-white/6 last:border-b-0">
                  <p className="text-xs font-semibold text-amber-300">{g.name}</p>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{g.detail}</p>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Keyboard &amp; Demo Controls</h3>
            <ul className="space-y-2.5">
              {SHORTCUTS.map((s) => (
                <li
                  key={s.key}
                  className="flex items-center justify-between gap-3 py-1.5 border-b border-white/6 last:border-b-0 text-xs"
                >
                  <span className="text-slate-300">{s.action}</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/10 border border-white/12 font-mono text-[11px] text-white shrink-0">
                    {s.key}
                  </kbd>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
