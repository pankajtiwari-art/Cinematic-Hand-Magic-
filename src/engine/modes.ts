export type PowerMode =
  | 'fire_ice'
  | 'lightning'
  | 'red_blue'
  | 'cosmic'
  | 'golden'
  | 'nature'
  | 'portal'
  | 'plasma_beam'
  | 'shadow_void'
  | 'prism';

export type QualityPreset = 'auto' | 'low' | 'high' | 'ultra';
export type BrushStyle = 'stardust' | 'plasma_ink' | 'crystal';
export type AtmospherePreset = 'obsidian' | 'cyber_dusk' | 'solar_warmth' | 'natural';

export interface HandPalette {
  core: [number, number, number];
  mid: [number, number, number];
  edge: [number, number, number];
  hex: string;
  label: string;
}

export interface ModeConfig {
  id: PowerMode;
  key: string;
  name: string;
  shortName: string;
  subtitle: string;
  accentHex: string;
  leftHand: HandPalette;
  rightHand: HandPalette;
  fusionHex: string;
  fusionLabel: string;
  bloomStrength: number;
  bloomThreshold: number;
  physics: {
    buoyancy: number;
    turbulence: number;
    drag: number;
    swirl: number;
    decayRate: number;
    sizeScale: number;
  };
}

export const MODE_ORDER: PowerMode[] = [
  'fire_ice',
  'lightning',
  'red_blue',
  'cosmic',
  'golden',
  'nature',
  'portal',
  'plasma_beam',
  'shadow_void',
  'prism',
];

