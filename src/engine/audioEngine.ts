import { PowerMode } from './modes';

export interface MicAudioBands {
  bass: number;   // 0..1
  treble: number; // 0..1
  energy: number; // 0..1
}

/**
 * 100% Procedural Web Audio Studio Engine (zero external audio files):
 * - 10 unique elemental soundscapes (Fire crackle, Ice shimmer, Tesla hum, Eldritch bells,
 *   Portal rift resonance, Plasma turbine, Shadow Void bass, Prism harp, Nature breeze)
 * - Master volume control & auto-resume
 * - Rich transient SFX: Surge, Clap Sub-Bass Boom, Lightning Crack, Mode Chime,
 *   Combo Harmonic Fanfare, Time-Freeze Bass Drop, Portal Open, Fusion Blast
 * - Optional real-time Microphone AnalyserNode for Music / Audio-Reactive VFX!
 */
export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bedGain: GainNode | null = null;
  private bedOsc1: OscillatorNode | null = null;
  private bedOsc2: OscillatorNode | null = null;
  private bedOsc3: OscillatorNode | null = null;
  private bedFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Optional live microphone analyser for audio-reactive VFX
  private micStream: MediaStream | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micFreqData: Uint8Array | null = null;
  private micEnabled = false;

  private enabled = false;
  private initialized = false;
  private volume = 0.75; // 0..1

  isEnabled(): boolean {
    return this.enabled;
  }

  isMicEnabled(): boolean {
    return this.micEnabled;
  }

  getVolume(): number {
    return this.volume;
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.enabled && this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.45 * this.volume, this.ctx.currentTime, 0.05);
    }
  }

  private init(): boolean {
    if (this.initialized) return true;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Shared 2-second filtered noise buffer
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuf;

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 600;
      noiseFilter.Q.value = 1.4;

      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.0001;

      noiseSrc.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(master);
      noiseSrc.start();

      this.noiseFilter = noiseFilter;
      this.noiseGain = noiseGain;

      // 3-oscillator rich harmonic elemental bed
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc3 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc3.type = 'sine';
      osc1.frequency.value = 110;
      osc2.frequency.value = 165;
      osc3.frequency.value = 55;

      const bedFilter = ctx.createBiquadFilter();
      bedFilter.type = 'lowpass';
      bedFilter.frequency.value = 440;
      bedFilter.Q.value = 2.2;

      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.0001;

      osc1.connect(bedFilter);
      osc2.connect(bedFilter);
      osc3.connect(bedFilter);
      bedFilter.connect(bedGain);
      bedGain.connect(master);
      osc1.start();
      osc2.start();
      osc3.start();

      this.bedOsc1 = osc1;
      this.bedOsc2 = osc2;
      this.bedOsc3 = osc3;
      this.bedFilter = bedFilter;
      this.bedGain = bedGain;

      this.initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  setEnabled(next: boolean): boolean {
    if (next) {
      if (!this.init()) return false;
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      this.enabled = true;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.45 * this.volume, this.ctx.currentTime, 0.08);
      }
    } else {
      this.enabled = false;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      }
    }
    return this.enabled;
  }

  async setMicReactivity(enable: boolean): Promise<boolean> {
    if (!enable) {
      this.stopMic();
      return false;
    }
    if (!this.init() || !this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia) return false;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const src = this.ctx.createMediaStreamSource(stream);
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      src.connect(analyser);

      this.micStream = stream;
      this.micAnalyser = analyser;
      this.micFreqData = new Uint8Array(analyser.frequencyBinCount);
      this.micEnabled = true;
      return true;
    } catch {
      this.stopMic();
      return false;
    }
  }

  private stopMic(): void {
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    this.micAnalyser = null;
    this.micFreqData = null;
    this.micEnabled = false;
  }

  getMicBands(): MicAudioBands {
    if (!this.micEnabled || !this.micAnalyser || !this.micFreqData) {
      return { bass: 0, treble: 0, energy: 0 };
    }
    this.micAnalyser.getByteFrequencyData(this.micFreqData as Uint8Array<ArrayBuffer>);
    const bins = this.micFreqData;
    let bassSum = 0;
    for (let i = 1; i < 12; i++) bassSum += bins[i];
    let trebleSum = 0;
    for (let i = 24; i < 72; i++) trebleSum += bins[i];

    const bass = Math.min(1, bassSum / (11 * 185));
    const treble = Math.min(1, trebleSum / (48 * 140));
    const energy = Math.min(1, bass * 0.65 + treble * 0.45);
    return { bass, treble, energy };
  }

  updateContinuous(
    mode: PowerMode,
    totalIntensity: number,
    maxHandSpeed: number,
    orbCharge: number,
    timeFrozen = false
  ): void {
    if (
      !this.enabled ||
      !this.ctx ||
      !this.bedGain ||
      !this.noiseGain ||
      !this.bedOsc1 ||
      !this.bedOsc2 ||
      !this.bedOsc3 ||
      !this.bedFilter ||
      !this.noiseFilter
    ) {
      return;
    }

    const t = this.ctx.currentTime;
    const clampedInt = Math.max(0, Math.min(1, totalIntensity));
    const speedFactor = Math.min(1, maxHandSpeed * 0.45);
    const freezePitch = timeFrozen ? 0.55 : 1.0;

    let baseFreq = 98;
    let harmonicRatio = 1.5;
    let noiseFreq = 520;
    let oscLevel = 0.065;
    let noiseLevel = 0.11;

    switch (mode) {
      case 'fire_ice':
        baseFreq = 82.4;
        harmonicRatio = 1.5;
        noiseFreq = 440 + speedFactor * 1050;
        oscLevel = 0.055;
        noiseLevel = 0.14;
        break;
      case 'lightning':
        baseFreq = 120 + Math.sin(t * 32) * 16;
        harmonicRatio = 2.02;
        noiseFreq = 1950 + speedFactor * 1800;
        oscLevel = 0.09;
        noiseLevel = 0.13;
        break;
      case 'red_blue':
        baseFreq = 110;
        harmonicRatio = 1.498;
        noiseFreq = 780 + speedFactor * 1150;
        oscLevel = 0.08;
        noiseLevel = 0.095;
        break;
      case 'cosmic':
        baseFreq = 65.4;
        harmonicRatio = 2.0;
        noiseFreq = 320 + speedFactor * 600;
        oscLevel = 0.095;
        noiseLevel = 0.065;
        break;
      case 'golden':
        baseFreq = 146.8;
        harmonicRatio = 1.5;
        noiseFreq = 1450 + speedFactor * 1200;
        oscLevel = 0.085;
        noiseLevel = 0.09;
        break;
      case 'nature':
        baseFreq = 130.8;
        harmonicRatio = 1.25;
        noiseFreq = 980 + speedFactor * 700;
        oscLevel = 0.06;
        noiseLevel = 0.08;
        break;
      case 'portal':
        baseFreq = 116.5 + Math.sin(t * 7) * 6;
        harmonicRatio = 1.618;
        noiseFreq = 1650 + speedFactor * 1400;
        oscLevel = 0.095;
        noiseLevel = 0.135;
        break;
      case 'plasma_beam':
        baseFreq = 164.8;
        harmonicRatio = 2.0;
        noiseFreq = 2200 + speedFactor * 1500;
        oscLevel = 0.1;
        noiseLevel = 0.12;
        break;
      case 'shadow_void':
        baseFreq = 55.0;
        harmonicRatio = 1.414;
        noiseFreq = 260 + speedFactor * 480;
        oscLevel = 0.105;
        noiseLevel = 0.085;
        break;
      case 'prism':
        baseFreq = 196.0 + Math.sin(t * 2.5) * 18;
        harmonicRatio = 1.333;
        noiseFreq = 1300 + speedFactor * 950;
        oscLevel = 0.075;
        noiseLevel = 0.07;
        break;
    }

    const orbBoost = orbCharge * 92;
    this.bedOsc1.frequency.setTargetAtTime((baseFreq + orbBoost) * freezePitch, t, 0.09);
    this.bedOsc2.frequency.setTargetAtTime(
      (baseFreq + orbBoost) * harmonicRatio * freezePitch,
      t,
      0.09
    );
    this.bedOsc3.frequency.setTargetAtTime(baseFreq * 0.5 * freezePitch, t, 0.09);

    const filterCutoff =
      (280 + clampedInt * 960 + speedFactor * 800 + orbCharge * 1150) *
      (timeFrozen ? 0.35 : 1.0);
    this.bedFilter.frequency.setTargetAtTime(filterCutoff, t, 0.08);
    this.bedGain.gain.setTargetAtTime(
      0.0001 + clampedInt * oscLevel + orbCharge * 0.1,
      t,
      0.08
    );

    this.noiseFilter.frequency.setTargetAtTime(noiseFreq * freezePitch, t, 0.07);
    this.noiseGain.gain.setTargetAtTime(
      0.0001 + (clampedInt * 0.6 + speedFactor * 0.9) * noiseLevel * (timeFrozen ? 0.25 : 1),
      t,
      0.06
    );
  }

  playModeSwitch(modeIndex: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const scale = [329.6, 392, 440, 493.88, 523.25, 587.33, 659.25, 739.99, 783.99, 880];
    const f = scale[modeIndex % scale.length];

    // Two-note crystalline chime
    [1, 1.5].forEach((mult, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      const start = t + i * 0.055;
      osc.frequency.setValueAtTime(f * mult, start);
      osc.frequency.exponentialRampToValueAtTime(f * mult * 1.12, start + 0.22);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.18 : 0.11, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  playSurge(mode: PowerMode): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startFreq =
      mode === 'lightning' || mode === 'plasma_beam'
        ? 2600
        : mode === 'golden' || mode === 'portal'
          ? 1750
          : mode === 'shadow_void'
            ? 420
            : 820;
    filter.frequency.setValueAtTime(startFreq, t);
    filter.frequency.exponentialRampToValueAtTime(190, t + 0.34);
    filter.Q.value = 1.7;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.3, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.4);
  }

  playClapShockwave(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // Deep cinematic sub-bass drop
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, t);
    sub.frequency.exponentialRampToValueAtTime(32, t + 0.52);

    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.linearRampToValueAtTime(0.6, t + 0.012);
    subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);

    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.6);

    // High-energy shock crack
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'highpass';
    crackFilter.frequency.value = 850;

    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.35, t);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.masterGain);
    crack.start(t);
    crack.stop(t + 0.2);
  }

  playLightningCrack(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2800 + Math.random() * 1500, t);
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.11);
  }

  playTimeFreeze(freezing: boolean): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 4.0;

    if (freezing) {
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.45);
      filter.frequency.setValueAtTime(1600, t);
      filter.frequency.exponentialRampToValueAtTime(180, t + 0.45);
    } else {
      osc.frequency.setValueAtTime(48, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.35);
      filter.frequency.setValueAtTime(200, t);
      filter.frequency.exponentialRampToValueAtTime(2200, t + 0.35);
    }

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.28, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  playComboChime(comboCount: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const pitchBoost = Math.pow(1.06, Math.min(12, comboCount));
    const base = 440 * pitchBoost;

    [1, 1.25, 1.5].forEach((mult, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const s = t + idx * 0.045;
      osc.frequency.setValueAtTime(base * mult, s);
      gain.gain.setValueAtTime(0.0001, s);
      gain.gain.linearRampToValueAtTime(0.11, s + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.25);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(s);
      osc.stop(s + 0.26);
    });
  }

  playFusionBlast(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.32);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.38);
  }

  dispose(): void {
    this.stopMic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
    this.enabled = false;
  }
}
