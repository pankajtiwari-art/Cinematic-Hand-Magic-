import { clamp, damp, Vec3 } from './math';

export interface RawHandInput {
  /** 21 normalized hand landmarks (0..1 video space) */
  landmarks: Vec3[];
  /** Hand slot: 0 = Left (user's visual left), 1 = Right (user's visual right) */
  slot: 0 | 1;
}

export interface HandGestureFrame {
  slot: 0 | 1;
  present: boolean;
  landmarks: Vec3[];
  palmCenter: Vec3;
  palmNormal: Vec3;
  indexTip: Vec3;
  pinchPoint: Vec3;
  velocity: Vec3;
  speed: number;
  isOpen: boolean;
  isFist: boolean;
  isPinch: boolean;
  extendedNonThumb: number;
  intensity: number;
  surgeTriggered: boolean;
  supernovaTriggered: boolean;
  surgeEnergy: number;
}

export interface GestureFrameResult {
  hands: [HandGestureFrame, HandGestureFrame];
  anyHandOpen: boolean;
  modeSwitchProgress: number; // 0..1 while holding 3 fingers
  modeSwitchTriggered: boolean;
  modeSwitchAnchor: Vec3 | null;
  clapTriggered: boolean;
  clapCenter: Vec3 | null;
  orbActive: boolean;
  orbCharge: number; // 0..1
  orbCenter: Vec3 | null;
  orbReleased: boolean;
  orbReleaseCenter: Vec3 | null;
  interHandArcActive: boolean;
}

export const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const FINGER_PAIRS: Array<[number, number]> = [
  [8, 6],   // Index
  [12, 10], // Middle
  [16, 14], // Ring
  [20, 18], // Pinky
];

