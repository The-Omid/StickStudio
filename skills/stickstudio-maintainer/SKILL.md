---
name: stickstudio-maintainer
description: Context-complete maintainer skill for the StickStudio repository (CommonJS + HTML procedural stickman animation studio with offline sound synthesis and 9:16/16:9 formats). Use when adding features, fixing rendering/typography/Persian RTL/planner/context-guide/LLM/review issues, regenerating samples, or preparing a clean release of https://github.com/The-Omid/StickStudio.
license: MIT
metadata:
  author: StickStudio
  version: "1.0.0"
  repo: https://github.com/The-Omid/StickStudio
  category: Animation Studio / Maintainer
  tags: stickstudio, canvas2d, ffmpeg, offline-audio, vertical, persian, rtl, deterministic, commonjs, animation
---

# StickStudio Maintainer Skill

Use this skill whenever work touches **StickStudio** (`/home/opium/Desktop/workspace/stickstudio`, repo target `https://github.com/The-Omid/StickStudio`). It captures the architecture, invariants, recipes, pitfalls and verification steps from the full build.

## 1. First 2 minutes

1. Read `AGENTS.md`, `README.md`, `docs/architecture.md`, `docs/design.md`, `docs/quality.md`, `docs/api.md`.
2. Run `npm test` (builds `dist/stickstudio.js`, runs the legacy `.miobject` viewer smoke test, then 31 engine/pipeline tests).
3. Run `npm run doctor` (Node ≥18, ffmpeg/ffprobe, `@napi-rs/canvas`, bundled OFL fonts, Persian shaping probe).
4. Check `git status --short` and never commit `cache/`, full `film*.mp4`, or film keyframes (already in `.gitignore`). Previews ARE tracked.

## 2. Product contract (do not break)

- **Sound on by default, never human voice**: offline synthesized SFX/ambience/instrumental music in `src/video/audio/{registry,plan,synth,mix}.js`; final MP4 is H.264 + AAC 48 kHz stereo with loudness ≈ -14 LUFS and true peak ≤ -1 dBTP, verified by `verifyVideo` (AAC stream count/codec/sample rate/channels/audio duration/eBur128). `audio:false`/`--no-audio` keeps `-an` with 0 audio streams. `voice_over:false` always; schema/DSL/audio registry reject voice/TTS/speech/vocal fields and voice-like cue names. Scene audio lives under `scene.audio` (music/ambience/sfx); project-level sound toggles in `brief.sound`/`project.render.sound`.
- **No image/video generation, no paid APIs**: all visuals are procedural Canvas2D. Audio is synthesized offline with zero samples/deps. Only optional dependency is a **text-only** OpenAI-compatible LLM returning JSON data.
- **Prop supports and held attachments**: `src/video/attachments.js:resolveSupports` resolves `support:'ground'`, `on:'shelfId',row,col`, `mount:'wall'`, `ui`, `background`, `heldBy/heldFrom/heldTo`, `dropAt/dropX/dropY/rollToX`; `heldPropTransform` uses prop `grip`/`forward`/`aim`/`holdUpright` metadata and solved hand joints. Frame draws held props above actors; composition validation (`elements.js`) rejects duplicates, overlaps, out-of-frame, under-controls and unsupported/floating props across sampled timeline. Automation fixes grounded/shelf positions safely.
- **LLM produces data, never code**: no eval/dynamic code/shell. DSL rejects code/script/eval/URL/imagePrompt fields and audio/image actions.
- **Deterministic**: same SceneSpec + theme + locale + time ⇒ same frame. No `Math.random` in rendering; use `util.rng(seed)`/hash seeds.
- **One shared renderer**: browser preview (`studio.html`) and Node export (`render/node.js`) both call `src/video/render/frame.js:renderSceneFrame`. Never fork visual logic. Day scenes use a full light `dayEnvironmentTheme` (world + UI); world darkening effects stay under captions.
- **Open-source icons**: `src/video/icons.js` resolves bundled Font Awesome Free SVGs (`assets/icons/fontawesome`, CC BY 4.0) into bounded vector props with license/attribution metadata; CLI `icons [query]`. Never invent filler icons on props.
- **Legacy viewer**: `index.html` + `src/{math,miobject,style,renderer,studio}.js` smoke test must keep passing.
- **9:16 and 16:9 first-class**: 1080×1920 portrait and 1920×1080 landscape, 30 fps default, 60 optional; 1:1/4:5 supported. `src/video/format.js` owns formats, portrait layout/safe areas/typography scaling, stage defaults and `reframeScene`; compile/frame/camera/composer/planner carry dims.
- **No fabricated approval**: automated checks are evidence only; review packets say the agent/human must watch the video.
- **Docs discipline**: short docs, one canonical fact, working commands, links not duplication; `scripts/check-docs.js` is part of tests.
- **Nothing appears unless requested**: modes/features gate all pop-ups/captions/titles/bubbles (`modes.js`); never fabricate content; narration-first keeps source verbatim.
- **Bidi Canvas text**: all canvas strings go through `text.js`/`bidi.js`; never raw `fillText` for locale text (trailing Persian punctuation bug otherwise).
- **Collision-free layout**: `layout.js` resolves and `validate.js` gates overlaps; manual edits set `lockedLayout`.
- **Optional assets only**: `asset search/add` or explicit DirectorScript `assets`; render reads local `assets/`; offline must work.

## 3. Map of the system

