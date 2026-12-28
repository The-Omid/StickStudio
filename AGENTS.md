# AGENTS.md — StickStudio

Project-level guide for AI agents and contributors.

## Read first
1. `README.md` — product overview, previews, quick commands.
2. `ROADMAP.md` — research, system review, roadmap, rejected directions and design decisions.
3. `skills/stickstudio-maintainer/SKILL.md` — **required context** for any change/update to this repo (architecture, invariants, recipes, pitfalls, verification).
4. `skills/stickstudio/SKILL.md` — self-contained production skill (modes, intake, clarification, narration-first, scene tools, assets, studio, sample prompt).
5. `docs/architecture.md`, `docs/design.md`, `docs/quality.md`, `docs/api.md`, `docs/modes.md`, `docs/agent-tools.md`, `docs/studio.md`.

## Non-negotiable invariants
- **Sound on by default, never human voice**: offline synthesized SFX/ambience/instrumental music; final MP4 is H.264 + AAC 48 kHz stereo, about -14 LUFS and true peak ≤ -1 dBTP when audio is enabled; silent projects stay `-an` with 0 audio streams. `voice_over` is always `false`; voice/TTS/speech/vocal fields are rejected. Mix/master cleanly (no clipping or distorted bass), and let projects turn audio off (`--no-audio`, studio toggle).
- **Nothing appears unless requested**: pop-ups, captions, subtitles, titles, speech boxes and other text are gated by mode/features (`src/video/modes.js`); never invent facts/content. Narration-first preserves source text verbatim.
- **Plain characters & one shape language**: no scarf/cape/collar accessories are drawn (`character.js`). Cards, captions, speech boxes, badges and image frames use `primitives.panelPath` cut-corner geometry; speech boxes are minimal frames, not clouds, with tails that stay above the head.
- **Movement contract**: walk/run/sneak speeds live in `src/video/movement.js`; travel is constant velocity, compile caps too-fast durations and normalizes overlapping actor actions, validation fails `movement_too_fast`. Never re-introduce easing on root travel or overlapping same-actor actions.
- **Theme vs setting**: daytime outdoor settings use a daylight palette independent of theme; `timeOfDay:'night'` restores night. Titles use contrast-safe ink (white on dark, including Persian chrome); captions are centered inside their box with bidi order preserved.
- **Custom fonts**: `assets/fonts/custom/` is scanned/registered in Node; studio reads `/api/fonts`; `scene.font` propagates to elements; `text.fontString` sanitizes the name. Keep `custom-fonts.js` Node-only (skipped in browser bundle).
- **Camera**: `src/video/camera-plan.js` owns shot presets/framing (screen-pixel goals), projection and speed caps; `draw/camera.js` evaluates legacy keyframes or `camera.shots`. World/backdrop transform under camera; captions/titles/pop-ups/speech boxes stay screen-space. Layout/validation must project actors via the camera; bubbles use projected heads and stay above/beside them with tails outside the head halo. Gates: `camera_invalid`, `camera_too_fast` (zoom ≤4/s, pan ≤2400 px/s), `camera_subject_offscreen`; save auto-stretches too-fast moves. Studio camera shot cards + `scene-edit --op shot-add/update/delete`.
- **No image/video generation models, no paid APIs**: visuals are procedural Canvas2D; only an optional text-only LLM returns JSON data.
- **LLM produces data, never code**: no eval/dynamic code/shell. Audio/code/SVG-script fields are rejected in `scene/dsl.js` and `sanitize-text.js`.
- **Deterministic**: same `SceneSpec` + theme + locale + time = same frame. No `Math.random` in rendering; use `util.rng(seed)`.
- **Shared renderer**: browser preview and Node export both use `src/video/render/frame.js:renderSceneFrame`. Do not fork visual logic.
- **Bidi everywhere**: Canvas text must go through `text.js`/`bidi.js` layout (Persian punctuation at sentence ends, mixed RTL/LTR/digits). Never draw RTL text with hardcoded Latin font or raw `fillText` ordering.
- **Collision-free layout**: `layout.js` resolves scene collisions and `validate.js` enforces sampled overlap checks across presentation, bubbles, captions, actors, props and assets. Manual immutable placement uses `lockedLayout`.
- **Agent data only**: DirectorScript/composer/LLM produce data; DSL rejects audio/code/scripts/URLs. Optional assets are explicit (`asset search|add`) and local at render time; offline must always work.
- **Legacy viewer preserved**: `index.html` + `src/{math,miobject,style,renderer,studio}.js` smoke test must pass (`npm test`).
- **Truthful evidence**: never claim visual approval from automated metrics; review packets state their limits.
- **9:16 and 16:9 are first-class** (1080×1920 portrait and 1920×1080 landscape, 30 fps default; 60 optional; 1:1/4:5 supported). Portrait composes for phone-safe areas and taller framing; one project can be re-framed for another format.

## Commands
```bash
npm test              # build bundle + legacy smoke + test suite
npm run doctor        # runtime/fonts/custom-fonts/Persian shaping/ffmpeg probes
npm run verify:done   # tests + docs check + sample artifact/ffprobe checks
npm run posters       # regenerate docs/previews/*.jpg from compiled samples
npm run studio -- <command> ...   # CLI (see docs/usage-guide.md, docs/api.md, docs/modes.md, docs/agent-tools.md, --help)
npm run start         # local server + lightweight studio UI at /studio
```

- **Props have support and identity**: every prop resolves to ground/shelf/wall/hand/prop/air, one-of-a-kind elements have one source (e.g. one sun), and validation rejects duplicates, unsupported/floating items and stacked objects across the whole timeline. Held props use explicit grip + forward direction and follow the hand; open-source icons carry license/attribution metadata.
## Change discipline
- Keep edits minimal and match existing CommonJS style; comments only when necessary.
- After visual/text changes, update tests if expectations change, regenerate affected sample previews (see skill), and run `npm run verify:done`.
- Long full renders: run in background (`projects/<id>/cache/` is content-addressed; resume by re-running the same `render` command). Do not commit caches or full films.
- Update `docs/IMPLEMENTATION_LOG.md` for significant changes; keep docs short and link canonical facts.

## Skill for future work
`skills/stickstudio-maintainer/SKILL.md` contains the full playbook for adding themes, props, actions, locales, planner/LLM changes, rendering/design fixes, sample regeneration, and release checks.
