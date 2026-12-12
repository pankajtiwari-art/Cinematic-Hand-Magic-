import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { ArcanePortalVortex, KineticSatelliteSystem, PlasmaBeamSystem } from './arcaneVfx';
import { ProceduralAudioEngine } from './audioEngine';
import { ComboState, SpellComboTracker, SpellEventType } from './comboTracker';
import { DemoPointerState, sampleDemoHands } from './demoHands';
import { EldritchShieldPair } from './eldritchShield';
import { GestureRecognizer, HAND_CONNECTIONS, RawHandInput } from './gestures';
import { HandTracker } from './handTracker';
import { LightningSystem } from './lightningSystem';
import {
  clamp,
  computeCoverTransform,
  CoverTransform,
  damp,
  landmarkToViewport,
  Vec3,
  viewportToWorld,
} from './math';
import {
  AtmospherePreset,
  BrushStyle,
  getNextMode,
  MODE_CONFIGS,
  MODE_ORDER,
  PowerMode,
  QualityPreset,
  resolveHandPalette,
} from './modes';
import { MagicParticleSystem } from './particleSystem';
import { CanvasMediaRecorder } from './recorder';

export type InputSource = 'camera' | 'demo';
export type BackdropLevel = 'dark' | 'balanced' | 'clear';
export type CameraFacing = 'user' | 'environment';

export interface SceneTelemetry {
  fps: number;
  activeParticles: number;
  handsDetected: number;
  modeSwitchProgress: number;
  orbCharge: number;
  isRecording: boolean;
  recordingSec: number;
  effectiveQuality: 'low' | 'high' | 'ultra';
  activeGestureLabel: string;
  combo: ComboState;
  micEnergy: number;
  fusionActive: boolean;
}

export interface MagicEngineCallbacks {
  onModeChange: (mode: PowerMode) => void;
  onTelemetry: (telemetry: SceneTelemetry) => void;
  onCameraError: (message: string) => void;
  onLoadingStage: (stage: string | null) => void;
}

