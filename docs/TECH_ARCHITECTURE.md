# Technical architecture
Proposed stack: Next.js App Router, TypeScript, Tailwind CSS, GSAP/ScrollTrigger. Optional Three.js or React Three Fiber (choose one integration approach), GLSL, MapLibre, Supabase and Vercel. Verify current versions and licenses from official docs before installing. Avoid adding every library upfront.

Suggested directories: app/ routes; components/ui; components/experience; lib/motion; lib/media; lib/data; public/media; tests/; docs/; designs/. Server-render content and metadata; isolate browser-only animation components behind client boundaries and lazy imports. Use CSS and HTML first. Keep scene data separate from renderer.

Data model proposal: destinations, tours, itinerary_days, media_assets, enquiries. Use schema validation on server, least-privilege database access, spam controls, rate limits, secrets in environment variables, no client-side service-role key. Add backend only after business requirements are confirmed. Local mocked data must be labeled sample. No payment implementation before approval.

Deployment: preview environment first, production only with user authorization. Document setup, env variables by name (not value), migrations and rollback.
