# Implementation Log (one-shot execution)

## 2026-12-25 — Phase 0
- Verified workspace and existing `npm test` contract (legacy `.miobject` viewer smoke test preserved).
- Read the context guide, golden example, reference skill docs/scripts/examples (read-only), and reference design notes; obsolete planning/analysis files were later removed in the 2.0 cleanup.
- Environment: Node 18.19.1, npm 9.2.0, Python 3.12.3, Pillow 10.2.0 + Raqm, ffmpeg/ffprobe 6.1.1, 4 cores, 7.7 GiB RAM, ~60 GiB free.
- Installed `@napi-rs/canvas@0.1.80`; Canvas2D Persian probe succeeded. Bundled Vazirmatn/Poppins/Archivo Black/Noto Sans (OFL) under `assets/fonts/`.
- Fixture verified: 8 scenes, 418 s (00:00–06:58), EN+FA, **53 top-level direction bullets + 12 sub-items** (corrected from initial estimate).
- Analysis docs written: `skill-analysis.md`, `pattern-map.md`, `combined-methods.md`, `context-guide-analysis.md`, `environment-audit.md`, `stack-decision.md`, `stickman-studio-analysis.md` (seeded, verified).

## Phase 1–2 — Foundation & registries
- Core: `util`, `i18n` (en/fa, RTL, Persian digits), `text` (fit/wrap, font aliases, glyph coverage), `schema` (dependency-free JSON-Schema subset + validators), `theme` + 3 full StylePack JSONs, `timing` reading-time clock, `continuity`, `validate` aggregate gates, `sanitize-text`.
- Registries: 71 actions (audio/image/code actions explicitly rejected; physical actions protected; gesture alternatives for anti-repetition), 39 procedural emblems + bounded vector props, 20 archetypes, 3 themes, provider registries (LLM + renderer), blueprint templates.
- Rig: fixed-bone skeleton, analytic 2-bone IK with reach clamp, gait cycles with planted-foot invariant, contact pose/contact lock solver, actor separation/stage bounds, pose library + idle secondary motion, expressions, outlined capsule character renderer with gradient head, rim light, scarf/hair/bag, contact shadows.
- Draw: Canvas2D primitives/cards, camera, bounded vector/SVG-safe parser, 39 emblems, caption layout (2 lines, word-level emphasis, RTL ordering, metrics cache), presentation elements (cards, callout, quote, counter, bar, timeline, connector, diagram, memoryBar, puzzle, photoStrip, brain↔library, mirror, split, stairs, domino, bridge, orbit, iceberg, takeaway, spotlight), effects.
- Scene: strict `dsl` (forbidden audio/code fields, unknown actions, causal beat requirement, repetition detection/repair), `compile` (targets, sequential movement state, prop actions, camera keys, effects, reach issues), `graph` (stable IDs, time recompute, migration, registry sync, roundtrip), transitions.

## Phase 3–4 — Context guide, planner, wizard, LLM adapter
- Context parser/normalizer/signals/coverage: golden fixture parses to 8 scenes/418 s/EN+FA/53 directions; every bullet maps to a concrete beat/presentation/prop/camera target (53/53 covered, 0 unmapped).
- Planner: offline deterministic blueprint planner (mock) + context-guide planner; duration reconciliation: expand 418→600 = 16 scenes, 600 s exact, 8 anchors preserved + 8 new causal scenes; compress 418→360 = 8 scenes, 360 s exact, coverage preserved (300 s rejected honestly by reading gate); direction candidates + visual memory anti-duplication; optional real LLM outline with deterministic fallback.
- Wizard: minimal questions (max 4 first turn, defaults + auto option on every question, assumptions recorded), non-TTY safe, interactive confirm flow, `answer`/`confirm` state machine.
- LLM: OpenAI-compatible text-only adapter (JSON extraction from raw/fence, schema validation, retry, timeout, redacted diagnostics, token stats) + deterministic mock provider; tested against a fake HTTP server.
- Note: caught and fixed a critical action-dispatch bug in `rig/actor.js` (`switch` compared action descriptor instead of action string); after the fix actor motion, contact locks, and all validation checks were re-run and pass.

