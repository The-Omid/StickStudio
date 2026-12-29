# Stick Studio Output Upgrade — Audit (Phase 0)

Date: 2026-12-28/29 · Branch: `upgrade/major-output` · Baseline artifacts: `docs/upgrade/baseline/` (manifest + contact sheets) and `docs/upgrade/reference/` (P1–P3 reference stills).

## 1. Repository truth (verified before editing)

- Stack: Node 18.19.1 CommonJS, shared Canvas2D renderer (`@napi-rs/canvas` 0.1.80 in Node, browser Canvas2D in preview), legacy `.miobject` viewer preserved (`index.html` + `src/{math,miobject,style,renderer,studio}.js`), ffmpeg/ffprobe 6.1.1.
- Data flow: `DirectorScript/context/narration` → `composer.js` → `scenes/*.json` (SceneSpec, schemaVersion 1) → `scene/dsl.js` validation → `scene/compile.js` (layout, targets, camera, props, effects) → `validate.js` gates → shared `render/frame.js:renderSceneFrame` → Node `render/node.js` + ffmpeg H.264/AAC export → `review/` packets.
- Rigs/models: one stick rig (`rig/skeleton.js`, `ik.js`, `gait.js`, `pose.js`, `character.js`, `actor.js`, `expressions.js`) plus variant flags (`zombie`, `shadow`, plain character). Props are procedural emblems/vector data (`registry/props.js` + `draw/emblem.js`, `scene-props.js`), no image/video generation models.
- Assets: bundled OFL fonts `Vazirmatn` (+ `OFL-Vazirmatn.txt`), Poppins, Archivo Black, Noto Sans; icons Font Awesome Free (CC BY 4.0); optional local assets via `asset search/add` (Openverse) with local-only rendering.
- Provider: text-only OpenAI-compatible LLM adapter with deterministic mock; prompts in `prompts/*.md`; no paid calls required for tests.
- Format: 16:9 (1920×1080) and 9:16 (1080×1920) supported, 30 fps default, 60 optional; 1:1/4:5 via format tokens; audio on by default (offline synth SFX/ambience/music, never human voice), silent projects stay `-an`.
- Environment at audit: Linux x86_64, 4 CPUs, 7.7 GiB RAM, 58.5 GB free, `/dev/dri` present (not used for pixels), Node v18.19.1, ffmpeg/ffprobe 6.1.1, Python fallback/Pillow+Raqm available.
- Existing tests: baseline `npm test` passed 36/36 before the upgrade; after changes 41/41 (new canon/linter/direction/export/sample tests).

## 2. Baseline renders

Existing sample previews (11 projects at audit time) were probed with ffprobe and recorded with render settings, durations, sizes and stream data in `docs/upgrade/baseline/manifest.json`; their contact sheets were copied to `docs/upgrade/baseline/contact-sheets/`. Full baseline MP4s (120 MB total) were not duplicated into the repo; the manifest and contact sheets are the committed baseline evidence. P1/P2/P3 baseline contact sheets are also in `docs/upgrade/baseline/P1|P2|P3-preview-contact-sheet.png`.

## 3. Verified baseline defects (linter + motion audit)

The new deterministic scene linter (`src/video/lint.js`) flags the following on the baseline scenes (all reproduced before fixing):

