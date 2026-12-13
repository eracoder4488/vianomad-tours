import { gsap } from "gsap";
import { POSES, TIMING, type RigPose } from "./choreography";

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

  replay() {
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
