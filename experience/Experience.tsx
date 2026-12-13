"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useReducer, useRef, useState, type MouseEvent as RMouseEvent, type PointerEvent as RPointerEvent } from "react";
import { BrandMark } from "@/components/BrandMark";
import { SoundEngine, type SoundScene } from "@/lib/sound";
import { ENTERED_KEY, EntryGate } from "./EntryGate";
import { TIMING } from "@/lib/choreography";
import { Director } from "@/lib/director";
import { chapterReducer, initialChapterState, type ChapterState } from "@/lib/interaction";
import type { MediaManifest, SceneMedia } from "@/lib/media";
import type { LookInput, Orientation } from "./Stage";

const Stage = dynamic(() => import("./Stage"), { ssr: false });

const RING_R = 45;
const RING_C = 2 * Math.PI * RING_R;
const PORTRAIT_MAX_ASPECT = 0.8;

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

const announce: Record<ChapterState["phase"], (loc: string) => string> = {
  loading: () => "",
  ready: () => "Ready. Hold the Begin flight button, or press Enter, to fly.",
  holding: () => "Holding. Keep holding to take off, release to cancel.",
  flying: () => "Flying through the clouds.",
  arrived: (loc) => `Arrived: ${loc}.`,
};

export function Experience({ media }: { media: MediaManifest }) {
  const [s, dispatch] = useReducer(chapterReducer, initialChapterState);
  const directorRef = useRef<Director | null>(null);
  if (!directorRef.current) directorRef.current = new Director();
  const director = directorRef.current;

  const [orientation, setOrientation] = useState<Orientation>("landscape");
  const [paused, setPaused] = useState(false);
  const [cut, setCut] = useState(false); // poster layer: has the flight passed the cut?
  const [veil, setVeil] = useState(false); // poster-mode cloud veil
  const [reducedMotion, setReducedMotion] = useState(false);
  const [sound, setSound] = useState<"off" | "on" | "denied">("off");
  const [volume, setVolume] = useState(0.6);
  // Entry gate: open at first paint (SSR); closed on hydration if already entered this session.
  const [gateOpen, setGateOpen] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const rootRef = useRef<HTMLElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const storyBtnRef = useRef<HTMLButtonElement>(null);
  const look = useRef<LookInput>({ x: 0, y: 0 });
  const wind = useRef<SoundEngine | null>(null);
  const prevPhase = useRef(s.phase);
  const posterTimers = useRef<number[]>([]);

  const scene: SceneMedia = s.phase === "arrived" || cut ? media.scenes.valley : media.scenes.mountain;

  // ---- environment detection -------------------------------------------------
  useEffect(() => {
    setHydrated(true);
    try {
      if (sessionStorage.getItem(ENTERED_KEY)) setGateOpen(false);
    } catch {
      /* storage blocked: show the gate */
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    if (mq.matches) dispatch({ type: "POSTER_MODE", reason: "reduced-motion" });
    else if (!webglAvailable()) dispatch({ type: "POSTER_MODE", reason: "no-webgl" });

    const onOrient = () =>
      setOrientation(window.innerWidth / window.innerHeight < PORTRAIT_MAX_ASPECT ? "portrait" : "landscape");
    onOrient();
    window.addEventListener("resize", onOrient);
    return () => window.removeEventListener("resize", onOrient);
  }, []);

  // Pause rendering and cancel holds when hidden or scrolled away.
  useEffect(() => {
    let visible = true;
    let onscreen = true;
    const apply = () => setPaused(!(visible && onscreen));
    const onVis = () => {
      visible = document.visibilityState === "visible";
      if (!visible) {
        dispatch({ type: "CANCEL" });
        void wind.current?.suspend();
      } else if (sound === "on") void wind.current?.resume();
      apply();
    };
    const io = new IntersectionObserver(([e]) => {
      onscreen = e.isIntersecting;
      apply();
    });
    if (rootRef.current) io.observe(rootRef.current);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    function onBlur() {
      dispatch({ type: "CANCEL" });
    }
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
    };
  }, [sound]);

  // Progress ring is written straight to the DOM — no per-frame React state.
  useEffect(() => {
    const off = director.onHold((p) => {
      ringRef.current?.style.setProperty("stroke-dashoffset", String(RING_C * (1 - p)));
      wind.current?.hold(p);
    });
    const offF = director.onFlight((p) => wind.current?.setIntensity(Math.sin(Math.PI * p)));
    return () => {
      off();
      offF();
    };
  }, [director]);

  useEffect(
    () => () => {
      director.dispose();
      wind.current?.dispose();
      posterTimers.current.forEach(clearTimeout);
    },
    [director],
  );

  // ---- phase side effects (single place that drives the Director) -----------
  useEffect(() => {
    const prev = prevPhase.current;
    prevPhase.current = s.phase;
    if (prev === s.phase) return;
    posterTimers.current.forEach(clearTimeout);
    posterTimers.current = [];
    setVeil(false);

    const sceneFor: Record<string, SoundScene> = { loading: "opening", ready: "opening", holding: "opening", flying: "flight", arrived: "arrival" };
    wind.current?.setScene(sceneFor[s.phase]);
    if (s.phase !== "holding") wind.current?.hold(0);

    switch (s.phase) {
      case "holding":
        director.startHold(() => dispatch({ type: "HOLD_COMPLETE" }));
        break;
      case "ready":
        if (prev === "holding") director.cancelHold();
        if (prev === "arrived") {
          director.replay();
          setCut(false);
        }
        break;
      case "flying":
        if (s.renderer === "webgl") {
          director.fly({ onCut: () => setCut(true), onEnd: () => dispatch({ type: "FLIGHT_END" }) });
          // Watchdog: on a badly stalled device GSAP's lag smoothing can stretch the flight;
          // never let the journey hang — land at arrival after a generous margin.
          posterTimers.current.push(
            window.setTimeout(() => dispatch({ type: "FLIGHT_END" }), TIMING.flightS * 1000 + TIMING.flightWatchdogMs),
          );
        } else if (reducedMotion) {
          director.arrive();
          setCut(true);
          posterTimers.current.push(window.setTimeout(() => dispatch({ type: "FLIGHT_END" }), TIMING.reducedMotionFadeMs));
        } else {
          // Poster path: soft cloud veil hides the cut between the two photographs.
          director.fly({ onEnd: () => {} });
          setVeil(true);
          const t = (TIMING.flightS * 1000) / 2;
          posterTimers.current.push(
            window.setTimeout(() => setCut(true), t),
            window.setTimeout(() => setVeil(false), t + 150),
            window.setTimeout(() => dispatch({ type: "FLIGHT_END" }), t + TIMING.posterFadeMs + 200),
          );
        }
        break;
      case "arrived":
        if (director.flightProgress < 1 || s.renderer !== "webgl") director.arrive();
        setCut(true);
        break;
    }
  }, [s.phase, s.renderer, director, reducedMotion]);

  // Story panel focus management + Escape.
  useEffect(() => {
    if (s.storyOpen) storyRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && s.storyOpen) {
        dispatch({ type: "CLOSE_STORY" });
        storyBtnRef.current?.focus();
      }
      // Enter on the bare page begins the flight, as the hint promises.
      if (e.key === "Enter" && !e.repeat && !gateOpen && document.activeElement === document.body) {
        dispatch({ type: "ACTIVATE" });
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [s.storyOpen, gateOpen]);

  // Test/diagnostic hook (no tracking; in-memory only).
  useEffect(() => {
    const w = window as unknown as { __vianomad?: Record<string, unknown> };
    w.__vianomad = { ...(w.__vianomad ?? {}), state: s };
  }, [s]);

  // ---- callbacks ------------------------------------------------------------
  const onReady = useCallback(() => dispatch({ type: "ASSET_READY" }), []);
  const onFail = useCallback(() => dispatch({ type: "ASSET_FAILED" }), []);
  const onContextLost = useCallback(() => dispatch({ type: "CONTEXT_LOST" }), []);

  const enter = async (withSound: boolean) => {
    try {
      sessionStorage.setItem(ENTERED_KEY, "1");
    } catch {
      /* ignore */
    }
    setGateOpen(false);
    setRevealed(true);
    if (withSound) {
      if (!wind.current) wind.current = new SoundEngine();
      wind.current.setVolume(volume);
      const ok = await wind.current.start();
      setSound(ok ? "on" : "denied");
      if (ok) wind.current.ui("enter");
    }
  };

  // Interface sounds (only when sound is on): soft tick on hover (fine pointers), tap on press.
  const lastHover = useRef<Element | null>(null);
  const onUiOver = (e: RPointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const el = (e.target as Element).closest("a,button");
    if (el && el !== lastHover.current) wind.current?.ui("hover");
    lastHover.current = el;
  };
  const onUiClick = (e: RMouseEvent) => {
    if ((e.target as Element).closest("a,button")) wind.current?.ui("tap");
  };

  const toggleSound = async () => {
    if (!wind.current) wind.current = new SoundEngine();
    if (sound === "on") {
      await wind.current.stop();
      setSound("off");
    } else {
      wind.current.setVolume(volume);
      setSound((await wind.current.start()) ? "on" : "denied");
    }
  };

  // Drag to look around (bounded; springs back on release).
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const onStageDown = (e: RPointerEvent) => {
    if (s.renderer !== "webgl" || (e.target as HTMLElement).closest("a,button,input,[data-no-drag]")) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onStageMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    look.current.x = Math.max(-1, Math.min(1, -(e.clientX - d.x) / (w * 0.3)));
    look.current.y = Math.max(-1, Math.min(1, (e.clientY - d.y) / (h * 0.3)));
  };
  const onStageUp = (e: RPointerEvent) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    look.current.x = 0;
    look.current.y = 0;
  };

  const phase = s.phase;
  const intro = phase === "loading" || phase === "ready" || phase === "holding";
  const webglLive = s.renderer === "webgl";
  const showNotice = s.renderer === "poster" && s.fallbackReason;

  return (
    <section
      ref={rootRef}
      id="experience"
      aria-label="Chapter I — Awakening"
      data-phase={phase}
      data-renderer={s.renderer}
      data-fallback={s.fallbackReason ?? ""}
      className="vn-stage relative isolate h-[100svh] min-h-[20rem] w-full overflow-hidden bg-forest text-felt"
      onPointerDown={onStageDown}
      onPointerMove={onStageMove}
      onPointerUp={onStageUp}
      onPointerCancel={onStageUp}
      onPointerOver={onUiOver}
      onClickCapture={onUiClick}
    >
      {/* Poster layer: real photographs, visible from first paint and whenever WebGL is not. */}
      <div className={`absolute inset-0 transition-opacity duration-700 ${webglLive ? "opacity-0" : "opacity-100"}`} aria-hidden={webglLive}>
        <Poster media={media.scenes.mountain} visible={!(phase === "arrived" || cut)} priority />
        {/* Next shot's poster is fetched only once the journey starts (press, activate or skip). */}
        {(phase === "holding" || phase === "flying" || phase === "arrived") && (
          <Poster media={media.scenes.valley} visible={phase === "arrived" || cut} />
        )}
        <div className={`vn-veil ${veil ? "vn-veil--on" : ""}`} aria-hidden />
      </div>

      {s.renderer !== "poster" && (
        <div className="absolute inset-0" aria-hidden>
          <Stage
            media={media}
            director={director}
            orientation={orientation}
            look={look}
            paused={paused}
            onReady={onReady}
            onFail={onFail}
            onContextLost={onContextLost}
          />
        </div>
      )}

      {/* Shared film look: animated grain + vignette over photos, eagle and clouds alike. */}
      {/* Still-photo route only; the WebGL path renders its own grain/vignette passes. */}
      {!webglLive && <div className="vn-film" aria-hidden />}
      {/* Legibility scrims (no text is baked into images). */}
      <div className="vn-scrim pointer-events-none absolute inset-0" aria-hidden />

      {/* ---- Overlay UI ---- */}
      <div className="vn-safe relative z-10 flex h-full flex-col">
        <header className="relative z-20 flex items-center justify-between gap-4">
          <BrandMark />
          <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-6">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSound}
                aria-pressed={sound === "on"}
                className="vn-focus vn-ghost inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2 text-sm sm:rounded-sm"
                title={sound === "denied" ? "Audio is unavailable in this browser" : undefined}
              >
                <SpeakerIcon on={sound === "on"} />
                <span className="sr-only sm:not-sr-only">
                  {sound === "on" ? "Sound on" : sound === "denied" ? "Sound unavailable" : "Sound off"}
                </span>
              </button>
              {sound === "on" && (
                <label className="hidden items-center gap-2 text-xs text-felt/70 md:flex">
                  <span className="sr-only">Volume</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={volume}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setVolume(v);
                      wind.current?.setVolume(v);
                    }}
                    className="vn-range w-20"
                    data-no-drag
                  />
                </label>
              )}
            </div>
            <Link href="/tours" className="vn-focus vn-ghost inline-flex min-h-11 items-center gap-2 rounded-sm px-2 text-sm">
              <span className="sm:hidden">Tours</span>
              <span className="hidden sm:inline">Explore tours</span>
              <span aria-hidden className="hidden sm:inline">→</span>
            </Link>
          </nav>
        </header>

        <EntryGate open={gateOpen} loaded={phase !== "loading"} onEnter={enter} />

        {/* Intro copy — upper-middle on phones, bottom-left on wide screens (Stitch V0.4 layouts). */}
        <div inert={hydrated && gateOpen} className={`${gateOpen ? "vn-gated" : ""} ${revealed ? "vn-reveal" : ""} vn-copy flex flex-1 flex-col justify-start pt-[12svh] md:justify-end md:pt-0 md:pb-36`}>
          <div className={`vn-fade max-w-2xl ${intro ? "" : "vn-fade--out"}`} aria-hidden={!intro}>
            <p className="vn-eyebrow mb-3 text-gold-light">Chapter I — Awakening</p>
            <h1 className="font-display text-[clamp(2.5rem,11vw,3.75rem)] leading-[1.02] tracking-[-0.015em] md:text-[clamp(4rem,7.2vw,6.75rem)] md:leading-[0.95]">
              Beyond the known.
            </h1>
            <p className="mt-4 max-w-[17rem] text-[0.95rem] leading-relaxed text-felt/85 md:max-w-none md:text-base">
              An interactive journey into the mountains of Kyrgyzstan.
            </p>
          </div>

          <div className={`vn-fade max-w-xl ${phase === "arrived" ? "" : "vn-fade--out"} ${s.storyOpen ? "max-md:opacity-0" : ""}`} aria-hidden={phase !== "arrived"}>
            {phase === "arrived" && (
              <>
                <p className="vn-eyebrow mb-3 text-gold-light">Arrival</p>
                <h2 className="font-display text-[clamp(2.25rem,9vw,3.25rem)] leading-[1.04] tracking-[-0.01em] md:text-[clamp(3rem,5vw,4.5rem)]">
                  {media.scenes.valley.location}
                </h2>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    ref={storyBtnRef}
                    type="button"
                    onClick={() => dispatch({ type: "OPEN_STORY" })}
                    aria-expanded={s.storyOpen}
                    aria-controls="vn-story"
                    className="vn-focus vn-btn vn-btn--primary"
                  >
                    Story &amp; credits
                  </button>
                  <button type="button" onClick={() => dispatch({ type: "REPLAY" })} className="vn-focus vn-btn vn-btn--ghost">
                    <ReplayIcon /> Replay
                  </button>
                  <Link href="/tours" className="vn-focus vn-btn vn-btn--ghost">
                    Explore tours
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Bottom bar: ticks · hold control · skip / chapter (thumb zone on phones). */}
        <div inert={hydrated && gateOpen} className={`${gateOpen ? "vn-gated" : ""} ${revealed ? "vn-reveal vn-reveal--late" : ""} relative flex items-end justify-between gap-3 pb-1`}>
          <ChapterTicks />

          <div className={`absolute bottom-0 left-1/2 flex -translate-x-1/2 flex-col items-center ${phase === "arrived" ? "pointer-events-none opacity-0" : ""} transition-opacity duration-500`}>
            <div className={`transition-opacity duration-500 ${phase === "flying" ? "pointer-events-none opacity-0" : ""}`}>
              <button
                type="button"
                className="vn-hold vn-focus"
                aria-label="Begin flight. Press and hold, or press Enter."
                aria-describedby="vn-hold-hint"
                data-holding={phase === "holding" || undefined}
                disabled={phase === "flying" || phase === "arrived"}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dispatch({ type: "PRESS" });
                }}
                onPointerUp={() => dispatch({ type: "RELEASE" })}
                onPointerCancel={() => dispatch({ type: "CANCEL" })}
                onLostPointerCapture={() => dispatch({ type: "RELEASE" })}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
                    e.preventDefault();
                    dispatch({ type: "ACTIVATE" });
                  }
                }}
                onClick={(e) => e.detail === 0 && dispatch({ type: "ACTIVATE" })}
                onDoubleClick={() => dispatch({ type: "ACTIVATE" })}
                onContextMenu={(e) => e.preventDefault()}
              >
                <svg aria-hidden viewBox="0 0 96 96" className="absolute inset-0 h-full w-full -rotate-90">
                  <circle cx="48" cy="48" r={RING_R} fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
                  <circle
                    ref={ringRef}
                    cx="48"
                    cy="48"
                    r={RING_R}
                    fill="none"
                    stroke="var(--color-gold-light)"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeDasharray={RING_C}
                    strokeDashoffset={RING_C}
                  />
                </svg>
                <span className="relative text-[0.72rem] font-medium tracking-[0.1em]">
                  {phase === "holding" ? "Keep holding" : "Hold to fly"}
                </span>
              </button>
              <p id="vn-hold-hint" className="mt-2 text-center text-[0.7rem] tracking-wide text-felt/70">
                <span className="vn-hint-fine">or press Enter</span>
                <span className="vn-hint-coarse">or double-tap</span>
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            {phase !== "arrived" && (
              <button type="button" onClick={() => dispatch({ type: "SKIP" })} className="vn-focus vn-ghost min-h-11 rounded-sm px-2 text-xs tracking-[0.12em]">
                Skip
              </button>
            )}
            <div className="hidden md:block">
              <Credit scene={scene} />
            </div>
          </div>
        </div>
        <div className="mt-1 text-center md:hidden">
          <Credit scene={scene} compact />
        </div>

        {showNotice && (
          <p role="status" className="vn-notice mt-2 self-center text-center text-xs text-felt/80">
            {s.fallbackReason === "reduced-motion" && "Reduced motion: showing still photographs."}
            {s.fallbackReason === "no-webgl" && "This browser can’t show the 3D view — showing still photographs."}
            {(s.fallbackReason === "context-lost" || s.fallbackReason === "asset-failed") && (
              <>
                {s.fallbackReason === "asset-failed" ? "3D scene didn’t load" : "3D view was interrupted"} — showing still photographs.{" "}
                <button type="button" className="vn-focus underline underline-offset-4" onClick={() => dispatch({ type: "RETRY_WEBGL" })}>
                  Retry
                </button>
              </>
            )}
          </p>
        )}
      </div>

      {/* Story & credits panel (non-modal; Escape closes, focus returns). */}
      <div
        id="vn-story"
        ref={storyRef}
        role="region"
        aria-label="Story and credits"
        tabIndex={-1}
        hidden={!s.storyOpen}
        className="vn-story vn-focus z-20"
        data-no-drag
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-display text-2xl leading-tight">{media.scenes.valley.location}</h2>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: "CLOSE_STORY" });
              storyBtnRef.current?.focus();
            }}
            className="vn-focus vn-ghost -mr-2 -mt-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full"
          >
            <span aria-hidden>✕</span>
            <span className="sr-only">Close</span>
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-felt/80">
          Destination story copy is pending verified content. Location is given as stated on each photograph&rsquo;s source page.
        </p>
        <dl className="mt-5 space-y-4 text-sm">
          {[media.scenes.mountain, media.scenes.valley].map((m, i) => (
            <div key={m.id}>
              <dt className="vn-eyebrow text-gold-light">{i === 0 ? "Opening shot" : "Arrival shot"}</dt>
              <dd className="mt-1 leading-relaxed">
                {m.location}
                <br />
                <span className="text-felt/75">
                  Photo: {m.creator} ·{" "}
                  {m.licenseUrl ? (
                    <a className="vn-focus underline underline-offset-2" href={m.licenseUrl} target="_blank" rel="noreferrer">
                      {m.license}
                    </a>
                  ) : (
                    m.license
                  )}{" "}
                  ·{" "}
                  <a className="vn-focus underline underline-offset-2" href={m.sourceUrl} target="_blank" rel="noreferrer">
                    source
                  </a>
                </span>
              </dd>
            </div>
          ))}
          <div>
            <dt className="vn-eyebrow text-gold-light">Effects</dt>
            <dd className="mt-1 leading-relaxed text-felt/75">
              Depth is estimated by a machine-learning model ({media.scenes.mountain.depthModel}); clouds are procedural; the music layers and
              interface sounds are synthesized placeholders (no licensed recordings yet); the eagle model is a local prototype asset. The cut between shots is artistic — the two places are not a continuous flight.
            </dd>
          </div>
        </dl>
      </div>

      <p className="sr-only" aria-live="polite">
        {announce[phase](media.scenes.valley.location)}
      </p>
    </section>
  );
}

