import * as THREE from 'three';
import { clamp, damp, Vec3 } from './math';
import { HandPalette, MODE_CONFIGS, PowerMode } from './modes';

const MAX_POOL = 4800;
const MAX_SHARDS = 120;
const MAX_SHOCKWAVES = 6;

const PARTICLE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aLife;
  attribute float aShape;
  attribute vec3 aColorCore;
  attribute vec3 aColorEdge;

  uniform float uPixelRatio;

  varying float vLife;
  varying float vShape;
  varying vec3 vColorCore;
  varying vec3 vColorEdge;

  void main() {
    vLife = aLife;
    vShape = aShape;
    vColorCore = aColorCore;
    vColorEdge = aColorEdge;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float sizeAtten = 280.0 / max(1.0, -mvPosition.z);
    gl_PointSize = clamp(aSize * uPixelRatio * sizeAtten, 1.0, 140.0);
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  varying float vLife;
  varying float vShape;
  varying vec3 vColorCore;
  varying vec3 vColorEdge;

  void main() {
    if (vLife <= 0.005) discard;

    vec2 uv = gl_PointCoord - 0.5;
    float dist = length(uv);
    if (dist > 0.5) discard;

    float alpha = 0.0;
    float coreMix = 0.0;

    if (vShape < 0.5) {
      // 0: Fiery soft plasma / flame puff
      float falloff = smoothstep(0.5, 0.0, dist);
      alpha = pow(falloff, 1.75);
      coreMix = smoothstep(0.32, 0.0, dist);
    } else if (vShape < 1.5) {
      // 1: Crisp 4-point diamond star / crystalline glint
      float star = max(
        0.0,
        1.0 - (abs(uv.x) * 4.5 + abs(uv.y) * 1.4)
      ) + max(
        0.0,
        1.0 - (abs(uv.y) * 4.5 + abs(uv.x) * 1.4)
      );
      float halo = smoothstep(0.5, 0.0, dist) * 0.55;
      alpha = clamp(star * 0.85 + halo, 0.0, 1.0);
      coreMix = smoothstep(0.24, 0.0, dist);
    } else if (vShape < 2.5) {
      // 2: Bioluminescent firefly / glowing petal
      float orb = smoothstep(0.5, 0.08, dist);
      float hot = smoothstep(0.2, 0.0, dist);
      alpha = pow(orb, 2.0) * 0.7 + hot * 0.65;
      coreMix = hot;
    } else {
      // 3: Nebula stardust / ringed orb
      float soft = smoothstep(0.5, 0.0, dist);
      float ring = exp(-pow((dist - 0.26) * 12.0, 2.0)) * 0.45;
      alpha = clamp(pow(soft, 1.9) + ring, 0.0, 1.0);
      coreMix = smoothstep(0.26, 0.0, dist);
    }

    vec3 col = mix(vColorEdge, vColorCore, clamp(coreMix * 0.85 + vLife * 0.15, 0.0, 1.0));
    float fade = smoothstep(0.0, 0.22, vLife) * clamp(vLife, 0.0, 1.0);
    gl_FragColor = vec4(col * (0.95 + coreMix * 0.3), alpha * fade * 0.68);
  }
`;

const SHOCKWAVE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHOCKWAVE_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float ringRadius = uProgress;
    float thickness = mix(0.14, 0.04, uProgress);
    float ring = exp(-pow((r - ringRadius) / max(0.005, thickness), 2.0));
    float innerRing = exp(-pow((r - ringRadius * 0.78) / max(0.005, thickness * 0.65), 2.0)) * 0.45;
    float fade = (1.0 - uProgress) * (1.0 - uProgress);

    float intensity = (ring + innerRing) * fade;
    if (intensity < 0.01) discard;
    gl_FragColor = vec4(mix(uColor, vec3(1.0), ring * 0.65), intensity * 1.1);
  }
`;

interface IceShard {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  scale: number;
  life: number;
  maxLife: number;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  progress: number;
  speed: number;
  maxScale: number;
}

/**
 * Zero-GC WebGL2 GPU Particle Pool + 3D Instanced Ice Shards + Expanding Shockwave Rings
 * + Composite 3D Two-Hand Energy Orb (Kamehameha Core) + Persistent Air-Draw Calligraphy Trails.
 */
export class MagicParticleSystem {
  readonly group = new THREE.Group();

  // Struct-of-arrays particle pool (zero per-frame allocations)
  private readonly positions = new Float32Array(MAX_POOL * 3);
  private readonly velocities = new Float32Array(MAX_POOL * 3);
  private readonly sizes = new Float32Array(MAX_POOL);
  private readonly lives = new Float32Array(MAX_POOL);
  private readonly decays = new Float32Array(MAX_POOL);
  private readonly shapes = new Float32Array(MAX_POOL);
  private readonly colorCores = new Float32Array(MAX_POOL * 3);
  private readonly colorEdges = new Float32Array(MAX_POOL * 3);
  private readonly flags = new Uint8Array(MAX_POOL); // bit 0: isPersistentTrail, bit 1: handSlot
  private readonly seeds = new Float32Array(MAX_POOL);

  private writeCursor = 0;
  private activeBudget = 3200;
  private activeCountEstimate = 0;

  private readonly pointsGeo: THREE.BufferGeometry;
  private readonly pointsMat: THREE.ShaderMaterial;
  private readonly pointsMesh: THREE.Points;

  // 3D Instanced Crystalline Ice Shards (Fire & Ice right hand)
  private readonly shards: IceShard[] = [];
  private readonly shardMesh: THREE.InstancedMesh;
  private readonly shardGeo: THREE.OctahedronGeometry;
  private readonly shardMat: THREE.MeshStandardMaterial;
  private shardCursor = 0;
  private readonly _dummy = new THREE.Object3D();

  // Expanding 3D Shockwave Rings
  private readonly shockwaves: ShockwaveSlot[] = [];
  private readonly shockGeo: THREE.PlaneGeometry;

  // Composite 3D Two-Hand Energy Orb (Kamehameha Core)
  private readonly orbGroup = new THREE.Group();
  private readonly orbCoreMesh: THREE.Mesh;
  private readonly orbShellMesh: THREE.Mesh;
  private readonly orbRing1: THREE.Mesh;
  private readonly orbRing2: THREE.Mesh;
  private readonly orbCoreMat: THREE.MeshBasicMaterial;
  private readonly orbShellMat: THREE.MeshStandardMaterial;
  private readonly orbRingMat: THREE.MeshBasicMaterial;
  private readonly orbGeos: THREE.BufferGeometry[] = [];
  private orbScaleCurrent = 0;

  constructor(pixelRatio: number) {
    // Initialize all particles dead
    this.lives.fill(0);
    for (let i = 0; i < MAX_POOL; i++) {
      this.seeds[i] = Math.random() * 100;
      this.positions[i * 3 + 2] = -999;
    }

    this.pointsGeo = new THREE.BufferGeometry();
    this.pointsGeo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.pointsGeo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    this.pointsGeo.setAttribute('aLife', new THREE.BufferAttribute(this.lives, 1));
    this.pointsGeo.setAttribute('aShape', new THREE.BufferAttribute(this.shapes, 1));
    this.pointsGeo.setAttribute('aColorCore', new THREE.BufferAttribute(this.colorCores, 3));
    this.pointsGeo.setAttribute('aColorEdge', new THREE.BufferAttribute(this.colorEdges, 3));

    this.pointsMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      uniforms: {
        uPixelRatio: { value: pixelRatio },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.pointsMesh = new THREE.Points(this.pointsGeo, this.pointsMat);
    this.pointsMesh.frustumCulled = false;
    this.group.add(this.pointsMesh);

    // 3D Instanced Ice Shards
    this.shardGeo = new THREE.OctahedronGeometry(0.14, 0);
    this.shardGeo.scale(0.65, 1.65, 0.65);
    this.shardMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 1.15,
      metalness: 0.4,
      roughness: 0.14,
      transparent: true,
      opacity: 0.9,
    });
    this.shardMesh = new THREE.InstancedMesh(this.shardGeo, this.shardMat, MAX_SHARDS);
    this.shardMesh.frustumCulled = false;

    this._dummy.scale.setScalar(0);
    this._dummy.updateMatrix();
    for (let i = 0; i < MAX_SHARDS; i++) {
      this.shards.push({
        active: false,
        x: 0, y: 0, z: -999,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0,
        scale: 0,
        life: 0,
        maxLife: 1,
      });
      this.shardMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.shardMesh);

    // Expanding 3D Shockwaves
    this.shockGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: SHOCKWAVE_VERT,
        fragmentShader: SHOCKWAVE_FRAG,
        uniforms: {
          uProgress: { value: 0 },
          uColor: { value: new THREE.Color(0x60e6ff) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.shockGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.shockwaves.push({
        mesh,
        mat,
        active: false,
        progress: 0,
        speed: 1.5,
        maxScale: 9,
      });
    }

    // Composite 4-part Two-Hand Energy Orb (Kamehameha Core)
    const coreGeo = new THREE.IcosahedronGeometry(0.42, 2);
    const shellGeo = new THREE.IcosahedronGeometry(0.68, 2);
    const ringGeo1 = new THREE.TorusGeometry(0.88, 0.024, 10, 40);
    const ringGeo2 = new THREE.TorusGeometry(1.06, 0.018, 10, 40);
    this.orbGeos.push(coreGeo, shellGeo, ringGeo1, ringGeo2);

    this.orbCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.orbShellMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.2,
      metalness: 0.2,
      roughness: 0.15,
      wireframe: true,
      transparent: true,
      opacity: 0.72,
    });
    this.orbRingMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.orbCoreMesh = new THREE.Mesh(coreGeo, this.orbCoreMat);
    this.orbShellMesh = new THREE.Mesh(shellGeo, this.orbShellMat);
    this.orbRing1 = new THREE.Mesh(ringGeo1, this.orbRingMat);
    this.orbRing2 = new THREE.Mesh(ringGeo2, this.orbRingMat);
    this.orbRing2.rotation.x = Math.PI * 0.42;

    this.orbGroup.add(this.orbCoreMesh, this.orbShellMesh, this.orbRing1, this.orbRing2);
    this.orbGroup.visible = false;
    this.group.add(this.orbGroup);
  }

  setBudget(budget: number): void {
    this.activeBudget = clamp(Math.floor(budget), 600, MAX_POOL);
  }

  setPixelRatio(pr: number): void {
    this.pointsMat.uniforms.uPixelRatio.value = pr;
  }

  getActiveCount(): number {
    return this.activeCountEstimate;
  }

  spawnParticle(
    pos: Vec3,
    vel: Vec3,
    palette: HandPalette,
    options: {
      size?: number;
      decay?: number;
      shape?: number;
      isTrail?: boolean;
      handSlot?: 0 | 1;
    } = {}
  ): void {
    // Find slot within active budget
    const idx = this.writeCursor % this.activeBudget;
    this.writeCursor = (this.writeCursor + 1) % this.activeBudget;

    const i3 = idx * 3;
    this.positions[i3] = pos.x;
    this.positions[i3 + 1] = pos.y;
    this.positions[i3 + 2] = pos.z;

    this.velocities[i3] = vel.x;
    this.velocities[i3 + 1] = vel.y;
    this.velocities[i3 + 2] = vel.z;

    this.sizes[idx] = options.size ?? 0.35;
    this.lives[idx] = 1.0;
    this.decays[idx] = options.decay ?? 1.1;
    this.shapes[idx] = options.shape ?? 0;

    this.colorCores[i3] = palette.core[0];
    this.colorCores[i3 + 1] = palette.core[1];
    this.colorCores[i3 + 2] = palette.core[2];

    this.colorEdges[i3] = palette.mid[0] * 0.65 + palette.edge[0] * 0.35;
    this.colorEdges[i3 + 1] = palette.mid[1] * 0.65 + palette.edge[1] * 0.35;
    this.colorEdges[i3 + 2] = palette.mid[2] * 0.65 + palette.edge[2] * 0.35;

    const trailBit = options.isTrail ? 1 : 0;
    const slotBit = (options.handSlot ?? 0) << 1;
    this.flags[idx] = trailBit | slotBit;
  }

  spawnBurst(
    origin: Vec3,
    palette: HandPalette,
    count: number,
    speedMin: number,
    speedMax: number,
    shape = 1,
    handSlot: 0 | 1 = 0
  ): void {
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI * 0.85;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      this.spawnParticle(
        {
          x: origin.x + (Math.random() - 0.5) * 0.25,
          y: origin.y + (Math.random() - 0.5) * 0.25,
          z: origin.z + (Math.random() - 0.5) * 0.25,
        },
        {
          x: Math.cos(theta) * Math.cos(phi) * speed,
          y: Math.sin(theta) * Math.cos(phi) * speed,
          z: Math.sin(phi) * speed * 0.6,
        },
        palette,
        {
          size: 0.26 + Math.random() * 0.42,
          decay: 0.95 + Math.random() * 0.65,
          shape,
          handSlot,
        }
      );
    }
  }

  spawnIceShard(origin: Vec3, inheritVel: Vec3): void {
    const slot = this.shards[this.shardCursor];
    this.shardCursor = (this.shardCursor + 1) % MAX_SHARDS;

    slot.active = true;
    slot.x = origin.x + (Math.random() - 0.5) * 0.4;
    slot.y = origin.y + (Math.random() - 0.5) * 0.4;
    slot.z = origin.z + (Math.random() - 0.5) * 0.35;
    slot.vx = inheritVel.x * 0.45 + (Math.random() - 0.5) * 1.4;
    slot.vy = inheritVel.y * 0.45 + 0.5 + Math.random() * 1.6;
    slot.vz = (Math.random() - 0.5) * 1.2;
    slot.rx = Math.random() * Math.PI * 2;
    slot.ry = Math.random() * Math.PI * 2;
    slot.rz = Math.random() * Math.PI * 2;
    slot.vrx = (Math.random() - 0.5) * 5.0;
    slot.vry = (Math.random() - 0.5) * 5.0;
    slot.scale = 0.55 + Math.random() * 0.85;
    slot.maxLife = 0.75 + Math.random() * 0.55;
    slot.life = slot.maxLife;
  }

  spawnShockwave(origin: Vec3, hexColor: string, maxScale = 10, speed = 1.75): void {
    const slot = this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    slot.active = true;
    slot.progress = 0;
    slot.speed = speed;
    slot.maxScale = maxScale;
    slot.mat.uniforms.uColor.value.set(hexColor);
    slot.mat.uniforms.uProgress.value = 0;
    slot.mesh.position.set(origin.x, origin.y, origin.z + 0.2);
    slot.mesh.scale.setScalar(maxScale);
    slot.mesh.visible = true;
  }

  clearTrails(): void {
    for (let i = 0; i < MAX_POOL; i++) {
      if ((this.flags[i] & 1) !== 0) {
        this.lives[i] = 0;
        this.positions[i * 3 + 2] = -999;
      }
    }
    (this.pointsGeo.attributes.aLife as THREE.BufferAttribute).needsUpdate = true;
    (this.pointsGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  clearShards(): void {
    this._dummy.scale.setScalar(0);
    this._dummy.updateMatrix();
    for (let i = 0; i < MAX_SHARDS; i++) {
      this.shards[i].active = false;
      this.shards[i].life = 0;
      this.shardMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
  }

  update(
    mode: PowerMode,
    dt: number,
    elapsed: number,
    handCenters: Array<{ present: boolean; worldPalm: Vec3; isFist: boolean; isOpen: boolean }>,
    orb: { active: boolean; charge: number; worldCenter: Vec3 | null; accentHex: string }
  ): void {
    const cfg = MODE_CONFIGS[mode].physics;
    const dragFactor = Math.exp(-cfg.drag * dt);
    let alive = 0;

    for (let i = 0; i < this.activeBudget; i++) {
      let life = this.lives[i];
      if (life <= 0) continue;

      const isTrail = (this.flags[i] & 1) !== 0;
      const slotIdx = (this.flags[i] >> 1) & 1;

      life -= this.decays[i] * dt;
      if (life <= 0) {
        this.lives[i] = 0;
        this.positions[i * 3 + 2] = -999;
        continue;
      }

      alive++;
      this.lives[i] = life;

      const i3 = i * 3;
      let px = this.positions[i3];
      let py = this.positions[i3 + 1];
      let pz = this.positions[i3 + 2];

      if (!isTrail) {
        let vx = this.velocities[i3];
        let vy = this.velocities[i3 + 1];
        let vz = this.velocities[i3 + 2];

        const seed = this.seeds[i];

        // Analytical curl-like turbulence
        const turbX = Math.sin(py * 1.4 + elapsed * 3.1 + seed) * cfg.turbulence;
        const turbY = Math.cos(px * 1.4 - elapsed * 2.6 + seed) * cfg.turbulence * 0.55;
        vx += turbX * dt;
        vy += (cfg.buoyancy + turbY) * dt;

        // Mode-specific gravity wells & opposing magnetic swirls
        const hand = handCenters[slotIdx];
        if (hand && hand.present) {
          const dx = hand.worldPalm.x - px;
          const dy = hand.worldPalm.y - py;
          const distSq = dx * dx + dy * dy + 0.15;

          if (mode === 'cosmic' || mode === 'shadow_void') {
            // Fist compresses particles rapidly inward into a singularity; Open orbits them!
            const pull = hand.isFist ? 14.0 : 2.2;
            const invDist = 1 / Math.sqrt(distSq);
            const swirlDir = slotIdx === 0 ? 1 : -1;
            vx += (dx * invDist * pull - dy * invDist * cfg.swirl * swirlDir) * dt;
            vy += (dy * invDist * pull + dx * invDist * cfg.swirl * swirlDir) * dt;
          } else if (mode === 'red_blue' || mode === 'golden' || mode === 'portal') {
            const invDist = 1 / Math.sqrt(distSq);
            const swirlDir = slotIdx === 0 ? 1 : -1;
            vx += -dy * invDist * cfg.swirl * swirlDir * dt * 0.7;
            vy += dx * invDist * cfg.swirl * swirlDir * dt * 0.7;
          }
        }

        // Fire & Ice: right hand frost drifts gently upward/outward instead of rising like flames
        if (mode === 'fire_ice' && slotIdx === 1) {
          vy -= cfg.buoyancy * 0.75 * dt;
        }

        vx *= dragFactor;
        vy *= dragFactor;
        vz *= dragFactor;

        px += vx * dt;
        py += vy * dt;
        pz += vz * dt;

        this.velocities[i3] = vx;
        this.velocities[i3 + 1] = vy;
        this.velocities[i3 + 2] = vz;
        this.positions[i3] = px;
        this.positions[i3 + 1] = py;
        this.positions[i3 + 2] = pz;
      } else {
        // Persistent air-drawn calligraphy trails shimmer gently in space
        this.positions[i3] = px + Math.sin(elapsed * 2.5 + this.seeds[i]) * 0.08 * dt;
        this.positions[i3 + 1] = py + Math.cos(elapsed * 2.1 + this.seeds[i]) * 0.08 * dt;
      }
    }

    this.activeCountEstimate = alive;
    (this.pointsGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.pointsGeo.attributes.aLife as THREE.BufferAttribute).needsUpdate = true;
    (this.pointsGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.pointsGeo.attributes.aShape as THREE.BufferAttribute).needsUpdate = true;
    (this.pointsGeo.attributes.aColorCore as THREE.BufferAttribute).needsUpdate = true;
    (this.pointsGeo.attributes.aColorEdge as THREE.BufferAttribute).needsUpdate = true;

    // Update 3D Instanced Ice Shards
    let shardsDirty = false;
    for (let i = 0; i < MAX_SHARDS; i++) {
      const s = this.shards[i];
      if (!s.active) continue;
      shardsDirty = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.shardMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy -= 1.2 * dt; // subtle crystal gravity
      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;

      const t = s.life / s.maxLife;
      const curScale = s.scale * Math.sin(t * Math.PI);
      this._dummy.position.set(s.x, s.y, s.z);
      this._dummy.rotation.set(s.rx, s.ry, s.rz);
      this._dummy.scale.setScalar(Math.max(0.001, curScale));
      this._dummy.updateMatrix();
      this.shardMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (shardsDirty) {
      this.shardMesh.instanceMatrix.needsUpdate = true;
    }

    // Update Expanding Shockwave Rings
    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.progress += sw.speed * dt;
      if (sw.progress >= 1) {
        sw.active = false;
        sw.mesh.visible = false;
      } else {
        sw.mat.uniforms.uProgress.value = sw.progress;
      }
    }

    // Update Two-Hand Energy Orb (Kamehameha Core)
    const targetOrbScale = orb.active && orb.worldCenter ? 0.35 + orb.charge * 1.15 : 0;
    this.orbScaleCurrent = damp(this.orbScaleCurrent, targetOrbScale, 12, dt);

    if (this.orbScaleCurrent > 0.02 && orb.worldCenter) {
      this.orbGroup.visible = true;
      this.orbGroup.position.set(
        damp(this.orbGroup.position.x, orb.worldCenter.x, 16, dt),
        damp(this.orbGroup.position.y, orb.worldCenter.y, 16, dt),
        damp(this.orbGroup.position.z, orb.worldCenter.z + 0.3, 16, dt)
      );
      const pulse = 1 + Math.sin(elapsed * 18) * 0.06 * orb.charge;
      this.orbGroup.scale.setScalar(this.orbScaleCurrent * pulse);

      this.orbShellMat.color.set(orb.accentHex);
      this.orbShellMat.emissive.set(orb.accentHex);
      this.orbRingMat.color.set(orb.accentHex);

      this.orbShellMesh.rotation.x = elapsed * 2.4;
      this.orbShellMesh.rotation.y = elapsed * 3.1;
      this.orbRing1.rotation.z = elapsed * 4.2;
      this.orbRing1.rotation.x = Math.sin(elapsed * 2.0) * 0.55;
      this.orbRing2.rotation.y = -elapsed * 3.8;
      this.orbRing2.rotation.z = elapsed * 1.9;
    } else if (this.orbScaleCurrent <= 0.02) {
      this.orbGroup.visible = false;
    }
  }

  dispose(): void {
    this.pointsGeo.dispose();
    this.pointsMat.dispose();
    this.shardGeo.dispose();
    this.shardMat.dispose();
    this.shockGeo.dispose();
    this.shockwaves.forEach((s) => s.mat.dispose());
    this.orbGeos.forEach((g) => g.dispose());
    this.orbCoreMat.dispose();
    this.orbShellMat.dispose();
    this.orbRingMat.dispose();
  }
}
