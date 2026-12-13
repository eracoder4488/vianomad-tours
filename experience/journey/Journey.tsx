"use client";

/**
 * The scroll journey (approved mockup, 2026-12-13): five chapters on one
 * fixed WebGL stage. Scroll position drives the Director's pose every frame;
 * scrolling is never captured or blocked. Without WebGL the same chapters play
 * as still photos; with reduced motion the camera stays still and scenes
 * change through a short fade.
 */
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ExampleNotice, TourCard, WhatsAppButton } from "@/components/tours";
import { Director } from "@/lib/director";
import {
  CHAPTERS,
  TOTAL_SCREENS,
  chapterAt,
  sampleJourney,
  sampleJourneyReduced,
  scrollToTimeline,
  timelineToScroll,
  transitionScreens,
  type Anchor,
} from "@/lib/journey";
import type { MediaManifest } from "@/lib/media";
import { toursFor } from "@/lib/tours";
import { SoundEngine, type SoundScene } from "@/lib/sound";
import type { LookInput, Orientation } from "../Stage";
import { AltitudeGauge, BoardingPass, Choose, Etiquette, LakeFacts, SeasonRing, Title, ToursRow } from "./FieldNotes";

const Stage = dynamic(() => import("../Stage"), { ssr: false });

interface SceneFile {
  texture: string;
  depth: string;
  jpg: string;
  width: number;
  height: number;
}
export type JourneyMedia = Record<"kelsuu-arch" | "yurt" | "tunduk", Record<Orientation, SceneFile>>;

/** Scene id → manifest entry, for the still-photo fallback. */
function stills(media: MediaManifest, journey: JourneyMedia, o: Orientation): Record<number, string> {
  return {
    0: media.scenes.mountain[o].jpg,
    2: media.scenes.jailoo?.[o].jpg ?? media.scenes.valley[o].jpg,
    3: journey["kelsuu-arch"][o].jpg,
    4: journey.yurt[o].jpg,
    5: journey.tunduk[o].jpg,
  };
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

function useSongKulNow() {
  const [now, setNow] = useState<{ time: string; temp: number; day: boolean } | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=41.86&longitude=75.13&current=temperature_2m,is_day&timezone=Asia%2FBishkek&forecast_days=1",
      { signal: ctl.signal },
    )
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => {
        const c = j?.current;
        if (typeof c?.time !== "string" || typeof c?.temperature_2m !== "number") return;
        setNow({ time: c.time.slice(11, 16), temp: Math.round(c.temperature_2m), day: c.is_day === 1 });
      })
      .catch(() => {});
    return () => ctl.abort();
  }, []);
  return now;
}

/**
 * Measures each chapter's start and content end (document px) and turns them
 * into scroll ↔ timeline anchors. Re-measured on resize and content changes.
 */
function useAnchors() {
  const root = useRef<HTMLDivElement>(null);
  const anchors = useRef<Anchor[]>([]);
  const measure = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const y = (n: Element) => n.getBoundingClientRect().top + window.scrollY;
    const list: Anchor[] = [];
    el.querySelectorAll<HTMLElement>("[data-chapter]").forEach((sec) => {
      const i = Number(sec.dataset.chapter);
      const c = CHAPTERS[i];
      const end = sec.querySelector("[data-rest-end]");
      list.push([y(sec), c.at]);
      if (end) list.push([y(end) - window.innerHeight * 0.35, c.restEnd]);
    });
    const last = el.querySelector("[data-chapter='4']");
    if (last) list.push([y(last) + last.getBoundingClientRect().height, TOTAL_SCREENS]);
    // Keep strictly ascending (a very short chapter must not reverse the mapping).
    for (let i = 1; i < list.length; i++) list[i][0] = Math.max(list[i][0], list[i - 1][0] + 1);
    list[0][0] = 0;
    anchors.current = list;
  }, []);
  useEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (root.current) ro.observe(root.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);
  return { root, anchors, anchor: measure };
}

