# Adaptive rendering strategy
Three tiers: enhanced (WebGL depth/shaders), standard (composited photo layers + short media), baseline (static art-directed posters + semantic content). Choose based on feature detection, observed performance and user preferences, not screen width alone. Start standard, enhance after critical content is visible. Respect prefers-reduced-motion and data saving where exposed; provide manual animation toggle.

Cap device pixel ratio for expensive canvases (initial 1–1.5 on mobile), tune based on measured frame times. Load only current and next scene; dispose textures, geometries and listeners on exit. Stop render loop when idle/offscreen. Handle failed image requests, video seek stalls and WebGL context loss. Use hysteresis to avoid quality oscillation. Never block navigation on asset load.

Test under throttled CPU/network and physical devices; do not claim equivalent FPS without evidence. Log selected tier in development diagnostics without fingerprinting users.
