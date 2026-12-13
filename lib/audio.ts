/**
 * PLACEHOLDER ambience: synthesized wind from filtered noise (docs/SOUND_DESIGN.md
 * says synthesized wind is a placeholder, not an authentic recording). Created
 * only after a user gesture; default muted; stops on exit and when hidden.
 */
export class AmbientWind {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private src: AudioBufferSourceNode | null = null;
  private lfo: OscillatorNode | null = null;
  private volume = 0.5;

  get running() {
    return this.ctx?.state === "running";
  }

  async start(): Promise<boolean> {
    try {
      if (!this.ctx) this.build();
      await this.ctx!.resume();
      this.ramp(this.volume * 0.35, 1.2);
      return true;
    } catch {
      return false; // denied / unsupported: visuals carry on silently
    }
  }

  async stop() {
    if (!this.ctx) return;
    this.ramp(0, 0.4);
    await new Promise((r) => setTimeout(r, 450));
    await this.ctx.suspend().catch(() => {});
  }

  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.running) this.ramp(this.volume * 0.35, 0.2);
  }

  /** Swell during flight (0..1). */
  setIntensity(k: number) {
    if (this.running) this.ramp(this.volume * (0.35 + 0.4 * k), 0.3);
  }

  dispose() {
    this.src?.stop();
    this.lfo?.stop();
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  private ramp(target: number, s: number) {
    if (!this.ctx || !this.gain) return;
    const t = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setValueAtTime(this.gain.gain.value, t);
    this.gain.gain.linearRampToValueAtTime(target, t + s);
  }

  private build() {
    const ctx = new AudioContext();
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let b0 = 0, b1 = 0, b2 = 0; // cheap pink-ish noise
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.12;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 420;
    bp.Q.value = 0.6;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(bp.frequency);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start();
    lfo.start();
    Object.assign(this, { ctx, gain, src, lfo });
  }
}
