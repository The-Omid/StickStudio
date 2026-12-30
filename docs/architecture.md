# Architecture

## Data flow

```text
Prompt ─┐
Narration/source ─┼→ narration.js (verbatim captions, estimated duration)
DirectorScript ─┼→ composer.js (SceneBuilder tools, collision-free scenes)
Context guide (.md) ─┤→ context/parse → context/normalize → wizard/questions
                     ↓
                brief.json (approved, assumptions)
                     ↓
     planner.js (mock planner OR text-only LLM outline + deterministic fallback)
         ├─ story.js / templates.js / context/signals.js / context/coverage.js
         ├─ review/direction.js (candidate staging + visual memory)
         ↓
     scenes/<id>.json  +  story.json
         ↓
     scene/dsl.js (strict validation) → scene/compile.js (timeline, targets, camera, effects)
         ↓
     validate.js (schema, IK, contact, gait, text fit, reading time, contrast, motion, coverage, continuity)
         ↓
     preview (first ~20 s) → review packet → gate
         ↓
     full render (scene segments, worker pool, content-hash cache) → ffmpeg concat
         ↓
     verify.js (ffprobe packet counts, codec, yuv420p, 30 fps, AAC/loudness/true-peak when audio is on, zero audio when disabled) → atomic replace
```

## Module map

- `src/video/browser-api.js` — pure API shared by Node and browser bundle (planner, compile, frame renderer, registries, rig, draw, context, validation).
- `src/video/studio-core.js` — Node orchestration: `create`, `answer`, `confirmBrief`, `planProject`, `preview`, `render`, `renderScene`, `reviseScene`, `regenerateScene`, `localize`, `status`, `list`, `load`.
- `src/video/planner.js` — mode-aware deterministic planners (visual prompt, dialogue), narration-first, DirectorScript, context-guide + reconciliation, direction orchestration, optional LLM director/outline call.
- `src/video/composer.js` — `SceneBuilder`/`compileDirector`/tool descriptions for agentic scene composition (actors, locations, props, emotions, dialogue, text, images, camera, effects).
- `src/video/narration.js` — source parsing, verbatim cue chunking, duration estimation, light visual planning.
- `src/video/modes.js` — mode aliases, default feature gates, prompt mode inference.
- `src/video/movement.js` — central walk/run/sneak speed contract, duration helpers, max-speed caps used by composer/compile/validation.
- `src/video/camera-plan.js` — shot presets/framing math in screen pixels, shot normalization, projection helpers, speed diagnostics, bounding/clamping.
- `src/video/custom-fonts.js` — Node-only scanner/registrar for `assets/fonts/custom/` + `fonts.json` (skipped from browser bundle; studio loads `/api/fonts`).
- `src/video/layout.js` — collision-free scene layout resolver and sampled overlap validator.
- `src/video/locations.js` — location presets, environment props and backdrop mapping.
- `src/video/bidi.js` — Canvas2D bidi/directional run layout for Persian/Arabic + Latin + digits + punctuation.
- `src/video/assets.js` — Node-only optional asset search/download/import (Openverse URL fetch, SSRF/size/type/SVG safety); skipped from browser bundle.
- `src/video/story.js` — original blueprint chapter content and duration/scene allocation.
- `src/video/context/{parse,normalize,coverage,signals}.js` — guide parsing, brief/scene normalization, direction coverage, deterministic keyword/action signals.
- `src/video/wizard/{questions,llm,mock-provider,prompts}.js` — minimal question bank, OpenAI-compatible text adapter, deterministic mock, prompts.
- `src/video/registry/{actions,props,archetypes,styles,providers,templates}.js` — extensible data registries.
- `src/video/rig/{skeleton,ik,constraints,contacts,gait,pose,character,expressions,actor}.js` — 2D stick rig and stateless actor evaluation.
- `src/video/draw/{canvas,primitives,vector,emblem,camera,captions,presentation,effects,bubbles,image}.js` — Canvas2D drawing on shared screen space. `primitives.panelPath/panel` defines the single cut-corner shape language; speech boxes, centered caption cards, cards and image frames use it. `bubbles.js` places minimal boxes above the speaker head with tail clearance; `image.js` handles processed images.
- `src/video/scene/{dsl,compile,graph,transition}.js` — SceneSpec contract, compiler, graph (stable IDs/time recompute/migration), transitions.
- `src/video/render/frame.js` — the single shared `renderSceneFrame(ctx, compiled, t, theme, locale, options)` used by browser preview and Node export. Camera (`evaluateCameraFor`) is evaluated from actor states/shot definitions before drawing; backdrop/dynamic backdrop/characters/props render under the camera transform (cached bitmap for gentle pushes, vector redraw for close-ups), while presentation/captions/bubbles/chrome stay in screen space (bubbles receive camera-projected states). Static backdrop uses a theme-independent daylight palette (`drawStaticBackdrop(ctx, theme, setting, dims, seed, timeOfDay)`), cached with `bgTime`.
- `src/video/render/{node,ffmpeg,verify,cache,fonts}.js` — offscreen Skia Canvas2D, x264 raw-frame pipe, ffprobe verification, content-hash segment cache, font registration.
- `src/video/review/{metrics,frame-metrics,direction,sanitize-text,artifacts}.js` — metadata critic, pixel metrics, candidate direction, text sanitizer, keyframes/review HTML, scene descriptions, geometry+pixel visual audit.
- `src/video/{timing,continuity,validate,i18n,text,theme,schema,util}.js` — reading clock, ledger, aggregate gates, locale/typography, style packs, schema validator, helpers.
- `src/video/diagnostics.js` — doctor probes (runtime, ffmpeg, fonts, Persian shaping).
- `scripts/{studio,doctor,benchmark-render,render-worker,build,serve,test,check-docs,verify-done}.js` — CLI, workers, browser bundle, local API server, test/verify.
- `studio.html` — wizard + live preview UI; `index.html` — legacy `.miobject` viewer (preserved).
- `themes/*.json`, `schemas/*.json`, `prompts/*.md`, `fixtures/`, `assets/fonts/`, `projects/<id>/`.