```
prompt | context guide (.md)
  ↓ src/video/context/{parse,normalize,signals,coverage}.js
wizard: src/video/wizard/{questions,mock-provider,llm,prompts}.js  (flow = src/video/studio-core.js.create/answer/confirmBrief)
  ↓
planner: src/video/planner.js (+ story.js, registry/templates.js, review/direction.js)
  ↓ story.json + scenes/<id>.json
scene: src/video/scene/{dsl,compile,graph,transition}.js
  ↓ compiled scenes
validate: src/video/validate.js (+ timing.js, continuity.js, rig/*, draw/captions.js)
  ↓
render: src/video/render/frame.js  ← shared pure draw
  ├ browser preview: studio.html + dist/stickstudio.js (src/video/browser-api.js)
  └ Node export: src/video/render/{node,ffmpeg,verify,cache,fonts}.js + scripts/render-worker.js
  ↓
review: src/video/review/{metrics,frame-metrics,direction,sanitize-text,artifacts}.js
  ↓
projects/<id>/{brief,story,project,checkpoint}.json, scenes/, storyboard.html, review/, output/
```

Key data:
- `SceneSpec`: schemaVersion 1, id, chapterId, title, duration, summary, setting, mood, archetype, seed, camera, actors[], props[], beats[], text[], presentation[], effects[], transitionIn/Out, continuity, context (guide directions + coverage), locked.
- **Beats**: `action`/`contact` require actor + registered action; `prop` targets prop; `camera`; `text`; `effect`; `stage`; `pause`. Every beat needs a causal `description`; every scene needs ≥1 causal action; content must end within duration.
- **Actor evaluation** (`rig/actor.js`) is stateless from time: enter/exit, walkTo/runTo/sneakTo, stepBack, jump/fall/land, sit/stand/crouch/lean, point/reach/lookAt/write/draw, grab/place/press/open/close, push/pull, carry/lift/hold, react/nod/shakeHead/shrug/wave/celebrate/type/think/facepalm/reflect/cry/laugh/gesture, etc. Compile resolves target anchors and sequential `fromX/fromY`.
- **Rig**: `skeleton.js` fixed bones; `ik.js` analytic 2-bone solve; `gait.js` planted-foot cycles; `contacts.js` contact poses/hand targets; `constraints.js` separation/bounds; `pose.js` pose library + idle; `character.js` renderer; `expressions.js` faces/blink.
- **Draw**: `primitives.js` cards/pills/arrows; `captions.js` 2-line wrap/word highlights/RTL order; `presentation.js` 20+ element types; `emblem.js` 39 procedural emblems; `vector.js` bounded data-only vector + safe SVG subset; `camera.js`; `effects.js`.
- **Registries**: actions (71, audio/image/code rejected, alternatives for gestures), props/emblems, archetypes (20), styles/themes, providers (LLM + renderer), templates. Adding content should be registry/data-driven.

## 4. Invariants enforced by tests/gates

`validate.js` gates: schema, audio/code rejection, story/causality, IK (finite joints, bone lengths, bounds), contact reach + hand-lock + actor separation, gait planted feet, motion (principal activity ≤ 2.5 s gaps, camera-only rejected), text fit/sanitize/glyph coverage, reading time, contrast, vector safety, anti-repetition (same non-protected lead action ≤2 in a row; compile repairs with registered alternatives), timeline coverage, continuity, context-guide coverage, duration exactness, chapter coverage, ffprobe, hashes.

Review artifacts:
- `projects/<id>/storyboard.html`
- `review/validation.json`
- `review/{preview[‑fa],film[‑fa]}-review.{html,json}`, `*-metrics.json`, `*-contact-sheet.png`, `keyframes/{prefix}-*.png`
- `review/index.html` (local landing, git-ignored)

## 5. Recipes (where to edit)

### A. Fix on-screen text, spacing, wrapping, RTL/Persian
- Wrapping/word spacing: `src/video/text.js` (`tokenize`, `wrapText`, `fitText`, `fontString`). Words are whitespace tokens joined with an explicit space; never join tokens without a space.
- Font aliases: `text.js:FONT_ALIASES` / theme `typography.fonts`: `SS-Display` (Poppins Bold), `SS-Body` (Poppins SemiBold), `SS-Fa` (Vazirmatn), `SS-FaSemi`, `SS-FaBold`, `SS-Poster` (Archivo Black), `SS-Fallback`. Node registers aliases in `render/fonts.js`; browser loads FontFace in `studio.html`; bundle entry `src/video/browser-api.js`.
- **Never draw locale text with a hardcoded Latin font.** Use `textLib.fontString(theme, role, size, locale)` (chrome label in `render/frame.js:drawChrome`, presentation text via `drawTextBlock`, captions via `fitText`). `drawChrome` uses the locale-aware font and truncated/styled label.
- RTL: `i18n.isRtl(locale)`; caption word placement in `draw/captions.js:drawWrappedText` places logical word 0 at the right edge; layout/mirroring for presentation via `planner.mirrorRect` and `arc`/`resolveRect`. Verify with `npm run doctor` (shaping probe) and tests.
- Persian digits: `i18n.toLocaleDigits`/`formatNumber`; parsing durations from Persian digits: `wizard/questions.js:parsePrompt` normalizes digits first.
- Caption styling: `draw/captions.js`. Current design is **minimal**: soft rounded reading card, no border, no accent side bar, no underline; emphasis words get a subtle accent highlight. Keep it minimal if iterating.
- Text safety: `review/sanitize-text.js` strips scene/beat/stage-direction labels (including `[Camera ...]` inline) and rejects code/URL/SVG-like content.

