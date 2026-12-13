# Primary reference — Nomadic Tribe
Reference: https://2019.makemepulse.com/ ; studio case study https://www.makemepulse.com/case-study/nomadic-tribe/ . The project is an interactive narrative rather than ordinary page sections. Our analysis focuses on principles: persistent environment, purposeful chapter interactions, restrained UI, coordinated camera/atmosphere/audio, and transitions that advance the story. Apply these to authentic Kyrgyzstan imagery instead of reproducing its artwork. Technical research task: inspect public case study and live experience if available, document observations with URLs and distinguish observations from implementation hypotheses. No claim that we have inspected proprietary engine source. Related official references: https://threejs.org/docs/ , https://gsap.com/docs/v3/ , https://r3f.docs.pmnd.rs/ .

## Observations (2026-12-13)
Sources: live site https://2019.makemepulse.com/ (headless Chromium, software GL, 1440×900; network log), case study https://www.makemepulse.com/case-study/nomadic-tribe/, making-of https://www.awwwards.com/nomadic-tribe-by-makemepulse-wins-site-of-the-month-february.html (FWA article returned 404).

Observed on the live site:
- Entry ritual: a thin vertical line grows as the loading indicator; then a large paper-textured circle "NOMA(Enter)TRIBE" gate; persistent "Best experienced with sound" prompt with a mute toggle.
- Assets stream per chapter: one `scene.glb` per chapter (first: `assets/eclosion/`), per-chapter title images, 4 chapter pictograms (`picto_scene_1..4`) for navigation, shared noise/hatching/paper textures (unified material look).
- Audio: 4 music stems (`UI_MUSIC_STEM-1..4.mp3`) loaded up front, plus UI hover/click sounds; textured subtitle background asset (narration with subtitles).
- Stack: one `main.js` bundle, TweenLite/GSAP globals, 3 canvases; three.js not present (in-house engine).

Stated by the studio (case study / Awwwards):
- 4 interactive chapters, meditative narrative (a tribe leaves its island each year and flies to new lands); each chapter has its own gesture (e.g. "Drag your cursor to grow flowers"); a birds scene.
- Music built as perfectly looping layers stacked as the user advances; full sound design for every element; narrator voice-over.
- In-house WebGL engine NanoGL + WebAudio + Vue; one modular material with stackable effects (cel-shading, paper grain, outlines, colour correction) and deformers (skin, morph, wind on vegetation, splines). ~23 MB total; S3 + CloudFront.
- Stated mobile effort to stay interactive; no specific techniques published.

Hypotheses (not verified): chapters advance on completing each gesture; stems are crossfaded via WebAudio gain nodes.
