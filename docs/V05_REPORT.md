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
