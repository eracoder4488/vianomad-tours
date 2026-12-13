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
import { CHAPTERS, MIST_CLEAR_THRESHOLD, initialMistState, mistReducer, type MistPhase } from "@/lib/chapters";
import { MistMask } from "@/lib/mist";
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

const announceMist: Record<MistPhase, (loc: string) => string> = {
  off: () => "",
  entering: () => "Chapter II, The Jailoo. Mist is rolling in.",
  misty: () => "Drag across the mist to clear it, or use the Clear the mist button.",
  revealing: () => "The mist is clearing.",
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

  // ---- Chapter II (The Jailoo): drag to clear the mist ---------------------
  const [mist, mistDispatch] = useReducer(mistReducer, initialMistState);
  const chapter = mist.phase === "off" ? 1 : 2;
  const jailooMedia = media.scenes.jailoo;
  const [jailooReady, setJailooReady] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const mistTimers = useRef<number[]>([]);
  const lastSample = useRef(0);
  const inPasture = chapter === 2 && mist.phase !== "entering";

  const scene: SceneMedia =
    inPasture && jailooMedia ? jailooMedia : s.phase === "arrived" || cut ? media.scenes.valley : media.scenes.mountain;
  const storyOpen = chapter === 2 ? mist.storyOpen : s.storyOpen;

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

  useEffect(() => {
    const m = new MistMask();
    director.mist = m;
    const fit = () => m.resize(window.innerWidth / window.innerHeight);
    fit();
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      director.mist = null;
    };
  }, [director]);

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

  // ---- Chapter II side effects (one place drives the Director for the mist) --
  useEffect(() => {
    mistTimers.current.forEach(clearTimeout);
    mistTimers.current = [];
    const later = (fn: () => void, ms: number) => mistTimers.current.push(window.setTimeout(fn, ms));
    const webgl = s.renderer === "webgl";
    if (mist.phase !== "off") wind.current?.setScene(mist.phase === "entering" || mist.phase === "misty" ? "mist" : "pasture");

    switch (mist.phase) {
      case "entering":
        if (reducedMotion) {
          director.pastureNow();
          mistDispatch({ type: "CLEAR" });
        } else if (webgl) {
          if (!jailooReady) break; // waits for Chapter II's textures (effect re-runs when ready)
          if (director.pose.scene !== 1) director.arrive();
          director.enterMist({ onEnd: () => mistDispatch({ type: "ENTERED" }) });
          later(() => mistDispatch({ type: "ENTERED" }), TIMING.mistEnterS * 1000 + 3000); // watchdog
        } else {
          setVeil(true);
          later(() => mistDispatch({ type: "ENTERED" }), TIMING.posterFadeMs);
        }
        break;
      case "revealing":
        if (reducedMotion) {
          director.pastureNow();
          mistDispatch({ type: "REVEALED" });
        } else if (webgl) {
          director.revealPasture(() => mistDispatch({ type: "REVEALED" }));
          later(() => mistDispatch({ type: "REVEALED" }), TIMING.mistRevealS * 1000 + 3000); // watchdog
        } else {
          setVeil(false);
          later(() => mistDispatch({ type: "REVEALED" }), TIMING.posterFadeMs);
        }
        break;
      case "arrived":
        setVeil(false);
        break;
    }
  }, [mist.phase, s.renderer, reducedMotion, jailooReady, director]);
  useEffect(() => () => mistTimers.current.forEach(clearTimeout), []);

  const goChapter = (id: number) => {
    setNavOpen(false);
    if (id === chapter) return;
    if (id === 2 && jailooMedia) {
      if (s.phase !== "arrived") dispatch({ type: "SKIP" });
      mistDispatch({ type: "ENTER" });
    } else if (id === 1) {
      mistDispatch({ type: "LEAVE" });
      dispatch({ type: "REPLAY" });
    }
  };

  // Story panel focus management + Escape.
  useEffect(() => {
    if (storyOpen) storyRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && storyOpen) {
        dispatch({ type: "CLOSE_STORY" });
        mistDispatch({ type: "CLOSE_STORY" });
        storyBtnRef.current?.focus();
      }
      if (e.key === "Escape" && navOpen) setNavOpen(false);
      // Enter on the bare page begins the flight, as the hint promises.
      if (e.key === "Enter" && !e.repeat && !gateOpen && document.activeElement === document.body) {
        dispatch({ type: "ACTIVATE" });
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [storyOpen, gateOpen, navOpen]);

  // Test/diagnostic hook (no tracking; in-memory only).
  useEffect(() => {
    const w = window as unknown as { __vianomad?: Record<string, unknown> };
    w.__vianomad = { ...(w.__vianomad ?? {}), state: s, mist };
  }, [s, mist]);

  // ---- callbacks ------------------------------------------------------------
  const onReady = useCallback(() => dispatch({ type: "ASSET_READY" }), []);
  const onFail = useCallback(() => dispatch({ type: "ASSET_FAILED" }), []);
  const onContextLost = useCallback(() => dispatch({ type: "CONTEXT_LOST" }), []);
  const onJailooReady = useCallback(() => setJailooReady(true), []);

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
  const painting = mist.phase === "misty" && s.renderer === "webgl";
  const paint = (e: RPointerEvent) => {
    const r = rootRef.current?.getBoundingClientRect();
    const m = director.mist;
    if (!r || !m) return;
    m.stroke((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    const now = performance.now();
    if (now - lastSample.current > 120) {
      lastSample.current = now;
      mistDispatch({ type: "PROGRESS", cleared: m.cleared() });
    }
  };
  const onStageDown = (e: RPointerEvent) => {
    if (s.renderer !== "webgl" || (e.target as HTMLElement).closest("a,button,input,[data-no-drag]")) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (painting) paint(e);
  };
  const onStageMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (painting) return paint(e);
    const w = window.innerWidth;
    const h = window.innerHeight;
    look.current.x = Math.max(-1, Math.min(1, -(e.clientX - d.x) / (w * 0.3)));
    look.current.y = Math.max(-1, Math.min(1, (e.clientY - d.y) / (h * 0.3)));
  };
  const onStageUp = (e: RPointerEvent) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    if (painting && director.mist) {
      director.mist.endStroke();
      mistDispatch({ type: "PROGRESS", cleared: director.mist.cleared() });
    }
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
      aria-label={chapter === 1 ? "Chapter I — Awakening" : "Chapter II — The Jailoo"}
      data-phase={phase}
      data-renderer={s.renderer}
      data-fallback={s.fallbackReason ?? ""}
      data-chapter={chapter}
      data-mist={mist.phase}
      style={painting ? { touchAction: "none", userSelect: "none", WebkitUserSelect: "none" } : undefined}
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
          <Poster media={media.scenes.valley} visible={(phase === "arrived" || cut) && !inPasture} />
        )}
        {jailooMedia && (chapter === 2 || phase === "arrived") && <Poster media={jailooMedia} visible={inPasture} />}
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
            wantJailoo={Boolean(jailooMedia) && (phase === "flying" || phase === "arrived" || chapter === 2)}
            onJailooReady={onJailooReady}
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

          <div className={`vn-fade max-w-xl ${phase === "arrived" && chapter === 1 ? "" : "vn-fade--out"} ${s.storyOpen ? "max-md:opacity-0" : ""}`} aria-hidden={phase !== "arrived" || chapter !== 1}>
            {phase === "arrived" && chapter === 1 && (
              <>
                <p className="vn-eyebrow mb-3 text-gold-light">Arrival</p>
                <h2 className="font-display text-[clamp(2.25rem,9vw,3.25rem)] leading-[1.04] tracking-[-0.01em] md:text-[clamp(3rem,5vw,4.5rem)]">
                  {media.scenes.valley.location}
                </h2>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  {jailooMedia && (
                    <button type="button" onClick={() => goChapter(2)} className="vn-focus vn-btn vn-btn--primary">
                      Continue to Chapter II <span aria-hidden>→</span>
                    </button>
                  )}
                  <button
                    ref={storyBtnRef}
                    type="button"
                    onClick={() => dispatch({ type: "OPEN_STORY" })}
                    aria-expanded={s.storyOpen}
                    aria-controls="vn-story"
                    className={`vn-focus vn-btn ${jailooMedia ? "vn-btn--ghost" : "vn-btn--primary"}`}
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

          {/* Chapter II — while misty: what to do. */}
          <div className={`vn-fade max-w-xl ${mist.phase === "entering" || mist.phase === "misty" ? "" : "vn-fade--out"}`} aria-hidden={!(mist.phase === "entering" || mist.phase === "misty")}>
            {(mist.phase === "entering" || mist.phase === "misty") && (
              <>
                <p className="vn-eyebrow mb-3 text-gold-light">Chapter II — The Jailoo</p>
                <h2 className="font-display text-[clamp(2.25rem,9vw,3.25rem)] leading-[1.04] tracking-[-0.01em] md:text-[clamp(3rem,5vw,4.5rem)]">
                  Into the mist.
                </h2>
                <p className="mt-4 max-w-[19rem] text-[0.95rem] leading-relaxed text-felt/85 md:max-w-md md:text-base">
                  A jailoo is a high summer pasture.{" "}
                  <span className="vn-hint-fine">{s.renderer === "webgl" ? "Drag across the mist to clear the way." : "Clear the mist to continue."}</span>
                  <span className="vn-hint-coarse">{s.renderer === "webgl" ? "Swipe across the mist to clear the way." : "Clear the mist to continue."}</span>
                </p>
              </>
            )}
          </div>

          {/* Chapter II — arrival. */}
          <div className={`vn-fade max-w-xl ${mist.phase === "arrived" ? "" : "vn-fade--out"} ${mist.storyOpen ? "max-md:opacity-0" : ""}`} aria-hidden={mist.phase !== "arrived"}>
            {mist.phase === "arrived" && jailooMedia && (
              <>
                <p className="vn-eyebrow mb-3 text-gold-light">Chapter II — The Jailoo</p>
                <h2 className="font-display text-[clamp(2.25rem,9vw,3.25rem)] leading-[1.04] tracking-[-0.01em] md:text-[clamp(3rem,5vw,4.5rem)]">
                  {jailooMedia.location}
                </h2>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link href="/tours" className="vn-focus vn-btn vn-btn--primary">
                    Explore tours
                  </Link>
                  <button
                    ref={storyBtnRef}
                    type="button"
                    onClick={() => mistDispatch({ type: "OPEN_STORY" })}
                    aria-expanded={mist.storyOpen}
                    aria-controls="vn-story"
                    className="vn-focus vn-btn vn-btn--ghost"
                  >
                    Story &amp; credits
                  </button>
                  <button type="button" onClick={() => goChapter(1)} className="vn-focus vn-btn vn-btn--ghost">
                    <ReplayIcon /> Chapter I
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Bottom bar: ticks · hold control · skip / chapter (thumb zone on phones). */}
        <div inert={hydrated && gateOpen} className={`${gateOpen ? "vn-gated" : ""} ${revealed ? "vn-reveal vn-reveal--late" : ""} relative flex items-end justify-between gap-3 pb-1`}>
          <ChapterNav current={chapter} open={navOpen} setOpen={setNavOpen} go={goChapter} hasChapter2={Boolean(jailooMedia)} />

          <div className={`absolute bottom-0 left-1/2 flex -translate-x-1/2 flex-col items-center ${phase === "arrived" || chapter === 2 ? "pointer-events-none opacity-0" : ""} transition-opacity duration-500`} aria-hidden={chapter === 2 || undefined}>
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

          {(mist.phase === "misty" || mist.phase === "entering") && (
            <div className="absolute bottom-0 left-1/2 flex -translate-x-1/2 flex-col items-center">
              <button
                type="button"
                className="vn-hold vn-focus"
                aria-label="Clear the mist"
                aria-describedby="vn-mist-hint"
                onClick={() => mistDispatch({ type: "CLEAR" })}
                data-no-drag
              >
                <svg aria-hidden viewBox="0 0 96 96" className="absolute inset-0 h-full w-full -rotate-90">
                  <circle cx="48" cy="48" r={RING_R} fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
                  <circle
                    cx="48"
                    cy="48"
                    r={RING_R}
                    fill="none"
                    stroke="var(--color-gold-light)"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeDasharray={RING_C}
                    strokeDashoffset={RING_C * (1 - Math.min(1, mist.cleared / MIST_CLEAR_THRESHOLD))}
                    style={{ transition: "stroke-dashoffset 200ms linear" }}
                  />
                </svg>
                <span className="relative text-[0.72rem] font-medium tracking-[0.1em]">Clear the mist</span>
              </button>
              <p id="vn-mist-hint" className="mt-2 text-center text-[0.7rem] tracking-wide text-felt/70">
                {s.renderer === "webgl" ? "or drag across it" : "tap to continue"}
              </p>
            </div>
          )}

          <div className="flex flex-col items-end gap-2">
            {phase !== "arrived" && chapter === 1 && (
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
        hidden={!storyOpen}
        className="vn-story vn-focus z-20"
        data-no-drag
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-display text-2xl leading-tight">{chapter === 2 && jailooMedia ? jailooMedia.location : media.scenes.valley.location}</h2>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: "CLOSE_STORY" });
              mistDispatch({ type: "CLOSE_STORY" });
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
          {[media.scenes.mountain, media.scenes.valley, ...(jailooMedia ? [jailooMedia] : [])].map((m, i) => (
            <div key={m.id}>
              <dt className="vn-eyebrow text-gold-light">{["Chapter I · opening", "Chapter I · arrival", "Chapter II · the jailoo"][i]}</dt>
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
              interface sounds are synthesized placeholders (no licensed recordings yet); the eagle model is a local prototype asset. The cuts between shots are artistic — the places are not a continuous journey. The mist in Chapter II is procedural, not part of the photograph.
            </dd>
          </div>
        </dl>
      </div>

      <p className="sr-only" aria-live="polite">
        {chapter === 2 ? announceMist[mist.phase](jailooMedia?.location ?? "") : announce[phase](media.scenes.valley.location)}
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

/**
 * Chapter menu (principle from the reference: chapter pictograms). A single
 * 44px trigger showing "0N / 05" opens a list; unbuilt chapters are disabled.
 */
function ChapterNav(p: { current: number; open: boolean; setOpen: (o: boolean) => void; go: (id: number) => void; hasChapter2: boolean }) {
  return (
    <div className="relative pb-1" data-no-drag>
      <button
        type="button"
        onClick={() => p.setOpen(!p.open)}
        aria-expanded={p.open}
        aria-controls="vn-chapters"
        aria-label={`Chapters: chapter ${p.current} of 5`}
        className="vn-focus flex min-h-11 min-w-16 flex-col justify-center gap-1.5 rounded-sm pr-2 text-left"
      >
        <span className="text-xs tracking-[0.18em] text-felt/90">0{p.current} / 05</span>
        <span aria-hidden className="flex items-center gap-1">
          {CHAPTERS.map((c) => (
            <span key={c.id} className={c.id === p.current ? "h-[1.5px] w-4 bg-gold-light" : "h-px w-2 bg-felt/35"} />
          ))}
        </span>
      </button>
      {p.open && (
        <ul id="vn-chapters" className="vn-chapters">
          {CHAPTERS.map((c) => {
            const available = c.built && (c.id !== 2 || p.hasChapter2);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  disabled={!available}
                  aria-current={c.id === p.current ? "step" : undefined}
                  onClick={() => p.go(c.id)}
                  className="vn-focus vn-chapters__item"
                >
                  <ChapterIcon id={c.id} />
                  <span className="vn-chapters__num">{c.numeral}</span>
                  <span>{c.title ?? "Coming soon"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ChapterIcon({ id }: { id: number }) {
  const paths: Record<number, string> = {
    1: "M3 17 9 8l4 5 3-4 5 8", // ridge
    2: "M5 17v-5a7 4 0 0 1 14 0v5M3 17h18M12 8V6", // yurt
  };
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      {paths[id] ? <path d={paths[id]} /> : <circle cx="12" cy="12" r="2.5" strokeDasharray="2 2" />}
    </svg>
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