### B. Change visual design
- Themes are full StylePacks in `themes/{midnight-glass,ink-paper,signal-pop}.json` (palette, character colors, line width/technique/wobble, effects, typography, layout, caption, motion, variants). Register in `theme.js` or call `theme.register(id, def)`; schema in `schemas/theme.schema.json`.
- Character: `rig/character.js` (outlined capsules, radial head, rim arc, small hair tuft, optional bag, shadow, face; no scarf/collar/cape). Face: `rig/expressions.js` + `character.js:drawFace`.
- Presentation: `draw/presentation.js` per type; default rects in `resolveRect`; chapter card is a compact horizontal banner at top (no overlap with stage actor at y≈400 or captions at y=780).
- Captions and safe layout: `draw/captions.js:boxForCue/layoutCue`; layout tokens `theme.layout` (`safeX 96`, `groundY 760`, `captionTop 780`, `captionWidth ~1400`). Caption top must stay clear of actor feet (760) and stage; presentation side rects should end above caption top (≤~710).
- Background: `render/frame.js:drawStaticBackdrop` (cached as ImageData), `drawDynamicBackdrop` (light per-frame accent). Avoid bright horizon rules / heavy runtime blur or gradients (also perf).
- Performance: prefer flat fills + 2-step faux shadows (`primitives.card`), cached caption metrics (`captions.layoutCue`), `putImageData` static background, `canvas.data()` raw frame buffer instead of `getImageData`. Benchmark: `npm run benchmark`.

### C. Add a theme
1. Copy a `themes/*.json`, change id/name/description + tokens; ensure contrast via `util.contrastRatio` (caption ink/bg ≥4.3, ink/bg ≥4.3, accent/bg ≥2.4).
2. Add to `theme.js` require map (or register programmatically).
3. Run tests; optionally render theme demo PNG in `projects/theme-demos` and update `contrast-audit.json`.

### D. Add a prop / emblem / vector prop
- Emblem: add draw function in `draw/emblem.js:EMBLEMS` (name → ctx drawer), add default prop entry/aliases in `registry/props.js`. Bounded vector props use `draw/vector.js` format and limits: ≤48 nodes, depth ≤3, ≤12 keys/node, ≤8 anchors, `#RRGGBB` colors only, kinds `group|line|rect|ellipse|path|bezier`; SVG subset only via `svgToVector` (rejects scripts/URLs).
- Register custom prop: `registry/props.register(id, {vector, w, h, anchors})` or `{emblem}`/`{draw}`. Semantic fallback: `props.semanticEmblem(keywords)`.
- Prop anchors (`props.anchor`) drive contact actions; keep prop within arm reach for `press/grab/place/push/pull` (shoulder ~ (x+facing*0.018H, y-0.72H), max arm ~0.31H).

### E. Add an action / rig behavior
1. Add definition in `registry/actions.js:DEFINITIONS` (`category`, `duration`, `params`, `protected`, `alternatives`). Audio/image/code action names are rejected by `REJECTED`.
2. Implement semantics in `rig/actor.js:actionPose` (transient/active) and completion mutation in `evaluateActor` loop if it changes persistent position/pose/visibility.
3. Add pose in `rig/pose.js` and contact offsets if physical (`rig/contacts.js`).
4. Add tests in `scripts/test.js`; validate fixture scenes.

### F. Context guide parsing / mapping
- Format contract: `docs/context-guide.md`; parser: `context/parse.js` (headings `## n. NAME — mm:ss–mm:ss`, Narrative goal, fenced English/Persian, top-level `-` directions + nested bullets/numbered subitems, pacing/pattern notes, Global fields). Golden output: `fixtures/context-guide/childhood-amnesia.json`; fixture test: 8 scenes, 418 s, EN+FA, 53 top-level directions + 12 subitems, contiguous times.
- Signals: `context/signals.js` lexicon maps keywords→prop kinds/actions. Add terms for new stories; tests assert fixture signals.
- Scene generation/mapping: `planner.js:buildGuideScene` maps every direction bullet to targets via regexes and `ensurePres`/`addActor`/camera beats; fallback generic callout guarantees coverage. `scene.context.directions[]` holds `{id,text,subitems,targets:[{type,id}]}`; `context/coverage.js:computeCoverage` counts covered/unmapped against existing beat/text/presentation/prop/camera IDs.
- Subitems: `pickSub(text, locale)` selects Persian part for `fa` (e.g., "Memory Formation — توانایی ایجاد خاطره").
- Guide scenes are `locked:true` (anchor staging preserved). Prompt scenes are unlocked and pass through `review/direction.js` candidate selection + visual memory.
- Reconciliation: `planner.js:planContextGuide` — expansion appends new causal scenes via `buildPromptScene` with generated lines from production takeaway/motifs; compression proportionally allocates integer scene durations; mapping recorded in `guide.reconciliation`/`story.reconciliation`; validation skips guide count/duration checks when reconciled. Over-compression is rejected by reading-time gate (e.g., 418→300 fails; 360/600 pass).
- Partial guides: missing times/languages warned/completed; ask only duration if absent.

### G. Planner / mock / LLM
- Blueprints/content: `story.js` (`CONTENT` per blueprint, English templates + Persian `FA_*` arrays, `getChapterContent` localizes `key/hook/payoff` for `fa`, `planDuration`, `planScenesForChapter`). `planPrompt` phases per chapter: `count<=3→[0,2,3]`, `4→[0,1,2,3]`, `5→[0,1,1,2,3]`, `6→[0,1,1,2,2,3]`; first scene of each chapter is phase 0 (setup + chapter card), last is phase 3 (quote + takeaway).
- Captions: `scheduleCuesLocalized(text, locale, duration, prefix, lines)` uses whole generated lines as cues (≤16 words) for natural sentences, else `timing.splitChunks`. Keep captions readable (2 lines max).
- Prompt scene builder: `buildPromptScene` (mirrored positions for `fa`, actor at x=520/1400, partner on phase 2 at 920/1000, prop at 790/1130, card/diagram/split/quote/takeaway rects via `mirrorRect`). All times clamped to scene duration; `addMotionFillers` adds subtle effect beats in any >2.15 s gaps.
- Real LLM: `wizard/llm.js` OpenAI-compatible text adapter (`complete({system,messages,schema,temperature,maxTokens})`), JSON extraction raw/fenced, schema validation, 2 retries, timeout, redaction, token stats; `wizard/mock-provider.js` deterministic; `prompts/*.md`; `planner.planProject` tries `storyArchitect` outline only when a real key/provider exists, falls back to deterministic on any error. Never add image/video/audio calls.
- Direction selection: `review/direction.js:generateCandidates` (balanced-left dx −140, balanced-right dx +700 + presentation flip, centered), fingerprints, memory distance, optional renderSample frame hashes; locked scenes bypass.