export const MODE_CONFIGS: Record<PowerMode, ModeConfig> = {
  fire_ice: {
    id: 'fire_ice',
    key: '1',
    name: 'Fire & Ice',
    shortName: 'Fire & Ice',
    subtitle: 'Curl-noise embers & tumbling crystalline frost shards',
    accentHex: '#f97316',
    leftHand: {
      core: [1.0, 0.96, 0.72],
      mid: [1.0, 0.44, 0.06],
      edge: [0.82, 0.08, 0.0],
      hex: '#ff6b1a',
      label: 'Solar Flame',
    },
    rightHand: {
      core: [0.94, 0.99, 1.0],
      mid: [0.32, 0.82, 1.0],
      edge: [0.04, 0.36, 0.92],
      hex: '#38bdf8',
      label: 'Glacial Frost',
    },
    fusionHex: '#93c5fd',
    fusionLabel: 'Frost-Fire Nova',
    bloomStrength: 0.46,
    bloomThreshold: 0.84,
    physics: {
      buoyancy: 2.6,
      turbulence: 1.9,
      drag: 1.35,
      swirl: 0.7,
      decayRate: 1.15,
      sizeScale: 1.12,
    },
  },
  lightning: {
    id: 'lightning',
    key: '2',
    name: 'Lightning',
    shortName: 'Lightning',
    subtitle: 'Forked storm arcs & inter-hand Tesla coils',
    accentHex: '#38bdf8',
    leftHand: {
      core: [0.96, 0.99, 1.0],
      mid: [0.36, 0.86, 1.0],
      edge: [0.16, 0.34, 0.98],
      hex: '#60e6ff',
      label: 'Arc Surge',
    },
    rightHand: {
      core: [0.96, 0.99, 1.0],
      mid: [0.52, 0.76, 1.0],
      edge: [0.28, 0.22, 0.98],
      hex: '#818cf8',
      label: 'Storm Conduit',
    },
    fusionHex: '#e0f2fe',
    fusionLabel: 'Supercell Discharge',
    bloomStrength: 0.56,
    bloomThreshold: 0.8,
    physics: {
      buoyancy: 0.6,
      turbulence: 3.4,
      drag: 2.2,
      swirl: 1.1,
      decayRate: 2.1,
      sizeScale: 0.95,
    },
  },
  red_blue: {
    id: 'red_blue',
    key: '3',
    name: 'Red & Blue',
    shortName: 'Red & Blue',
    subtitle: 'Opposing polarity streams & Hollow Purple fusion',
    accentHex: '#ef4444',
    leftHand: {
      core: [1.0, 0.84, 0.84],
      mid: [1.0, 0.14, 0.2],
      edge: [0.68, 0.0, 0.12],
      hex: '#ff2e43',
      label: 'Crimson Polarity',
    },
    rightHand: {
      core: [0.85, 0.93, 1.0],
      mid: [0.14, 0.48, 1.0],
      edge: [0.02, 0.12, 0.78],
      hex: '#2563eb',
      label: 'Cobalt Polarity',
    },
    fusionHex: '#a855f7',
    fusionLabel: 'Hollow Purple Singularity',
    bloomStrength: 0.5,
    bloomThreshold: 0.82,
    physics: {
      buoyancy: 0.4,
      turbulence: 1.35,
      drag: 1.4,
      swirl: 2.6,
      decayRate: 1.2,
      sizeScale: 1.05,
    },
  },
  cosmic: {
    id: 'cosmic',
    key: '4',
    name: 'Cosmic',
    shortName: 'Cosmic',
    subtitle: 'Magenta & cyan nebula vortex — fist to implode',
    accentHex: '#d946ef',
    leftHand: {
      core: [1.0, 0.82, 1.0],
      mid: [0.92, 0.22, 0.96],
      edge: [0.46, 0.04, 0.78],
      hex: '#e879f9',
      label: 'Magenta Nebula',
    },
    rightHand: {
      core: [0.86, 1.0, 1.0],
      mid: [0.08, 0.92, 0.96],
      edge: [0.02, 0.34, 0.74],
      hex: '#22d3ee',
      label: 'Cyan Singularity',
    },
    fusionHex: '#c084fc',
    fusionLabel: 'Quasar Collapse',
    bloomStrength: 0.52,
    bloomThreshold: 0.82,
    physics: {
      buoyancy: 0.0,
      turbulence: 0.95,
      drag: 0.9,
      swirl: 4.4,
      decayRate: 0.85,
      sizeScale: 1.08,
    },
  },
  golden: {
    id: 'golden',
    key: '5',
    name: 'Golden',
    shortName: 'Golden',
    subtitle: '3D Eldritch rune shields & solar spark cascades',
    accentHex: '#f59e0b',
    leftHand: {
      core: [1.0, 0.97, 0.8],
      mid: [1.0, 0.68, 0.1],
      edge: [0.86, 0.3, 0.02],
      hex: '#fbbf24',
      label: 'Eldritch Mandala',
    },
    rightHand: {
      core: [1.0, 0.95, 0.74],
      mid: [1.0, 0.56, 0.08],
      edge: [0.78, 0.22, 0.02],
      hex: '#f59e0b',
      label: 'Solar Sigil',
    },
    fusionHex: '#fde047',
    fusionLabel: 'Sanctum Resonance',
    bloomStrength: 0.52,
    bloomThreshold: 0.82,
    physics: {
      buoyancy: -0.9,
      turbulence: 1.25,
      drag: 1.1,
      swirl: 3.1,
      decayRate: 1.1,
      sizeScale: 0.92,
    },
  },
  nature: {
    id: 'nature',
    key: '6',
    name: 'Nature',
    shortName: 'Nature',
    subtitle: 'Bioluminescent fireflies, petals & emerald spores',
    accentHex: '#22c55e',
    leftHand: {
      core: [0.92, 1.0, 0.82],
      mid: [0.22, 0.94, 0.44],
      edge: [0.02, 0.48, 0.18],
      hex: '#4ade80',
      label: 'Verdant Pulse',
    },
    rightHand: {
      core: [0.96, 1.0, 0.72],
      mid: [0.58, 0.96, 0.24],
      edge: [0.08, 0.56, 0.28],
      hex: '#a3e635',
      label: 'Firefly Drift',
    },
    fusionHex: '#86efac',
    fusionLabel: 'Forest Bloom',
    bloomStrength: 0.42,
    bloomThreshold: 0.86,
    physics: {
      buoyancy: 0.95,
      turbulence: 1.5,
      drag: 1.85,
      swirl: 1.4,
      decayRate: 0.75,
      sizeScale: 1.0,
    },
  },
  portal: {
    id: 'portal',
    key: '7',
    name: 'Arcane Portal',
    shortName: 'Portal',
    subtitle: '3D Sling-Ring spark vortex opening in mid-air',
    accentHex: '#fb923c',
    leftHand: {
      core: [1.0, 0.96, 0.76],
      mid: [1.0, 0.52, 0.08],
      edge: [0.85, 0.2, 0.02],
      hex: '#fb923c',
      label: 'Sling Sparks',
    },
    rightHand: {
      core: [1.0, 0.92, 0.65],
      mid: [0.98, 0.42, 0.06],
      edge: [0.72, 0.14, 0.02],
      hex: '#f97316',
      label: 'Rift Weaver',
    },
    fusionHex: '#fed7aa',
    fusionLabel: 'Dimensional Breach',
    bloomStrength: 0.54,
    bloomThreshold: 0.81,
    physics: {
      buoyancy: -1.4,
      turbulence: 1.35,
      drag: 0.85,
      swirl: 4.8,
      decayRate: 0.95,
      sizeScale: 0.96,
    },
  },
  plasma_beam: {
    id: 'plasma_beam',
    key: '8',
    name: 'Plasma Beam',
    shortName: 'Plasma',
    subtitle: 'Twin-hand 3D energy laser beam & spiral helix rings',
    accentHex: '#06b6d4',
    leftHand: {
      core: [0.92, 1.0, 1.0],
      mid: [0.06, 0.84, 0.96],
      edge: [0.04, 0.36, 0.88],
      hex: '#22d3ee',
      label: 'Ion Emitter',
    },
    rightHand: {
      core: [1.0, 0.94, 0.84],
      mid: [0.98, 0.46, 0.24],
      edge: [0.82, 0.14, 0.36],
      hex: '#fb7185',
      label: 'Plasma Accelerator',
    },
    fusionHex: '#67e8f9',
    fusionLabel: 'Hyperbeam Surge',
    bloomStrength: 0.56,
    bloomThreshold: 0.8,
    physics: {
      buoyancy: 0.2,
      turbulence: 1.15,
      drag: 1.6,
      swirl: 3.4,
      decayRate: 1.35,
      sizeScale: 1.02,
    },
  },
  shadow_void: {
    id: 'shadow_void',
    key: '9',
    name: 'Shadow Void',
    shortName: 'Shadow',
    subtitle: 'Dark matter tendrils, ultraviolet arcs & gravity pull',
    accentHex: '#8b5cf6',
    leftHand: {
      core: [0.88, 0.78, 1.0],
      mid: [0.46, 0.16, 0.92],
      edge: [0.16, 0.02, 0.44],
      hex: '#8b5cf6',
      label: 'Abyssal Pulse',
    },
    rightHand: {
      core: [0.96, 0.82, 1.0],
      mid: [0.68, 0.12, 0.78],
      edge: [0.22, 0.02, 0.38],
      hex: '#a855f7',
      label: 'Umbral Rift',
    },
    fusionHex: '#c4b5fd',
    fusionLabel: 'Eclipse Singularity',
    bloomStrength: 0.5,
    bloomThreshold: 0.82,
    physics: {
      buoyancy: -0.4,
      turbulence: 2.2,
      drag: 1.1,
      swirl: 5.2,
      decayRate: 0.9,
      sizeScale: 1.15,
    },
  },
  prism: {
    id: 'prism',
    key: '0',
    name: 'Prism Spectrum',
    shortName: 'Prism',
    subtitle: 'Iridescent aurora ribbons & rainbow crystal glints',
    accentHex: '#ec4899',
    leftHand: {
      core: [1.0, 0.96, 1.0],
      mid: [0.96, 0.34, 0.68],
      edge: [0.48, 0.18, 0.95],
      hex: '#f472b6',
      label: 'Chromatic Arc',
    },
    rightHand: {
      core: [0.96, 1.0, 0.98],
      mid: [0.22, 0.94, 0.78],
      edge: [0.12, 0.44, 0.96],
      hex: '#2dd4bf',
      label: 'Aurora Shard',
    },
    fusionHex: '#f9a8d4',
    fusionLabel: 'Prismatic Convergence',
    bloomStrength: 0.48,
    bloomThreshold: 0.83,
    physics: {
      buoyancy: 0.75,
      turbulence: 1.65,
      drag: 1.25,
      swirl: 2.4,
      decayRate: 0.88,
      sizeScale: 1.04,
    },
  },
};

