import * as THREE from 'three';
import { damp, Vec3 } from './math';

/**
 * Generates an intricate procedural Doctor Strange-style Eldritch Rune Mandala CanvasTexture.
 * Zero external image dependencies; razor sharp with SRGBColorSpace + max anisotropy.
 */
function createMandalaTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.translate(cx, cy);

  // Warm gold/amber arcane strokes
  const drawCircle = (r: number, lineWidth: number, color: string, dash?: number[]) => {
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    if (dash) ctx.setLineDash(dash);
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  // Outer energy glow ring
  const outerGrad = ctx.createRadialGradient(0, 0, 185, 0, 0, 248);
  outerGrad.addColorStop(0, 'rgba(255, 160, 20, 0)');
  outerGrad.addColorStop(0.55, 'rgba(255, 190, 50, 0.35)');
  outerGrad.addColorStop(0.82, 'rgba(255, 240, 160, 0.9)');
  outerGrad.addColorStop(1, 'rgba(255, 110, 0, 0)');
  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 248, 0, Math.PI * 2);
  ctx.fill();

  // Concentric structural rings
  drawCircle(232, 4.5, '#fff4cc');
  drawCircle(222, 2.0, '#ffae2b');
  drawCircle(196, 3.0, '#ffd875');
  drawCircle(186, 1.5, '#ff8c1a', [8, 6]);
  drawCircle(138, 2.5, '#ffe08a');
  drawCircle(92, 2.0, '#ffaa22');
  drawCircle(52, 3.0, '#fff2c2');

  // Procedural arcane rune ticks around outer band
  ctx.strokeStyle = '#ffdf85';
  ctx.lineWidth = 2.2;
  const runeCount = 24;
  for (let i = 0; i < runeCount; i++) {
    const angle = (i / runeCount) * Math.PI * 2;
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(200, 0);
    ctx.lineTo(218, 0);
    // Geometric glyph strokes
    if (i % 3 === 0) {
      ctx.moveTo(204, -5);
      ctx.lineTo(214, 5);
      ctx.moveTo(214, -5);
      ctx.lineTo(204, 5);
    } else if (i % 3 === 1) {
      ctx.moveTo(205, -6);
      ctx.lineTo(216, 0);
      ctx.lineTo(205, 6);
    } else {
      ctx.moveTo(208, -7);
      ctx.lineTo(208, 7);
      ctx.moveTo(203, 0);
      ctx.lineTo(215, 0);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Dual overlapping sacred squares (8-point star)
  const drawPolygon = (sides: number, radius: number, rotOffset: number, width: number, color: string) => {
    ctx.save();
    ctx.rotate(rotOffset);
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const x = Math.cos(a) * radius;
      const y = Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  drawPolygon(4, 184, 0, 3.2, '#ffe49e');
  drawPolygon(4, 184, Math.PI / 4, 3.2, '#ffae2b');
  drawPolygon(3, 134, -Math.PI / 2, 2.4, '#fff0c2');
  drawPolygon(3, 134, Math.PI / 2, 2.4, '#ff981a');

  // Fine radial spokes
  ctx.strokeStyle = 'rgba(255, 200, 90, 0.55)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 54, Math.sin(a) * 54);
    ctx.lineTo(Math.cos(a) * 184, Math.sin(a) * 184);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createInnerSigilTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(size / 2, size / 2);

  // Bright core burst
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 120);
  g.addColorStop(0, 'rgba(255, 250, 220, 0.95)');
  g.addColorStop(0.28, 'rgba(255, 180, 40, 0.5)');
  g.addColorStop(0.65, 'rgba(255, 120, 10, 0.16)');
  g.addColorStop(1, 'rgba(255, 90, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 96;
    const y = Math.sin(a) * 96;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Composite 6-part 3D Eldritch Mandala Shield (Doctor Strange style) for Golden Mode.
 * Counter-rotating concentric rune discs, 3D metallic torus rings, geometric polygon wireframes,
 * and glowing orbital pips that physically tilt with the user's palm normal.
 */
export class EldritchShieldPair {
  readonly group = new THREE.Group();
  private readonly shields: Array<{
    root: THREE.Group;
    outerDisc: THREE.Mesh;
    innerDisc: THREE.Mesh;
    ringTorus: THREE.Mesh;
    hexFrame: THREE.LineLoop;
    diamondFrame: THREE.LineLoop;
    pips: THREE.Points;
    currentScale: number;
    targetQuat: THREE.Quaternion;
  }> = [];

  private readonly outerTex: THREE.CanvasTexture;
  private readonly innerTex: THREE.CanvasTexture;
  private readonly pipTex: THREE.CanvasTexture;
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];

  private readonly _normalVec = new THREE.Vector3();
  private readonly _zAxis = new THREE.Vector3(0, 0, 1);

  constructor(maxAnisotropy: number) {
    this.outerTex = createMandalaTexture(maxAnisotropy);
    this.innerTex = createInnerSigilTexture(maxAnisotropy);

    const outerGeo = new THREE.PlaneGeometry(3.0, 3.0);
    const innerGeo = new THREE.PlaneGeometry(1.75, 1.75);
    const torusGeo = new THREE.TorusGeometry(1.38, 0.022, 10, 48);

    const hexPts: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      hexPts.push(new THREE.Vector3(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0.06));
    }
    const hexGeo = new THREE.BufferGeometry().setFromPoints(hexPts);

    const diamondPts: THREE.Vector3[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      diamondPts.push(new THREE.Vector3(Math.cos(a) * 1.32, Math.sin(a) * 1.32, -0.05));
    }
    const diamondGeo = new THREE.BufferGeometry().setFromPoints(diamondPts);

    // 24 orbital glowing spark pips
    const pipPositions = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      pipPositions[i * 3] = Math.cos(a) * 1.48;
      pipPositions[i * 3 + 1] = Math.sin(a) * 1.48;
      pipPositions[i * 3 + 2] = (i % 2 === 0 ? 1 : -1) * 0.06;
    }
    const pipGeo = new THREE.BufferGeometry();
    pipGeo.setAttribute('position', new THREE.BufferAttribute(pipPositions, 3));

    this.sharedGeos.push(outerGeo, innerGeo, torusGeo, hexGeo, diamondGeo, pipGeo);

    const outerMat = new THREE.MeshBasicMaterial({
      map: this.outerTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      opacity: 0.95,
    });

    const innerMat = new THREE.MeshBasicMaterial({
      map: this.innerTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      opacity: 0.9,
    });

    const torusMat = new THREE.MeshStandardMaterial({
      color: 0xffc84a,
      emissive: 0xff8c14,
      emissiveIntensity: 1.6,
      metalness: 0.85,
      roughness: 0.18,
      transparent: true,
      opacity: 0.88,
    });

    const lineMat1 = new THREE.LineBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });

    const lineMat2 = new THREE.LineBasicMaterial({
      color: 0xff991f,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
    });

    // Soft radial glow sprite for orbital sparks (prevents hard WebGL square points)
    const pipCanvas = document.createElement('canvas');
    pipCanvas.width = 64;
    pipCanvas.height = 64;
    const pCtx = pipCanvas.getContext('2d')!;
    const pGrad = pCtx.createRadialGradient(32, 32, 0, 32, 32, 30);
    pGrad.addColorStop(0, 'rgba(255, 252, 230, 1)');
    pGrad.addColorStop(0.35, 'rgba(255, 200, 80, 0.85)');
    pGrad.addColorStop(1, 'rgba(255, 120, 0, 0)');
    pCtx.fillStyle = pGrad;
    pCtx.fillRect(0, 0, 64, 64);
    const pipTex = new THREE.CanvasTexture(pipCanvas);
    pipTex.colorSpace = THREE.SRGBColorSpace;
    this.pipTex = pipTex;

    const pipMat = new THREE.PointsMaterial({
      map: pipTex,
      color: 0xfff0b3,
      size: 0.22,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.sharedMats.push(outerMat, innerMat, torusMat, lineMat1, lineMat2, pipMat);

    for (let i = 0; i < 2; i++) {
      const root = new THREE.Group();
      const outerDisc = new THREE.Mesh(outerGeo, outerMat);
      const innerDisc = new THREE.Mesh(innerGeo, innerMat);
      innerDisc.position.z = 0.08;
      const ringTorus = new THREE.Mesh(torusGeo, torusMat);
      ringTorus.position.z = 0.04;
      const hexFrame = new THREE.LineLoop(hexGeo, lineMat1);
      const diamondFrame = new THREE.LineLoop(diamondGeo, lineMat2);
      const pips = new THREE.Points(pipGeo, pipMat);

      root.add(outerDisc, innerDisc, ringTorus, hexFrame, diamondFrame, pips);
      root.visible = false;
      root.scale.setScalar(0.001);
      this.group.add(root);

      this.shields.push({
        root,
        outerDisc,
        innerDisc,
        ringTorus,
        hexFrame,
        diamondFrame,
        pips,
        currentScale: 0,
        targetQuat: new THREE.Quaternion(),
      });
    }
  }

  update(
    active: boolean,
    hands: Array<{ present: boolean; worldPalm: Vec3; palmNormal: Vec3; intensity: number; surgeEnergy: number }>,
    dt: number,
    elapsed: number
  ): void {
    for (let i = 0; i < 2; i++) {
      const shield = this.shields[i];
      const hand = hands[i];
      const targetScale =
        active && hand && hand.present && hand.intensity > 0.08
          ? (0.72 + hand.intensity * 0.45 + hand.surgeEnergy * 0.28)
          : 0;

      shield.currentScale = damp(shield.currentScale, targetScale, 10, dt);

      if (shield.currentScale < 0.015) {
        shield.root.visible = false;
        continue;
      }

      shield.root.visible = true;
      if (hand && hand.present) {
        shield.root.position.set(
          damp(shield.root.position.x, hand.worldPalm.x, 18, dt),
          damp(shield.root.position.y, hand.worldPalm.y, 18, dt),
          damp(shield.root.position.z, hand.worldPalm.z + 0.35, 18, dt)
        );

        // Gently tilt the 3D shield with the hand's palm normal
        this._normalVec
          .set(hand.palmNormal.x * 0.45, -hand.palmNormal.y * 0.45, Math.max(0.55, Math.abs(hand.palmNormal.z)))
          .normalize();
        shield.targetQuat.setFromUnitVectors(this._zAxis, this._normalVec);
        shield.root.quaternion.slerp(shield.targetQuat, 1 - Math.exp(-8 * dt));
      }

      shield.root.scale.setScalar(shield.currentScale);

      // Counter-rotating sacred geometry layers
      const dir = i === 0 ? 1 : -1;
      shield.outerDisc.rotation.z = elapsed * 0.85 * dir;
      shield.innerDisc.rotation.z = -elapsed * 1.55 * dir;
      shield.hexFrame.rotation.z = elapsed * 1.15 * dir;
      shield.diamondFrame.rotation.z = -elapsed * 1.35 * dir;
      shield.pips.rotation.z = elapsed * 2.2 * dir;
      shield.ringTorus.rotation.z = elapsed * 0.4 * dir;
    }
  }

  dispose(): void {
    this.outerTex.dispose();
    this.innerTex.dispose();
    this.pipTex.dispose();
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
  }
}