/** One chapter: content in normal flow, then an empty spacer where its transition plays. */
function Chapter({ i, children }: { i: number; anchor: () => void; children: React.ReactNode }) {
  const c = CHAPTERS[i];
  const spacer = transitionScreens(i);
  return (
    <section id={c.id} data-chapter={i} aria-label={`Chapter ${c.n}: ${c.name}`} className="pointer-events-none relative z-20 px-5 md:px-10 [&>*]:pointer-events-auto">
      {children}
      <div data-rest-end aria-hidden className="h-[18svh] md:h-[35svh]" />
      {spacer > 0 && <div aria-hidden className="h-[calc(var(--sp)*80svh)] md:h-[calc(var(--sp)*100svh)]" style={{ "--sp": spacer } as React.CSSProperties} />}
    </section>
  );
}

/** Field-note cards sit to the right on wide screens. */
function Side({ children }: { children: React.ReactNode }) {
  return <div className="max-w-xl md:ml-auto md:mr-24">{children}</div>;
}

/** Music for each chapter (lib/sound.ts mixes). */
const CHAPTER_SOUND: SoundScene[] = ["mountains", "nature", "wonders", "culture", "night"];
const SOUND_KEY = "vn-sound";

/**
 * Sound is ON by default. Browsers only allow audio after a tap, click or key
 * press (scrolling does not count), so the score starts on the first such
 * gesture anywhere on the page. Turning it off is remembered.
 */