/** Converts hue (0..1) into vivid RGB triplet for Prism Spectrum dynamic rainbow shifting */
export function hslToRgb(h: number, s = 0.92, l = 0.58): [number, number, number] {
  const hue = ((h % 1) + 1) % 1;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [hue2rgb(hue + 1 / 3), hue2rgb(hue), hue2rgb(hue - 1 / 3)];
}

export function resolveHandPalette(
  mode: PowerMode,
  handIndex: 0 | 1,
  elapsedSec = 0
): HandPalette {
  if (mode === 'prism') {
    const baseHue = (elapsedSec * 0.22 + (handIndex === 0 ? 0 : 0.48)) % 1;
    const mid = hslToRgb(baseHue, 0.95, 0.58);
    const edge = hslToRgb(baseHue + 0.14, 0.9, 0.42);
    const core: [number, number, number] = [
      Math.min(1, mid[0] * 0.45 + 0.6),
      Math.min(1, mid[1] * 0.45 + 0.6),
      Math.min(1, mid[2] * 0.45 + 0.6),
    ];
    const toHex = (c: number) => Math.round(Math.max(0, Math.min(255, c * 255))).toString(16).padStart(2, '0');
    return {
      core,
      mid,
      edge,
      hex: `#${toHex(mid[0])}${toHex(mid[1])}${toHex(mid[2])}`,
      label: handIndex === 0 ? 'Prism Alpha' : 'Prism Omega',
    };
  }
  const cfg = MODE_CONFIGS[mode];
  return handIndex === 0 ? cfg.leftHand : cfg.rightHand;
}

export function getNextMode(current: PowerMode): PowerMode {
  const idx = MODE_ORDER.indexOf(current);
  return MODE_ORDER[(idx + 1) % MODE_ORDER.length];
}
