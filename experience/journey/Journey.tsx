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
import { CHAPTERS, TOTAL_SCREENS, chapterAt, progress, sampleJourney, sampleJourneyReduced } from "@/lib/journey";
import type { MediaManifest } from "@/lib/media";
import { toursFor } from "@/lib/tours";
import type { LookInput, Orientation } from "../Stage";
import { AltitudeGauge, Block, BoardingPass, Choose, Etiquette, LakeFacts, SeasonRing, Title, ToursRow } from "./FieldNotes";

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

export function Journey({ media, journey }: { media: MediaManifest; journey: JourneyMedia }) {
  const director = useMemo(() => new Director(), []);
  const look = useRef<LookInput>({ x: 0, y: 0 });
  const [orientation, setOrientation] = useState<Orientation>("landscape");
  const [y, setY] = useState(0);
  const [chapter, setChapter] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [gl, setGl] = useState<"pending" | "on" | "off">("pending");
  const [reduced, setReduced] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [scene, setScene] = useState(0);
  const [ready, setReady] = useState(false);
  const darkRef = useRef<HTMLDivElement>(null);
  const nightRef = useRef<HTMLDivElement>(null);
  const sheetClose = useRef<HTMLButtonElement>(null);
  const now = useSongKulNow();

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
    let pos = window.scrollY / window.innerHeight;
    let last = -1;
    const tick = (t: number) => {
      const target = window.scrollY / window.innerHeight;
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
        setY(pos);
        setChapter(chapterAt(pos));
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
  }, [director, reduced]);

  useEffect(() => {
    if (!sheet) return;
    sheetClose.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [sheet]);

  const go = (at: number) =>
    window.scrollTo({ top: at * window.innerHeight + (at ? 2 : 0), behavior: reduced ? "auto" : "smooth" });
  const fail = useCallback(() => setGl("off"), []);
  const onReady = useCallback(() => setReady(true), []);
  const noop = useCallback(() => {}, []);
  const ch = CHAPTERS[chapter];
  const chTours = ch.love ? toursFor(ch.love) : [];

  return (
    <div id="experience" data-journey-chapter={ch.id} data-journey-gl={gl} className="relative text-felt" style={{ minHeight: `${TOTAL_SCREENS * 100}svh` }}>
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
      <div className="fixed inset-x-0 top-0 z-40">
        <ExampleNotice />
        <header className="flex items-center justify-between px-5 pt-2 md:px-10">
          <BrandMark />
          <nav aria-label="Main" className="flex items-center gap-2 text-sm">
            <Link href="/tours" className="vn-focus vn-ghost inline-flex min-h-11 items-center px-2">
              Tours
            </Link>
            <WhatsAppButton label="Chat" />
          </nav>
        </header>
      </div>

      <nav aria-label="Chapters" className="fixed right-3 top-1/2 z-40 -translate-y-1/2 md:right-6">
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
          className="vn-focus fixed bottom-4 left-4 z-40 inline-flex min-h-11 items-center gap-2 rounded-full border border-felt/30 bg-[#0e1c16]/80 px-4 text-sm backdrop-blur md:bottom-6 md:left-10"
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
      <Block at={0} full id="mountains">
        <div className="flex h-full flex-col justify-end pb-24 md:pb-20">
          {now && (
            <p className="mb-6 inline-flex w-fit items-center gap-2 rounded-full bg-black/35 px-3 py-1.5 text-xs backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7fe0a0] motion-safe:animate-pulse" />
              Right now at Song-Kul · {now.time} · {now.temp}°C · {now.day ? "daylight" : "night"}
            </p>
          )}
          <p className="vn-eyebrow text-gold-light">Chapter I · Mountains</p>
          <h1 className="mt-3 font-display text-[clamp(3rem,11vw,7.5rem)] leading-[0.95]">Beyond the known.</h1>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/tours" className="vn-focus vn-btn vn-btn--primary">
              Explore tours
            </Link>
            <button type="button" onClick={() => go(17.4)} className="vn-focus vn-btn vn-btn--ghost">
              Plan your journey
            </button>
          </div>
          <button type="button" onClick={() => go(1)} className="vn-focus mt-6 w-fit text-xs text-felt/75 motion-safe:animate-bounce">
            Scroll to fly ↓
          </button>
        </div>
      </Block>
      <Block at={1}>
        <Title k="I · Mountains" t="Above 3,000 metres" l="Glacial lakes and peaks of the Tian Shan. Keep scrolling — the eagle leads the way." />
      </Block>
      <Block at={1.7} side="right">
        <AltitudeGauge p={progress(y, 1.3, 2.1)} />
      </Block>
      <Block at={2.25}>
        <ToursRow love="mountains" label="Journeys to the mountains" />
      </Block>

      {/* Chapter II · Nature */}
      <Block at={4.25} id="nature">
        <Title k="II · Nature" t="Summer on the jailoo" l="Each summer, herders move up to the high pastures with their yurts and horses." />
      </Block>
      <Block at={4.95} side="right">
        <SeasonRing p={progress(y, 4.6, 5.4)} />
      </Block>
      <Block at={5.7}>
        <ToursRow love="nature" label="Journeys to the pastures" />
      </Block>

      {/* Chapter III · Hidden Wonders */}
      <Block at={8.25} id="wonders">
        <Title k="III · Hidden Wonders" t="The hidden lake" l="Kel-Suu, Naryn Region. Its outflow starts underground, below the lake." />
      </Block>
      <Block at={8.95} side="right">
        <LakeFacts p={progress(y, 8.6, 9.3)} />
      </Block>
      <Block at={9.7}>
        <ToursRow love="mountains" label="Journeys to Kel-Suu" />
      </Block>

      {/* Chapter IV · Culture */}
      <Block at={12.25} id="culture">
        <Title k="IV · Culture" t="A guest in the yurt" l="On the summer jailoo, sharing kumis is an essential part of Kyrgyz hospitality." />
      </Block>
      <Block at={12.95} side="right">
        <Etiquette />
      </Block>
      <Block at={13.7}>
        <ToursRow love="culture" label="Journeys into nomad culture" />
      </Block>

      {/* Chapter V · Invitation */}
      <Block at={16.6} id="invitation">
        <Title k="V · Invitation" t="The sky is open" l="Lie back in the yurt and look up through the tunduk. Then come and see it yourself." />
      </Block>
      {/* The ending flows normally so it can grow (picks, cards) without overlapping what follows. */}
      <section id="plan" className="relative z-20 mx-auto max-w-3xl px-5 pb-[20svh] md:px-10" style={{ paddingTop: "1740svh" }}>
        <BoardingPass />
        <Choose />
      </section>
    </div>
  );
}