## Phase 5–6 — Rendering, verification, review
- Shared `renderSceneFrame` used by browser preview and Node export. Node renderer: `@napi-rs/canvas` raw RGBA frames piped to ffmpeg libx264 (`yuv420p`, 30 fps, CRF 19, `+faststart`, `-an`), content-hash per-scene segments, worker pool (`scripts/render-worker.js`), ffmpeg concat, ffprobe verification (codec/width/height/pix_fmt/fps/packet count/duration/start_time/zero audio), atomic replace only after verification.
- Performance work (measured): initial 170 ms/frame → static background cached as ImageData (`putImageData` 2.6 ms vs `drawImage` 9.8 ms), card gradients/shadows replaced with flat fills + faux shadows (6.1 ms → 0.4 ms/card), caption glyph metrics cached, `canvas.data()` used instead of `getImageData` (0.5 ms vs 15.6 ms) → single-process 1080p benchmark ≈ **59 ms/frame, 16.8 fps** (after fixes, 60-frame benchmark). FFmpeg encode-only: ultrafast 54 fps, veryfast 40.5 fps, fast 21.9 fps, medium slower.
- Full 10-minute render (18,000 frames) was run in the background with 4 workers and `--preset veryfast` to keep wall time practical (README/quality docs default remains medium; encoding parameters still libx264/yuv420p/30 fps/CRF 19/faststart/-an).
- Review artifacts: storyboard.html, preview/film contact sheets + keyframes, `*-review.json/html`, `*-metrics.json`, `validation.json`, landing `review/index.html`; metadata-only vs metadata-and-frames modes explicit; honest limitation that the agent cannot visually inspect images.

## Phase 7–8 — Studio, CLI, docs, tests, samples
- CLI `scripts/studio.js`: doctor, parse-context, create, answer, confirm, plan, preview, render, render-scene, revise/regenerate-scene, localize, status, list, brief, review, accept-preview, benchmark.
- Local server `scripts/serve.js` + `studio.html`: wizard (prompt/context file, auto or questions, brief edit/confirm), live browser Canvas2D preview (shared renderer, theme + locale switch, scrubber), validation/coverage inspector, preview/render background jobs, review links; legacy viewer at `/` linked to `/studio`.
- Browser bundle (`scripts/build.js`) includes legacy viewer + pure video engine (`StickStudio.video`); legacy smoke test passes.
- Tests `scripts/test.js`: 31/31 passing (environment, fonts/Persian shaping, schema, text, sanitizer, vector safety, IK/skeleton, gait, contacts/constraints, actor evaluation, DSL/anti-repetition, graph, golden context parse, signals, coverage, reconciliation, prompt planner, direction, wizard questions/flow, auto preview + preview gate + revise scene, full node render + ffprobe verification + review packet, frame metrics, registry extensibility, LLM adapter, timing, localization, CLI/check-docs, HTTP server, fixtures).
- Docs: short docs `README`, `quickstart`, `concepts`, `api`, `design`, `architecture`, `quality`; `THIRD_PARTY_NOTICES.md`; `check-docs` passes.
- Samples generated under `projects/`:
  - `example-preview-en` (EN prompt, midnight-glass, 20 s preview)
  - `example-preview-fa` (Persian prompt, signal-pop, 20 s FA preview)
  - `example-habits-e2e` (EN prompt, 10 min, midnight-glass, 20 s preview + full 600 s silent film)
  - `example-childhood-amnesia` (golden context guide, ink-paper, 418 s, EN + FA previews; 8/8 coverage)
  - `example-childhood-amnesia-expanded` (600 s structured expansion with reconciliation mapping, 16 scenes, preview)
  - `projects/theme-demos/` (three theme PNGs + contrast audit)
- Commands run and outcomes are summarized in `docs/quality.md` and `npm run verify:done`.

