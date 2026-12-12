import * as THREE from 'three';
import { clamp, damp, Vec3 } from './math';

const PORTAL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PORTAL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);

    // Swirling dark dimensional core
    float swirl = sin(angle * 6.0 - uTime * 4.5 + r * 10.0) * 0.5 + 0.5;
    float innerVortex = smoothstep(0.84, 0.15, r) * (0.28 + swirl * 0.22);
    vec3 voidCol = mix(vec3(0.04, 0.015, 0.08), vec3(0.28, 0.09, 0.02), swirl) * innerVortex;

    // Blazing Sling-Ring fiery perimeter
    float rim = exp(-pow((r - 0.84) * 14.0, 2.0));
    float sparks = pow(sin(angle * 18.0 + uTime * 9.0) * 0.5 + 0.5, 3.0) * rim;
    float outerHalo = exp(-pow((r - 0.88) * 7.5, 2.0)) * 0.55;

    vec3 fireRim = mix(vec3(1.0, 0.36, 0.04), vec3(1.0, 0.94, 0.65), rim * 0.7 + sparks * 0.5);
    vec3 col = voidCol + fireRim * (rim * 1.3 + outerHalo + sparks * 0.85);
    float alpha = clamp((innerVortex * 0.85 + rim * 1.15 + outerHalo) * uIntensity, 0.0, 1.0);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Mode 7: 3D Doctor Strange Sling-Ring Dimensional Portal (composite 4-part Group).
 */
export class ArcanePortalVortex {
  readonly group = new THREE.Group();
  private readonly discMesh: THREE.Mesh;
  private readonly discMat: THREE.ShaderMaterial;
  private readonly outerRing: THREE.Mesh;
  private readonly innerRing: THREE.Mesh;
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private currentScale = 0;

  constructor() {
    const discGeo = new THREE.PlaneGeometry(4.2, 4.2);
    const outerRingGeo = new THREE.TorusGeometry(1.76, 0.055, 12, 56);
    const innerRingGeo = new THREE.TorusGeometry(1.56, 0.024, 10, 48);
    this.geos.push(discGeo, outerRingGeo, innerRingGeo);

    this.discMat = new THREE.ShaderMaterial({
      vertexShader: PORTAL_VERT,
      fragmentShader: PORTAL_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const outerMat = new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xff6b00,
      emissiveIntensity: 1.85,
      metalness: 0.6,
      roughness: 0.2,
      transparent: true,
      opacity: 0.9,
    });

    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffe6a3,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.mats.push(this.discMat, outerMat, innerMat);

    this.discMesh = new THREE.Mesh(discGeo, this.discMat);
    this.outerRing = new THREE.Mesh(outerRingGeo, outerMat);
    this.innerRing = new THREE.Mesh(innerRingGeo, innerMat);
    this.innerRing.position.z = 0.06;

    this.group.add(this.discMesh, this.outerRing, this.innerRing);
    this.group.visible = false;
  }

  update(
    active: boolean,
    center: Vec3 | null,
    targetRadiusScale: number,
    dt: number,
    elapsed: number,
    audioPulse: number
  ): void {
    const goal = active && center ? clamp(targetRadiusScale, 0.55, 1.55) + audioPulse * 0.22 : 0;
    this.currentScale = damp(this.currentScale, goal, 7.5, dt);

    if (this.currentScale < 0.02) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    if (center) {
      this.group.position.set(
        damp(this.group.position.x, center.x, 12, dt),
        damp(this.group.position.y, center.y, 12, dt),
        damp(this.group.position.z, center.z - 0.15, 12, dt)
      );
    }

    this.group.scale.setScalar(this.currentScale);
    this.discMat.uniforms.uTime.value = elapsed;
    this.discMat.uniforms.uIntensity.value = clamp(this.currentScale, 0, 1);

    this.outerRing.rotation.z = elapsed * 2.1;
    this.innerRing.rotation.z = -elapsed * 3.4;
    this.group.rotation.y = Math.sin(elapsed * 0.9) * 0.16;
  }

  dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}

/**
 * Mode 8: Twin-Hand 3D Plasma Energy Beam with animated travelling helix shock rings.
 */
export class PlasmaBeamSystem {
  readonly group = new THREE.Group();
  private readonly coreMesh: THREE.Mesh;
  private readonly sheathMesh: THREE.Mesh;
  private readonly rings: THREE.Mesh[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];

  private readonly _start = new THREE.Vector3();
  private readonly _end = new THREE.Vector3();
  private readonly _dir = new THREE.Vector3();
  private readonly _mid = new THREE.Vector3();
  private readonly _up = new THREE.Vector3(0, 1, 0);
  private readonly _quat = new THREE.Quaternion();

  private currentPower = 0;

  constructor() {
    const coreGeo = new THREE.CylinderGeometry(0.11, 0.11, 1, 14, 1, true);
    const sheathGeo = new THREE.CylinderGeometry(0.32, 0.32, 1, 16, 1, true);
    const ringGeo = new THREE.TorusGeometry(0.46, 0.025, 8, 28);
    ringGeo.rotateX(Math.PI / 2);
    this.geos.push(coreGeo, sheathGeo, ringGeo);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xe0ffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const sheathMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.mats.push(coreMat, sheathMat, ringMat);

    this.coreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.sheathMesh = new THREE.Mesh(sheathGeo, sheathMat);
    this.group.add(this.coreMesh, this.sheathMesh);

    for (let i = 0; i < 6; i++) {
      const r = new THREE.Mesh(ringGeo, ringMat);
      this.rings.push(r);
      this.group.add(r);
    }

    this.group.visible = false;
  }

