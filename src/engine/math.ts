export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CoverTransform {
  /** UV scale on X (<= 1 when video is wider than viewport) */
  uvScaleX: number;
  /** UV scale on Y (<= 1 when video is taller than viewport) */
  uvScaleY: number;
  /** UV offset on X to center crop */
  uvOffsetX: number;
  /** UV offset on Y to center crop */
  uvOffsetY: number;
}

/**
 * Computes object-fit: cover UV mapping so the camera feed NEVER stretches
 * on mobile portrait, 4:3, 16:9, or ultrawide displays.
 */
export function computeCoverTransform(
  videoWidth: number,
  videoHeight: number,
  viewWidth: number,
  viewHeight: number
): CoverTransform {
  if (videoWidth <= 0 || videoHeight <= 0 || viewWidth <= 0 || viewHeight <= 0) {
    return { uvScaleX: 1, uvScaleY: 1, uvOffsetX: 0, uvOffsetY: 0 };
  }

  const videoAspect = videoWidth / videoHeight;
  const viewAspect = viewWidth / viewHeight;

  if (viewAspect > videoAspect) {
    // Viewport is wider than video -> crop top/bottom
    const uvScaleY = videoAspect / viewAspect;
    return {
      uvScaleX: 1,
      uvScaleY,
      uvOffsetX: 0,
      uvOffsetY: (1 - uvScaleY) * 0.5,
    };
  } else {
    // Viewport is taller than video (e.g. mobile portrait) -> crop left/right
    const uvScaleX = viewAspect / videoAspect;
    return {
      uvScaleX,
      uvScaleY: 1,
      uvOffsetX: (1 - uvScaleX) * 0.5,
      uvOffsetY: 0,
    };
  }
}

/**
 * Projects a MediaPipe normalized landmark (0..1 in raw video space) into
 * viewport-normalized coordinates (0..1) matching the exact cover-cropped,
 * mirrored video backdrop.
 */
export function landmarkToViewport(
  nx: number,
  ny: number,
  cover: CoverTransform,
  mirrored = true
): { x: number; y: number } {
  const vx = (nx - cover.uvOffsetX) / cover.uvScaleX;
  const vy = (ny - cover.uvOffsetY) / cover.uvScaleY;
  return {
    x: mirrored ? 1 - vx : vx,
    y: vy,
  };
}

/**
 * Maps viewport-normalized coordinates (0..1) into Three.js world space
 * at the active hand plane (width = worldW, height = worldH, centered at 0,0).
 */
export function viewportToWorld(
  vx: number,
  vy: number,
  nz: number,
  worldWidth: number,
  worldHeight: number
): Vec3 {
  return {
    x: (vx - 0.5) * worldWidth,
    y: (0.5 - vy) * worldHeight,
    z: Math.max(-1.8, Math.min(1.8, -nz * 4.5)),
  };
}

/** Frame-rate independent exponential smoothing */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  if (dt <= 0) return current;
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * One Euro Filter (Casiez et al., CHI 2012)
 * Adaptive low-pass filter: rock-steady when still, near-zero lag during fast hand throws.
 */
export class OneEuroScalar {
  private prevX: number | null = null;
  private prevDx = 0;

  constructor(
    private readonly minCutoff = 1.6,
    private readonly beta = 0.08,
    private readonly dCutoff = 1.0
  ) {}

  private alpha(cutoff: number, dt: number): number {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / Math.max(dt, 1e-4));
  }

  filter(x: number, dt: number): number {
    if (this.prevX === null || dt <= 0) {
      this.prevX = x;
      this.prevDx = 0;
      return x;
    }

    const dx = (x - this.prevX) / Math.max(dt, 1e-4);
    const aD = this.alpha(this.dCutoff, dt);
    const edx = this.prevDx + aD * (dx - this.prevDx);
    this.prevDx = edx;

    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    const a = this.alpha(cutoff, dt);
    const filtered = this.prevX + a * (x - this.prevX);
    this.prevX = filtered;
    return filtered;
  }

  reset(): void {
    this.prevX = null;
    this.prevDx = 0;
  }
}

export class HandLandmarkSmoother {
  private readonly filters: Array<[OneEuroScalar, OneEuroScalar, OneEuroScalar]>;

  constructor(minCutoff = 1.8, beta = 0.25) {
    this.filters = Array.from({ length: 21 }, () => [
      new OneEuroScalar(minCutoff, beta),
      new OneEuroScalar(minCutoff, beta),
      new OneEuroScalar(minCutoff, beta * 0.6),
    ]);
  }

  smooth(raw: Vec3[], dt: number): Vec3[] {
    return raw.map((pt, i) => {
      const f = this.filters[i];
      if (!f) return pt;
      return {
        x: f[0].filter(pt.x, dt),
        y: f[1].filter(pt.y, dt),
        z: f[2].filter(pt.z, dt),
      };
    });
  }

  reset(): void {
    for (const [fx, fy, fz] of this.filters) {
      fx.reset();
      fy.reset();
      fz.reset();
    }
  }
}