## Assumptions recorded
- 16:9 shipped/tested only; 9:16 tokens exist but are not claimed supported.
- Default full-render preset documented as `medium`; long sample render used `veryfast` (same codec/pixel format/CRF/fps/flags) for wall-time practicality; CLI accepts `--preset`.
- Prompt-mode mock text is template-based; a real LLM key improves prose via the same schema/validation/fallback path.
- Single-language prompt projects report `missing_locale_text` on localization; bilingual context guides localize without replanning.
- No audio/voice/image/video generation exists anywhere in the engine (enforced by schema, DSL rejection, prompt rules, ffprobe zero-audio verification).


## Final polish after visual review feedback
Feedback received and fixed:
1. **Word spacing in all on-screen text** — `src/video/text.js` tokenization/wrapping rewritten: whitespace-separated words are joined with explicit spaces (previously Intl.Segmenter space tokens were dropped, concatenating words). Prompt captions now use full generated sentences instead of short fragments; guide cues keep readable clause chunks.
2. **Persian chrome / labels** — `render/frame.js:drawChrome` now uses locale-aware `textLib.fontString` (Vazirmatn for `fa`) instead of hardcoded Latin font; guide scene chrome names are localized (`planner.localizedGuideSceneName`); Persian prompt chapter names are localized.
3. **Intro chapter card redesigned + overlap fixed** — compact top banner (`x=200,y=86,w=1520,h=300`) with number/title/subtitle horizontal layout; no overlap with actor (head starts ≈ y=400) or captions (y=780). Fixed fatal falsy bug `phase = phaseMap[si] || 3` → first scene of each chapter now correctly runs phase 0 (setup + chapter card), removing intro overlap and snowplow of phase-3 quotes. Persian chapter payoff/key/hook now localized (`story.js` FA arrays) so quotes/callouts are Persian, not English. Bilingual subitems pick their Persian half for `fa`.
4. **Minimal captions** — removed caption card border, accent side-bar/underline and the bright stage horizon rule; explanation captions are now a soft borderless surface with word highlights only. Verified via row-luminance probe that no thin horizontal line remains under text.
5. Repo polish — `.gitignore` tracks previews but excludes caches, node_modules, full films and film keyframes; root README rewritten with clickable 1080p previews, usage, sample table, docs, repo URL; MIT LICENSE added; maintainer skill added at `skills/stickstudio-maintainer/SKILL.md` (also copied to the local skills collection); unused empty `playground/` removed.

Final sample renders (after fixes):
- `example-habits-e2e`: 24 scenes, 600 s, 18,000 frames, full render completed in **854.8 s** with 4 workers + `ultrafast`, 184.6 MB, ffprobe verified (h264, 1920×1080, 30 fps, yuv420p, 18,000 packets, 600.000 s, 0 audio). Review sampled 24 frames, all distinct hashes, mean luma 28.33 / contrast 36.74 / activity 0.19.
- `example-preview-en` / `example-preview-fa` (midnight-glass / signal-pop), `example-childhood-amnesia` (EN + FA), `example-childhood-amnesia-expanded` (600 s): 20 s previews + review packets regenerated.
- Theme demo PNGs + contrast audit regenerated.

## Repo finalization
- Added repo `README.md` (demo previews with correct relative links, quickstart, context-guide usage, sample table, docs links, repo URL `https://github.com/The-Omid/StickStudio`), `LICENSE` (MIT for this project), rewritten `AGENTS.md`, and `.gitignore` (keeps previews; ignores `node_modules`, caches, full `film*.mp4`, film review artifacts/keyframes, logs/tmp).
- Preview MP4s re-encoded at CRF 22 `veryfast` for repository size (1.0–1.5 MB each vs 6–11 MB), then re-verified with ffprobe (600 packets, 20 s, 1920×1080, 30 fps, 0 audio); project preview hashes and preview-review JSON byte sizes updated.
- Removed project caches and unused empty directories; local full film for `example-habits-e2e` retained but git-ignored.
- Maintainer skill written at `skills/stickstudio-maintainer/SKILL.md` and copied to the local skills collection (`AI-Skills-Not-Awesome/skills/stickstudio-maintainer/SKILL.md`).
- Final verification: `npm run verify:done` → **PASS (66/66 checks)** including `npm test` (31/31) + legacy smoke + docs link/command check + all sample ffprobe/packet/zero-audio checks.

