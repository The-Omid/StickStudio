# Architecture

## Data flow

```text
Prompt ─┐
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
     verify.js (ffprobe packet counts, codec, yuv420p, 30 fps, zero audio) → atomic replace
```

## Module map

- `src/video/browser-api.js` — pure API shared by Node and browser bundle (planner, compile, frame renderer, registries, rig, draw, context, validation).
- `src/video/studio-core.js` — Node orchestration: `create`, `answer`, `confirmBrief`, `planProject`, `preview`, `render`, `renderScene`, `reviseScene`, `regenerateScene`, `localize`, `status`, `list`, `load`.
- `src/video/planner.js` — deterministic mock planner + context-guide planner + reconciliation + direction orchestration + optional LLM outline call.
- `src/video/story.js` — original blueprint chapter content and duration/scene allocation.
- `src/video/context/{parse,normalize,coverage,signals}.js` — guide parsing, brief/scene normalization, direction coverage, deterministic keyword/action signals.
- `src/video/wizard/{questions,llm,mock-provider,prompts}.js` — minimal question bank, OpenAI-compatible text adapter, deterministic mock, prompts.
- `src/video/registry/{actions,props,archetypes,styles,providers,templates}.js` — extensible data registries.
- `src/video/rig/{skeleton,ik,constraints,contacts,gait,pose,character,expressions,actor}.js` — 2D stick rig and stateless actor evaluation.
- `src/video/draw/{canvas,primitives,vector,emblem,camera,captions,presentation,effects}.js` — Canvas2D drawing on shared screen space.
- `src/video/scene/{dsl,compile,graph,transition}.js` — SceneSpec contract, compiler, graph (stable IDs/time recompute/migration), transitions.
- `src/video/render/frame.js` — the single shared `renderSceneFrame(ctx, compiled, t, theme, locale, options)` used by browser preview and Node export.
- `src/video/render/{node,ffmpeg,verify,cache,fonts}.js` — offscreen Skia Canvas2D, x264 raw-frame pipe, ffprobe verification, content-hash segment cache, font registration.
- `src/video/review/{metrics,frame-metrics,direction,sanitize-text,artifacts}.js` — metadata critic, pixel metrics, candidate direction, text sanitizer, contact sheets/keyframes/review HTML.
- `src/video/{timing,continuity,validate,i18n,text,theme,schema,util}.js` — reading clock, ledger, aggregate gates, locale/typography, style packs, schema validator, helpers.
- `src/video/diagnostics.js` — doctor probes (runtime, ffmpeg, fonts, Persian shaping).
- `scripts/{studio,doctor,benchmark-render,render-worker,build,serve,test,check-docs,verify-done}.js` — CLI, workers, browser bundle, local API server, test/verify.
- `studio.html` — wizard + live preview UI; `index.html` — legacy `.miobject` viewer (preserved).
- `themes/*.json`, `schemas/*.json`, `prompts/*.md`, `fixtures/`, `assets/fonts/`, `projects/<id>/`.

## SceneSpec contract (core fields)

`schemaVersion: 1`, `id`, `chapterId`, `title`, `duration`, `summary`, `setting`, `mood`, `archetype`, `seed`, `camera {start,keyframes}`, `actors[] {id,castId,start{...},accessories}`, `props[] {id,kind,x,y,scale,z,at,vector?}`, `beats[] {id,at,dur,kind,actor|target,action,params,description,protected?}`, `text[] {id,lang,text,role,start,end,emphasis,layout}`, `presentation[] {id,type,at,...}`, `transitionIn/Out`, `continuity`, `context` (guide directions + coverage), `locked`, `textless` (opt-in: allows empty `text[]` and suppresses chrome). Full schema: `schemas/scene.schema.json`.

## Compiler

`compileScene` normalizes, validates (audio/code fields and unknown actions rejected), resolves `target` references to prop/actor world anchors, computes sequential `fromX/fromY` for movement, converts prop beats into prop actions, resolves camera beats into keyframes, builds effects, checks contact reach (records `reachIssues`), merges actor actions chronologically, and attaches chrome progress. `compileScenes` links continuity. Animations are never evaluated at compile time; `renderSceneFrame` evaluates actor/prop/camera state statelessly from `t`.

## Caching, resume, workers

Each scene segment is content-hashed from compiled scene + theme + locale + fps + dimensions + frame range + renderer version + CRF (`render/cache.js`). Cached segments in `projects/<id>/cache/segments/<aa>/<hash>.mp4` are re-verified with ffprobe and reused. `checkpoint.json` records brief/plan/preview/render stages; `status` reports stages and outputs. Full render builds one task per scene (preview may take a partial last scene), runs them through a worker pool (`scripts/render-worker.js`; default up to 4), then concatenates with ffmpeg concat demuxer and atomically replaces the destination only after `verifyVideo` passes.

## LLM protocol (text only)

`wizard/llm.js`: `complete({system, messages, schema, temperature, maxTokens})`; OpenAI-compatible `POST {base}/chat/completions`; JSON extraction from raw/fenced output; schema validation; up to 2 retries; redacted diagnostics; token stats; never logs secrets. `providerFromEnv` picks `mock` when `--mock` or no API key. `planner.planProject` attempts an outline call through `prompts/story-architect.md` when a real provider is configured; any error/malformed output falls back to the deterministic planner and is recorded. LLM output is data only — no eval, no dynamic code, no shell, no image/video generation. Prompt templates: `prompts/*.md` (system, question-master, context-mapper, story-architect, chapter-breakdown, scene-expander, repair).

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
