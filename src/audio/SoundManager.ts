import type { SkaterState } from '../physics/SkaterPhysics';
import type { BladeWorldPositions } from '../visual/SkaterVisualController';

/**
 * Procedural Web Audio API sound engine for ice-skate friction,
 * corner carving pitch modulation, push-off blade bites, and slip scrapes.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private glideFilter: BiquadFilterNode | null = null;
  private glideGain: GainNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  private scrapeGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private lastPushAge = 99;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.75, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public update(state: SkaterState, blades: BladeWorldPositions): void {
    if (!this.ctx || !this.glideFilter || !this.glideGain || !this.scrapeFilter || !this.scrapeGain) {
      return;
    }
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    if (state.racePhase === 'ready' || state.speedMps < 0.35 || this.muted) {
      this.glideGain.gain.setTargetAtTime(0, now, 0.06);
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.06);
      this.lastPushAge = state.pushImpulseAgeSec;
      return;
    }

    const speedNorm = Math.min(1.2, state.speedMps / 13.5);
    const leanNorm = Math.min(1, Math.abs(state.bankAngleDeg) / 38);
    const pushing = blades.leftPushing || blades.rightPushing;

    // Continuous ice glide & corner carve frequency/gain
    const baseFreq = 620 + speedNorm * 1350 + leanNorm * 680 + (pushing ? 260 : 0);
    const qVal = 1.1 + leanNorm * 1.9 + (state.isCrossover ? 0.6 : 0);
    const glideVol = Math.min(0.32, 0.03 + speedNorm * 0.14 + leanNorm * 0.08 + (pushing ? 0.05 : 0));

    this.glideFilter.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.glideFilter.Q.setTargetAtTime(qVal, now, 0.06);
    this.glideGain.gain.setTargetAtTime(glideVol, now, 0.05);

    // High-frequency ice scrape from slip warning or epoxy finger touch
    const fingerHiss = blades.fingerTouching ? 0.055 * speedNorm : 0;
    const slipScrape = state.slipWarning > 0.1 ? Math.min(0.26, state.slipWarning * 0.28) : 0;
    const scrapeVol = Math.max(fingerHiss, slipScrape);
    const scrapeFreq = state.slipWarning > 0.1 ? 3100 : 2300 + speedNorm * 900;

    this.scrapeFilter.frequency.setTargetAtTime(scrapeFreq, now, 0.04);
    this.scrapeGain.gain.setTargetAtTime(scrapeVol, now, 0.04);

    // Accentuate discrete stride push / crossover blade bite
    if (state.pushImpulseAgeSec < 0.09 && this.lastPushAge >= 0.09) {
      this.playBladeBite(0.12 + speedNorm * 0.10, state.isCrossover);
    }
    this.lastPushAge = state.pushImpulseAgeSec;
  }

  private setupGraph(ctx: AudioContext): void {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // Pink-weighted noise for realistic ice crystal friction
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 0.65;
    }
    this.noiseBuffer = buffer;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.75;
    this.masterGain.connect(ctx.destination);

    // Glide layer
    const glideSrc = ctx.createBufferSource();
    glideSrc.buffer = buffer;
    glideSrc.loop = true;

    this.glideFilter = ctx.createBiquadFilter();
    this.glideFilter.type = 'bandpass';
    this.glideFilter.frequency.value = 800;
    this.glideFilter.Q.value = 1.4;

    this.glideGain = ctx.createGain();
    this.glideGain.gain.value = 0;

    glideSrc.connect(this.glideFilter);
    this.glideFilter.connect(this.glideGain);
    this.glideGain.connect(this.masterGain);
    glideSrc.start();

    // Scrape / finger-touch layer
    const scrapeSrc = ctx.createBufferSource();
    scrapeSrc.buffer = buffer;
    scrapeSrc.loop = true;

    this.scrapeFilter = ctx.createBiquadFilter();
    this.scrapeFilter.type = 'highpass';
    this.scrapeFilter.frequency.value = 2500;

    this.scrapeGain = ctx.createGain();
    this.scrapeGain.gain.value = 0;

    scrapeSrc.connect(this.scrapeFilter);
    this.scrapeFilter.connect(this.scrapeGain);
    this.scrapeGain.connect(this.masterGain);
    scrapeSrc.start();
  }

  private playBladeBite(gainLevel: number, isCrossover: boolean): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isCrossover ? 1900 : 1450, now);
    filter.frequency.exponentialRampToValueAtTime(isCrossover ? 3200 : 2400, now + 0.08);
    filter.Q.value = 2.6;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(gainLevel, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    src.start(now, Math.random() * 1.2, 0.11);
  }
}