### H. Locales / new language
- `i18n.js:LOCALES` (dir, wpm, holds, digits, fonts); add font aliases in `render/fonts.js` + `assets/fonts` + `studio.html` FontFace + theme typography entries. Add locale code to `normalizeLocale`/aliases; add text wrap/glyph checks; update prompts/system if needed.

### I. Rendering / encoding / cache
- `render/frame.js:renderSceneFrame` = single source of visual truth; `render/node.js` prepares cached static background (`prepareSceneCache` with `bgImageData`), streams raw RGBA frames to ffmpeg (`render/ffmpeg.js:encodeRawFrames`), concats segments, verifies.
- FFmpeg args: `libx264`, `-pix_fmt yuv420p`, `-r 30`, `-crf 19` (18–20 allowed), `-preset medium` default (CLI accepts `fast|veryfast|ultrafast`; full 10-min sample was run with `ultrafast` for wall time — keep parameters/codec/pix_fmt/flags compliant), `-movflags +faststart`, `-an`.
- Segment cache: `render/cache.js:segmentHash` includes renderer version, compiled scene, theme, locale, fps, dims, frame range, CRF. Cached valid segments are reused (`verifyVideo`). Workers: `scripts/render-worker.js` via fork; default up to 4; long renders run in background and are resumable.
- Verification: `render/verify.js:verifyVideo` runs `ffprobe -count_packets` and checks exactly 1 video stream, 0 audio, h264, width/height, yuv420p, fps 30, packet count = expected frames, duration, start_time≈0. `verifyAndReplace` atomically replaces only after pass. Failed/truncated renders never overwrite good files.
- Preview gate: `studio-core.preview` sets `pipeline.preview.accepted` when `--accept`/`--auto`/autoMode; `studio-core.render` returns `preview_required` / `preview_not_accepted` otherwise (auto renders preview first).
- `renderSceneFrame` cache expects `cache.bgImageData` (bgWidth/bgHeight/bgSetting/bgTheme) and `cache.textLayouts` Map. In browser `studio.html:getCache` builds the same.

### J. Review / metrics / artifacts
- Metadata critic: `review/metrics.js:metadataCritique` (geometry/vector/bounds/collision, `evaluation_mode: metadata_only`).
- Pixel critic: `review/frame-metrics.js:analyzeFramePixels` (luma, contrast, center stats, non-bg activity, bottom/edge crowding, 8×8 fingerprint + frame hash). `evaluation_mode` must remain honest; no frames ⇒ no frame claims.
- Review packet: `review/artifacts.js:buildReviewPacket` writes `artifactPrefix`-prefixed files (`preview`, `preview-fa`, `film`, `film-fa`), contact sheet, keyframes, JSON/HTML/metrics, landing `index.html`. `studio-core.preview/render` pass prefixes so EN/FA previews don't overwrite each other.
- `storyboard.html` via `writeStoryboardHtml`.

### K. CLI / HTTP / Studio UI
- CLI: `scripts/studio.js` commands + flags; `--json` outputs pure JSON (parse-context outputs `scenes` numeric count + `sceneDetails` array).
- Core: `src/video/studio-core.js` (Node) exports create/answer/confirmBrief/planProject/preview/render/renderScene/reviseScene/regenerateScene/localize/status/list/load/reviewInfo/acceptPreview/briefSummary/parseDurationOption.
- Persistence: `src/video/project.js` (projects root from `STICKSTUDIO_PROJECTS_DIR`, default `./projects`; atomic JSON; bundle saves brief/story/scenes/project/questions/guide; cleans stale scenes).
- Server: `scripts/serve.js` (static + `/api/health|projects|themes|project/:id|job/:jobId|status/:id`; POST create/answer/confirm/plan/preview/render/localize/regenerate-scene; preview/render spawn CLI jobs). Static MIME includes mp4/ttf/woff2.
- UI: `studio.html` (wizard prompts/context file, questions, brief confirm, live Canvas2D preview via `StickStudio.video`, scrubber, scene/theme/locale selectors, validation/coverage/scene inspector, preview/render job polling). `index.html` links to `/studio`; legacy viewer preserved.
- Browser bundle: `scripts/build.js` bundles legacy + pure video modules (`src/index.js` → `src/video/browser-api.js`) + themes JSON; skips Node-only modules (studio-core, project, render/{node,ffmpeg,verify,cache,fonts}, review/artifacts, wizard/{llm,prompts,mock-provider}). If a pure module requires `path/fs` at top level it will break the bundle — lazy-require Node built-ins inside functions (`schema.js` already does).

