# Asset pipeline
1. Verify provenance and rights; keep original files separately.
2. Select wide and portrait compositions; record focal points and location evidence.
3. Export AVIF/WebP posters with JPEG fallback as needed; prepare responsive sizes.
4. Estimate depth from exact crop, inspect edges and normalize near/far convention; export linear grayscale texture. Inpaint occluded background only as a visual aid, not geographical evidence.
5. Optimize GLB with Meshopt/Draco where supported; KTX2 textures after device testing. Preserve animation clips and license.
6. Compress footage into browser-supported MP4 and optional WebM, poster and short segments; no autoplay audio.
7. Test loading, appearance and attribution. Record actual sizes in manifest; do not bundle unlicensed downloads.

Exception (2026-12-13, docs/DECISIONS.md): V0.4 local prototype may use unlicensed photos flagged `UNLICENSED` in PROVENANCE.json. Never deploy, publish or share them; replace before public use.