## Textless scenes (2026-12-25)
- Added opt-in `SceneSpec.textless` (schema + compiler): allows `text: []` without the `empty_scene` validation error and suppresses chrome (progress bar and label) in `drawChrome`.
- `studio-core.checkLocaleReady` treats an all-textless project as preview/render-ready.
- Registered in `scripts/test.js` (32 suites); verified textless renders show only actors/background with no captions, cards, popups, or chrome.

## 2.0 — Agentic storytelling, modes, dialogue, narration-first, layout, bidi, assets, studio, skill

- **Modes & content policy** (`src/video/modes.js`): `animation`, `dialogue`, `explainer`, `presentation`; features gate captions/pop-ups/bubbles/text/chrome; nothing appears unless requested. Prompt planner defaults to visual explainer; presentation keeps legacy pop-ups; `--captions/--popups/--bubbles/--text` flags override. Animation-mode requested text renders large pop-styled.
- **Agent tools** (`src/video/composer.js`, `schemas/director.schema.json`, `prompts/director.md`): `SceneBuilder`/`compileDirector`/tool descriptions; `compose` CLI and `/api/compose`; LLM director pass for non-presentation modes with validation fallback; `create --director`.
- **Narration-first** (`src/video/narration.js`, `create --narration`): verbatim cue chunking at sentence/clause boundaries, estimated duration (EN 180/FA 160 wpm + holds), light keyword visuals, source-heading pop-ups only with `--popups`, no padding/invention.
- **Dialogue & bubbles** (`draw/bubbles.js`, `scene.dialogue`): cloud/round/speech/thought bubbles with tail to speaker, speaking mouth animation, reading readability gate, dynamic collision-aware placement against pop-ups/captions/bubbles/actors.
- **Locations & props** (`locations.js`, emblems, registry): 20 location presets with environment props and procedural backdrops; new emblems for park/office/cafe/home/street/etc.; weather/timeOfDay overlays.
- **Emotions/actions**: smile, frown, grieve, sigh, cheer, clap, tremble, pace, kneel, bow, stretch, yawn, dance, kick, read, eat, drink, listen, whisper, give, take, search, sleep, wake; 15 new expressions; react accepts all.
- **Layout engine** (`layout.js` + validation): deterministic resolution for presentation/props/captions before compile; sampled collision gate for presentation–presentation, presentation–caption/bubble/actor, bubble–bubble/caption/actor, prop–prop/actor; manual edits use `lockedLayout`.
- **Persian bidi fix** (`bidi.js` + text/captions/presentation/bubbles/image/emblem): root cause was Canvas/Skia LTR paragraph placement of trailing punctuation; now splits runs/punctuation, resolves neutrals, mirrors brackets, reorders RTL/LTR/digit runs. Studio inputs `dir="auto"` + Vazirmatn.
- **Optional assets & image processing** (`assets.js`, `draw/image.js`): Openverse search, SSRF/size/type/SVG-safe download/import into `assets/`, async Node preloading, browser image loading; image items with fit/frame/shape/reveal/ken-burns/filter/duotone/tint/gradient/caption processing. Offline-safe.
- **Lightweight studio** (`studio.html`, server APIs, `applySceneEdit`/`addAsset`/`compose`): clear new-project panel, project list, live shared-renderer preview, element inspector (edit text/bubbles/images, nudge, delete, actors/props), settings, preview/full render jobs, outputs; CLI `scene-edit`.
- **One self-contained skill** (`skills/stickstudio/`): SKILL.md + references (CLI, intake, automatic clarification, narration-first, scene tools, design, assets, studio) + attached detailed sample prompt. Maintainer skill and docs updated (modes, agent-tools, studio, README, AGENTS, check-docs).
- **Samples**: `example-agent-en` (director dialogue park+office, bubbles, emotions, locations, image processing, pop text, 20s preview) and `example-agent-fa` (narration-first Persian, verbatim RTL captions with punctuation/mixed digits+English, source-heading pop-ups, 24s preview). `npm test` 32/32 at that phase; `doctor` READY.

