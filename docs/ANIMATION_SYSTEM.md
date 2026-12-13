# Animation engineering
Use native scroll with GSAP ScrollTrigger for localized scrub/pin; CSS for microinteractions; optional Three.js depth shader only if justified by prototype. Lenis is optional, not a requirement; avoid scroll hijacking. Keep a single coordinated animation controller per scene, clean up on route changes, resize and media query changes.

| Effect | Implementation | Fallback |
|---|---|---|
| Mountain parallax | 3–4 photo layers, transforms, modest depth offsets | static image / CSS translation |
| Camera descent | short image sequence or optimized seekable clip with progress mapping | poster + crossfade |
| Cloud transition | alpha mask / overlay with reversible progress | opacity transition |
| Lake reveal | clip-path or shader displacement, bounded to scene | crossfade |
| Title reveal | opacity + short translate / mask, no hidden semantic text | instant text |
| Route line | SVG stroke-dashoffset | visible static line |

Start with scrub smoothing ~0.3–0.6s, modest parallax (5–10% frame displacement), UI transitions 150–250ms; tune on devices. Limit pinned length to avoid fatigue; never trap touch scroll. Ensure first frame and final frame meaningful. WebGL context loss switches to static media. Avoid constant animation offscreen; pause on hidden tabs. Test reverse scroll, fast flick, resize, orientation, back navigation, reduced motion and low-power devices.

References: https://gsap.com/docs/v3/Plugins/ScrollTrigger/ and https://threejs.org/docs/ . Verify installed versions before use.
