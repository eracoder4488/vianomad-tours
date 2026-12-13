# V0.4 — Follow the Eagle: build report (2026-12-13)
Branch `v0.4-follow-the-eagle`. Status: **built, awaiting design approval** (IMPLEMENTATION_PLAN gate 3). Not deployed.

## Run
`pnpm install` · `pnpm build && pnpm start` · `pnpm test` (unit) · `pnpm test:e2e` (Playwright) · `pnpm assets:build` (needs originals in assets/originals/, kept out of git).

## Feature status
| Item | Status | Notes |
|---|---|---|
| SSR poster + title + Begin flight + sound + Tours at first paint | **actual** | Controls work during loading (poster path) |
| WebGL depth-displacement | **actual** | Subdivided plane displaced by Depth Anything V2 Small depth map, per exact crop; perspective camera dolly gives real parallax |
| Two credited scenes | **actual** | Ala-Archa NP (Davide Mauro) and Altyn Arashan (Aidar Em), both CC BY-SA 4.0, Wikimedia Commons; SHA-1 verified vs Commons |
| Cloud occlusion cut | **actual, procedural** | fbm shader clouds; not volumetric, not photographed cloud texture |
| Hold 1.3 s ring, early-release cancel, Enter/Space/double-tap, Skip, Replay | **actual** | |
| Arrival: location from manifest, Story & credits, Replay, Tours | **actual** | Story copy is a labelled placeholder (no verified destination text yet) |
| Drag look-around (bounded) | **actual** | Springs back; vertical swipes keep native scroll |
| Portrait crops + mobile layout | **actual** | Separate 9:16 crops, depth maps and focal points |
| Reduced motion / no WebGL / context loss / texture failure | **actual** | Poster route; Retry for recoverable failures |
| Adaptive DPR, pause hidden/offscreen | **actual** | Hysteresis controller; observed stepping down under software GL |
| Sound | **placeholder** | Synthesized wind (WebAudio), opt-in only; no licensed recording |
| Eagle guide | **actual, UNLICENSED model** | Rigged eagle GLB (unknown author, repo license NOASSERTION) — local only, gitignored. Procedural wing flap on root/tip bones, camera-relative path: soars in the opening sky, leads to centre and dives into the cloud wall, emerges after the cut and banks out of frame before arrival. Loads after first frame; absence/failure is harmless (tested). 2.5 MB uncompressed — meshopt compression not done. CC0 golden-eagle museum scan (Virtual Museums of Małopolska) stored as licensed candidate for a perched hero |
| Tours page | **concept** | Clearly labelled; no tours, prices or enquiries |

## Evidence
- Unit: `pnpm test` → 17/17 pass (state machine incl. cancel/skip/replay/context-loss/retry; quality hysteresis).
- E2E: `pnpm exec playwright test --project=chromium --project=firefox` → **30/30 pass** (incl. eagle loads after first paint; missing eagle harmless). Covers 320×568, 390×844, 768×1024, 1440×900, 844×390; overflow, hold cancel, full flight, story/Escape focus return, replay, keyboard, skip, Tours exit, audio-after-gesture, resize mid-flight, reduced motion, no-WebGL, failed textures. Screenshots: `test-results/screens/` (regenerated each run, not committed).
- **WebKit: not run** — `playwright install webkit` stalled twice in this environment.
- Lab metrics (local `next start`, Chromium + SwiftShader software GL, no throttling — not field data, not representative of GPU frame rate):
  - 390×844 DPR3: LCP 1.92 s, CLS 0, images 805 KB (poster AVIF 147 KB; scene textures + depth ≈ 660 KB load after first paint).
  - 1440×900: LCP 0.54 s, CLS 0.
  - JS: initial route 216 KB gzip (budget 250 KB); three.js/R3F scene chunk 244 KB gzip, lazy.
  - Frame time under SwiftShader 25–55 ms/frame; **no GPU or physical-device FPS measured.**
- Not done: physical iOS Safari / Android Chrome tests, throttled network, Lighthouse, screen-reader pass.

## Fixed during testing
- Stage `min-height: 32rem` pushed the control off-screen at 844×390 → reduced; compact short-landscape layout added.
- Mobile credit line collided with the hold hint → own row on phones.
- Valley poster was fetched at load → now fetched when the journey starts; portrait posters capped (`sizes`) so DPR-3 phones get 1080 px.
- Tailwind 4.3.5 needs Node ≥ 20.19 (require(esm)); pinned 4.2.4 for Node 20.17.

## Design
Stitch V0.4 screens `47f93ac7…` (desktop) and `d91d0b9c…` (mobile) used as layout reference — see designs/README.md. Interactive review canvas (Claude artifact): https://claude.ai/artifact/MxdGGV5nndeUZsdzJuv7Yw

## Open questions for approval
1. Palette: V2 (forest #162820 / felt / gold) as built, or V1 tokens?
2. Opening and arrival photographs — keep, or replace with commissioned/own media?
3. Eagle: approve current flight; before any public build replace with a licensed/commissioned rigged golden eagle (CC0 scan is static only).
4. Next Stitch round: arrival, story, fallback and reduced-motion states.