| Defect | Baseline evidence | Root cause confirmed in code |
|---|---|---|
| P1 duplicate phrase 3× | 5 `duplicate_text` pairs: chapterCard title, card title, chrome label, t2 caption | planner duplicated chapter/card/caption text and chrome rendered `chapterTitle`; no dedupe gate |
| P1 small passive character | actor height 360/1080 = 33% with text panel; only enter+gesture/lookAt; no reaction to clock cue | default stage actor height 360; beats didn't express the verb; caption/title composed independently |
| P2 dark body disappears | `character_low_contrast` ratio 1.11 (`#141a26` on `#172530`) | character color hardcoded per scene; client default `#fffdf6` was also wrong on light day scenes |
| P2 title over face | 20 `text_covers_face` samples (popText vs projected head) | medium camera zoom under a full-width top title; layout resolver was not camera/text aware |
| P2 page-safe overflow | caption/pop boxes violated 9:16 right safe margin | portrait safe area was symmetric 72 px, not platform-safe 6%/12%/10%/20% |
| P2 unreadable blocking action | pushing cart / pushing boxes by coordinates; hands never touched doors | no semantic staging resolver or contact reach at the right prop anchors (door/cart anchors low and doors too short for the actor) |
| P3 mid-air sit / floating shadow | 52 `contact_floating` samples at actorY 1041 vs ground 1236 | layout resolver moved `luxCar` from x=650 to x=1070 (collision resolution) while actor jump still targeted x=650/toY 1041; shadow drawn relative to actor, not ground plane |
| P3 bag not gripped | held bag followed handB but hand shape stayed generic; scene jumped and sat in the air | no hand-shape states, no grip derivation from held props; jump/sit geometry wrong |
| P1/P3 title/pop overlapping faces | tens of `text_covers_face` samples across old previews | oversized pop rect boxes, camera mediums under top text, and larger canon head made it worse |
| Caption reading time | 7–32 `caption_reading_time` failures in preview/childhood projects | generator timing used word-rate only; no `max(1.2s, chars/15)` gate/fix |
| Safe-area/line limits | portrait captions/popups exceeded right margin; labels <32 px; title >96 px | old typography tokens and symmetric safe margins |
| Motion: planted-foot drift | `planted_foot_drift` in enter/walk/run scenes (35–48 px in 1/15 s) | `gait.js` blended stride scale and foot Y toward center during start/end, sliding planted feet; validate gait only sampled 0.2–0.8 progress |
| Motion: pose snaps | `pose_jump` on push/pull/block (arm snapped to target at t=0), jumpForJoy arm snap, celebrate/press boundaries | `push/pull/block` assigned target pose without envelope; jumpForJoy used fixed pose; fast easeOut cubic entrance |
| Contact reach | `contact_unreachable` / `hand_target_unreachable` for low anchors and outlying props (P2 cart/box, childhood s08 hand, last-human shopping basket) | prop anchors fell back to center; doors/shelves scaled too small for 38–55% actors; actor never approached interactable props |
| Duplicate highlight chips | P2 caption `ورودی‌ها` + `مسدود` rendered as two chips | emphasis drawn per token with no phrase-range merging |
| Shadow/light | decorative highlights; no shared light direction; jump shadow moved with actor | no lighting module; contact shadow drawn at actor y |
| Export | only H.264 30 fps; no hardware profile/draft/SSAA/PNG/transparent path | node renderer hardcoded x264 and 1× canvas |

## 4. Plan mapping — implement / adapt / defer

