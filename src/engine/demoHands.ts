import { RawHandInput } from './gestures';
import { Vec3 } from './math';

export interface DemoPointerState {
  active: boolean;
  /** Normalized viewport coords (0..1) */
  x: number;
  y: number;
  isDown: boolean;
  isPinching: boolean;
  isFist: boolean;
  clapPulseUntil: number;
  lastInteractionAt: number;
}

/**
 * Generates an anatomically proportioned 21-landmark hand skeleton around a palm center.
 * Used for Interactive Sandbox / Demo Mode when no webcam is active.
 */
export function buildSyntheticHand(
  palmX: number,
  palmY: number,
  palmZ: number,
  scale: number,
  pose: 'open' | 'fist' | 'pinch' | 'three',
  tiltAngle = 0,
  mirrorX = false,
  aspectRatio = 16 / 9
): Vec3[] {
  const dir = mirrorX ? -1 : 1;
  const cos = Math.cos(tiltAngle);
  const sin = Math.sin(tiltAngle);
  // Normalize X radius by viewport aspect so hands stay proportionally identical on 9:16 mobile & 16:9 desktop
  const xAspectComp = 1 / Math.max(0.45, aspectRatio);

  const localToWorld = (lx: number, ly: number, lz = 0): Vec3 => {
    const sx = lx * dir * scale;
    const sy = ly * scale;
    const rx = sx * cos - sy * sin;
    const ry = sx * sin + sy * cos;
    return {
      x: palmX + rx * xAspectComp,
      y: palmY + ry,
      z: palmZ + lz * scale,
    };
  };

  // Finger extension factors: [index, middle, ring, pinky]
  const ext =
    pose === 'fist'
      ? [0.18, 0.16, 0.16, 0.15]
      : pose === 'pinch'
        ? [0.65, 1.0, 0.96, 0.88]
        : pose === 'three'
          ? [1.0, 1.0, 0.95, 0.2]
          : [1.0, 1.0, 0.96, 0.86];

  const wrist = localToWorld(0, 0.55, 0);

  // Thumb
  const thumbCmc = localToWorld(-0.24, 0.36, -0.02);
  const thumbMcp = localToWorld(-0.42, 0.18, -0.04);
  const thumbIp = localToWorld(-0.54, 0.0, -0.05);
  const thumbTip =
    pose === 'pinch'
      ? localToWorld(-0.18, -0.42, -0.08)
      : pose === 'fist'
        ? localToWorld(-0.16, 0.02, -0.08)
        : localToWorld(-0.66, -0.18, -0.06);

  const buildFinger = (
    baseX: number,
    baseY: number,
    spreadX: number,
    length: number,
    factor: number,
    overrideTip?: Vec3
  ): [Vec3, Vec3, Vec3, Vec3] => {
    const mcp = localToWorld(baseX, baseY, 0);
    const pip = localToWorld(
      baseX + spreadX * 0.35 * (0.4 + 0.6 * factor),
      baseY - length * 0.42 * (0.45 + 0.55 * factor),
      -0.02 * (1 - factor)
    );
    const dip = localToWorld(
      baseX + spreadX * 0.68 * factor,
      baseY - length * 0.72 * factor,
      -0.06 * (1 - factor)
    );
    const tip =
      overrideTip ??
      localToWorld(
        baseX + spreadX * factor,
        baseY - length * factor,
        -0.1 * (1 - factor)
      );
    return [mcp, pip, dip, tip];
  };

  const indexTipPinch = pose === 'pinch' ? localToWorld(-0.16, -0.44, -0.08) : undefined;
  const index = buildFinger(-0.22, 0.0, -0.12, 0.78, ext[0], indexTipPinch);
  const middle = buildFinger(-0.04, -0.04, -0.02, 0.88, ext[1]);
  const ring = buildFinger(0.14, 0.0, 0.08, 0.8, ext[2]);
  const pinky = buildFinger(0.3, 0.08, 0.18, 0.65, ext[3]);

  return [
    wrist,
    thumbCmc, thumbMcp, thumbIp, thumbTip,
    ...index,
    ...middle,
    ...ring,
    ...pinky,
  ];
}

/**
 * Produces smooth dual-hand inputs for Interactive Sandbox / Demo Mode.
 * Automatically choreographs cinematic poses when idle, or obeys pointer/touch/keyboard input.
 */
export function sampleDemoHands(
  nowSec: number,
  pointer: DemoPointerState,
  aspectRatio = 16 / 9
): RawHandInput[] {
  const recentlyInteracted = pointer.active && nowSec - pointer.lastInteractionAt < 6.0;
  const clapping = nowSec < pointer.clapPulseUntil;
  const handScale = aspectRatio < 0.85 ? 0.125 : 0.175;

  if (clapping) {
    const cx = recentlyInteracted ? 1 - pointer.x : 0.5;
    const cy = recentlyInteracted ? pointer.y : 0.5;
    return [
      {
        slot: 0,
        landmarks: buildSyntheticHand(cx + 0.04, cy, 0, handScale, 'open', -0.2, false, aspectRatio),
      },
      {
        slot: 1,
        landmarks: buildSyntheticHand(cx - 0.04, cy, 0, handScale, 'open', 0.2, true, aspectRatio),
      },
    ];
  }

  if (recentlyInteracted) {
    const primaryX = 1 - pointer.x;
    const primaryY = pointer.y;
    const secondaryX = 1 - primaryX;
    const secondaryY = primaryY + Math.sin(nowSec * 2.2) * 0.03;

    const pose: 'open' | 'fist' | 'pinch' = pointer.isFist
      ? 'fist'
      : pointer.isPinching
        ? 'pinch'
        : 'open';

    return [
      {
        slot: 0,
        landmarks: buildSyntheticHand(
          primaryX,
          primaryY,
          pointer.isDown ? -0.08 : 0.02,
          pointer.isDown ? handScale * 1.12 : handScale,
          pose,
          (pointer.x - 0.5) * 0.45,
          false,
          aspectRatio
        ),
      },
      {
        slot: 1,
        landmarks: buildSyntheticHand(
          secondaryX,
          secondaryY,
          0.02,
          handScale,
          pointer.isFist ? 'fist' : 'open',
          -(pointer.x - 0.5) * 0.45,
          true,
          aspectRatio
        ),
      },
    ];
  }

  // Cinematic auto-choreography: orbits dual hands, charges energy orb, breathes naturally
  const cycle = nowSec % 12;
  const orbPhase = cycle > 6 && cycle < 9.5;
  const baseSpread = aspectRatio < 0.85 ? 0.19 : 0.22;
  const spread = orbPhase
    ? 0.135 + Math.sin(nowSec * 3.0) * 0.015
    : baseSpread + Math.sin(nowSec * 0.9) * 0.04;
  const lift = Math.sin(nowSec * 1.35) * 0.05;
  const sway = Math.cos(nowSec * 0.75) * 0.03;

  const leftX = 0.5 + spread + sway;
  const rightX = 0.5 - spread + sway;
  const leftY = 0.5 + lift;
  const rightY = 0.5 - lift * 0.7;

  return [
    {
      slot: 0,
      landmarks: buildSyntheticHand(leftX, leftY, -0.02, handScale, 'open', Math.sin(nowSec) * 0.2, false, aspectRatio),
    },
    {
      slot: 1,
      landmarks: buildSyntheticHand(rightX, rightY, -0.02, handScale, 'open', -Math.sin(nowSec) * 0.2, true, aspectRatio),
    },
  ];
}
