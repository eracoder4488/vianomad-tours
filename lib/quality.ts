/**
 * Adaptive render quality (docs/ADAPTIVE_RENDERING.md).
 *
 * Starts conservatively, measures real frame time, steps DPR down after
 * sustained slow windows and up only after a longer run of fast windows
 * (hysteresis). Tier is chosen from measurements and screen size, never the
 * user agent.
 */

export interface QualityConfig {
  minDpr: number;
  maxDpr: number;
  startDpr: number;
  step: number;
  /** ms; a window slower than this counts as slow (~45 fps). */
  slowFrameMs: number;
  /** ms; a window faster than this counts as fast (~58 fps). */
  fastFrameMs: number;
  slowWindowsToDrop: number;
  fastWindowsToRaise: number;
  windowMs: number;
}

export function initialQuality(opts: {
  devicePixelRatio: number;
  shortSide: number;
  saveData?: boolean;
}): QualityConfig {
  const dpr = Math.max(1, opts.devicePixelRatio || 1);
  const small = opts.shortSide < 768;
  const maxDpr = Math.min(dpr, small ? 2 : 2);
  const startDpr = Math.min(dpr, opts.saveData ? 1 : small ? 1.25 : 1.5);
  return {
    minDpr: 0.75,
    maxDpr,
    startDpr,
    step: 0.25,
    slowFrameMs: 22,
    fastFrameMs: 17.2,
    slowWindowsToDrop: 2,
    fastWindowsToRaise: 4,
    windowMs: 1000,
  };
}

export class QualityController {
  dpr: number;
  private slow = 0;
  private fast = 0;
  private acc = 0;
  private frames = 0;
  /** Recent window averages (ms) — exposed for reporting, not for UI. */
  readonly history: number[] = [];

  constructor(private cfg: QualityConfig) {
    this.dpr = cfg.startDpr;
  }

  /**
   * Feed one frame delta in ms. Returns the new DPR when it changes,
   * otherwise null. Ignores huge gaps (tab switches, breakpoints).
   */
  sample(deltaMs: number): number | null {
    if (deltaMs <= 0 || deltaMs > 250) return null;
    this.acc += deltaMs;
    this.frames += 1;
    if (this.acc < this.cfg.windowMs) return null;

    const avg = this.acc / this.frames;
    this.acc = 0;
    this.frames = 0;
    this.history.push(Math.round(avg * 10) / 10);
    if (this.history.length > 30) this.history.shift();

    if (avg > this.cfg.slowFrameMs) {
      this.slow += 1;
      this.fast = 0;
    } else if (avg < this.cfg.fastFrameMs) {
      this.fast += 1;
      this.slow = 0;
    } else {
      this.slow = 0;
      this.fast = 0;
    }

    if (this.slow >= this.cfg.slowWindowsToDrop && this.dpr > this.cfg.minDpr) {
      this.slow = 0;
      return this.set(this.dpr - this.cfg.step);
    }
    if (this.fast >= this.cfg.fastWindowsToRaise && this.dpr < this.cfg.maxDpr) {
      this.fast = 0;
      return this.set(this.dpr + this.cfg.step);
    }
    return null;
  }

  private set(v: number): number {
    this.dpr = Math.round(Math.min(this.cfg.maxDpr, Math.max(this.cfg.minDpr, v)) * 100) / 100;
    return this.dpr;
  }
}