function Poster({ media, visible, priority }: { media: SceneMedia; visible: boolean; priority?: boolean }) {
  const L = media.landscape;
  const P = media.portrait;
  const [fx, fy] = L.focal;
  const [px, py] = P.focal;
  return (
    <picture className={`absolute inset-0 transition-opacity duration-[900ms] ${visible ? "opacity-100" : "opacity-0"}`}>
      <source media="(max-aspect-ratio: 4/5)" type="image/avif" srcSet={P.avif} sizes="min(100vw, 360px)" />
      <source media="(max-aspect-ratio: 4/5)" type="image/webp" srcSet={P.webp} sizes="min(100vw, 360px)" />
      <source type="image/avif" srcSet={L.avif} sizes="100vw" />
      <source type="image/webp" srcSet={L.webp} sizes="100vw" />
      <img
        src={L.jpg}
        alt={visible ? media.alt : ""}
        width={L.width}
        height={L.height}
        fetchPriority={priority ? "high" : "low"}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className="vn-poster h-full w-full object-cover"
        style={{ ["--fx" as string]: `${fx * 100}%`, ["--fy" as string]: `${fy * 100}%`, ["--px" as string]: `${px * 100}%`, ["--py" as string]: `${py * 100}%` }}
      />
    </picture>
  );
}

function Credit({ scene, compact }: { scene: SceneMedia; compact?: boolean }) {
  return (
    <p className={`text-[0.625rem] leading-snug tracking-wide text-felt/60 ${compact ? "" : "max-w-xs text-right"}`}>
      <a href={scene.sourceUrl} target="_blank" rel="noreferrer" className="vn-focus hover:text-felt" data-no-drag>
        {compact ? `Photo: ${scene.creator} · ${scene.license}` : `${scene.location} · ${scene.creator} · ${scene.license}`}
      </a>
    </p>
  );
}

function ChapterTicks() {
  return (
    <div className="flex min-w-16 flex-col gap-1.5 pb-3" aria-label="Chapter 1 of 5" role="img">
      <span className="text-xs tracking-[0.18em] text-felt/90">01 / 05</span>
      <span aria-hidden className="flex items-center gap-1">
        <span className="h-[1.5px] w-4 bg-gold-light" />
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-px w-2 bg-felt/35" />
        ))}
      </span>
    </div>
  );
}

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" />
      {on ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
    </svg>
  );
}

function ReplayIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
    </svg>
  );
}
