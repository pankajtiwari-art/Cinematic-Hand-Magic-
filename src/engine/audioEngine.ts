import { PowerMode } from './modes';

/**
 * 100% Procedural Web Audio Synthesizer (zero external audio files).
 * Generates continuous elemental beds (fire crackle, ice shimmer, Tesla hum,
 * Eldritch drone, cosmic pad, nature wind) + velocity whoosh + transient SFX
 * (surge burst, clap sub-bass shockwave, mode switch chime, orb detonation).
 */
export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bedGain: GainNode | null = null;
  private bedOsc1: OscillatorNode | null = null;
  private bedOsc2: OscillatorNode | null = null;
  private bedFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private enabled = false;
  private initialized = false;

  isEnabled(): boolean {
    return this.enabled;
  }

  private init(): boolean {
    if (this.initialized) return true;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Shared white noise buffer (2s) for fire crackle, whoosh, lightning static
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuf;

      // Continuous noise texture channel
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

      // Continuous harmonic drone bed
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.value = 110;
      osc2.frequency.value = 165;

      const bedFilter = ctx.createBiquadFilter();
      bedFilter.type = 'lowpass';
      bedFilter.frequency.value = 420;
      bedFilter.Q.value = 2.0;

      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.0001;

      osc1.connect(bedFilter);
      osc2.connect(bedFilter);
      bedFilter.connect(bedGain);
      bedGain.connect(master);
      osc1.start();
      osc2.start();

      this.bedOsc1 = osc1;
      this.bedOsc2 = osc2;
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
        this.masterGain.gain.setTargetAtTime(0.32, this.ctx.currentTime, 0.08);
      }
    } else {
      this.enabled = false;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      }
    }
    return this.enabled;
  }

  /** Smoothly modulates continuous elemental bed by active mode, intensity, speed, and orb charge */
  updateContinuous(
    mode: PowerMode,
    totalIntensity: number,
    maxHandSpeed: number,
    orbCharge: number
  ): void {
    if (!this.enabled || !this.ctx || !this.bedGain || !this.noiseGain || !this.bedOsc1 || !this.bedOsc2 || !this.bedFilter || !this.noiseFilter) {
      return;
    }
    const t = this.ctx.currentTime;
    const clampedInt = Math.max(0, Math.min(1, totalIntensity));
    const speedFactor = Math.min(1, maxHandSpeed * 0.45);

    // Mode-specific tonal signature
    let baseFreq = 98;
    let harmonicRatio = 1.5;
    let noiseFreq = 520;
    let oscLevel = 0.06;
    let noiseLevel = 0.1;

    switch (mode) {
      case 'fire_ice':
        baseFreq = 82;
        harmonicRatio = 1.5;
        noiseFreq = 420 + speedFactor * 950;
        oscLevel = 0.045;
        noiseLevel = 0.14;
        break;
      case 'lightning':
        baseFreq = 120 + Math.sin(t * 28) * 14;
        harmonicRatio = 2.02;
        noiseFreq = 1800 + speedFactor * 1800;
        oscLevel = 0.085;
        noiseLevel = 0.13;
        break;
      case 'red_blue':
        baseFreq = 110;
        harmonicRatio = 1.498;
        noiseFreq = 750 + speedFactor * 1100;
        oscLevel = 0.075;
        noiseLevel = 0.09;
        break;
      case 'cosmic':
        baseFreq = 73.4;
        harmonicRatio = 2.0;
        noiseFreq = 320 + speedFactor * 600;
        oscLevel = 0.09;
        noiseLevel = 0.06;
        break;
      case 'golden':
        baseFreq = 146.8;
        harmonicRatio = 1.5;
        noiseFreq = 1400 + speedFactor * 1200;
        oscLevel = 0.08;
        noiseLevel = 0.085;
        break;
      case 'nature':
        baseFreq = 130.8;
        harmonicRatio = 1.25;
        noiseFreq = 950 + speedFactor * 700;
        oscLevel = 0.055;
        noiseLevel = 0.075;
        break;
    }

    const orbBoost = orbCharge * 85;
    this.bedOsc1.frequency.setTargetAtTime(baseFreq + orbBoost, t, 0.09);
    this.bedOsc2.frequency.setTargetAtTime((baseFreq + orbBoost) * harmonicRatio, t, 0.09);
    this.bedFilter.frequency.setTargetAtTime(
      260 + clampedInt * 900 + speedFactor * 750 + orbCharge * 1100,
      t,
      0.08
    );
    this.bedGain.gain.setTargetAtTime(0.0001 + clampedInt * oscLevel + orbCharge * 0.09, t, 0.08);

    this.noiseFilter.frequency.setTargetAtTime(noiseFreq, t, 0.07);
    this.noiseGain.gain.setTargetAtTime(
      0.0001 + (clampedInt * 0.6 + speedFactor * 0.9) * noiseLevel,
      t,
      0.06
    );
  }

  playModeSwitch(modeIndex: number): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const notes = [392, 440, 493.88, 523.25, 587.33, 659.25];
    const f = notes[modeIndex % notes.length];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.16);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  playSurge(mode: PowerMode): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startFreq = mode === 'lightning' ? 2400 : mode === 'golden' ? 1600 : 750;
    filter.frequency.setValueAtTime(startFreq, t);
    filter.frequency.exponentialRampToValueAtTime(220, t + 0.32);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.28, t + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.36);
  }

  playClapShockwave(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // Deep cinematic sub-bass drop
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(150, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.48);

    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.linearRampToValueAtTime(0.55, t + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);

    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.56);

    // Crisp crack transient
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'highpass';
    crackFilter.frequency.value = 900;

    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.32, t);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.masterGain);
    crack.start(t);
    crack.stop(t + 0.18);
  }

  playLightningCrack(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2800 + Math.random() * 1400, t);
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.1);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
    this.enabled = false;
  }
}
