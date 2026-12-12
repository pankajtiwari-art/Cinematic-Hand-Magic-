import * as THREE from 'three';
import { Vec3 } from './math';

interface BoltSegment {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  life: number;
  maxLife: number;
  isCore: boolean;
}

const MAX_SEGMENTS = 1400;

/**
 * Zero-GC 3D Recursive Forked Lightning & Inter-Hand Tesla Coil Arc System.
 * Replaces slow Canvas 2D shadowBlur loops with crisp additive WebGL LineSegments.
 */
export class LightningSystem {
  readonly group = new THREE.Group();

  private readonly corePositions = new Float32Array(MAX_SEGMENTS * 6);
  private readonly coreColors = new Float32Array(MAX_SEGMENTS * 6);
  private readonly glowPositions = new Float32Array(MAX_SEGMENTS * 6);
  private readonly glowColors = new Float32Array(MAX_SEGMENTS * 6);

  private readonly coreGeo: THREE.BufferGeometry;
  private readonly glowGeo: THREE.BufferGeometry;
  private readonly coreMat: THREE.LineBasicMaterial;
  private readonly glowMat: THREE.LineBasicMaterial;
  private readonly coreLines: THREE.LineSegments;
  private readonly glowLines: THREE.LineSegments;

  private segments: BoltSegment[] = [];

  constructor() {
    this.coreGeo = new THREE.BufferGeometry();
    this.coreGeo.setAttribute('position', new THREE.BufferAttribute(this.corePositions, 3));
    this.coreGeo.setAttribute('color', new THREE.BufferAttribute(this.coreColors, 3));
    this.coreGeo.setDrawRange(0, 0);

    this.glowGeo = new THREE.BufferGeometry();
    this.glowGeo.setAttribute('position', new THREE.BufferAttribute(this.glowPositions, 3));
    this.glowGeo.setAttribute('color', new THREE.BufferAttribute(this.glowColors, 3));
    this.glowGeo.setDrawRange(0, 0);

    this.coreMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.glowMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.coreLines = new THREE.LineSegments(this.coreGeo, this.coreMat);
    this.coreLines.frustumCulled = false;
    this.glowLines = new THREE.LineSegments(this.glowGeo, this.glowMat);
    this.glowLines.frustumCulled = false;

    this.group.add(this.glowLines, this.coreLines);
  }

  private pushSegment(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    life: number,
    isCore: boolean
  ): void {
    if (this.segments.length >= MAX_SEGMENTS) {
      // Overwrite oldest slot via swap-pop style replacement
      this.segments[Math.floor(Math.random() * this.segments.length)] = {
        ax, ay, az, bx, by, bz, life, maxLife: life, isCore,
      };
      return;
    }
    this.segments.push({ ax, ay, az, bx, by, bz, life, maxLife: life, isCore });
  }

  /**
   * Spawns a forked fractal lightning bolt radiating outward from a fingertip or palm.
   */
  spawnForkedBolt(origin: Vec3, length = 2.6, maxDepth = 2): void {
    const dirAngle = Math.random() * Math.PI * 2;
    const end: Vec3 = {
      x: origin.x + Math.cos(dirAngle) * length,
      y: origin.y + Math.sin(dirAngle) * length + 0.45,
      z: origin.z + (Math.random() - 0.5) * 0.8,
    };
    this.subdivideArc(origin, end, 0.55, 4, 0.14, true);

    // Spawn 1-2 branching forks along the bolt
    if (maxDepth > 0) {
      const branches = 1 + Math.floor(Math.random() * 2);
      for (let b = 0; b < branches; b++) {
        const t = 0.28 + Math.random() * 0.45;
        const forkStart: Vec3 = {
          x: origin.x + (end.x - origin.x) * t,
          y: origin.y + (end.y - origin.y) * t,
          z: origin.z + (end.z - origin.z) * t,
        };
        const branchAngle = dirAngle + (Math.random() > 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.65);
        const branchLen = length * (0.38 + Math.random() * 0.3);
        const forkEnd: Vec3 = {
          x: forkStart.x + Math.cos(branchAngle) * branchLen,
          y: forkStart.y + Math.sin(branchAngle) * branchLen,
          z: forkStart.z + (Math.random() - 0.5) * 0.5,
        };
        this.subdivideArc(forkStart, forkEnd, 0.28, 3, 0.11, false);
      }
    }
  }

