# V0.5 (part 1) — entry, sound, shared look (2026-12-13)
Branch `v0.4-follow-the-eagle`. Principles taken from the primary reference (see NOMADIC_TRIBE_ANALYSIS.md, "Observations"); no code, art or audio copied.

| Item | Status | Notes |
|---|---|---|
| Entry gate | **actual** | Ridge icon draws as loading progress → "Enter" (with sound) / "Enter without sound". SSR at first paint; hidden before paint for returning sessions (`html[data-entered]`, sessionStorage) and with JS off (`<noscript>`). Header (Explore tours) reachable above it; chapter behind is `inert` and hidden. Enter key on the page cannot start the flight while it is open |
| Layered score | **actual engine, placeholder sound** | `lib/sound.ts`: wind + low drone + plucked pentatonic motif (Karplus–Strong), crossfaded per beat (opening / flight / arrival); flight swell; rising hold tone; UI hover/tap/enter sounds. Every layer accepts a licensed loop via `src` with synth fallback. **No licensed or recorded music yet** |
| Shared film look | **actual** | WebGL: two full-screen passes (vignette + animated grain) after clouds, plus subtle split-tone grade in the photo shader. Poster route: static CSS grain + vignette. First CSS attempt (animated soft-light layer) doubled frame time under software GL and was replaced |
| Flight watchdog | **actual** | Stalled flights (GSAP lag smoothing on overloaded devices) land at arrival after flightS + 4 s |

## Evidence
- `pnpm test` 17/17; `pnpm exec playwright test --project=chromium --project=firefox` **34/34** (new: gate at first paint + header reachable, Enter key blocked behind gate, enter-with-sound creates exactly one AudioContext, reload in session skips gate, no-JS hides gate and shows copy).
- Frame time (SwiftShader, local): 1440×900 43–45 ms, 390×844 24 ms — unchanged from pre-film baseline (CSS film attempt: 86 / 33 ms).
- Audio smoke (Chromium): context `running` through hold → flight → arrival; `suspended` after mute; no page errors. **Not listened to by a human yet.**
- WebKit and physical devices still not tested.

## Next
Chapter framework (chapter registry, per-chapter streaming, pictogram navigation) and Chapter II with a new gesture. Licensed Kyrgyz music stems needed for the score.

# V0.5 (part 2) — chapter framework + Chapter II "The Jailoo" (2026-12-13)

| Item | Status | Notes |
|---|---|---|
| Chapter registry | **actual** | `lib/chapters.ts`: five chapters, I and II built, III–V untitled and not built (no invented content). Pure `mistReducer` (off → entering → misty → revealing → arrived), unit-tested |
| Chapter menu | **actual** | "0N / 05" trigger (44 px) opens a list with ridge / yurt pictograms; III–V disabled "Coming soon"; Escape closes; replaces the static ticks |
| Per-chapter streaming | **actual** | Jailoo textures are requested only once the flight starts, Chapter I arrives, or Chapter II is chosen; the mist waits for them |
| Chapter II photo | **licensed** | `assets/originals/jailoo-song-kul.jpg` — Wikimedia Commons "Yurt Camp in Song kol region.jpg", Kondephy, CC BY-SA 4.0, 4272×2848, 2017-08-14, ~10 km from Son-Kul (GPS in PROVENANCE.json). SHA-1 matches Commons. Credited on screen and in Story & credits |
| Drag to clear the mist | **actual** | `lib/mist.ts` paints a 160 px-wide mask (blurred copy uploaded as a texture only when it changes); the cloud shader thins and feathers the mist where painted. Clearing ≥ 35 % dissolves the rest. Brush scales with screen area so phones and desktops need similar effort; `touch-action: none` only while misty |
| Non-drag routes | **actual** | "Clear the mist" button (keyboard/screen reader; its ring shows drag progress); poster route uses a CSS veil and the button; reduced motion resolves instantly |
| Sound | **placeholder** | Two new mixes: mist (wind up, no motif) and pasture (motif returns). Still synthesized |

## Evidence
- `pnpm typecheck` clean; `pnpm test` **24/24**; `pnpm exec playwright test --project=chromium --project=firefox` **44/44**. New tests: drag clears the mist on desktop 1440×900 and phone 390×844 (arrival heading, back to Chapter I, no console errors), keyboard button route, chapter menu (III–V disabled, Escape, navigation to II), reduced motion.
- Frame time (SwiftShader, local, noisy machine): Chapter I unchanged against a build with the previous cloud shader (42–55 ms vs 45–54 ms at 1440×900; 24 ms at 390×844). While misty: +~10–15 % (75 / 28 ms). A first version thinned Chapter I clouds by mistake (mask term not gated) — caught by this A/B and fixed.
- Not tested: WebKit, physical touch devices, screen reader; audio still not heard by a human.