function useJourneySound() {
  const engine = useRef<SoundEngine | null>(null);
  const [wanted, setWanted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [denied, setDenied] = useState(false);
  const wantedRef = useRef(true);
  const last = useRef<{ scene: SoundScene | null; clouds: number }>({ scene: null, clouds: -1 });

  const start = useCallback(async () => {
    engine.current ??= new SoundEngine();
    const ok = await engine.current.start();
    if (!wantedRef.current) return void engine.current.stop(); // turned off while starting
    setPlaying(ok && engine.current.running);
    setDenied(!ok);
  }, []);

  useEffect(() => {
    const off = localStorage.getItem(SOUND_KEY) === "off";
    wantedRef.current = !off;
    setWanted(!off);
    const gesture = (e: Event) => {
      if (!wantedRef.current || engine.current?.running) return;
      if ((e.target as Element | null)?.closest?.("[data-sound-toggle]")) return; // the toggle handles itself
      if (e instanceof KeyboardEvent && (e.key === "Escape" || e.key === "Tab")) return;
      void start();
    };
    const opts = { capture: true, passive: true } as const;
    for (const t of ["pointerup", "keydown", "touchend"]) window.addEventListener(t, gesture, opts);
    const vis = () => (document.hidden ? engine.current?.suspend() : engine.current?.resume());
    document.addEventListener("visibilitychange", vis);
    return () => {
      for (const t of ["pointerup", "keydown", "touchend"]) window.removeEventListener(t, gesture, opts);
      document.removeEventListener("visibilitychange", vis);
      engine.current?.dispose();
      engine.current = null;
    };
  }, [start]);

  const toggle = useCallback(async () => {
    const next = !wantedRef.current || !engine.current?.running;
    wantedRef.current = next;
    setWanted(next);
    localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    if (next) await start();
    else {
      setPlaying(false);
      await engine.current?.stop();
    }
  }, [start]);

  /** Called ~30×/s from the scroll loop; only touches the mix when something changed. */
  const follow = useCallback((scene: SoundScene, clouds: number) => {
    const e = engine.current;
    if (!e?.running) return;
    const l = last.current;
    if (scene !== l.scene) {
      l.scene = scene;
      e.setScene(scene);
    }
    if (Math.abs(clouds - l.clouds) > 0.02) {
      l.clouds = clouds;
      e.setIntensity(clouds);
    }
  }, []);

  return useMemo(() => ({ wanted, playing, denied, toggle, follow }), [wanted, playing, denied, toggle, follow]);
}

function SoundToggle({ wanted, playing, denied, toggle }: ReturnType<typeof useJourneySound>) {
  const label = denied ? "Sound unavailable" : !wanted ? "Sound off" : playing ? "Sound on" : "Tap for sound";
  return (
    <button
      type="button"
      data-sound-toggle
      onClick={toggle}
      aria-pressed={wanted && playing}
      aria-label={wanted && playing ? "Sound on. Turn sound off" : "Sound off. Turn sound on"}
      title={denied ? "Audio is unavailable in this browser" : undefined}
      className="vn-focus inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-1.5 text-sm text-felt/90 hover:text-felt sm:px-2"
    >
      <span className={wanted && !playing && !denied ? "motion-safe:animate-pulse" : ""}>
        <SpeakerIcon on={wanted && playing} />
      </span>
      <span className="max-sm:sr-only">{label}</span>
    </button>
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

export function Journey({ media, journey }: { media: MediaManifest; journey: JourneyMedia }) {
  const director = useMemo(() => new Director(), []);
  const look = useRef<LookInput>({ x: 0, y: 0 });
  const [orientation, setOrientation] = useState<Orientation>("landscape");
  const [chapter, setChapter] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [gl, setGl] = useState<"pending" | "on" | "off">("pending");
  const [reduced, setReduced] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [scene, setScene] = useState(0);
  const [ready, setReady] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const darkRef = useRef<HTMLDivElement>(null);
  const nightRef = useRef<HTMLDivElement>(null);
  const sheetClose = useRef<HTMLButtonElement>(null);
  const now = useSongKulNow();
  const { root, anchors, anchor } = useAnchors();
  const sound = useJourneySound();

  useEffect(() => {
    const fit = () => setOrientation(window.innerWidth / window.innerHeight < 0.8 ? "portrait" : "landscape");
    fit();
    window.addEventListener("resize", fit);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const rm = () => setReduced(mq.matches);
    rm();
    mq.addEventListener("change", rm);
    const vis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", vis);
    setGl(hasWebGL() ? "on" : "off");
    return () => {
      window.removeEventListener("resize", fit);
      mq.removeEventListener("change", rm);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  const extra = useMemo(
    () =>
      (["kelsuu-arch", "yurt", "tunduk"] as const).map((k, i) => {
        const s = journey[k][orientation];
        return { id: 3 + i, texture: s.texture, depth: s.depth, width: s.width, height: s.height };
      }),
    [journey, orientation],
  );
  const still = useMemo(() => stills(media, journey, orientation), [media, journey, orientation]);

  // Scroll → (eased) position → pose. Runs every frame; React state only ~30×/s for the UI.
  useEffect(() => {
    let raf = 0;
    let pos = scrollToTimeline(window.scrollY, anchors.current);
    let last = -1;
    const tick = (t: number) => {
      const target = scrollToTimeline(window.scrollY, anchors.current);
      pos = reduced ? target : pos + (target - pos) * 0.1;
      if (Math.abs(target - pos) < 0.0005) pos = target;
      const k = reduced ? sampleJourneyReduced(pos) : sampleJourney(pos);
      const p = director.pose;
      p.scene = k.scene;
      p.dolly = k.dolly;
      p.lift = k.lift;
      p.fovScale = k.fov;
      p.clouds = k.clouds;
      p.pan = 0;
      if (darkRef.current) darkRef.current.style.opacity = String(k.dark);
      if (nightRef.current) nightRef.current.style.opacity = String(k.night);
      if (t - last > 33) {
        last = t;
        setChapter(chapterAt(pos));
        setScrolled(window.scrollY > window.innerHeight * 0.6);
        sound.follow(CHAPTER_SOUND[chapterAt(pos)], k.clouds);
        setScene(k.scene);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || reduced) return;
      look.current.x = (e.clientX / window.innerWidth - 0.5) * 0.6;
      look.current.y = -(e.clientY / window.innerHeight - 0.5) * 0.4;
    };
    window.addEventListener("pointermove", move);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
    };
  }, [director, reduced, sound]);

  useEffect(() => {
    if (!sheet) return;
    sheetClose.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [sheet]);

  const behavior: ScrollBehavior = reduced ? "auto" : "smooth";
  const go = (at: number) => window.scrollTo({ top: timelineToScroll(at, anchors.current) + (at ? 2 : 0), behavior });
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior, block: "start" });
  const fail = useCallback(() => setGl("off"), []);
  const onReady = useCallback(() => setReady(true), []);
  const noop = useCallback(() => {}, []);
  const ch = CHAPTERS[chapter];
  const chTours = ch.love ? toursFor(ch.love) : [];

  return (
    <div id="experience" data-journey-chapter={ch.id} data-journey-gl={gl} className="relative text-felt" ref={root}>
      {/* Stage */}
      <div className="fixed inset-0 bg-forest" aria-hidden>
        {gl === "on" && (
          <Stage
            media={media}
            director={director}
            orientation={orientation}
            look={look}
            paused={hidden}
            onReady={onReady}
            onFail={fail}
            onContextLost={fail}
            wantJailoo
            onJailooReady={noop}
            extraScenes={extra}
            skipValley
            reducedMotion={reduced}
          />
        )}
        {/* Stills: server render, before WebGL draws, and the no-WebGL fallback. */}
        {(gl !== "on" || !ready) &&
          Object.entries(still).map(([id, src]) => (
            <img
              key={id}
              src={src}
              alt=""
              data-still={id}
              className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
              style={{ opacity: Number(id) === scene ? 1 : 0 }}
            />
          ))}
        <div ref={darkRef} className="pointer-events-none absolute inset-0 bg-[#0a1410] opacity-0" />
        <div ref={nightRef} className="jr-night pointer-events-none absolute inset-0 opacity-0" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-[#0e1c16]/85 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0e1c16]/70 to-transparent" />
      </div>

      {/* Chrome */}
      <div className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${scrolled ? "bg-[#0e1c16]/80 backdrop-blur-md" : ""}`}>
        <ExampleNotice />
        <header className="flex items-center justify-between gap-2 px-4 py-1 sm:px-5 md:px-10">
          <BrandMark />
          <nav aria-label="Main" className="flex items-center gap-0.5 text-sm sm:gap-2">
            <Link href="/tours" className="vn-focus vn-ghost inline-flex min-h-11 items-center px-1 sm:px-2">
              Tours
            </Link>
            <SoundToggle {...sound} />
            <WhatsAppButton label="Chat" compact />
          </nav>
        </header>
      </div>

      <nav aria-label="Chapters" className="fixed right-1 top-1/2 z-10 -translate-y-1/2 md:right-6 md:z-40">
        <ol className="flex flex-col items-end gap-3">
          {CHAPTERS.map((c, i) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => go(c.at)}
                className="vn-focus group flex min-h-8 items-center gap-2"
                aria-current={chapter === i ? "step" : undefined}
                aria-label={`Chapter ${c.n}: ${c.name}`}
              >
                <span className={`text-xs transition-opacity max-md:hidden ${chapter === i ? "text-gold-light opacity-100" : "opacity-0 group-hover:opacity-80"}`}>
                  {c.name}
                </span>
                <span className={`block rounded-full transition-all ${chapter === i ? "h-8 w-[3px] bg-gold-light" : "h-3 w-[3px] bg-felt/40"}`} />
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {chTours.length > 0 && (
        <button
          type="button"
          onClick={() => setSheet(true)}
          aria-haspopup="dialog"
          className="vn-focus fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-40 inline-flex min-h-11 items-center gap-2 rounded-full border border-felt/30 bg-[#0e1c16]/80 px-4 text-sm backdrop-blur md:bottom-6 md:left-10"
        >
          <span className="grid h-6 w-6 place-items-center rounded-full bg-gold-light text-xs font-semibold text-forest">{chTours.length}</span>
          Tours here · {ch.name}
        </button>
      )}
      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={() => setSheet(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Tours · ${ch.name}`}
            className="jr-sheet max-h-[85svh] w-full overflow-auto rounded-t-xl bg-[#0e1c16] p-5 md:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto max-w-6xl">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-3xl">Tours · {ch.name}</h2>
                <button ref={sheetClose} type="button" onClick={() => setSheet(false)} className="vn-focus min-h-11 min-w-11" aria-label="Close">
                  ✕
                </button>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {chTours.map((t) => (
                  <TourCard key={t.slug} t={t} compact />
                ))}
              </div>
              <Link href={ch.love ? `/tours?love=${ch.love}` : "/tours"} className="vn-focus mt-5 inline-block text-sm underline decoration-gold-light underline-offset-4">
                All tours →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Chapter I · Mountains */}
      <Chapter i={0} anchor={anchor}>
        <div className="flex h-[100svh] flex-col justify-end pb-[max(6rem,calc(env(safe-area-inset-bottom)+5rem))] md:pb-20">
          {now && (
            <p className="mb-6 inline-flex w-fit items-center gap-2 rounded-full bg-black/35 px-3 py-1.5 text-xs backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7fe0a0] motion-safe:animate-pulse" />
              Right now at Song-Kul · {now.time} · {now.temp}°C · {now.day ? "daylight" : "night"}
            </p>
          )}
          <p className="vn-eyebrow text-gold-light">Chapter I · Mountains</p>
          <h1 className="mt-3 font-display text-[clamp(2.75rem,11vw,7.5rem)] leading-[0.95]">Beyond the known.</h1>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/tours" className="vn-focus vn-btn vn-btn--primary">
              Explore tours
            </Link>
            <button type="button" onClick={() => goTo("plan")} className="vn-focus vn-btn vn-btn--ghost">
              Plan your journey
            </button>
          </div>
          <button type="button" onClick={() => go(1)} className="vn-focus mt-6 w-fit text-xs text-felt/75 motion-safe:animate-bounce">
            Scroll to fly ↓
          </button>
        </div>
        <Title k="I · Mountains" t="Above 3,000 metres" l="Glacial lakes and peaks of the Tian Shan. Keep scrolling — the eagle leads the way." />
        <Side>
          <AltitudeGauge />
        </Side>
        <ToursRow love="mountains" label="Journeys to the mountains" />
      </Chapter>

      {/* Chapter II · Nature */}
      <Chapter i={1} anchor={anchor}>
        <Title k="II · Nature" t="Summer on the jailoo" l="Each summer, herders move up to the high pastures with their yurts and horses." />
        <Side>
          <SeasonRing />
        </Side>
        <ToursRow love="nature" label="Journeys to the pastures" />
      </Chapter>

      {/* Chapter III · Hidden Wonders */}
      <Chapter i={2} anchor={anchor}>
        <Title k="III · Hidden Wonders" t="The hidden lake" l="Kel-Suu, Naryn Region. Its outflow starts underground, below the lake." />
        <Side>
          <LakeFacts />
        </Side>
        <ToursRow love="mountains" label="Journeys to Kel-Suu" />
      </Chapter>

      {/* Chapter IV · Culture */}
      <Chapter i={3} anchor={anchor}>
        <Title k="IV · Culture" t="A guest in the yurt" l="On the summer jailoo, sharing kumis is an essential part of Kyrgyz hospitality." />
        <Side>
          <Etiquette />
        </Side>
        <ToursRow love="culture" label="Journeys into nomad culture" />
      </Chapter>

      {/* Chapter V · Invitation */}
      <Chapter i={4} anchor={anchor}>
        <Title k="V · Invitation" t="The sky is open" l="Lie back in the yurt and look up through the tunduk. Then come and see it yourself." />
        <div id="plan" className="mx-auto max-w-3xl scroll-mt-24 pb-[20svh]">
          <BoardingPass />
          <Choose />
        </div>
      </Chapter>
    </div>
  );
}