## 2.0 final polish (Phase 2)

- **Movement contract**: added `src/video/movement.js`; linear constant-velocity enter/exit/walk/run/sneak, compile travel duration caps + overlap trimming/shifting, `movement` validation gate. New planners start actors visible; DirectorScript travel durations auto-normalize.
- **Plain characters**: removed scarf tail, collar band and default scarf/bag; only plain rig + hair + face (optional explicit bag).
- **Minimal speech boxes**: `draw/bubbles.js` rewritten as cut-corner boxes with slim tails anchored above `solved.head` (16px clearance, box bottom 30px above tail tip); cloud design removed. Added `box` style; legacy styles map to box.
- **Shared shape language**: `primitives.panelPath/panel` cut-corner panels applied to cards, captions, speech boxes, pills and image frames/placeholders.
- **Themes & readability**: `util.bestInk` pure white titles on dark backgrounds; `drawChrome` opaque white label (Persian top title); title/pop/caption contrast fixes. Daylight backdrop `drawDayBackdrop` + day prop palette for outdoor daytime settings independent of theme; backdrop caches keyed by `bgTime`. Captions centered (EN + FA) with vertical centering and intelligent fit.
- **Collision/free-motion**: layout resolver densely samples actor paths for presentation, cues and props; validation samples ~48 times/scene + action/cue/dialogue times; bubble layout prevents own-head overlap; locked manual button collisions are re-resolved on save.
- **Custom fonts**: `src/video/custom-fonts.js`, `assets/fonts/custom/` (README + `fonts.json`), Node registration, `/api/fonts`, studio FontFace loading and scene/element font selectors, `scene.font`/element `font` fields, `themeWithFont`/`fontString` override, DSL font validation, `doctor` custom-font inventory.
- **Studio fix & polish**: exported `saveSceneRevision` (fixes `/api/scene/save` TypeError); human-edit repair (text/dialogue timing, scene/story/brief duration sync, textless auto, causal opener, font/role normalization, locked nudge resolution); studio auto-saves before preview/render and reloads after save; responsive grid CSS, scene font/duration controls, add text/bubble/pop/prop, Ctrl+S, font selectors.
- **Samples & README**: re-rendered all final samples (animation 16s, dialogue 20s, explainer 18s, narration FA 24s, presentation EN/FA 20s, context guide EN/FA 20s), regenerated theme demos, created `scripts/make-posters.js` (`npm run posters`) and `docs/previews/*.jpg`; README rewritten with clean poster grid and exact video links. Removed duplicate/obsolete sample projects and old docs/planning/templates; `.gitignore` extended.
- **Docs/skills**: added `docs/usage-guide.md`; updated design/modes/studio/agent-tools/architecture/quality/quickstart/concepts/api/READMEs, prompts, `skills/stickstudio` (fonts reference, box bubbles, movement, studio, sample prompt) and `skills/stickstudio-maintainer` lessons; `verify-done` required list updated.


## Step 3 final — research, cinematography, roadmap & release polish