## SceneSpec contract (core fields)

`schemaVersion: 1`, `id`, `chapterId`, `title`, `duration`, `summary`, `setting`, `mood`, `archetype`, `seed`, `mode`, `features`, `weather`, `timeOfDay`, `chrome`, `camera {start,keyframes}`, `actors[] {id,castId,start{...},accessories}`, `props[] {id,kind,x,y,scale,z,at,vector?}`, `beats[] {id,at,dur,kind,actor|target,action,params,description,protected?}`, `text[] {id,lang,text,role,start,end,emphasis,layout}`, `dialogue[] {id,actor,text,at,end,lang,style}`, `assets[] {id,file,alt,width,height,mime,sha256,sourceUrl,license,creator}`, `presentation[] {id,type,at,...}` (includes `image`, `popText`), `effects[]`, `transitionIn/Out`, `continuity`, `context`, `locked`, `textless`. Full schema: `schemas/scene.schema.json`.

## Compiler

`compileScene` normalizes, validates (audio/code fields, font names, camera shots/targets and unknown actions rejected), normalizes `camera.shots` (`normalizeShots`), resolves layout collisions camera-aware, resolves `target` references to prop/actor world anchors, computes sequential `fromX/fromY` for movement, normalizes travel durations to the movement speed contract (lengthening too-fast travel, trimming overlapping non-travel actions, shifting later beats after travel), converts prop beats into prop actions, resolves camera beats into keyframes, builds effects, checks contact reach (records `reachIssues`), merges actor actions chronologically, and attaches chrome progress. `layout.js` samples actor paths densely while placing presentation/cues/props, projecting actors through the camera; `validate.js` adds `movement` (speed contract), `camera` (state bounds, controlled pan/zoom speed, subject framed after transition) and bubble-head/tail-clearance gates. `compileScenes` links continuity. Animations are never evaluated at compile time; `renderSceneFrame` evaluates actor/prop/camera state statelessly from `t`.