  update(
    active: boolean,
    a: Vec3 | null,
    b: Vec3 | null,
    dt: number,
    elapsed: number,
    audioPulse: number
  ): void {
    const target = active && a && b ? 1 + audioPulse * 0.45 : 0;
    this.currentPower = damp(this.currentPower, target, 12, dt);

    if (this.currentPower < 0.03 || !a || !b) {
      this.group.visible = false;
      return;
    }

    this._start.set(a.x, a.y, a.z + 0.15);
    this._end.set(b.x, b.y, b.z + 0.15);
    this._dir.subVectors(this._end, this._start);
    const len = this._dir.length();
    if (len < 0.3) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    this._mid.addVectors(this._start, this._end).multiplyScalar(0.5);
    this._dir.normalize();
    this._quat.setFromUnitVectors(this._up, this._dir);

    this.group.position.copy(this._mid);
    this.group.quaternion.copy(this._quat);

    const pulse = (0.88 + Math.sin(elapsed * 26) * 0.16) * this.currentPower;
    this.coreMesh.scale.set(pulse, len, pulse);
    this.sheathMesh.scale.set(pulse * 1.15, len, pulse * 1.15);

    // Animate 6 plasma shock rings surging back & forth along the beam axis
    for (let i = 0; i < this.rings.length; i++) {
      const phase = ((elapsed * 1.85 + i / this.rings.length) % 1) - 0.5;
      const ring = this.rings[i];
      ring.position.set(0, phase * len, 0);
      const waveScale = (0.7 + Math.sin((phase + 0.5) * Math.PI) * 0.65) * pulse;
      ring.scale.setScalar(waveScale);
      ring.rotation.y = elapsed * 4.5 + i;
    }
  }

  dispose(): void {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}

/**
 * Feature #6: 3D Kinetic Orbital Satellites / Spell Runes orbiting around each active hand.
 * Uses a single InstancedMesh (zero draw-call overhead) with per-hand color tinting.
 */
export class KineticSatelliteSystem {
  readonly mesh: THREE.InstancedMesh;
  private readonly geo: THREE.OctahedronGeometry;
  private readonly mat: THREE.MeshStandardMaterial;
  private readonly _dummy = new THREE.Object3D();
  private readonly _color = new THREE.Color();
  private readonly scales = [0, 0];

  static readonly PER_HAND = 3;
  static readonly TOTAL = 6;

  constructor() {
    this.geo = new THREE.OctahedronGeometry(0.16, 0);
    this.mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x0a0d18,
      emissiveIntensity: 0.25,
      metalness: 0.32,
      roughness: 0.16,
      flatShading: true,
      transparent: true,
      opacity: 0.94,
    });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, KineticSatelliteSystem.TOTAL);
    this.mesh.frustumCulled = false;

    this._dummy.scale.setScalar(0);
    this._dummy.updateMatrix();
    for (let i = 0; i < KineticSatelliteSystem.TOTAL; i++) {
      this.mesh.setMatrixAt(i, this._dummy.matrix);
      this.mesh.setColorAt(i, this._color.set('#ffffff'));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(
    enabled: boolean,
    hands: Array<{
      present: boolean;
      worldPalm: Vec3;
      intensity: number;
      hexColor: string;
      speed: number;
    }>,
    dt: number,
    elapsed: number,
    audioPulse: number
  ): void {
    for (let hIdx = 0; hIdx < 2; hIdx++) {
      const h = hands[hIdx];
      const target = enabled && h && h.present && h.intensity > 0.12 ? 1 : 0;
      this.scales[hIdx] = damp(this.scales[hIdx], target, 9, dt);
      const s = this.scales[hIdx];

      this._color.set(h?.hexColor || '#ffffff');

      for (let k = 0; k < KineticSatelliteSystem.PER_HAND; k++) {
        const instIdx = hIdx * KineticSatelliteSystem.PER_HAND + k;
        if (s < 0.02 || !h) {
          this._dummy.scale.setScalar(0);
          this._dummy.updateMatrix();
          this.mesh.setMatrixAt(instIdx, this._dummy.matrix);
          continue;
        }

        const dir = hIdx === 0 ? 1 : -1;
        const speedMult = 1 + Math.min(2.2, h.speed * 0.9);
        const angle = elapsed * 2.2 * speedMult * dir + (k / KineticSatelliteSystem.PER_HAND) * Math.PI * 2;
        const radius = (1.15 + audioPulse * 0.35 + Math.sin(elapsed * 3 + k) * 0.12) * s;

        const ox = Math.cos(angle) * radius;
        const oy = Math.sin(angle) * radius * 0.65;
        const oz = Math.sin(angle * 1.5 + k) * 0.55;

        this._dummy.position.set(h.worldPalm.x + ox, h.worldPalm.y + oy, h.worldPalm.z + oz + 0.2);
        this._dummy.rotation.set(elapsed * 2.5 + k, elapsed * 3.1, angle);
        this._dummy.scale.setScalar((0.75 + audioPulse * 0.35) * s);
        this._dummy.updateMatrix();
        this.mesh.setMatrixAt(instIdx, this._dummy.matrix);
        this.mesh.setColorAt(instIdx, this._color);
      }
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
