/**
 * Adaptive layered score (docs/SOUND_DESIGN.md; principle observed in the
 * primary reference: looping stems that stack as the story advances).
 *
 * ALL LAYERS ARE SYNTHESIZED PLACEHOLDERS — no recorded or licensed music.
 * Each layer can later take a licensed loop via `src`; if the file is missing
 * or fails to decode, the synth placeholder plays instead.
 *
 * Created only after a user gesture (browser autoplay rules); the
 * AudioContext is suspended when the page is hidden.
 */

export type SoundScene =
  | "opening"
  | "flight"
  | "arrival"
  | "mist"
  | "pasture"
  // Scroll journey chapters
  | "mountains"
  | "nature"
  | "wonders"
  | "culture"
  | "night";
type LayerId = "wind" | "drone" | "komuz" | "pad" | "bells";

interface LayerSpec {
  id: LayerId;
  /** Optional licensed loop (e.g. "/media/audio/komuz.mp3"). None licensed yet. */
  src?: string;
}

const LAYERS: LayerSpec[] = [{ id: "wind" }, { id: "drone" }, { id: "komuz" }, { id: "pad" }, { id: "bells" }];

/** Relative layer levels per scene: each chapter beat adds or removes a stem. */
const MIX: Record<SoundScene, Record<LayerId, number>> = {
  opening: { wind: 0.45, drone: 0.32, komuz: 0, pad: 0, bells: 0 },
  flight: { wind: 0.85, drone: 0.14, komuz: 0, pad: 0, bells: 0 },
  arrival: { wind: 0.28, drone: 0.3, komuz: 0.5, pad: 0, bells: 0 },
  mist: { wind: 0.62, drone: 0.28, komuz: 0, pad: 0, bells: 0 },
  pasture: { wind: 0.2, drone: 0.24, komuz: 0.6, pad: 0, bells: 0 },
  // Journey: the music grows chapter by chapter and opens up under the night sky.
  mountains: { wind: 0.32, drone: 0.26, komuz: 0, pad: 0.42, bells: 0 },
  nature: { wind: 0.16, drone: 0.2, komuz: 0.55, pad: 0.38, bells: 0 },
  wonders: { wind: 0.24, drone: 0.28, komuz: 0.32, pad: 0.46, bells: 0.16 },
  culture: { wind: 0.08, drone: 0.2, komuz: 0.62, pad: 0.36, bells: 0 },
  night: { wind: 0.06, drone: 0.24, komuz: 0.26, pad: 0.44, bells: 0.42 },
};

const MASTER = 0.55;
const JOURNEY = new Set<SoundScene>(["mountains", "nature", "wonders", "culture", "night"]);

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private layer = new Map<LayerId, GainNode>();
  private holdOsc: OscillatorNode | null = null;
  private holdGain: GainNode | null = null;
  private scene: SoundScene = "opening";
  private intensity = 0;
  private volume = 0.6;
  private enabled = false;

  get running() {
    return this.enabled && this.ctx?.state === "running";
  }

  async start(): Promise<boolean> {
    try {
      if (!this.ctx) this.build();
      await this.ctx!.resume();
      this.enabled = true;
      this.rampMaster(this.volume * MASTER, 1.2);
      this.applyMix(1.5);
      return true;
    } catch {
      return false; // denied / unsupported: visuals carry on silently
    }
  }

  async stop() {
    this.enabled = false;
    if (!this.ctx) return;
    this.rampMaster(0, 0.4);
    await new Promise((r) => setTimeout(r, 450));
    if (!this.enabled) await this.ctx.suspend().catch(() => {});
  }

  /** Page hidden/visible without changing the user's choice. */
  async suspend() {
    await this.ctx?.suspend().catch(() => {});
  }
  async resume() {
    if (this.enabled) await this.ctx?.resume().catch(() => {});
  }

  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.running) this.rampMaster(this.volume * MASTER, 0.2);
  }

  setScene(scene: SoundScene) {
    if (scene === this.scene) return;
    this.scene = scene;
    if (scene !== "flight" && !JOURNEY.has(scene)) this.intensity = 0;
    this.applyMix(scene === "arrival" ? 2.5 : 1.2);
  }

  /** Flight swell 0..1 (wind rises through the clouds). */
  setIntensity(k: number) {
    this.intensity = Math.min(1, Math.max(0, k));
    this.applyMix(0.25);
  }

  /** Rising tone while the hold ring fills (p 0..1); 0 releases it. */
  hold(p: number) {
    if (!this.running || !this.ctx || !this.holdOsc || !this.holdGain) return;
    const t = this.ctx.currentTime;
    this.holdOsc.frequency.setTargetAtTime(196 + 98 * p, t, 0.05); // G3 → D4
    this.holdGain.gain.setTargetAtTime(p > 0 ? 0.035 + 0.05 * p : 0, t, p > 0 ? 0.06 : 0.12);
  }

  /** Short interface sounds. */
  ui(kind: "hover" | "tap" | "enter") {
    if (!this.running || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const notes = kind === "hover" ? [880] : kind === "tap" ? [587.33] : [293.66, 440, 587.33];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const at = t + i * 0.09;
      const peak = kind === "hover" ? 0.018 : kind === "tap" ? 0.05 : 0.06;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(peak, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + (kind === "enter" ? 1.4 : 0.25));
      o.connect(g).connect(this.master!);
      o.start(at);
      o.stop(at + 1.5);
    });
  }

  dispose() {
    this.enabled = false;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.layer.clear();
  }

  // ---------------------------------------------------------------------------

  private applyMix(s: number) {
    if (!this.ctx) return;
    const mix = MIX[this.scene];
    const t = this.ctx.currentTime;
    for (const [id, g] of this.layer) {
      let v = mix[id];
      if (id === "wind") v *= 1 + 0.6 * this.intensity;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(v, t + s);
    }
  }

  private rampMaster(target: number, s: number) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(target, t + s);
  }

  private build() {
    const ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(comp).connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;

    const t0 = ctx.currentTime + 0.1; // shared start so loops stay in bar with each other
    for (const spec of LAYERS) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(master);
      this.layer.set(spec.id, g);
      const synth = () => SYNTH[spec.id](ctx, g, t0);
      if (spec.src) void loadLoop(ctx, spec.src, g).catch(synth);
      else synth();
    }

    // Hold tone (always present, silent until held).
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = 196;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    const hg = ctx.createGain();
    hg.gain.value = 0;
    o.connect(lp).connect(hg).connect(master);
    o.start();
    this.holdOsc = o;
    this.holdGain = hg;
  }
}

