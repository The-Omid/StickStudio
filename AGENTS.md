# AGENTS.md — StickStudio

Project-level guide for AI agents and contributors.

## Read first
1. `README.md` — product overview, previews, quick commands.
2. `skills/stickstudio-maintainer/SKILL.md` — **required context** for any change/update to this repo (architecture, invariants, recipes, pitfalls, verification).
3. `docs/architecture.md`, `docs/design.md`, `docs/quality.md`, `docs/api.md`.

## Non-negotiable invariants
- **Silent film only**: no audio/music/SFX/voice/TTS; final MP4 is `-an` and ffprobe-verified to have 0 audio streams. Metadata `"audio": false`, `"voice_over": false`.
- **No image/video generation models, no paid APIs**: visuals are procedural Canvas2D; only an optional text-only LLM returns JSON data.
- **LLM produces data, never code**: no eval/dynamic code/shell. Audio/code/SVG-script fields are rejected in `scene/dsl.js` and `sanitize-text.js`.
- **Deterministic**: same `SceneSpec` + theme + locale + time = same frame. No `Math.random` in rendering; use `util.rng(seed)`.
- **Shared renderer**: browser preview and Node export both use `src/video/render/frame.js:renderSceneFrame`. Do not fork visual logic.
- **Legacy viewer preserved**: `index.html` + `src/{math,miobject,style,renderer,studio}.js` smoke test must pass (`npm test`).
- **Truthful evidence**: never claim visual approval from automated metrics; review packets state their limits.
- **16:9 only** is shipped/tested (1920×1080, 30 fps default; 60 optional).

## Commands
```bash
npm test              # build bundle + legacy smoke + 31-test suite
npm run doctor        # runtime/fonts/Persian shaping/ffmpeg probes
npm run verify:done   # tests + docs check + sample artifact/ffprobe checks
npm run studio -- <command> ...   # CLI (see docs/api.md or --help)
npm run start         # local server + studio UI at /studio
```

## Change discipline
- Keep edits minimal and match existing CommonJS style; comments only when necessary.
- After visual/text changes, update tests if expectations change, regenerate affected sample previews (see skill), and run `npm run verify:done`.
- Long full renders: run in background (`projects/<id>/cache/` is content-addressed; resume by re-running the same `render` command). Do not commit caches or full films.
- Update `docs/IMPLEMENTATION_LOG.md` for significant changes; keep docs short and link canonical facts.

## Skill for future work
`skills/stickstudio-maintainer/SKILL.md` contains the full playbook for adding themes, props, actions, locales, planner/LLM changes, rendering/design fixes, sample regeneration, and release checks.
