import { gsap } from "gsap";
import { POSES, TIMING, type RigPose } from "./choreography";
import type { MistMask } from "./mist";

type Listener = (progress: number) => void;

/**
 * The single owner of chapter animation timelines. React dispatches state
 * transitions; the Director tweens a plain mutable `pose` object which the
 * render loop reads every frame (no per-frame React state).
 */
export class Director {
  readonly pose: RigPose = { ...POSES.ready };
  holdProgress = 0;
  private tl: gsap.core.Timeline | gsap.core.Tween | null = null;
  private holdListeners = new Set<Listener>();
  private flightListeners = new Set<Listener>();
  flightProgress = 0;
  /** Chapter II mask, created by the UI on the client; the cloud shader reads it. */
  mist: MistMask | null = null;
  /** 0 = mask ignored, 1 = mask clears clouds. */
  mistMaskOn = 0;

  onHold(fn: Listener) {
    this.holdListeners.add(fn);
    return () => this.holdListeners.delete(fn);
  }
  onFlight(fn: Listener) {
    this.flightListeners.add(fn);
    return () => this.flightListeners.delete(fn);
  }

  private emitHold() {
    this.holdListeners.forEach((fn) => fn(this.holdProgress));
  }
  private emitFlight() {
    this.flightListeners.forEach((fn) => fn(this.flightProgress));
  }

  private kill() {
    this.tl?.kill();
    this.tl = null;
  }

  private setPose(p: RigPose) {
    Object.assign(this.pose, p);
  }

  /** Begin the hold: progress ring fills while the camera eases forward. */
  startHold(onComplete: () => void) {
    this.kill();
    const remaining = 1 - this.holdProgress;
    const tl = gsap.timeline({ onComplete });
    tl.to(this, {
      holdProgress: 1,
      duration: (TIMING.holdMs / 1000) * remaining,
      ease: "none",
      onUpdate: () => {
        this.emitHold();
        const k = gsap.parseEase("power1.inOut")(this.holdProgress);
        this.pose.dolly = lerp(POSES.ready.dolly, POSES.holdEnd.dolly, k);
        this.pose.lift = lerp(POSES.ready.lift, POSES.holdEnd.lift, k);
        this.pose.fovScale = lerp(POSES.ready.fovScale, POSES.holdEnd.fovScale, k);
        this.pose.clouds = lerp(POSES.ready.clouds, POSES.holdEnd.clouds, k);
      },
    });
    this.tl = tl;
  }

  /** Early release: everything glides back to rest. */
  cancelHold() {
    this.kill();
    this.tl = gsap.to(this, {
      holdProgress: 0,
      duration: (TIMING.holdCancelMs / 1000) * Math.max(0.3, this.holdProgress),
      ease: "power2.out",
      onUpdate: () => {
        this.emitHold();
        const k = this.holdProgress;
        this.pose.dolly = lerp(POSES.ready.dolly, POSES.holdEnd.dolly, k);
        this.pose.lift = lerp(POSES.ready.lift, POSES.holdEnd.lift, k);
        this.pose.fovScale = lerp(POSES.ready.fovScale, POSES.holdEnd.fovScale, k);
        this.pose.clouds = lerp(POSES.ready.clouds, POSES.holdEnd.clouds, k);
      },
    });
  }

  /**
   * Authored flight: push in while clouds build, cut at full occlusion,
   * reveal the valley and settle. `onCut` fires when the scene swaps.
   */
  fly(handlers: { onCut?: () => void; onEnd: () => void }) {
    this.kill();
    this.holdProgress = 1;
    this.emitHold();
    const half = TIMING.flightS * TIMING.cutAt;
    const rest = TIMING.flightS - half;
    const tl = gsap.timeline({
      onComplete: handlers.onEnd,
      onUpdate: () => {
        this.flightProgress = tl.progress();
        this.emitFlight();
      },
    });
    const { scene: _a, ...outPose } = POSES.cutOut;
    tl.to(this.pose, { ...outPose, duration: half, ease: "power2.in" });
    tl.call(() => {
      const { scene: _b, ...inPose } = POSES.cutIn;
      Object.assign(this.pose, inPose);
      this.pose.scene = 1;
      handlers.onCut?.();
    });
    const { scene: _c, ...arrivePose } = POSES.arrived;
    tl.to(this.pose, { ...arrivePose, duration: rest, ease: "power3.out" });
    this.tl = tl;
  }

  /** Skip / reduced motion: jump straight to the arrival pose. */
  arrive() {
    this.kill();
    this.holdProgress = 0;
    this.flightProgress = 1;
    this.emitHold();
    this.setPose({ ...POSES.arrived });
  }

  /** Chapter II, part 1: mist rolls through the valley; behind it the scene becomes the jailoo. */
  enterMist(handlers: { onCut?: () => void; onEnd: () => void }) {
    this.kill();
    this.mist?.reset();
    this.mistMaskOn = 0;
    const tl = gsap.timeline({ onComplete: handlers.onEnd });
    const { scene: _a, ...out } = POSES.mistOut;
    tl.to(this.pose, { ...out, duration: TIMING.mistEnterS * 0.65, ease: "power2.inOut" });
    tl.call(() => {
      Object.assign(this.pose, POSES.mistIn);
      this.mistMaskOn = 1;
      handlers.onCut?.();
    });
    tl.to(this.pose, { lift: 0, duration: TIMING.mistEnterS * 0.35, ease: "sine.out" });
    this.tl = tl;
  }

  /** Chapter II, part 2: the mist dissolves (after enough was cleared by hand, or on request). */
  revealPasture(onEnd: () => void) {
    this.kill();
    this.pose.scene = 2;
    const mask = { k: 0 };
    const tl = gsap.timeline({ onComplete: onEnd });
    const { scene: _a, ...to } = POSES.pasture;
    tl.to(this.pose, { ...to, duration: TIMING.mistRevealS, ease: "power2.out" }, 0);
    tl.to(mask, { k: 0.5, duration: TIMING.mistRevealS * 0.8, ease: "power1.in", onUpdate: () => this.mist?.fill(mask.k * 0.25) }, 0);
    this.tl = tl;
  }

  /** Jump straight to Chapter II's settled pasture (reduced motion, navigation). */
  pastureNow() {
    this.kill();
    this.mistMaskOn = 0;
    this.setPose({ ...POSES.pasture });
  }

  replay() {
    this.mistMaskOn = 0;
    this.kill();
    this.holdProgress = 0;
    this.flightProgress = 0;
    this.emitHold();
    this.setPose({ ...POSES.ready });
  }

  dispose() {
    this.kill();
    this.holdListeners.clear();
    this.flightListeners.clear();
  }
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