async function loadLoop(ctx: AudioContext, url: string, out: AudioNode) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  const buf = await ctx.decodeAudioData(await res.arrayBuffer());
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.connect(out);
  src.start();
}

/**
 * Render `loopS` seconds plus a `tailS` overhang off the main thread, then fold
 * the overhang onto the start so the loop seam is seamless.
 */
async function renderLoop(
  ctx: AudioContext,
  loopS: number,
  tailS: number,
  build: (oc: OfflineAudioContext, dest: AudioNode) => void,
): Promise<AudioBuffer> {
  const sr = 24000;
  const oc = new OfflineAudioContext(2, Math.ceil((loopS + tailS) * sr), sr);
  build(oc, oc.destination);
  const full = await oc.startRendering();
  const n = Math.round(loopS * sr);
  const out = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const src = full.getChannelData(c);
    const dst = out.getChannelData(c);
    dst.set(src.subarray(0, n));
    for (let i = n; i < src.length; i++) dst[i - n] += src[i];
  }
  return out;
}

/** Start a loop in bar with the other layers (all share start time `t0`). */
function playLoop(ctx: AudioContext, buf: AudioBuffer, out: AudioNode, t0: number) {
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.connect(out);
  const now = ctx.currentTime + 0.05;
  const offset = Math.max(0, now - t0) % buf.duration;
  src.start(now, offset);
}

// ---- placeholder synths ------------------------------------------------------