  /**
   * Spawns a high-voltage multi-strand Tesla Coil arc connecting BOTH open palms!
   */
  spawnInterHandArc(start: Vec3, end: Vec3, strands = 3): void {
    const dist = Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z);
    const jitter = Math.min(0.85, dist * 0.18);
    for (let s = 0; s < strands; s++) {
      this.subdivideArc(start, end, jitter * (s === 0 ? 0.75 : 1.15), 4, 0.085, s === 0);
    }
  }

  private subdivideArc(
    a: Vec3,
    b: Vec3,
    displacement: number,
    iterations: number,
    life: number,
    isCore: boolean
  ): void {
    if (iterations <= 0) {
      this.pushSegment(a.x, a.y, a.z, b.x, b.y, b.z, life, isCore);
      return;
    }

    const mid: Vec3 = {
      x: (a.x + b.x) * 0.5 + (Math.random() - 0.5) * displacement,
      y: (a.y + b.y) * 0.5 + (Math.random() - 0.5) * displacement,
      z: (a.z + b.z) * 0.5 + (Math.random() - 0.5) * displacement * 0.4,
    };

    this.subdivideArc(a, mid, displacement * 0.56, iterations - 1, life, isCore);
    this.subdivideArc(mid, b, displacement * 0.56, iterations - 1, life, isCore);
  }

  update(dt: number, tintRgb: [number, number, number] = [0.35, 0.85, 1.0]): void {
    let coreIdx = 0;
    let glowIdx = 0;

    for (let i = this.segments.length - 1; i >= 0; i--) {
      const seg = this.segments[i];
      seg.life -= dt;
      if (seg.life <= 0) {
        // O(1) swap-and-pop removal (no splice!)
        const last = this.segments.pop()!;
        if (i < this.segments.length) {
          this.segments[i] = last;
        }
        continue;
      }

      const alpha = Math.max(0, Math.min(1, seg.life / seg.maxLife));
      const flicker = 0.75 + Math.random() * 0.25;
      const intensity = alpha * flicker;

      if (seg.isCore && coreIdx < MAX_SEGMENTS) {
        const o = coreIdx * 6;
        this.corePositions[o] = seg.ax;
        this.corePositions[o + 1] = seg.ay;
        this.corePositions[o + 2] = seg.az;
        this.corePositions[o + 3] = seg.bx;
        this.corePositions[o + 4] = seg.by;
        this.corePositions[o + 5] = seg.bz;

        const r = Math.min(1, 0.88 + tintRgb[0] * 0.2) * intensity;
        const g = Math.min(1, 0.94 + tintRgb[1] * 0.15) * intensity;
        const b = Math.min(1, 0.98 + tintRgb[2] * 0.1) * intensity;

        this.coreColors[o] = r;
        this.coreColors[o + 1] = g;
        this.coreColors[o + 2] = b;
        this.coreColors[o + 3] = r;
        this.coreColors[o + 4] = g;
        this.coreColors[o + 5] = b;
        coreIdx++;
      }

      // Braided double-offset outer glow strands for thick electric plasma without shadowBlur
      for (let pass = 0; pass < 2 && glowIdx < MAX_SEGMENTS; pass++) {
        const o = glowIdx * 6;
        const spread = pass === 0 ? 0.05 : 0.1;
        const jx = (Math.random() - 0.5) * spread;
        const jy = (Math.random() - 0.5) * spread;
        this.glowPositions[o] = seg.ax + jx;
        this.glowPositions[o + 1] = seg.ay + jy;
        this.glowPositions[o + 2] = seg.az - 0.02 * (pass + 1);
        this.glowPositions[o + 3] = seg.bx + jx;
        this.glowPositions[o + 4] = seg.by + jy;
        this.glowPositions[o + 5] = seg.bz - 0.02 * (pass + 1);

        const gain = pass === 0 ? 1.0 : 0.65;
        const gr = tintRgb[0] * intensity * gain;
        const gg = tintRgb[1] * intensity * gain;
        const gb = tintRgb[2] * intensity * gain;

        this.glowColors[o] = gr;
        this.glowColors[o + 1] = gg;
        this.glowColors[o + 2] = gb;
        this.glowColors[o + 3] = gr;
        this.glowColors[o + 4] = gg;
        this.glowColors[o + 5] = gb;
        glowIdx++;
      }
    }

    this.coreGeo.setDrawRange(0, coreIdx * 2);
    this.glowGeo.setDrawRange(0, glowIdx * 2);
    (this.coreGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.coreGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    (this.glowGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.glowGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  clear(): void {
    this.segments.length = 0;
    this.coreGeo.setDrawRange(0, 0);
    this.glowGeo.setDrawRange(0, 0);
  }

  dispose(): void {
    this.coreGeo.dispose();
    this.glowGeo.dispose();
    this.coreMat.dispose();
    this.glowMat.dispose();
  }
}