### M. Modes, agent composition, narration-first, dialects (2.0)
- Modes/features: `src/video/modes.js`; CLI flags in `scripts/studio.js`; studio new-project checkboxes; `planner.planProject` routes: presentation → legacy `planPrompt`, dialogue → `planDialoguePrompt`, else `planVisualPrompt`; existing `planPrompt` kept legacy for direct calls/tests.
- DirectorScript/agent tools: `src/video/composer.js` (`SceneBuilder`, `compileDirector`, `TOOLS`, `describeTools`); schema `schemas/director.schema.json`; prompt `prompts/director.md`; `studio-core.compose`/`prepareDirectorAssets`; CLI `compose`; server `/api/compose`.
- Narration-first: `src/video/narration.js` (`parseSource`, `chunkText`, `cueHold`, `buildNarrationScenes`), `planner.planNarrationProject`, `create --narration/--source`, long-prompt auto-detection in `studio-core.create`. Duration is estimated and propagated to brief; captions are source words only; headings → pop-ups only with `--popups`.
- Dialogue: `scene.dialogue[]` DSL validation; `draw/bubbles.js` (cloud path, tail, layoutBubbles collision avoidance, speaking mouth in `character.js`); `SceneBuilder.say`; `drawChrome` suppressed unless `chrome`/presentation. `planDialoguePrompt` extracts quoted lines / `Name: line` / sentences.
- Locations: `locations.js` presets/environment props; emblems in `draw/emblem.js` and registry in `registry/props.js`; backdrops in `render/frame.js:drawStaticBackdrop`; weather/timeOfDay overlays.
- Layout: `layout.js:resolveSceneLayout` called in `compile.compileScene` before building; `locateIssues` called from `validate.js`; manual items/cues/props use `lockedLayout`/`manualLayout`. Guide scenes now start actors visible (no enter crossing pop-ups) and split same-time overlapping guide pop-ups across the window.
- Bidi: `bidi.js` (tokenize words/punct, resolve neutrals, visual run ordering, bracket mirroring); `text.js` exports `layoutBidiLine`/`drawBidiLine`/`drawBidiText`; captions/presentation/bubbles/image/emblem/chrome use it. Root cause: Skia draws trailing neutral punctuation of a Persian word on the right in LTR paragraph; buffering punctuation as separate neutral R runs fixes all RTL/mixed text.
- Assets/images: `assets.js` Node-only (skipped in `scripts/build.js`), `draw/image.js`; `render/node.js:prepareSceneCacheAsync/loadSceneImages/preloadSceneImages`; `studio.html` preloads `/projects/<id>/assets/...`; presentation type `image` + `popText`; DSL allows `.svg`, rejects remote/unsafe paths; validate assets only local relative paths.
- Studio/editing APIs: `studio-core.applySceneEdit` (edit/nudge/delete with defaults from captions/presentation and `lockedLayout`), `addAsset`, `saveSceneRevision`; `https://.../api/scene/save|scene/edit|asset/add`; `studio.html` rewritten (no build step, fonts + `dir="auto"`).
- Production skill: `skills/stickstudio/` is the single self-contained skill; keep its references/sample-prompt in sync with CLI/tools. `check-docs.js` verifies required skill resources exist.
- Tests note: tests that expect legacy presentation output from prompt projects should pass `mode: 'presentation'`; visual-only IDs join `verify-done` required samples.

### N. Phase 2 lessons (movement, bubbles, visuals, fonts, studio, cleanup)
- **Movement**: `src/video/movement.js` owns speeds (`walk 240/cap 360`, `run 440/cap 620`, `sneak 120/cap 200`) scaled by height. `actor.js` enter/exit travel is linear (no ease) and gait progress linear. `compile.resolveActions` lengthens travel to `minTravelDuration`, trims overlapping non-travel actions, and shifts later beats after arrival; `validate.js` adds `movement` sampled-displacement gate. New planners start actors visible (no auto enter) so bubbles are stable and entries never rush; DirectorScript can still use enter/walkTo.
- **Plain characters**: removed scarf tail, accent collar, and default scarf/bag; `character.js` draws only plain rig + hair tuft + face; defaults `{scarf:false,hair:true,bag:false}` across composer/planner/continuity/actor.
- **Speech boxes**: `draw/bubbles.js` rewritten: default `box` (legacy cloud/round/speech accepted but mapped to box), shared `primitives.panelPath` cut-corner frame, slim triangular tail, tip anchored at `head.top - 16` (from `state.solved.head`), bubble bottom ≤ anchor − 30, grid candidates above head; no cloud arcs. `BUBBLE_STYLES` includes `box`.
- **Shape language**: `primitives.panelPath/panel` cut-corner geometry used by `primitives.card` (captions/quotes/cards/takeaway), `pill`, `bubbles`, `image.js` frames/placeholders. Avoid reintroducing heavy generic rounded-rect cards.
- **Themes/readability**: `util.bestInk(bg, preferred, min)` returns pure white on dark backgrounds and high-contrast ink on light; used for titles, pop text, caption ink. `drawChrome` label is opaque white on dark themes (fixes gray Persian top title). Captions are centered both locales (`boxForCue` align center; vertical centering in `drawWrappedText`).
- **Daylight vs theme**: `frame.js:isDaySetting` (`park,beach,forest,mountain,street` unless `timeOfDay==='night'`) renders `drawDayBackdrop` + `dayEnvironmentTheme` for props; `drawStaticBackdrop(ctx,theme,setting,dims,seed,timeOfDay)`; caches carry `bgTime` (node `prepareSceneCache`, studio `getCache`). Dark themes must never force night outdoor scenes.
- **Custom fonts**: `assets/fonts/custom/` (README + optional `fonts.json`), Node `custom-fonts.js` scan/register + `render/fonts.js` integration, browser `/api/fonts` + FontFace loading in `studio.html`; `text.themeWithFont` / `fontString(..., fontOverride)`; `compileScene` propagates `scene.font` to cues/dialogue/presentation; DSL `SAFE_FONT_NAME` validation; studio font selectors per scene/element.
- **Studio bug fixed**: `saveSceneRevision` was not exported → `/api/scene/save` threw TypeError. Now exported; save path repairs longer text/dialogue timing, extends scene + story + brief duration, sets textless/chrome when all text deleted, adds causal opener when none, resolves locked nudges (`resolveSceneLayout` `resolveLocked:true`), then validates and returns normalized scene. Studio reloads project after save; preview/render auto-save dirty edits first. UI: CSS grid responsive breakpoints, scene font/duration tools, add text/bubble/pop/prop, font selectors, Ctrl+S.
- **Cleanup**: removed obsolete `docs/PLAN.md`, `docs/analysis/`, `docs/architecture/design-system.md`, `templates/`, leftover projects `midnight-glass-wave` & `reverse-engineering-fa`, and duplicate old samples; `.gitignore` covers editor/temp leftovers. README previews now use `docs/previews/*.jpg` posters generated by `scripts/make-posters.js` (`npm run posters`), never contact sheets.
- **Docs**: single ordered usage guide `docs/usage-guide.md`; all skill references updated (dialogue box style, fonts, movement, studio). `check-docs` requires usage-guide + skill resources including `references/fonts.md`.