| Phase / item | Status | Notes / reason / effort |
|---|---|---|
| 0 Audit, env, baseline, motion audit, AUDIT.md | Implemented | Baseline manifest + contact sheets + motion findings above; no MP4 copies to keep repo light. |
| 1 Harness (video/keyframes/contact sheet/compare/regression), linter | Implemented | `scripts/harness.js` (`render`, `compare`, `lint`), `scripts/lint-all.js`, `src/video/lint.js`; machine-readable errors; clean-checkout compatible. |
| 2 Stage ground/perspective/anchors, 16:9 & 9:16 safe presets, character sizes | Implemented | `src/video/stage.js`; portrait preset 6%/12%/10%/20% (65/130/192/384 px at 1080); stage defaults 50% landscape, 42% portrait; sample casts scaled to canon; configurable via theme layout. |
| 2 Persian font + sizes + line height + reading time + word limits | Implemented | Vazirmatn OFL already bundled; sizes 96/72/52/48/32–34, line-height 1.4–1.45; linter + migration enforce `max(1.2, chars/15)`, 2 lines, 45/32 char guidance. |
| 2 Shape paragraph/bidi, phrase chip, no duplicate sentence | Implemented (adapted) | Bidi run layout preserved; phrase ranges now drawn as one rounded chip behind glyphs without splitting joining; linter + migration dedupe. |
| 2 Lighter headline | Adapted | Pop-text shadow/outline retained for legibility; typography tokens reduced to 72–96; no separate outline-weight mode added (theme token `pop` unchanged). |
| 3 Versioned character canon, proportions, adaptive color, IK pivots/limits, hands, sockets, faces, gaze | Implemented | Head diameter 27%, limb width 5%, outline 0.8%; body `#E8E3D3` on dark / `#0B0F14` on light, head `#F2EFE6`, 3:1 linter gate; mind `#0B0F14`; mitten hands with thumb & shapes relaxed/open/fist/grip/point/palmOut; sockets in `solveSkeleton`; 7 canonical expressions + all existing expressions; gaze & blink retained. |
| 3 Secondary motion, other rig variants reuse systems | Adapted | Idle breath/blink/gaze lead; hair tuft secondary motion remains deterministic; zombie/shadow variants inherit adaptive canon, color and shadow rules; no separate new model types exist beyond stick/variants. |
| 4 Beats (setup/anticipation/action/contact/reaction/settle), ms timings, easings, arcs, weight, planting, blending, idle life | Implemented | `src/video/acting.js` timing contract/curves/envelopes; gait planting fixed; action envelopes smoothed (anticipation/contact hold/settle); idle seeded breath/blink/gaze; travel still constant velocity per invariant. |
| 4 Action library + intensity | Implemented | Added `notice`, `gaze`, `block`, `closeDoor`, `lift`, `carry`, `jumpForJoy` + universal `intensity`; existing idle/walk/run/turn/sit/stand/point/wave/think/push/pull/give/react etc. |
| 4 Follow-through/squash/stretch/smear | Adapted (deferred polish) | Follow-through via envelope/overlap and secondary motion; squash/stretch/smear shapes not added (renderer shape language + tests stable); effort M. |
| 4 Lip sync [X] | Deferred | Project invariant: `voice_over:false`, no speech timing/audio voice; silent/synth-only audio; lip sync not applicable. |
| 5 Layers, per-limb wrap, lighting/shadow/palette, backgrounds, atmosphere | Implemented (per-limb wrap adapted) | Layer z ordering + props/actors/effects/text; held props draw over actor; key light upper-left via `draw/lighting.js` + theme lighting tokens; contact shadow 25–35%, stays on ground & shrinks in jumps; palette tokens in midnight-glass + light equivalents; ground pool; background contrast reduced. Per-limb object wrap (limb in front of prop) deferred (X; effort L). Glass reflections/restrained glow/grain were already switchable; gradient dither deferred. |
| 6 Shots/moves, story structure, transitions, markers, silent clarity | Implemented (adapted) | Presets + gentle 3–4% push over ≤3s; continuity story sample; transitions cut/fade/wipe + matchCut flag; timeline markers emitted from resolver/beats/captions; focus dimming/progress chrome existed, kept. |
| 7 Versioned semantic schema, prompts, validation/examples, generated vocabulary, repair rounds, 10 fixed requests | Implemented | `src/video/direction.js` with generated `allowed()`/`promptVocabulary()`; resolver emits `describeResolvedScene`; DSL rejects unknown values with allowed lists; `fixtures/direction/requests.json` 10 fixed requests tested offline; existing LLM adapter repair loop (2 retries) + safe deterministic fallback (no paid calls). |
| 8 1080p30 default, AA/SSAA, compatible MP4; 4K/60/PNG/transparent [S]; hardware profile/draft/cache | Implemented (motion blur deferred) | Default 1080p30 H.264 yuv420p; Skia vector AA default + `--ssaa 2`; `--fps 60`, `--4k`, `--png-sequence`, `--transparent` (VP9 WebM / ProRes 4444); hardware detect + CPU fallback + draft preset/cache; optional motion blur deferred (S, effort M). |
| 9 Samples regenerated, P1–P3 rebuilt, new story/showcase, docs, stale refs, clean verification | Implemented | All 13 samples lint+validate clean; previews regenerated; P1–P3 rebuilt around verified intent; new `example-story-continuity` and `example-action-showcase`; docs updated; clean re-run in final verification. |

## 5. Honest limits / remaining human checks

- Automated metrics and linter cannot approve visual taste or acting readability. The execution agent did not view rendered images; a human must review the new previews/contact sheets and check that each scene's action is nameable with all text hidden, Persian typography looks right, and the new P1–P3 read clearly.
- Full films were not re-rendered (only previews and review packets); clean checkout `render` should be run for a final long-form film if needed.