function dist2D(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function countExtendedNonThumbFingers(landmarks: Vec3[]): number {
  const wrist = landmarks[0];
  let count = 0;
  for (const [tipIdx, pipIdx] of FINGER_PAIRS) {
    const tipDist = dist2D(landmarks[tipIdx], wrist);
    const pipDist = dist2D(landmarks[pipIdx], wrist);
    if (tipDist > pipDist * 1.07) {
      count++;
    }
  }
  return count;
}

export function isThreeFingerSwitchPose(landmarks: Vec3[]): boolean {
  const wrist = landmarks[0];
  const indexOpen = dist2D(landmarks[8], wrist) > dist2D(landmarks[6], wrist) * 1.08;
  const middleOpen = dist2D(landmarks[12], wrist) > dist2D(landmarks[10], wrist) * 1.08;
  const ringOpen = dist2D(landmarks[16], wrist) > dist2D(landmarks[14], wrist) * 1.08;
  const pinkyFolded = dist2D(landmarks[20], wrist) < dist2D(landmarks[18], wrist) * 1.04;
  return indexOpen && middleOpen && ringOpen && pinkyFolded;
}

export function isHandOpen(landmarks: Vec3[]): boolean {
  return countExtendedNonThumbFingers(landmarks) >= 3;
}

export function isHandFist(landmarks: Vec3[]): boolean {
  return countExtendedNonThumbFingers(landmarks) === 0;
}

export function computePalmNormal(landmarks: Vec3[]): Vec3 {
  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const pinkyMcp = landmarks[17];

  const ax = indexMcp.x - wrist.x;
  const ay = indexMcp.y - wrist.y;
  const az = indexMcp.z - wrist.z;

  const bx = pinkyMcp.x - wrist.x;
  const by = pinkyMcp.y - wrist.y;
  const bz = pinkyMcp.z - wrist.z;

  const nx = ay * bz - az * by;
  const ny = az * bx - ax * bz;
  const nz = ax * by - ay * bx;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

interface PerHandInternal {
  intensity: number;
  surgeEnergy: number;
  wasOpen: boolean;
  wasFist: boolean;
  pinchActive: boolean;
  pinchHoldTimer: number;
  threeFingerHoldSec: number;
  lastSurgeAt: number;
  lastPalm: Vec3 | null;
  velocity: Vec3;
}

function createInitialPerHand(): PerHandInternal {
  return {
    intensity: 0,
    surgeEnergy: 0,
    wasOpen: false,
    wasFist: false,
    pinchActive: false,
    pinchHoldTimer: 0,
    threeFingerHoldSec: 0,
    lastSurgeAt: -10,
    lastPalm: null,
    velocity: { x: 0, y: 0, z: 0 },
  };
}

function createEmptyHandFrame(slot: 0 | 1, intensity: number): HandGestureFrame {
  const zero: Vec3 = { x: 0.5, y: 0.5, z: 0 };
  return {
    slot,
    present: false,
    landmarks: [],
    palmCenter: zero,
    palmNormal: { x: 0, y: 0, z: 1 },
    indexTip: zero,
    pinchPoint: zero,
    velocity: { x: 0, y: 0, z: 0 },
    speed: 0,
    isOpen: false,
    isFist: false,
    isPinch: false,
    extendedNonThumb: 0,
    intensity,
    surgeTriggered: false,
    supernovaTriggered: false,
    surgeEnergy: 0,
  };
}

/**
 * Stateful, pure gesture recognizer fixing every original bug:
 * - Per-hand 3-finger tracking (never broken by a second hand) + 1.5s cooldown + progress readout
 * - Clap detection requires prior separation + 1.2s cooldown (no frame-spam)
 * - Immediate pinch air-drawing in ALL 6 modes (no 10s hidden delay) with hysteresis
 * - Hand absence cleanly decays intensities & resets open/fist states
 * - Two-hand Energy Orb charging + release detection
 */
export class GestureRecognizer {
  private readonly perHand: [PerHandInternal, PerHandInternal] = [
    createInitialPerHand(),
    createInitialPerHand(),
  ];

  private lastModeSwitchAt = -10;
  private lastClapAt = -10;
  private handsWereApart = true;
  private orbCharge = 0;
  private lastOrbCenter: Vec3 | null = null;

  static readonly MODE_SWITCH_HOLD_SEC = 0.65;
  static readonly MODE_SWITCH_COOLDOWN_SEC = 1.5;
  static readonly CLAP_COOLDOWN_SEC = 1.2;
  static readonly SURGE_COOLDOWN_SEC = 0.45;

  reset(): void {
    this.perHand[0] = createInitialPerHand();
    this.perHand[1] = createInitialPerHand();
    this.lastModeSwitchAt = -10;
    this.lastClapAt = -10;
    this.handsWereApart = true;
    this.orbCharge = 0;
    this.lastOrbCenter = null;
  }

  update(rawHands: RawHandInput[], dt: number, nowSec: number): GestureFrameResult {
    const safeDt = clamp(dt, 0.001, 0.1);
    const bySlot: [RawHandInput | null, RawHandInput | null] = [null, null];

    for (const h of rawHands) {
      if (h.landmarks.length === 21) {
        bySlot[h.slot] = h;
      }
    }

    const frames: [HandGestureFrame, HandGestureFrame] = [
      createEmptyHandFrame(0, this.perHand[0].intensity),
      createEmptyHandFrame(1, this.perHand[1].intensity),
    ];

    let maxSwitchHold = 0;
    let modeSwitchTriggered = false;
    let modeSwitchAnchor: Vec3 | null = null;

    for (const slot of [0, 1] as const) {
      const input = bySlot[slot];
      const st = this.perHand[slot];

      if (!input) {
        // Hand left the frame -> smoothly decay intensity & reset gesture latches
        st.intensity = damp(st.intensity, 0, 8.0, safeDt);
        st.surgeEnergy = damp(st.surgeEnergy, 0, 6.0, safeDt);
        st.wasOpen = false;
        st.wasFist = false;
        st.pinchActive = false;
        st.pinchHoldTimer = 0;
        st.threeFingerHoldSec = 0;
        st.lastPalm = null;
        st.velocity = { x: 0, y: 0, z: 0 };
        frames[slot] = createEmptyHandFrame(slot, st.intensity);
        continue;
      }

      const lm = input.landmarks;
      const palm = lm[9];
      const wrist = lm[0];
      const thumbTip = lm[4];
      const indexTip = lm[8];

      // Palm velocity (normalized units / sec, smoothed)
      if (st.lastPalm) {
        const rawVx = (palm.x - st.lastPalm.x) / safeDt;
        const rawVy = (palm.y - st.lastPalm.y) / safeDt;
        const rawVz = (palm.z - st.lastPalm.z) / safeDt;
        st.velocity.x = damp(st.velocity.x, clamp(rawVx, -4, 4), 16, safeDt);
        st.velocity.y = damp(st.velocity.y, clamp(rawVy, -4, 4), 16, safeDt);
        st.velocity.z = damp(st.velocity.z, clamp(rawVz, -4, 4), 16, safeDt);
      }
      st.lastPalm = { x: palm.x, y: palm.y, z: palm.z };
      const speed = Math.hypot(st.velocity.x, st.velocity.y);

      const extendedNonThumb = countExtendedNonThumbFingers(lm);
      const open = extendedNonThumb >= 3;
      const fist = extendedNonThumb === 0;

      // Pinch detection with hysteresis (works in all 6 modes, no 10s lock!)
      const handScale = Math.max(0.04, dist2D(palm, wrist));
      const pinchDist = dist2D(thumbTip, indexTip);
      const otherFingersOpen =
        (dist2D(lm[12], wrist) > dist2D(lm[10], wrist) * 1.04 ? 1 : 0) +
        (dist2D(lm[16], wrist) > dist2D(lm[14], wrist) * 1.04 ? 1 : 0) +
        (dist2D(lm[20], wrist) > dist2D(lm[18], wrist) * 1.04 ? 1 : 0);

      const enterThreshold = handScale * 0.36;
      const exitThreshold = handScale * 0.48;
      if (otherFingersOpen >= 1 && speed < 2.2) {
        if (!st.pinchActive && pinchDist < enterThreshold) {
          st.pinchActive = true;
          st.pinchHoldTimer = 0.08;
        } else if (st.pinchActive && pinchDist < exitThreshold) {
          st.pinchHoldTimer = 0.08;
        } else if (st.pinchActive) {
          st.pinchHoldTimer -= safeDt;
          if (st.pinchHoldTimer <= 0) st.pinchActive = false;
        }
      } else {
        st.pinchHoldTimer -= safeDt;
        if (st.pinchHoldTimer <= 0) st.pinchActive = false;
      }

      // Per-hand 3-finger switch pose with cooldown (fixes 2-hand conflict!)
      const threeFingerPose = isThreeFingerSwitchPose(lm) && !st.pinchActive;
      const canSwitch = nowSec - this.lastModeSwitchAt >= GestureRecognizer.MODE_SWITCH_COOLDOWN_SEC;
      if (threeFingerPose && canSwitch) {
        st.threeFingerHoldSec += safeDt;
        if (st.threeFingerHoldSec >= GestureRecognizer.MODE_SWITCH_HOLD_SEC) {
          modeSwitchTriggered = true;
          modeSwitchAnchor = { x: palm.x, y: palm.y, z: palm.z };
          this.lastModeSwitchAt = nowSec;
          this.perHand[0].threeFingerHoldSec = 0;
          this.perHand[1].threeFingerHoldSec = 0;
        }
      } else {
        st.threeFingerHoldSec = Math.max(0, st.threeFingerHoldSec - safeDt * 3.0);
      }
      maxSwitchHold = Math.max(maxSwitchHold, st.threeFingerHoldSec);

      // Intensity & surge transitions (frame-rate independent)
      const targetIntensity = open || st.pinchActive ? 1 : fist ? 0.35 : 0;
      st.intensity = damp(st.intensity, targetIntensity, 10.0, safeDt);

      let surgeTriggered = false;
      let supernovaTriggered = false;
      if (open && !st.wasOpen && nowSec - st.lastSurgeAt >= GestureRecognizer.SURGE_COOLDOWN_SEC) {
        surgeTriggered = true;
        supernovaTriggered = st.wasFist;
        st.surgeEnergy = 1.0;
        st.lastSurgeAt = nowSec;
      }
      st.surgeEnergy = damp(st.surgeEnergy, 0, 5.5, safeDt);

      st.wasOpen = open;
      st.wasFist = fist;

      frames[slot] = {
        slot,
        present: true,
        landmarks: lm,
        palmCenter: { x: palm.x, y: palm.y, z: palm.z },
        palmNormal: computePalmNormal(lm),
        indexTip: { x: indexTip.x, y: indexTip.y, z: indexTip.z },
        pinchPoint: {
          x: (thumbTip.x + indexTip.x) * 0.5,
          y: (thumbTip.y + indexTip.y) * 0.5,
          z: (thumbTip.z + indexTip.z) * 0.5,
        },
        velocity: { ...st.velocity },
        speed,
        isOpen: open,
        isFist: fist,
        isPinch: st.pinchActive,
        extendedNonThumb,
        intensity: clamp(st.intensity, 0, 1),
        surgeTriggered,
        supernovaTriggered,
        surgeEnergy: st.surgeEnergy,
      };
    }

    // Two-hand interactions: Clap Shockwave, Energy Orb, Inter-Hand Tesla Arc
    let clapTriggered = false;
    let clapCenter: Vec3 | null = null;
    let orbActive = false;
    let orbCenter: Vec3 | null = null;
    let orbReleased = false;
    let orbReleaseCenter: Vec3 | null = null;
    let interHandArcActive = false;

    const h0 = frames[0];
    const h1 = frames[1];
    if (h0.present && h1.present && h0.isOpen && h1.isOpen) {
      const palmDist = dist2D(h0.palmCenter, h1.palmCenter);
      const mid: Vec3 = {
        x: (h0.palmCenter.x + h1.palmCenter.x) * 0.5,
        y: (h0.palmCenter.y + h1.palmCenter.y) * 0.5,
        z: (h0.palmCenter.z + h1.palmCenter.z) * 0.5,
      };

      interHandArcActive = palmDist >= 0.12 && palmDist <= 0.78;

      if (palmDist > 0.24) {
        this.handsWereApart = true;
      }

      // Clap Shockwave (requires prior separation + cooldown)
      if (
        palmDist < 0.135 &&
        this.handsWereApart &&
        nowSec - this.lastClapAt >= GestureRecognizer.CLAP_COOLDOWN_SEC
      ) {
        clapTriggered = true;
        clapCenter = mid;
        this.lastClapAt = nowSec;
        this.handsWereApart = false;
        if (this.orbCharge > 0.35) {
          orbReleased = true;
          orbReleaseCenter = mid;
          this.orbCharge = 0;
        }
      }

      // Two-hand Energy Orb charging zone
      if (palmDist >= 0.15 && palmDist <= 0.42) {
        orbActive = true;
        orbCenter = mid;
        this.lastOrbCenter = mid;
        this.orbCharge = clamp(this.orbCharge + safeDt * 0.85, 0, 1);
      } else {
        if (this.orbCharge > 0.55 && palmDist > 0.46) {
          orbReleased = true;
          orbReleaseCenter = this.lastOrbCenter ?? mid;
          this.orbCharge = 0;
        } else {
          this.orbCharge = Math.max(0, this.orbCharge - safeDt * 1.4);
        }
      }
    } else {
      this.handsWereApart = true;
      if (this.orbCharge > 0.55 && this.lastOrbCenter) {
        orbReleased = true;
        orbReleaseCenter = this.lastOrbCenter;
        this.orbCharge = 0;
      } else {
        this.orbCharge = Math.max(0, this.orbCharge - safeDt * 1.8);
      }
    }

    return {
      hands: frames,
      anyHandOpen: h0.isOpen || h1.isOpen,
      modeSwitchProgress: clamp(
        maxSwitchHold / GestureRecognizer.MODE_SWITCH_HOLD_SEC,
        0,
        1
      ),
      modeSwitchTriggered,
      modeSwitchAnchor,
      clapTriggered,
      clapCenter,
      orbActive,
      orbCharge: this.orbCharge,
      orbCenter,
      orbReleased,
      orbReleaseCenter,
      interHandArcActive,
    };
  }
}