const BACKDROP_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BACKDROP_FRAG = /* glsl */ `
  uniform sampler2D uVideoTex;
  uniform float uHasVideo;
  uniform float uMirrored;
  uniform float uVideoGain;
  uniform vec3 uAtmosphereTint;
  uniform float uTimeFrozen;
  uniform vec2 uUvScale;
  uniform vec2 uUvOffset;
  uniform float uTime;
  uniform float uFlash;
  uniform vec3 uAccent;
  uniform vec2 uHand0Uv;
  uniform float uHand0Int;
  uniform vec3 uHand0Col;
  uniform vec2 uHand1Uv;
  uniform float uHand1Int;
  uniform vec3 uHand1Col;

  varying vec2 vUv;

  void main() {
    vec3 col;
    if (uHasVideo > 0.5) {
      vec2 baseUv = uMirrored > 0.5 ? vec2(1.0 - vUv.x, vUv.y) : vUv;
      vec2 sampleUv = baseUv * uUvScale + uUvOffset;
      vec3 raw = texture2D(uVideoTex, sampleUv).rgb;
      // Exact sRGB -> linear conversion capped strictly below 0.80 bloom threshold
      // so face & hands remain crystal-clear and never wash out under UnrealBloomPass!
      vec3 linearCam = pow(max(raw, vec3(0.0)), vec3(2.2));
      col = min(linearCam * uVideoGain * uAtmosphereTint, vec3(0.70));
    } else {
      vec2 centered = vUv - 0.5;
      float radial = length(centered * vec2(1.35, 1.0));
      vec3 baseDark = vec3(0.022, 0.028, 0.048) * uAtmosphereTint;
      vec3 horizonTint = uAccent * 0.075;
      float mist = sin(vUv.x * 5.0 + uTime * 0.35) * cos(vUv.y * 4.0 - uTime * 0.25) * 0.5 + 0.5;
      col = mix(baseDark + horizonTint * (0.45 + mist * 0.35), vec3(0.010, 0.013, 0.022), smoothstep(0.0, 0.85, radial));
      float gridX = smoothstep(0.985, 1.0, abs(sin(vUv.x * 38.0)));
      float gridY = smoothstep(0.985, 1.0, abs(sin(vUv.y * 22.0)));
      float gridMask = smoothstep(0.55, 0.0, vUv.y) * 0.055;
      col += (gridX + gridY) * gridMask * mix(vec3(0.4, 0.5, 0.7), uAccent, 0.5);
    }

    // Bullet-time / Time-Freeze subtle cool desaturation edge tint
    if (uTimeFrozen > 0.02) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 frozenCol = mix(vec3(lum), vec3(lum * 0.82, lum * 0.96, lum * 1.25), 0.7);
      col = mix(col, frozenCol, uTimeFrozen * 0.55);
    }

    float auraStrength = uHasVideo > 0.5 ? 0.14 : 0.34;
    float d0 = length((vUv - uHand0Uv) * vec2(1.4, 1.0));
    float glow0 = exp(-d0 * d0 * 7.5) * uHand0Int * auraStrength;
    col += uHand0Col * glow0;

    float d1 = length((vUv - uHand1Uv) * vec2(1.4, 1.0));
    float glow1 = exp(-d1 * d1 * 7.5) * uHand1Int * auraStrength;
    col += uHand1Col * glow1;

    float vig = smoothstep(1.02, 0.32, length(vUv - 0.5));
    col *= mix(0.68, 1.0, vig);

    col += vec3(0.65, 0.82, 1.0) * (uFlash * 0.40);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const ATMOSPHERE_TINTS: Record<AtmospherePreset, [number, number, number]> = {
  obsidian: [0.94, 0.96, 1.06],
  cyber_dusk: [0.88, 0.9, 1.18],
  solar_warmth: [1.1, 0.98, 0.86],
  natural: [1.0, 1.0, 1.0],
};

/**
 * Complete Three.js WebGL2 Cinematic Hand Magic Engine v3.
 * Features 10 elemental modes, Time-Freeze bullet time, Spell Combos, Live Mic Reactivity,
 * Elemental Fusion, 3D Kinetic Satellites, Sling-Ring Portal, Twin-Hand Plasma Beam,
 * Brush Styles, Atmosphere LUTs, Front/Rear Camera Flip, and Auto-Showreel!
 */
export class MagicEngine {
  private readonly container: HTMLElement;
  private readonly videoEl: HTMLVideoElement;
  private readonly callbacks: MagicEngineCallbacks;

  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer | null = null;
  private readonly bloomPass: UnrealBloomPass | null = null;
  private readonly envTexture: THREE.Texture;

  private readonly backdropMesh: THREE.Mesh;
  private readonly backdropMat: THREE.ShaderMaterial;
  private readonly videoTexture: THREE.VideoTexture;

  private readonly particles: MagicParticleSystem;
  private readonly lightning: LightningSystem;
  private readonly shields: EldritchShieldPair;
  private readonly portal: ArcanePortalVortex;
  private readonly plasmaBeam: PlasmaBeamSystem;
  private readonly satellites: KineticSatelliteSystem;

  private readonly skeletonLines: THREE.LineSegments;
  private readonly skeletonPositions = new Float32Array(2 * HAND_CONNECTIONS.length * 6);
  private readonly skeletonGeo: THREE.BufferGeometry;
  private readonly skeletonMat: THREE.LineBasicMaterial;

  private readonly handLight0: THREE.PointLight;
  private readonly handLight1: THREE.PointLight;

  private readonly gestureRecognizer = new GestureRecognizer();
  private readonly comboTracker = new SpellComboTracker();
  private readonly handTracker = new HandTracker();
  readonly audio = new ProceduralAudioEngine();
  readonly recorder = new CanvasMediaRecorder();

  // Configurable studio features
  private mode: PowerMode = 'fire_ice';
  private source: InputSource = 'demo';
  private qualityPreset: QualityPreset = 'auto';
  private effectiveQuality: 'low' | 'high' | 'ultra' = 'high';
  private brushStyle: BrushStyle = 'stardust';
  private facingMode: CameraFacing = 'user';
  private mirrored = true;
  private timeFrozen = false;
  private freezeBlend = 0;
  private satellitesEnabled = true;
  private fusionEnabled = true;
  private showreelEnabled = false;
  private showSkeleton = true;

  private worldWidth = 14;
  private worldHeight = 8;
  private viewWidth = 1280;
  private viewHeight = 720;
  private coverTransform: CoverTransform = { uvScaleX: 1, uvScaleY: 1, uvOffsetX: 0, uvOffsetY: 0 };

  private trauma = 0;
  private screenFlash = 0;
  private lightningIntensity = 0;
  private elapsed = 0;
  private simElapsed = 0;
  private lastTimestamp = 0;
  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private mediaStream: MediaStream | null = null;

  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private lastTelemetryAt = 0;
  private lastLightningSoundAt = 0;
  private lastFusionSoundAt = -10;
  private lastMicBurstAt = -10;
  private showreelTimer = 0;

  private readonly pointer: DemoPointerState = {
    active: false,
    x: 0.5,
    y: 0.5,
    isDown: false,
    isPinching: false,
    isFist: false,
    clapPulseUntil: 0,
    lastInteractionAt: -10,
  };

  private readonly _worldHands: Array<{
    present: boolean;
    worldPalm: Vec3;
    palmNormal: Vec3;
    intensity: number;
    surgeEnergy: number;
    isFist: boolean;
    isOpen: boolean;
    hexColor: string;
    speed: number;
  }> = [
    {
      present: false,
      worldPalm: { x: 0, y: 0, z: 0 },
      palmNormal: { x: 0, y: 0, z: 1 },
      intensity: 0,
      surgeEnergy: 0,
      isFist: false,
      isOpen: false,
      hexColor: '#ff6b1a',
      speed: 0,
    },
    {
      present: false,
      worldPalm: { x: 0, y: 0, z: 0 },
      palmNormal: { x: 0, y: 0, z: 1 },
      intensity: 0,
      surgeEnergy: 0,
      isFist: false,
      isOpen: false,
      hexColor: '#38bdf8',
      speed: 0,
    },
  ];

  constructor(
    container: HTMLElement,
    videoEl: HTMLVideoElement,
    callbacks: MagicEngineCallbacks
  ) {
    this.container = container;
    this.videoEl = videoEl;
    this.callbacks = callbacks;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.effectiveQuality = this.isSoftwareGl ? 'low' : 'high';
    const pr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(pr);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'magic-webgl-canvas';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05060a);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 60);
    this.camera.position.set(0, 0, 10);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.8);
    keyLight.position.set(4, 6, 8);
    const hemiLight = new THREE.HemisphereLight(0x88ccff, 0x1a1428, 0.9);
    this.handLight0 = new THREE.PointLight(0xff6b1a, 0, 10);
    this.handLight1 = new THREE.PointLight(0x38bdf8, 0, 10);
    this.scene.add(keyLight, hemiLight, this.handLight0, this.handLight1);

    this.videoTexture = new THREE.VideoTexture(this.videoEl);
    this.videoTexture.colorSpace = THREE.SRGBColorSpace;
    this.videoTexture.minFilter = THREE.LinearFilter;
    this.videoTexture.magFilter = THREE.LinearFilter;

    this.backdropMat = new THREE.ShaderMaterial({
      vertexShader: BACKDROP_VERT,
      fragmentShader: BACKDROP_FRAG,
      uniforms: {
        uVideoTex: { value: this.videoTexture },
        uHasVideo: { value: 0 },
        uMirrored: { value: 1 },
        uVideoGain: { value: 0.52 },
        uAtmosphereTint: { value: new THREE.Vector3(...ATMOSPHERE_TINTS.obsidian) },
        uTimeFrozen: { value: 0 },
        uUvScale: { value: new THREE.Vector2(1, 1) },
        uUvOffset: { value: new THREE.Vector2(0, 0) },
        uTime: { value: 0 },
        uFlash: { value: 0 },
        uAccent: { value: new THREE.Color(MODE_CONFIGS.fire_ice.accentHex) },
        uHand0Uv: { value: new THREE.Vector2(0.3, 0.5) },
        uHand0Int: { value: 0 },
        uHand0Col: { value: new THREE.Color(MODE_CONFIGS.fire_ice.leftHand.hex) },
        uHand1Uv: { value: new THREE.Vector2(0.7, 0.5) },
        uHand1Int: { value: 0 },
        uHand1Col: { value: new THREE.Color(MODE_CONFIGS.fire_ice.rightHand.hex) },
      },
      depthWrite: false,
      depthTest: false,
    });

    this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.backdropMat);
    this.backdropMesh.position.set(0, 0, -4);
    this.backdropMesh.renderOrder = -10;
    this.scene.add(this.backdropMesh);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.particles = new MagicParticleSystem(pr);
    this.lightning = new LightningSystem();
    this.shields = new EldritchShieldPair(maxAniso);
    this.portal = new ArcanePortalVortex();
    this.plasmaBeam = new PlasmaBeamSystem();
    this.satellites = new KineticSatelliteSystem();
    this.scene.add(
      this.particles.group,
      this.lightning.group,
      this.shields.group,
      this.portal.group,
      this.plasmaBeam.group,
      this.satellites.mesh
    );

    this.skeletonGeo = new THREE.BufferGeometry();
    this.skeletonGeo.setAttribute('position', new THREE.BufferAttribute(this.skeletonPositions, 3));
    this.skeletonGeo.setDrawRange(0, 0);
    this.skeletonMat = new THREE.LineBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.skeletonLines = new THREE.LineSegments(this.skeletonGeo, this.skeletonMat);
    this.skeletonLines.frustumCulled = false;
    this.scene.add(this.skeletonLines);

    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth * 0.5, window.innerHeight * 0.5),
        MODE_CONFIGS.fire_ice.bloomStrength,
        0.34,
        MODE_CONFIGS.fire_ice.bloomThreshold
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloomPass;
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyQualityBudget();
    this.handleResize();

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointerleave', this.handlePointerLeave);
    dom.addEventListener('contextmenu', this.handleContextMenu);
  }

  start(): void {
    if (this.frameId !== 0) return;
    this.lastTimestamp = performance.now();
    this.tick();
  }

  getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  private registerCombo(event: SpellEventType): void {
    const { state, leveledUp } = this.comboTracker.register(event, this.elapsed);
    if (leveledUp) {
      this.audio.playComboChime(state.count);
    }
  }

  setMode(next: PowerMode, emitSparkle = true): void {
    if (this.mode === next) return;
    this.mode = next;
    if (next !== 'fire_ice' && next !== 'prism') {
      this.particles.clearShards();
    }
    if (next !== 'lightning' && next !== 'red_blue' && next !== 'shadow_void') {
      this.lightning.clear();
    }
    const cfg = MODE_CONFIGS[next];
    this.backdropMat.uniforms.uAccent.value.set(cfg.accentHex);
    if (this.bloomPass) {
      this.bloomPass.strength = cfg.bloomStrength;
      this.bloomPass.threshold = cfg.bloomThreshold;
    }
    this.audio.playModeSwitch(MODE_ORDER.indexOf(next));

    if (emitSparkle) {
      this.registerCombo('mode_switch');
      this.particles.spawnBurst({ x: 0, y: 0, z: 0.2 }, cfg.leftHand, 36, 2.2, 6.0, 1, 0);
      this.particles.spawnBurst({ x: 0, y: 0, z: 0.2 }, cfg.rightHand, 36, 2.2, 6.0, 1, 1);
      this.particles.spawnShockwave({ x: 0, y: 0, z: 0.1 }, cfg.accentHex, 8.5, 2.1);
    }
    this.callbacks.onModeChange(next);
  }

  setQuality(preset: QualityPreset): void {
    this.qualityPreset = preset;
    this.effectiveQuality =
      preset === 'auto' ? (this.isSoftwareGl ? 'low' : 'high') : preset;
    this.applyQualityBudget();
  }

  setBackdropLevel(level: BackdropLevel): void {
    const gain = level === 'dark' ? 0.28 : level === 'balanced' ? 0.52 : 0.74;
    this.backdropMat.uniforms.uVideoGain.value = gain;
  }

  setAtmosphere(preset: AtmospherePreset): void {
    const tint = ATMOSPHERE_TINTS[preset];
    this.backdropMat.uniforms.uAtmosphereTint.value.set(tint[0], tint[1], tint[2]);
  }

  setBrushStyle(style: BrushStyle): void {
    this.brushStyle = style;
  }

  setTimeFrozen(frozen: boolean): void {
    if (this.timeFrozen === frozen) return;
    this.timeFrozen = frozen;
    this.audio.playTimeFreeze(frozen);
    if (!frozen) {
      // Dramatic unfreeze burst
      const cfg = MODE_CONFIGS[this.mode];
      this.particles.spawnShockwave({ x: 0, y: 0, z: 0.2 }, cfg.accentHex, 10, 2.2);
      this.trauma = Math.min(1, this.trauma + 0.35);
    }
  }

  setSatellitesEnabled(enabled: boolean): void {
    this.satellitesEnabled = enabled;
  }

  setFusionEnabled(enabled: boolean): void {
    this.fusionEnabled = enabled;
  }

  setShowreelEnabled(enabled: boolean): void {
    this.showreelEnabled = enabled;
    this.showreelTimer = 0;
  }

  setMirrored(nextMirrored: boolean): void {
    this.mirrored = nextMirrored;
    this.backdropMat.uniforms.uMirrored.value = nextMirrored ? 1 : 0;
  }

  async flipCamera(): Promise<CameraFacing> {
    const next: CameraFacing = this.facingMode === 'user' ? 'environment' : 'user';
    this.facingMode = next;
    // Automatically un-mirror rear camera so world matches reality
    this.setMirrored(next === 'user');
    if (this.source === 'camera') {
      await this.enableCamera(next);
    }
    return next;
  }

  setShowSkeleton(show: boolean): void {
    this.showSkeleton = show;
  }

  clearTrails(): void {
    this.particles.clearTrails();
  }

  triggerClapDemo(): void {
    this.pointer.clapPulseUntil = this.elapsed + 0.22;
    this.triggerShockwaveAt({ x: 0, y: 0, z: 0.2 }, 'clap');
  }

  setDemoModifier(type: 'pinch' | 'fist', active: boolean): void {
    if (type === 'pinch') this.pointer.isPinching = active;
    if (type === 'fist') this.pointer.isFist = active;
    if (active) {
      this.pointer.active = true;
      this.pointer.lastInteractionAt = this.elapsed;
    }
  }

  captureSnapshot(): string {
    this.renderFrame();
    return this.renderer.domElement.toDataURL('image/png');
  }

  async enableCamera(facing: CameraFacing = this.facingMode): Promise<boolean> {
    this.facingMode = facing;
    this.callbacks.onLoadingStage('Requesting camera permission...');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API is unavailable in this browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facing,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      this.stopCameraStream();
      this.mediaStream = stream;
      this.videoEl.srcObject = stream;
      this.videoEl.muted = true;
      this.videoEl.playsInline = true;
      await this.videoEl.play();

      const status = await this.handTracker.initialize((stage) => {
        this.callbacks.onLoadingStage(stage);
      });

      if (!status.ready) {
        throw new Error(status.error || 'Could not initialize hand tracking.');
      }

      this.source = 'camera';
      this.backdropMat.uniforms.uHasVideo.value = 1;
      this.gestureRecognizer.reset();
      this.updateCoverTransform();
      this.callbacks.onLoadingStage(null);
      return true;
    } catch (err) {
      this.stopCameraStream();
      this.source = 'demo';
      this.backdropMat.uniforms.uHasVideo.value = 0;
      this.callbacks.onLoadingStage(null);
      const message =
        err instanceof Error ? err.message : 'Camera access was denied or unavailable.';
      this.callbacks.onCameraError(message);
      return false;
    }
  }

  enableDemoMode(): void {
    this.stopCameraStream();
    this.source = 'demo';
    this.backdropMat.uniforms.uHasVideo.value = 0;
    this.coverTransform = { uvScaleX: 1, uvScaleY: 1, uvOffsetX: 0, uvOffsetY: 0 };
    this.gestureRecognizer.reset();
    this.callbacks.onLoadingStage(null);
  }

  private stopCameraStream(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    this.videoEl.srcObject = null;
    this.handTracker.reset();
  }

  private applyQualityBudget(): void {
    const budget =
      this.effectiveQuality === 'ultra'
        ? 4600
        : this.effectiveQuality === 'high'
          ? 2800
          : 1200;
    this.particles.setBudget(budget);
  }

  private updateCoverTransform(): void {
    const vw = this.videoEl.videoWidth || 1280;
    const vh = this.videoEl.videoHeight || 720;
    this.coverTransform =
      this.source === 'camera'
        ? computeCoverTransform(vw, vh, this.viewWidth, this.viewHeight)
        : { uvScaleX: 1, uvScaleY: 1, uvOffsetX: 0, uvOffsetY: 0 };

    this.backdropMat.uniforms.uUvScale.value.set(
      this.coverTransform.uvScaleX,
      this.coverTransform.uvScaleY
    );
    this.backdropMat.uniforms.uUvOffset.value.set(
      this.coverTransform.uvOffsetX,
      this.coverTransform.uvOffsetY
    );
  }

  private handleResize = (): void => {
    const w = Math.max(1, Math.floor(this.container.clientWidth || window.innerWidth));
    const h = Math.max(1, Math.floor(this.container.clientHeight || window.innerHeight));
    this.viewWidth = w;
    this.viewHeight = h;

    const pr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.particles.setPixelRatio(pr);

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    this.worldHeight = 2 * Math.tan(vFovRad / 2) * 10;
    this.worldWidth = this.worldHeight * this.camera.aspect;

    const bgHeight = 2 * Math.tan(vFovRad / 2) * 14.2;
    const bgWidth = bgHeight * this.camera.aspect;
    this.backdropMesh.scale.set(bgWidth, bgHeight, 1);

    if (this.composer && this.bloomPass) {
      this.composer.setSize(w, h);
      this.bloomPass.resolution.set(Math.floor(w * 0.5), Math.floor(h * 0.5));
    }

    this.updateCoverTransform();
  };

  private handleContextLost = (ev: Event): void => {
    ev.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.handleResize();
  };

  private updatePointerCoords(ev: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointer.x = clamp((ev.clientX - rect.left) / rect.width, 0.04, 0.96);
    this.pointer.y = clamp((ev.clientY - rect.top) / rect.height, 0.06, 0.94);
    this.pointer.active = true;
    this.pointer.lastInteractionAt = this.elapsed;
  }

  private handlePointerMove = (ev: PointerEvent): void => {
    if (this.source !== 'demo') return;
    this.updatePointerCoords(ev);
    this.pointer.isPinching = ev.shiftKey;
  };

  private handlePointerDown = (ev: PointerEvent): void => {
    if (this.source !== 'demo') return;
    this.updatePointerCoords(ev);
    if (ev.button === 2) {
      this.triggerClapDemo();
      return;
    }
    this.pointer.isDown = true;
    this.pointer.isPinching = ev.shiftKey;
    const pal = resolveHandPalette(this.mode, 0, this.elapsed);
    const wp = viewportToWorld(this.pointer.x, this.pointer.y, 0, this.worldWidth, this.worldHeight);
    this.particles.spawnBurst(wp, pal, 24, 1.8, 5.2, 1, 0);
    this.registerCombo('surge');
    this.audio.playSurge(this.mode);
  };

  private handlePointerUp = (): void => {
    this.pointer.isDown = false;
  };

  private handlePointerLeave = (): void => {
    this.pointer.isDown = false;
  };

  private handleContextMenu = (ev: MouseEvent): void => {
    if (this.source === 'demo') {
      ev.preventDefault();
    }
  };

  private mapLandmark(lm: Vec3): { vp: { x: number; y: number }; world: Vec3 } {
    const vp = landmarkToViewport(lm.x, lm.y, this.coverTransform, this.mirrored);
    const world = viewportToWorld(vp.x, vp.y, lm.z, this.worldWidth, this.worldHeight);
    return { vp, world };
  }

  private triggerShockwaveAt(worldPos: Vec3, event: SpellEventType = 'clap'): void {
    this.registerCombo(event);
    const combo = this.comboTracker.peek(this.elapsed);
    const cfg = MODE_CONFIGS[this.mode];
    const p0 = resolveHandPalette(this.mode, 0, this.elapsed);
    const p1 = resolveHandPalette(this.mode, 1, this.elapsed);
    const scaleBoost = 1 + (combo.multiplier - 1) * 0.4;

    this.particles.spawnShockwave(worldPos, cfg.fusionHex, 11.5 * scaleBoost, 1.85);
    this.particles.spawnBurst(worldPos, p0, Math.round(40 * scaleBoost), 2.8, 8.2, 1, 0);
    this.particles.spawnBurst(worldPos, p1, Math.round(40 * scaleBoost), 2.8, 8.2, 1, 1);
    this.trauma = Math.min(1, this.trauma + 0.72);
    this.screenFlash = Math.min(0.45, this.screenFlash + 0.28);
    this.audio.playClapShockwave();
  }

  private renderFrame(): void {
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = (nowMs - this.lastTimestamp) / 1000;
    this.lastTimestamp = nowMs;
    const dt = clamp(rawDt, 0.001, 0.05);
    this.elapsed += dt;

    // Time-Freeze smooth dilation (0.06x bullet-time!)
    this.freezeBlend = damp(this.freezeBlend, this.timeFrozen ? 1 : 0, 8, dt);
    const timeScale = 1 - this.freezeBlend * 0.94;
    const simDt = dt * timeScale;
    this.simElapsed += simDt;

    if (rawDt > 0.001 && rawDt < 0.5) {
      this.fpsAccum += rawDt;
      this.fpsFrames++;
      if (this.fpsFrames >= 45) {
        const avgFrameMs = (this.fpsAccum / this.fpsFrames) * 1000;
        this.currentFps = Math.round(1000 / Math.max(1, avgFrameMs));
        if (this.qualityPreset === 'auto' && !this.isSoftwareGl) {
          if (avgFrameMs > 30 && this.effectiveQuality !== 'low') {
            this.effectiveQuality = this.effectiveQuality === 'ultra' ? 'high' : 'low';
            this.applyQualityBudget();
          } else if (avgFrameMs < 18 && this.effectiveQuality === 'low') {
            this.effectiveQuality = 'high';
            this.applyQualityBudget();
          }
        }
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }
    }

    if (!this.contextLost) {
      this.updateSimulation(nowMs, dt, simDt);
      this.renderFrame();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateSimulation(nowMs: number, dt: number, simDt: number): void {
    // Auto-Showreel choreographer (cycles all 10 modes dramatically!)
    if (this.showreelEnabled) {
      this.showreelTimer += dt;
      if (this.showreelTimer >= 4.8) {
        this.showreelTimer = 0;
        this.setMode(getNextMode(this.mode), true);
      }
    }

    // Live Microphone Audio-Reactivity bands
    const mic = this.audio.getMicBands();

    // 1. Sample raw hands
    let rawHands: RawHandInput[];
    if (this.source === 'camera') {
      if (this.videoEl.videoWidth > 0) {
        this.updateCoverTransform();
      }
      rawHands = this.handTracker.detect(this.videoEl, nowMs, dt);
    } else {
      rawHands = sampleDemoHands(this.elapsed, this.pointer, this.camera.aspect);
    }

    // 2. Run pure GestureRecognizer (always real-time dt even in Time-Freeze!)
    const g = this.gestureRecognizer.update(rawHands, dt, this.elapsed);

    if (g.modeSwitchTriggered) {
      this.setMode(getNextMode(this.mode), true);
    }

    const cfg = MODE_CONFIGS[this.mode];
    const combo = this.comboTracker.peek(this.elapsed);
    const shapeForMode =
      this.mode === 'fire_ice' || this.mode === 'shadow_void'
        ? 0
        : this.mode === 'lightning' || this.mode === 'golden' || this.mode === 'portal' || this.mode === 'prism'
          ? 1
          : this.mode === 'nature'
            ? 2
            : 3;

    let skelVerts = 0;
    let totalIntensity = 0;
    let maxSpeed = 0;
    let gestureLabel = this.timeFrozen ? 'Time Frozen' : 'Idle';

    const qualityScale =
      this.effectiveQuality === 'ultra' ? 1.35 : this.effectiveQuality === 'high' ? 1.0 : 0.55;
    const micBoost = 1 + mic.energy * 1.1;
    const comboBoost = 1 + (combo.multiplier - 1) * 0.35;
    const emissionScale = qualityScale * Math.min(1.6, micBoost * comboBoost);

    for (const slot of [0, 1] as const) {
      const h = g.hands[slot];
      const pal = resolveHandPalette(this.mode, slot, this.elapsed);
      const mappedPalm = this.mapLandmark(h.palmCenter);
      const wp = mappedPalm.world;

      this._worldHands[slot].present = h.present;
      this._worldHands[slot].worldPalm = wp;
      this._worldHands[slot].palmNormal = h.palmNormal;
      this._worldHands[slot].intensity = h.intensity;
      this._worldHands[slot].surgeEnergy = h.surgeEnergy;
      this._worldHands[slot].isFist = h.isFist;
      this._worldHands[slot].isOpen = h.isOpen;
      this._worldHands[slot].hexColor = pal.hex;
      this._worldHands[slot].speed = h.speed;

      totalIntensity += h.intensity;
      maxSpeed = Math.max(maxSpeed, h.speed);

      const light = slot === 0 ? this.handLight0 : this.handLight1;
      light.color.set(pal.hex);
      light.position.set(wp.x, wp.y, wp.z + 2.0);
      light.intensity = h.present ? h.intensity * (4.0 + mic.bass * 3.0) : 0;

      if (slot === 0) {
        this.backdropMat.uniforms.uHand0Uv.value.set(mappedPalm.vp.x, 1 - mappedPalm.vp.y);
        this.backdropMat.uniforms.uHand0Int.value = h.intensity;
        this.backdropMat.uniforms.uHand0Col.value.set(pal.hex);
      } else {
        this.backdropMat.uniforms.uHand1Uv.value.set(mappedPalm.vp.x, 1 - mappedPalm.vp.y);
        this.backdropMat.uniforms.uHand1Int.value = h.intensity;
        this.backdropMat.uniforms.uHand1Col.value.set(pal.hex);
      }

      if (!h.present) continue;

      if (h.isPinch) gestureLabel = `Pinch Sculpt (${this.brushStyle.replace('_', ' ')})`;
      else if (h.isFist && (this.mode === 'cosmic' || this.mode === 'shadow_void')) {
        gestureLabel = 'Gravity Implosion';
      } else if (h.isOpen && !this.timeFrozen) {
        gestureLabel = cfg.name;
      }

      if (this.showSkeleton && (this.source === 'demo' || h.intensity > 0.05)) {
        for (const [aIdx, bIdx] of HAND_CONNECTIONS) {
          const wa = this.mapLandmark(h.landmarks[aIdx]).world;
          const wb = this.mapLandmark(h.landmarks[bIdx]).world;
          const o = skelVerts * 3;
          this.skeletonPositions[o] = wa.x;
          this.skeletonPositions[o + 1] = wa.y;
          this.skeletonPositions[o + 2] = wa.z - 0.1;
          this.skeletonPositions[o + 3] = wb.x;
          this.skeletonPositions[o + 4] = wb.y;
          this.skeletonPositions[o + 5] = wb.z - 0.1;
          skelVerts += 2;
        }
      }

      const throwDirX = this.mirrored ? -1 : 1;
      const throwVel: Vec3 = {
        x: throwDirX * h.velocity.x * this.worldWidth * 0.28,
        y: -h.velocity.y * this.worldHeight * 0.28,
        z: 0,
      };

      // Surge / Supernova burst
      if (h.surgeTriggered) {
        this.registerCombo(h.supernovaTriggered ? 'supernova' : 'surge');
        const count = h.supernovaTriggered ? 62 : 28;
        this.particles.spawnBurst(
          wp,
          pal,
          Math.round(count * qualityScale),
          2.2,
          h.supernovaTriggered ? 7.8 : 5.4,
          1,
          slot
        );
        if (h.supernovaTriggered) {
          this.particles.spawnShockwave(wp, pal.hex, 9.5, 2.0);
          this.trauma = Math.min(1, this.trauma + 0.45);
        }
        this.audio.playSurge(this.mode);
      }

      // Pinch Air-Sculpting (3 selectable brush styles across ALL 10 modes!)
      if (h.isPinch) {
        const pinchW = this.mapLandmark(h.pinchPoint).world;
        const brushShape =
          this.brushStyle === 'crystal' ? 1 : this.brushStyle === 'plasma_ink' ? 0 : 2;
        const brushSize =
          this.brushStyle === 'plasma_ink' ? 0.42 : this.brushStyle === 'crystal' ? 0.34 : 0.26;
        const brushDecay =
          this.brushStyle === 'crystal' ? 0.08 : this.brushStyle === 'plasma_ink' ? 0.14 : 0.11;
        const drawCount = Math.max(2, Math.round(4 * qualityScale));
        for (let i = 0; i < drawCount; i++) {
          this.particles.spawnParticle(
            {
              x: pinchW.x + (Math.random() - 0.5) * 0.1,
              y: pinchW.y + (Math.random() - 0.5) * 0.1,
              z: pinchW.z + 0.15,
            },
            { x: 0, y: 0, z: 0 },
            pal,
            {
              size: brushSize + Math.random() * 0.16,
              decay: brushDecay,
              shape: brushShape,
              isTrail: true,
              handSlot: slot,
            }
          );
        }
      }

      // Bass beat burst when Mic Reactivity hears a strong beat!
      if (mic.bass > 0.68 && this.elapsed - this.lastMicBurstAt > 0.22 && h.isOpen) {
        this.lastMicBurstAt = this.elapsed;
        this.particles.spawnBurst(wp, pal, Math.round(18 * qualityScale), 2.0, 5.2, 1, slot);
      }

      // Continuous hand emission (respects Time-Freeze!)
      if (h.intensity > 0.08 && !this.timeFrozen) {
        const baseCount =
          this.mode === 'lightning' ? 6 : this.source === 'camera' ? 9 : 13;
        const perFrame = Math.max(4, Math.round(baseCount * h.intensity * emissionScale));
        for (let i = 0; i < perFrame; i++) {
          const lmIdx = i % 5 === 0 ? 9 : [4, 8, 12, 16, 20][i % 5];
          const emitW = this.mapLandmark(h.landmarks[lmIdx]).world;
          const handShape = this.mode === 'fire_ice' && slot === 1 ? 1 : shapeForMode;

          this.particles.spawnParticle(
            {
              x: emitW.x + (Math.random() - 0.5) * 0.32,
              y: emitW.y + (Math.random() - 0.5) * 0.32,
              z: emitW.z + (Math.random() - 0.5) * 0.25,
            },
            {
              x: throwVel.x + (Math.random() - 0.5) * 1.5,
              y: throwVel.y + (Math.random() - 0.35) * 1.6,
              z: (Math.random() - 0.5) * 0.9,
            },
            pal,
            {
              size: (0.26 + Math.random() * 0.34) * cfg.physics.sizeScale,
              decay: cfg.physics.decayRate * (0.78 + Math.random() * 0.45),
              shape: handShape,
              handSlot: slot,
            }
          );
        }

        // 3D tumbling crystal shards in Fire & Ice (right hand) & Prism mode!
        if (
          ((this.mode === 'fire_ice' && slot === 1) || this.mode === 'prism') &&
          h.isOpen &&
          Math.random() < 0.42 * qualityScale
        ) {
          this.particles.spawnIceShard(wp, throwVel);
        }

        // Golden shield & Portal sling-ring tangential sparks!
        if ((this.mode === 'golden' || this.mode === 'portal') && h.isOpen) {
          const rimAngle = Math.random() * Math.PI * 2;
          const rimR = this.mode === 'portal' ? 1.55 : 1.25 * (0.75 + h.intensity * 0.4);
          this.particles.spawnParticle(
            {
              x: wp.x + Math.cos(rimAngle) * rimR,
              y: wp.y + Math.sin(rimAngle) * rimR,
              z: wp.z + 0.3,
            },
            {
              x: -Math.sin(rimAngle) * 3.0 + throwVel.x * 0.45,
              y: Math.cos(rimAngle) * 3.0 - 0.8 + throwVel.y * 0.45,
              z: (Math.random() - 0.5) * 0.7,
            },
            pal,
            { size: 0.22 + Math.random() * 0.16, decay: 1.35, shape: 1, handSlot: slot }
          );
        }
      }
    }

    this.skeletonGeo.setDrawRange(0, skelVerts);
    if (skelVerts > 0) {
      this.skeletonMat.color.set(cfg.accentHex);
      this.skeletonMat.opacity = this.source === 'demo' ? 0.3 : 0.12;
      (this.skeletonGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // 3. Lightning, Shadow Void Ultraviolet Arcs & Red/Blue Fusion Arcs
    const targetLightning =
      (this.mode === 'lightning' || this.mode === 'shadow_void') && g.anyHandOpen ? 1 : 0;
    this.lightningIntensity = damp(this.lightningIntensity, targetLightning, 7.0, dt);

    if (this.lightningIntensity > 0.05 && !this.timeFrozen) {
      for (const slot of [0, 1] as const) {
        const h = g.hands[slot];
        if (!h.present || !h.isOpen) continue;
        const prob = this.mode === 'lightning' ? 0.42 : 0.24;
        if (Math.random() < prob * this.lightningIntensity) {
          const tipIdx = [4, 8, 12, 16, 20][Math.floor(Math.random() * 5)];
          const tipW = this.mapLandmark(h.landmarks[tipIdx]).world;
          this.lightning.spawnForkedBolt(tipW, 2.2 + Math.random() * 1.8, 2);
          this.trauma = Math.min(1, this.trauma + 0.07);
          if (this.mode === 'lightning' && Math.random() < 0.16) {
            this.screenFlash = Math.min(0.24, this.screenFlash + 0.12);
          }
          if (this.elapsed - this.lastLightningSoundAt > 0.18) {
            this.audio.playLightningCrack();
            this.lastLightningSoundAt = this.elapsed;
          }
        }
      }

      if (g.interHandArcActive && Math.random() < (this.mode === 'lightning' ? 0.88 : 0.45)) {
        this.lightning.spawnInterHandArc(
          this._worldHands[0].worldPalm,
          this._worldHands[1].worldPalm,
          this.mode === 'lightning' ? 4 : 2
        );
        gestureLabel =
          this.mode === 'lightning' ? 'Inter-Hand Tesla Arc' : 'Umbral Tendril Bridge';
      }
    }

    // 4. Real-Time Dual-Hand Elemental Fusion (Feature #5)
    let fusionActive = false;
    if (this.fusionEnabled && g.orbActive && g.orbCenter && g.orbCharge > 0.25) {
      fusionActive = true;
      const midW = this.mapLandmark(g.orbCenter).world;
      const fusionCol = new THREE.Color(cfg.fusionHex);
      const fusionPal = {
        core: [1.0, 0.96, 1.0] as [number, number, number],
        mid: [fusionCol.r, fusionCol.g, fusionCol.b] as [number, number, number],
        edge: [fusionCol.r * 0.55, fusionCol.g * 0.55, fusionCol.b * 0.65] as [number, number, number],
        hex: cfg.fusionHex,
        label: cfg.fusionLabel,
      };
      if (!this.timeFrozen) {
        this.particles.spawnBurst(midW, fusionPal, Math.round(5 * qualityScale), 1.4, 4.2, 1, 0);
        if (Math.random() < 0.32) {
          this.lightning.spawnInterHandArc(
            this._worldHands[0].worldPalm,
            this._worldHands[1].worldPalm,
            2
          );
        }
      }
      if (this.elapsed - this.lastFusionSoundAt > 2.2) {
        this.lastFusionSoundAt = this.elapsed;
        this.registerCombo('fusion');
        this.audio.playFusionBlast();
      }
      gestureLabel = `Fusion: ${cfg.fusionLabel}`;
    }

    // 5. Hand Clap & Energy Orb Release
    if (g.clapTriggered && g.clapCenter) {
      this.triggerShockwaveAt(this.mapLandmark(g.clapCenter).world, 'clap');
      gestureLabel = 'Clap Shockwave!';
    }
    if (g.orbReleased && g.orbReleaseCenter) {
      this.triggerShockwaveAt(this.mapLandmark(g.orbReleaseCenter).world, 'orb_blast');
      gestureLabel = `${cfg.fusionLabel} Blast!`;
    }

    const orbWorld = g.orbCenter ? this.mapLandmark(g.orbCenter).world : null;

    // 6. Mode 7 Arcane Portal & Mode 8 Plasma Beam
    const bothPresent = this._worldHands[0].present && this._worldHands[1].present;
    let portalCenter: Vec3 | null = null;
    let portalScale = 1.0;
    if (this.mode === 'portal') {
      if (bothPresent) {
        const a = this._worldHands[0].worldPalm;
        const b = this._worldHands[1].worldPalm;
        portalCenter = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, z: (a.z + b.z) * 0.5 };
        const span = Math.hypot(b.x - a.x, b.y - a.y);
        portalScale = clamp(span * 0.24, 0.65, 1.45);
      } else if (this._worldHands[0].present) {
        portalCenter = this._worldHands[0].worldPalm;
      } else if (this._worldHands[1].present) {
        portalCenter = this._worldHands[1].worldPalm;
      }
    }
    this.portal.update(
      this.mode === 'portal' && g.anyHandOpen,
      portalCenter,
      portalScale,
      simDt,
      this.simElapsed,
      mic.bass
    );

    let beamA: Vec3 | null = null;
    let beamB: Vec3 | null = null;
    if (this.mode === 'plasma_beam' && g.anyHandOpen) {
      if (bothPresent && this._worldHands[0].isOpen && this._worldHands[1].isOpen) {
        beamA = this._worldHands[0].worldPalm;
        beamB = this._worldHands[1].worldPalm;
      } else {
        const activeH = this._worldHands[0].isOpen ? this._worldHands[0] : this._worldHands[1];
        beamA = activeH.worldPalm;
        beamB = { x: activeH.worldPalm.x, y: activeH.worldPalm.y + 4.8, z: activeH.worldPalm.z };
      }
    }
    this.plasmaBeam.update(
      this.mode === 'plasma_beam' && g.anyHandOpen,
      beamA,
      beamB,
      simDt,
      this.simElapsed,
      mic.bass
    );

    // 7. Step all 3D VFX systems using simDt (Time-Freeze dilated!)
    const lightningTint: [number, number, number] =
      this.mode === 'red_blue' || this.mode === 'shadow_void'
        ? [0.72, 0.34, 1.0]
        : [0.32, 0.86, 1.0];

    this.lightning.update(simDt, lightningTint);
    this.shields.update(this.mode === 'golden', this._worldHands, simDt, this.simElapsed);
    this.satellites.update(
      this.satellitesEnabled && this.mode !== 'golden',
      this._worldHands,
      simDt,
      this.simElapsed,
      mic.bass
    );
    this.particles.update(this.mode, simDt, this.simElapsed, this._worldHands, {
      active: g.orbActive && this.mode !== 'portal' && this.mode !== 'plasma_beam',
      charge: g.orbCharge,
      worldCenter: orbWorld,
      accentHex: cfg.fusionHex,
    });

    // 8. Camera shake, screen flash, freeze shader uniform
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.screenFlash = Math.max(0, this.screenFlash - dt * 2.4);
    const shake = this.trauma * this.trauma;
    this.camera.position.x = (Math.random() - 0.5) * shake * 0.62;
    this.camera.position.y = (Math.random() - 0.5) * shake * 0.62;
    this.camera.rotation.z = (Math.random() - 0.5) * shake * 0.036;

    this.backdropMat.uniforms.uTime.value = this.simElapsed;
    this.backdropMat.uniforms.uFlash.value = this.screenFlash;
    this.backdropMat.uniforms.uTimeFrozen.value = this.freezeBlend;

    // 9. Procedural Audio Studio modulation
    this.audio.updateContinuous(
      this.mode,
      Math.min(1, totalIntensity * 0.65 + mic.energy * 0.35),
      maxSpeed,
      g.orbCharge,
      this.timeFrozen
    );

    // 10. Throttled HUD Telemetry (~10 Hz)
    if (nowMs - this.lastTelemetryAt >= 100) {
      this.lastTelemetryAt = nowMs;
      const handsDetected = (g.hands[0].present ? 1 : 0) + (g.hands[1].present ? 1 : 0);
      this.callbacks.onTelemetry({
        fps: this.currentFps,
        activeParticles: this.particles.getActiveCount(),
        handsDetected,
        modeSwitchProgress: g.modeSwitchProgress,
        orbCharge: g.orbCharge,
        isRecording: this.recorder.isRecording(),
        recordingSec: this.recorder.getElapsedSec(),
        effectiveQuality: this.effectiveQuality,
        activeGestureLabel: gestureLabel,
        combo: this.comboTracker.peek(this.elapsed),
        micEnergy: mic.energy,
        fusionActive,
      });
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);

    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);
    dom.removeEventListener('contextmenu', this.handleContextMenu);

    this.stopCameraStream();
    this.recorder.stop();
    this.handTracker.dispose();
    this.audio.dispose();
    this.particles.dispose();
    this.lightning.dispose();
    this.shields.dispose();
    this.portal.dispose();
    this.plasmaBeam.dispose();
    this.satellites.dispose();
    this.skeletonGeo.dispose();
    this.skeletonMat.dispose();
    this.backdropMesh.geometry.dispose();
    this.backdropMat.dispose();
    this.videoTexture.dispose();
    this.envTexture.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