const SYNTH: Record<LayerId, (ctx: AudioContext, out: AudioNode, t0: number) => void> = {
  /** Filtered pink-ish noise with a slow moving band: mountain wind. */
  wind(ctx, out) {
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let b0 = 0, b1 = 0, b2 = 0;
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
    const lg = ctx.createGain();
    lg.gain.value = 260;
    lfo.connect(lg).connect(bp.frequency);
    src.connect(bp).connect(out);
    src.start();
    lfo.start();
  },

  /** Low open-fifth pad (D2 + A2), slowly breathing filter. */
  drone(ctx, out) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 380;
    lp.Q.value = 0.4;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.045;
    const lg = ctx.createGain();
    lg.gain.value = 140;
    lfo.connect(lg).connect(lp.frequency);
    lfo.start();
    const g = ctx.createGain();
    g.gain.value = 0.16;
    for (const [f, det] of [
      [73.42, -6],
      [73.42, 5],
      [110, -3],
      [146.83, 4],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start();
    }
    lp.connect(g).connect(out);
  },

  /**
   * Sparse plucked-string motif (Karplus–Strong), D minor pentatonic — a
   * placeholder for a licensed komuz recording, not an imitation of one.
   */
  komuz(ctx, out, t0) {
    const sr = ctx.sampleRate;
    const loopS = 16;
    const buf = ctx.createBuffer(2, sr * loopS, sr);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);
    const N = { D4: 293.66, F4: 349.23, G4: 392, A4: 440, C5: 523.25, D5: 587.33, A3: 220 };
    const phrase: [number, number, number][] = [
      // [time s, freq, pan -1..1]
      [0.0, N.D4, -0.2], [0.45, N.A4, 0.1], [0.9, N.G4, 0.0], [1.6, N.F4, -0.1], [2.4, N.D4, 0.2],
      [4.0, N.A3, -0.3], [4.4, N.D4, 0], [4.8, N.F4, 0.2], [5.6, N.G4, -0.1], [6.4, N.A4, 0.1],
      [8.0, N.D5, 0.2], [8.45, N.C5, 0], [8.9, N.A4, -0.2], [9.6, N.G4, 0.1], [10.4, N.A4, 0],
      [12.0, N.F4, -0.2], [12.45, N.G4, 0], [12.9, N.D4, 0.2], [13.8, N.A3, -0.1],
    ];
    for (const [at, f, pan] of phrase) {
      const p = Math.round(sr / f);
      const ring = new Float32Array(p);
      for (let i = 0; i < p; i++) ring[i] = Math.random() * 2 - 1;
      const start = Math.round(at * sr);
      const len = Math.min(L.length - start, Math.round(sr * 2.2));
      let idx = 0;
      const gl = 0.22 * (1 - pan) * 0.5 + 0.05;
      const gr = 0.22 * (1 + pan) * 0.5 + 0.05;
      for (let i = 0; i < len; i++) {
        const next = (idx + 1) % p;
        const v = ring[idx];
        ring[idx] = 0.4985 * (v + ring[next]); // damped averaging
        idx = next;
        L[start + i] += v * gl;
        R[start + i] += v * gr;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 3200;
    // A little space: short feedback delay.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.33;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    src.connect(lp);
    lp.connect(out);
    lp.connect(delay);
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(out);
    src.start(t0);
  },

  /**
   * Warm chord pad: Dm – F – C – Dm, 8 s each (32 s loop, two komuz phrases).
   * Rendered off the main thread (OfflineAudioContext); chords crossfade.
   */
  pad(ctx, out, t0) {
    const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
    const chords = [
      [50, 57, 62, 65], // D3 A3 D4 F4
      [53, 57, 60, 65], // F3 A3 C4 F4
      [48, 55, 60, 64], // C3 G3 C4 E4
      [50, 57, 62, 69], // D3 A3 D4 A4
    ];
    const seg = 8;
    const fade = 2.5;
    void renderLoop(ctx, 32, fade, (oc, dest) => {
      const lp = oc.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1800;
      lp.connect(dest);
      chords.forEach((chord, ci) => {
        const from = ci * seg; // the first chord's fade-in is covered by the folded tail
        const to = from + seg + fade;
        chord.forEach((m, vi) => {
          const pan = oc.createStereoPanner();
          pan.pan.value = (vi / (chord.length - 1)) * 1.2 - 0.6;
          const g = oc.createGain();
          g.gain.setValueAtTime(0, from);
          g.gain.linearRampToValueAtTime(0.05, from + fade);
          g.gain.setValueAtTime(0.05, to - fade);
          g.gain.linearRampToValueAtTime(0, to);
          g.connect(pan).connect(lp);
          for (const [type, det, a] of [
            ["sine", 0, 1],
            ["sine", 6, 0.6],
            ["triangle", -4, 0.35],
          ] as const) {
            const o = oc.createOscillator();
            o.type = type;
            o.frequency.value = hz(m);
            o.detune.value = det;
            const og = oc.createGain();
            og.gain.value = a;
            o.connect(og).connect(g);
            o.start(from);
            o.stop(to);
          }
        });
      });
    })
      .then((buf) => playLoop(ctx, buf, out, t0))
      .catch(() => {}); // unsupported or closed: the other layers carry on
  },

  /** Sparse high bells in D minor pentatonic (night sky, hidden lake). 32 s loop. */
  bells(ctx, out, t0) {
    const notes: [number, number, number][] = [
      // [time s, freq, pan]
      [1.0, 1174.66, 0.4], [3.2, 880, -0.3], [6.5, 1046.5, 0.2], [9.1, 783.99, -0.5],
      [13.0, 1174.66, 0.5], [16.4, 698.46, -0.2], [19.8, 880, 0.3], [24.0, 1567.98, -0.4], [27.5, 1046.5, 0.1],
    ];
    void renderLoop(ctx, 32, 4.5, (oc, dest) => {
      for (const [at, f, p] of notes) {
        const pan = oc.createStereoPanner();
        pan.pan.value = p;
        pan.connect(dest);
        // Inharmonic partials give a bell / glass tone.
        for (const [ratio, a, decay] of [
          [1, 0.05, 1.6],
          [2.76, 0.018, 0.7],
          [5.4, 0.006, 0.35],
        ] as const) {
          const o = oc.createOscillator();
          o.frequency.value = f * ratio;
          const g = oc.createGain();
          g.gain.setValueAtTime(0, at);
          g.gain.linearRampToValueAtTime(a, at + 0.003);
          g.gain.setTargetAtTime(0, at + 0.003, decay);
          o.connect(g).connect(pan);
          o.start(at);
          o.stop(at + 4.5);
        }
      }
    }).then((buf) => {
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.42;
      const fb = ctx.createGain();
      fb.gain.value = 0.4;
      const wet = ctx.createGain();
      wet.gain.value = 0.45;
      delay.connect(fb).connect(delay);
      delay.connect(wet).connect(out);
      const mid = ctx.createGain();
      mid.connect(out);
      mid.connect(delay);
      playLoop(ctx, buf, mid, t0);
    }).catch(() => {});
  },
};