### O. Step 3 — camera, cinematography & research (implemented)
- **Camera plan**: `src/video/camera-plan.js` defines `SHOT_PRESETS`/aliases (`wide, medium, mediumCloseUp, closeUp, face, extremeCloseUp, twoShot, group, overShoulder, custom`), `normalizeShots` (clamps `move` to next-shot gap), framing math in screen pixels (medium ~600px figure, closeUp ~200px head, face ~300px head with headroom; twoShot/group computed from spacing), `projectPoint/projectActorState`, `clampCameraState` (zoom 0.85–5.5; center clamped), `cameraSpeedInfo`.
- **Camera eval**: `draw/camera.js:evaluateCamera` supports legacy keyframes/follow/shake AND `camera.shots` via `evaluateShots` (first shot blends from initial/wide; subsequent shots blend from previous framing using `easeInOutSine`; `follow:false` samples actors at `shot.at`). `compile.buildCamera` preserves/normalizes shots, skips default push when shots exist.
- **Frame**: `renderSceneFrame` evaluates actor states + camera first; draws backdrop synchronously under camera transform (cached bitmap when `zoom<=1.12`, vector redraw for crisp close-ups; identity uses bgImageData), dynamic backdrop under camera; `drawWorldLayer` applies same camera; overlays stay screen-space. Bubbles receive camera and project head/anchor. Legacy projects (no shots) unchanged except subtle camera now also moves backdrop.
- **Camera-aware layout**: `layout.resolveSceneLayout` projects actor boxes via approximate camera (`pseudoActorStatesAt`/`sceneCameraAt`) for presentation/cue placement; `locateIssues` evaluates camera with real actor states and projects actors/props; bubbles pass camera; new invariants `bubble-head` and `bubble-tail-head`; `validate` adds `camera` gate (sampled 0.14–0.7s: finite/bounds, speed caps, target head framed after `at+move`) and includes it in merge list.
- **Bubbles tight-space**: layout tries above-head candidates only when headroom exists (`maxY>=safeTop`) and always adds left/right side candidates; `tailForBox` builds above/left/right tail geometry; side tip is `head.x ± (head.r+18)` so tail/box never cover head; result includes projected `head`; custom x/y clamps.
- **Composer/DSL**: `SceneBuilder.shot(type,target,{at,move,follow,zoom,...})`, `.shots([...])`, `camera({shots})`; `_buildCamera` returns normalized shots; DSL validates camera shots (`at`, `move`, target actor/prop ids) and scene schema includes full camera shot schema; director prompt/schema document shots.
- **Studio/CLI**: `applySceneEdit` supports `shot-add/addShot`, `shot-update/updateShot`, `shot-delete/deleteShot`, `camera-set` with unique shot ids; `saveSceneRevision` auto-stretches too-fast camera moves; `studio.html` Elements tab has Camera shots list (shot/target/at/move/zoom/follow, View jump, Delete, Add shot).
- **Narration auto camera**: narration scenes ≥6.5s use `twoShot`/`medium` opening then `medium`/`mediumCloseUp` on lead around 45% duration (popups/captions remain screen-space; layout resolves collisions).
- **Samples**: EN scripts include camera shots (dialogue park twoShot→closeUp Sam→closeUp Alex, office wide→medium; animation wide→twoShot→medium; explainer medium/mediumCloseUp); FA narration replanned with auto shots. Re-render previews/posters after camera changes.
- **Roadmap**: `ROADMAP.md` captures verified sources (Awesome-Code2Video, Code2Video, Manimator, ManimAgent, FilmAgent, FilmFlow, CinemaTraj, Motion Canvas MIT, Animated Drawings MIT, Rive, UAX#9, HarfBuzz), license notes, review, roadmap table (✅/⏳) and rejected ideas.
- **Pitfall**: `applySceneEdit` must not reference studio client `state`; camera shot-add default `at` uses operation.at else 0. Shot ids generated uniquely (loop counter), not Date.now-only. Camera target framing checks only after transition settles to avoid false positives during moves.

### L. Tests
- `scripts/test.js` (33 tests, temp projects dir `STICKSTUDIO_PROJECTS_DIR`): environment/doctor, util/i18n, themes/schema, text fit/Persian, sanitizer, vector safety, IK/skeleton, gait, contacts/constraints, actor evaluation, camera shots/projection/speed gate, DSL/audio/code/repetition, graph, golden parser, signals, coverage, reconciliation, prompt planner, direction, wizard questions/flow, auto create+preview+review+gate+revise, full 6 s node render+ffprobe+atomic replace+review, frame metrics, registries, LLM adapter fake server, timing, localization, CLI/check-docs, HTTP server, fixtures.
- Legacy smoke: `scripts/smoke-test.js` must keep passing (27 nodes parsed, 26 renderable, 2560×1600 backing store).
- When adding features: add/adjust tests; keep total reasonable; do not weaken gates silently.

## 6. Known pitfalls (already hit once — don't repeat)

1. **Spaces disappeared** in all canvas text because `Intl.Segmenter` tokens included spaces that `wrapText` dropped while concatenating. Fix is in `text.js`: tokens are words, join with explicit `' '`. If text looks like `thisisasample`, inspect `text.js:wrapText`/`tokenize` and `captions.js:drawWrappedText` first.
2. **Actor didn't animate** because `actionPose` did `const a = active.action` (object) and switched on `a` (never matched strings). Correct: `const action = active.action; const a = action.action; const params = action.params`. If actors are static while props/presentations move, check this dispatch.
3. **First scene of each chapter had phase 3** because `phase = phaseMap[si] || 3` treats `0` as falsy. Use `phaseMap[si] === undefined ? 3 : phaseMap[si]`. Symptoms: intro chapter card + quote overlapping, missing "Notice the Pattern" setup scene.
4. **Persian chrome/fonts showed tofu/question marks** because `frame.drawChrome` used hardcoded `26px "SS-Body"`. Always use locale-aware `textLib.fontString`.
5. **English content leaked into Persian films** (`quote` payoff, callout `key`, subitems). `story.js:getChapterContent` now returns localized `key/hook/payoff` for `fa`; `planner.pickSub` picks Persian halves of bilingual subitems. Check `story.thesis/throughline` for `fa` too.
6. **Thin bright line under captions** was the caption card border (+ old horizon rule + title underline). Captions are now minimal (no border/side bar/underline); `drawStaticBackdrop` has no bright horizon stroke. If a line reappears, check `primitives.card` borderWidth and `draw/captions.js:drawCue`.
7. **Chapter card overlapped actor/other boxes**: it is now a compact top banner `x=200,y=86,w=1520,h=300`; actor head starts ≈ y=400, caption starts y=780. Keep chapterCard visible only on scene 0 (`dur ≈ 2.6 s`), next card starts at 2.75 s.
8. **Render speed**: heavy blur/gradients per frame are killers. Avoid `ctx.shadowBlur` in per-frame primitives; use flat fills + faux shadow; cache static bg as ImageData and use `putImageData`; use `canvas.data()` not `getImageData`; cache caption metrics. Typical single-process 1080p ≈ 59 ms/frame; full 10-min film with 4 workers & `--preset ultrafast` took ~17 min in this environment; `veryfast`/`medium` slower. Long renders: run in background and do other work; do not poll-tight.
9. **Proxy interference**: curl to `127.0.0.1` may go through `HTTP_PROXY` and return 502; use `curl --noproxy '*'` for local API tests. Node `http`/browser localhost unaffected.
10. **Cache hash** excludes preset string (includes CRF); changing only preset won't invalidate cached segments. Delete `projects/<id>/cache` or change CRF if you need re-encode with a different preset for the same scene.
11. **Preview/review files overwritten** by locale switches before prefixes were added; now `artifactPrefix` (`preview-fa`, `film-fa`) keeps EN/FA artifacts separate.
12. **Browser bundle**: relative requires are resolved by `scripts/build.js`; JSON requires are bundled for themes; Node built-ins must not be top-level required in bundled modules. `npm test` runs build+smoke so errors surface.
13. **FFmpeg atomicity**: output is written to a temp file, verified with ffprobe (including packet count), then renamed. Never write directly to destination or bypass verify.
14. **Reading-time compression**: 418→300 s FA is rejected by reading gate (honest). Moderate compression (418→360) and expansion (418→600) pass. Don't paper over by disabling validation; adapt chunking/duration mapping instead.
15. **Preset/quality**: docs default is `medium`; README notes long sample used `ultrafast` for wall time. Any change to encoder flags must keep libx264, yuv420p, 30 fps, CRF 18–20, `+faststart`, `-an`, and ffprobe zero-audio verification.
16. **Persian punctuation bug**: drawing Persian words individually with Canvas LTR paragraph direction puts trailing `.`/`?` on the right (start of word in RTL). Do not revert `captions.js`/`presentation.js` to raw `fillText`; use `bidi`/`textLib` layout helpers.
17. **Guide pop-up pile-ups**: old guide scenes had many presentation items with only `at` (persist to scene end), causing overlap errors and actor-entry crossings. `buildGuideScene` now starts actors visible and splits same-at spatially-overlapping presentation items across their time window. If adding guide items with no `dur`, respect this scheduler.
18. **Layout resolver vs manual edits**: compile always resolves layout. When a human nudges something (studio/scene-edit), set `lockedLayout:true` (or `manualLayout`) or compile will move it back. Props/cues/presentation check these flags.
19. **Assets & bundle**: `assets.js` uses Node fs/path/crypto and must stay out of `scripts/build.js`; browser gets assets via HTTP and `studio.html` image preloading. Render must never fetch URLs; only `assets/` local files.
20. **Default mode change**: prompt projects now default to visual explainer with no invented text. Tests/docs/examples expecting captions/pop-ups from a bare prompt must pass `--mode presentation` explicitly.

## 7. Standard workflows

### Regenerate samples after visual/text/planner changes
```bash
# 1) Recreate final sample projects (plans; old outputs removed)
rm -rf projects/example-animation-en projects/example-agent-en projects/example-explainer-en \
       projects/example-agent-fa projects/example-preview-en projects/example-preview-fa \
       projects/example-childhood-amnesia projects/theme-demos
npm run studio -- compose docs/examples/sample-animation-en.json --id example-animation-en
npm run studio -- compose docs/examples/sample-agent-en.json --id example-agent-en
npm run studio -- compose docs/examples/sample-explainer-en.json --id example-explainer-en
npm run studio -- create --narration docs/examples/sample-narration-fa.md --lang fa --popups --auto --id example-agent-fa
npm run studio -- create "Why habits defeat us and how to build focus" --mode presentation --auto --id example-preview-en --duration 12m --style midnight-glass
npm run studio -- create "مفهوم اصلی: چرا عادت‌ها ما را شکست می‌دهند؟ یک انیمیشن ۱۲ دقیقه‌ای بساز" --mode presentation --lang fa --auto --id example-preview-fa --duration 12m --style midnight-glass
npm run studio -- create --context docs/examples/childhood-amnesia.md --auto --id example-childhood-amnesia

# 2) Previews (ultrafast + workers 2 is fastest; keep each preview representative)
npm run studio -- preview example-animation-en --seconds 16 --accept --preset ultrafast --workers 2
npm run studio -- preview example-agent-en --seconds 20 --accept --preset ultrafast --workers 2
npm run studio -- preview example-explainer-en --seconds 18 --accept --preset ultrafast --workers 2
npm run studio -- preview example-agent-fa --lang fa --seconds 24 --accept --preset ultrafast --workers 2
npm run studio -- preview example-preview-en --seconds 20 --accept --preset ultrafast --workers 2
npm run studio -- preview example-preview-fa --lang fa --seconds 20 --accept --preset ultrafast --workers 2
npm run studio -- preview example-childhood-amnesia --seconds 20 --accept --preset ultrafast --workers 2
npm run studio -- preview example-childhood-amnesia --lang fa --seconds 20 --accept --preset ultrafast --workers 2

# 3) Theme demo PNGs + README posters
npm run posters
# (theme demos: render fixtures/reference/sample-scene.json at t=2.6 for each theme into projects/theme-demos +
#  contrast-audit.json; see scripts/make-posters.js for the poster renderer pattern)

# 4) Verify + clean caches (previews stay tracked; caches are disposable)
npm run verify:done
rm -rf projects/*/cache
```

### Repo hygiene before pushing
- `.gitignore` ignores `node_modules/`, `cache/`, `projects/*/cache/`, `projects/*/output/film*.mp4`, `projects/*/review/film-*`, `projects/*/review/keyframes/film-*`, `projects/*/review/index.html`, logs/tmp.
- Keeps previews: `projects/*/output/preview*.mp4`, `review/preview-*`, `review/keyframes/preview-*`, brief/story/project/scenes/storyboard/validation.
- Remove empty/unused dirs (`playground/` etc.); root `README.md` has previews, usage, docs, sample table, repo URL `https://github.com/The-Omid/StickStudio`.
- Do not force-add ignored full films or caches; `git status --short` should show only intended source/docs/preview assets.
- `dist/stickstudio.js` and `package-lock.json` are tracked for reproducible clone/start; `node_modules` is not.

### Verification sequence (definition of done)
```bash
npm test                 # build + smoke + 33 tests
npm run doctor           # env/fonts/Persian/ffmpeg
npm run verify:done      # npm test + check-docs + sample artifacts + ffprobe/packet/audio checks
```
For visual/text changes, also inspect a rendered frame programmatically (caption tokens contain spaces, no thin border line), and ideally view contact sheets/preview with human eyes; automated metrics are not visual approval.

## 8. Useful facts

- Repo target: `https://github.com/The-Omid/StickStudio` (MIT project; third-party in `THIRD_PARTY_NOTICES.md`).
- Samples: `example-animation-en` (pure animation 16 s), `example-agent-en` (dialogue 20 s: speech boxes, image processing, pop text), `example-explainer-en` (explainer 18 s), `example-agent-fa` (narration-first FA 24 s), `example-preview-en` (presentation EN 20 s), `example-preview-fa` (presentation FA 20 s), `example-childhood-amnesia` (context guide 418 s, EN+FA previews), `theme-demos` (3 PNGs + contrast audit), `docs/previews/*.jpg` README posters (`npm run posters`).
- Benchmarks: draw ≈ 35 ms/frame after optimizations; single-process encode+pipe ≈ 59 ms/frame (~17 fps); ffmpeg encode-only 1080p30: ultrafast 54 fps, veryfast 40.5, fast 22, medium slower. Full e2e 600 s film at 4 workers + ultrafast: ~17 min (veryfast similar; machine load dependent).
- Test count: 33 in `scripts/test.js`; smoke test separate; `npm test` total 33 pass.
- Fonts: `assets/fonts/{Poppins-Bold,Poppins-SemiBold,ArchivoBlack,NotoSans,Vazirmatn-{Regular,SemiBold,Bold}}.ttf` + OFL texts; custom fonts in `assets/fonts/custom/` (scan/register by `custom-fonts.js`, `/api/fonts`, studio FontFace loading).
- Persian shaping probe: `npm run doctor` reports connectedShaping=true, width < isolated sum; Pillow+Raqm fallback documented if it ever fails.
- Reading rates: EN 180 wpm, FA 160 wpm; caption max 2 lines; min hold validation 1.15 s; cues chunked to ≤ ~12 words for guide text; prompt scenes use full generated lines (≤16 words).
- Output naming: `output/preview.mp4` for primary locale, `output/preview-<locale>.mp4` for others; `output/film.mp4` / `film-<locale>.mp4`; review prefixes `preview`, `preview-fa`, `film`, `film-fa`.
- Project root override: `STICKSTUDIO_PROJECTS_DIR` (tests use a temp dir). Server: `PORT`, `HOST`.
- LLM env: `STICKSTUDIO_LLM_API_KEY`/`OPENAI_API_KEY`, `STICKSTUDIO_LLM_BASE_URL`/`OPENAI_BASE_URL`, `STICKSTUDIO_LLM_MODEL`/`OPENAI_MODEL`. `--mock` forces deterministic planner.