## Caching, resume, workers

Each scene segment is content-hashed from compiled scene + theme + locale + fps + dimensions + frame range + renderer version + CRF (`render/cache.js`). Cached segments in `projects/<id>/cache/segments/<aa>/<hash>.mp4` are re-verified with ffprobe and reused. `checkpoint.json` records brief/plan/preview/render stages; `status` reports stages and outputs. Full render builds one task per scene (preview may take a partial last scene), runs them through a worker pool (`scripts/render-worker.js`; default up to 4), then concatenates with ffmpeg concat demuxer and atomically replaces the destination only after `verifyVideo` passes.

## Asset pipeline (optional)

`asset search` calls Openverse; `asset add`/DirectorScript `assets` import raster/SVG files into `projects/<id>/assets/` with checks and sha256 names. Node preloads scene images asynchronously (`render/node.js:preloadSceneImages`) into the scene cache; browser studio loads them from `/projects/<id>/assets/`. Rendering never fetches URLs.

## LLM protocol (text only)

`wizard/llm.js`: `complete({system, messages, schema, temperature, maxTokens})`; OpenAI-compatible `POST {base}/chat/completions`; JSON extraction from raw/fenced output; schema validation; up to 2 retries; redacted diagnostics; token stats; never logs secrets. `prompts/director.md` composes DirectorScripts for non-presentation modes. `providerFromEnv` picks `mock` when `--mock` or no API key. `planner.planProject` attempts an outline call through `prompts/story-architect.md` when a real provider is configured; any error/malformed output falls back to the deterministic planner and is recorded. LLM output is data only — no eval, no dynamic code, no shell, no image/video generation. Prompt templates: `prompts/*.md` (system, question-master, context-mapper, story-architect, chapter-breakdown, scene-expander, repair).

## Fonts

Built-ins are registered by `render/fonts.js` aliases (`SS-Display`, `SS-Body`, `SS-Poster`, `SS-Fa`, `SS-FaSemi`, `SS-FaBold`, `SS-Fallback`). Custom fonts in `assets/fonts/custom/` are scanned/registered by `custom-fonts.js` (Node) and exposed through `/api/fonts` so `studio.html` loads matching `FontFace`s. `text.fontString(theme, role, size, locale, fontOverride)` and `themeWithFont` apply the name to canvas drawing; `compileScene` propagates `scene.font` to elements without their own font.

## Extension points

- **Theme:** add `themes/<id>.json` and `theme.register(id, def)` (or edit `theme.js` registry list).
- **Prop:** `registry/props.register(id, {vector, w, h, anchors})` or `{emblem}`/`{draw}`; vector data is validated.
- **Action:** `registry/actions.register(id, {category, duration, params, protected, alternatives})`; evaluator extension in `rig/actor.js` for new semantics.
- **Archetype/template:** `registry/archetypes.register(id, {...})`; presentation types are data-driven in `draw/presentation.js`.
- **LLM/renderer provider:** `registry/providers` registries; `llmProviders.register`, `rendererBackends.register`.
- **Locale:** locale pack in `i18n.js` (direction, digits, reading rate, font aliases), fonts in `assets/fonts`, typography sizes in themes.
- **Context guide:** format contract `docs/context-guide.md`; add signals in `context/signals.js`, presentation mapping in `planner.buildGuideScene`.

## Backward compatibility

The legacy `.miobject` viewer remains at `/` using `src/{math,miobject,style,renderer,studio}.js` bundled into `dist/stickstudio.js`; `npm test` runs its smoke test. New engine code lives under `src/video/` and is exported on the same package (`StickStudio.video`, `StickStudio.studio.*`).