- **Research & roadmap** (`ROADMAP.md`): verified and documented sources (Awesome-Code2Video, Code2Video, Manimator, ManimAgent, FilmAgent, FilmFlow, CinemaTraj, Motion Canvas, Animated Drawings, Rive, UAX#9, HarfBuzz), license notes, full system review, implemented/future roadmap and rejected ideas.
- **Camera system** (`camera-plan.js`, `draw/camera.js`, `render/frame.js`): shot presets wide/medium/mediumCloseUp/closeUp/face/extremeCloseUp/twoShot/group/overShoulder/custom; actor targets/follow; screen-pixel framing for clear faces; smooth speed-validated transitions; backdrop + world under camera, overlays screen-space; cached backdrop for gentle pushes / vector redraw for close-ups.
- **Camera-aware layout & validation** (`layout.js`, `bubbles.js`, `validate.js`): projected actors/props for collisions; speech boxes above or beside projected heads with side tails outside head halo; gates `camera_invalid`, `camera_too_fast`, `camera_subject_offscreen`, `bubble-head`, `bubble-tail-head`.
- **Agent/studio/CLI camera**: SceneBuilder `.shot/.shots`, DSL validation + schemas, director prompt; studio Camera shots editor + live preview; `applySceneEdit` shot-add/update/delete/camera-set; save auto-repairs fast moves; narration auto medium→mediumCloseUp grammar.
- **Verification**: `npm test` 33/33 (including camera shot/projection/speed test), `verify:done` all checks, `doctor` READY, studio camera save/edit/preview flow and EN/FA preview renders verified.
- **Samples/README/docs**: sample scripts updated with camera shots; FA narration replanned; previews/posters re-rendered; skill camera reference (`references/camera.md`), usage guide, agent-tools, studio, design, architecture, quality, API, AGENTS, maintainer lessons updated; README rewritten to cover whole project and roadmap.


## Round 2 — sample Shorts fixes, audio overhaul, English + Persian finalization

- **Formats**: `src/video/format.js`; 9:16 (1080×1920) first-class with portrait layout/safe areas, scaled phone-readable typography, camera framing goals, stage defaults and `reframeScene`. CLI `--format/--vertical/--resolution`, studio selector, project `ratio/resolution`; day scenes render with a complete light `dayEnvironmentTheme`.
- **Props**: `src/video/attachments.js` — support resolution (ground/shelf/wall/hand/prop/air) with shelf-slot coordinates and automatic grounding; held-prop attachment uses solved hand joints plus explicit `grip`/`forward`/`aim`/`holdUpright` metadata (directional assets flip correctly), released props drop/roll (`dropAt/dropX/dropY/rollToX`). Fixed scaled prop bounding boxes in anchor/layout/elements. Car redrawn with natural proportions (520×250, roof anchor); box emblem simplified (no chest/lock look); flashlight prop added; freezer drawer cleaned (no lock/pineapple-like print, simpler silhouette, handle wiggle); shelf drawer products rest on boards.
- **Composition**: supports are validated across sampled timelines; held props drawn above actors; composition checks run in `validate.js` (duplicates, stacks, out-of-frame, under-controls, unsupported/floating). City blackout replaced crude overlay rectangles with clean per-building window lights (`lightsOut` effect in dynamic backdrop). Effects/darkening kept beneath captions for readability.
- **Audio**: added offline synth registry/plan/mixer (`src/video/audio/`); 3 layers (music/ambience/sfx), 100+ cue names, no voice. Clean master chain (28 Hz high-pass, gentle compressor, look-ahead gain-envelope limiter, no waveshaping/clamp); two-pass loudnorm to ≈ -14 LUFS, TP ≤ -1, AAC 48 kHz stereo mux, AAC/loudness/duration verification. New music generator is through-composed/evolving (no looping drum/bass ostinato) and scripts use layered foley/ambience. Sound on by default, `--no-audio` supported.
- **Pacing & content**: rewrote both scenario DirectorScripts into 7 (Zombie, 64.5 s) and 11 (Last Human, 83.5 s) scenes with longer holds, pauses, establishing beats and comfortable subtitle chunks in EN + FA (four sample projects incl. Persian translations and RTL). Scenario originals copied into each project `scenario/` folder.
- **Validation/tests**: 36 tests (`npm test`) including held-prop hand tracking/aim direction, shelf support/floating rejection, clean audio master/loudness/clipping, and four localized script pacing/validation. `verify:done` checks four Shorts (9:16, AAC, loudness/TP, final film), posters portrait-aware.
- **Studio/CLI**: `--format/--vertical/--horizontal/--no-audio/--no-music/--no-sfx/--no-ambience`, `icons` command; studio format/audio/sound settings and portrait canvas preview. Icon expansion into vector props with attribution; Font Awesome Free subset bundled + license.
