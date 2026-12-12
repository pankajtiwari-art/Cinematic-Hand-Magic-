export type PowerMode =
  | 'fire_ice'
  | 'lightning'
  | 'red_blue'
  | 'cosmic'
  | 'golden'
  | 'nature';

export type QualityPreset = 'auto' | 'low' | 'high' | 'ultra';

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
];

export const MODE_CONFIGS: Record<PowerMode, ModeConfig> = {
  fire_ice: {
    id: 'fire_ice',
    key: '1',
    name: 'Fire & Ice',
    shortName: 'Fire & Ice',
    subtitle: 'Curl-noise embers & crystalline frost shards',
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
    bloomStrength: 1.15,
    bloomThreshold: 0.28,
    physics: {
      buoyancy: 2.6,
      turbulence: 1.9,
      drag: 1.35,
      swirl: 0.7,
      decayRate: 1.15,
      sizeScale: 1.15,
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
    bloomStrength: 1.45,
    bloomThreshold: 0.22,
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
    subtitle: 'Opposing polarity streams & violet fusion core',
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
    bloomStrength: 1.25,
    bloomThreshold: 0.25,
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
    bloomStrength: 1.35,
    bloomThreshold: 0.24,
    physics: {
      buoyancy: 0.0,
      turbulence: 0.95,
      drag: 0.9,
      swirl: 4.4,
      decayRate: 0.85,
      sizeScale: 1.1,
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
    bloomStrength: 1.35,
    bloomThreshold: 0.24,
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
    bloomStrength: 1.05,
    bloomThreshold: 0.3,
    physics: {
      buoyancy: 0.95,
      turbulence: 1.5,
      drag: 1.85,
      swirl: 1.4,
      decayRate: 0.75,
      sizeScale: 1.0,
    },
  },
};

export function resolveHandPalette(mode: PowerMode, handIndex: 0 | 1): HandPalette {
  const cfg = MODE_CONFIGS[mode];
  return handIndex === 0 ? cfg.leftHand : cfg.rightHand;
}

export function getNextMode(current: PowerMode): PowerMode {
  const idx = MODE_ORDER.indexOf(current);
  return MODE_ORDER[(idx + 1) % MODE_ORDER.length];
}
