# Performance budgets and validation
Targets at 75th percentile when field data exists: LCP ≤2.5s, INP ≤200ms, CLS ≤0.1. Aim for smooth 60fps where capable, but prioritize responsiveness over effects. Initial provisional compressed JS budget ≤250KB for core route (excluding deferred scene chunks), hero poster ≤350KB mobile, initial transfer ≤1MB mobile before optional media. Revise against measured data and document tradeoffs.

Preload only critical poster/font when justified, use responsive image sizes and font subsets, reserve dimensions, lazy-load below-fold scenes and defer maps/WebGL. Cache versioned assets. Avoid decode spikes by limiting concurrent frames and retaining only needed assets. Do not preload all videos. Provide fallback when network fails.

Measure Lighthouse and browser traces under repeatable conditions; report lab vs field separately. Test actual iOS/Android, slow network and CPU throttling. Record viewport, browser, device, network, build and metrics. Accessibility and core content must remain available during load.

V2 precedence: follow MASTER_PROMPT, PROTOTYPE_V04_SPEC and MOBILE_EXPERIENCE if any earlier guidance conflicts. Commercial features are later scope.
