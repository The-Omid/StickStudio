# StickStudio Roadmap & Design Review

This document records the research, review, decisions and roadmap for StickStudio 2.x. It is a living document: implemented items are marked ✅, future work ⏳, and rejected directions ❌ with reasons. No third-party code was copied into this repository; external projects and papers were used as sources of ideas only. Licenses of referenced projects were checked where noted; StickStudio remains MIT with no new runtime dependencies.

## 1. Research

### Sources studied (verified online, 2026-12)
| Source | What it contributes | How StickStudio uses the idea |
|---|---|---|
| [Awesome-Code2Video](https://github.com/jqtangust/Awesome-Code2Video) (survey repo) | Maps code-to-video paradigms: plan → assets → code/scene spec → render → critic/evaluation. | Confirms StickStudio's pipeline shape: brief → DirectorScript/scene data → deterministic Canvas2D renderer → validation/review packet. We keep the survey's evaluation mindset (gates + evidence) without adopting any heavy dependency. |
| [Code2Video](https://arxiv.org/abs/2510.01174) (arXiv 2510.01174) | Planner / Coder / Critic agents; scope-guided auto-fix; structured visual instructions; benchmark-driven evaluation. | Adopted the **planner → composer → validator → repair loop** (our `finalizePlan`, `saveSceneRevision` auto-repair, `validate.js` gates). Rejected executable Python generation and VLM judging (not lightweight / paid vision models). |
| [Manimator](https://arxiv.org/abs/2507.14306) (arXiv 2507.14306) | Two-stage pipeline: LLM produces a structured scene description, then translates it into animation. | Reinforced the **data-only DirectorScript** layer: the LLM produces structured JSON (`composer.js`), never code. The compiler/validator owns the deterministic rendering. |
| [ManimAgent](https://arxiv.org/abs/2606.30296) (arXiv 2606.30296) | Reflection memory across tasks; keyframe critic; failure patterns → known pitfalls. | Adopted the idea of **persistent pitfalls/lessons** in the maintainer skill and `AGENTS.md`, and validation feedback loops for self-repair. Rejected vision-language critics and weight updates. |
| [FilmAgent](https://arxiv.org/abs/2501.12909) (arXiv 2501.12909) | Crew roles (director, screenwriter, actor, cinematographer), iterative script validation, camera setups per shot. | Adopted **role-separated scene tools** (actors/emotions/cinematography in `SceneBuilder`), explicit camera shot syntax, and the production skill's structured directing/QA workflow. Rejected multi-agent chat orchestration and 3D virtual spaces. |
| [FilmFlow](https://arxiv.org/abs/2610.30753) (arXiv 2610.30753) | Director + Interpreter/Scout/Critic; executable camera plans composed from concurrent operations (translation, rotation, framing). | Adopted **parameterized shot plans** (`camera.shots`) with targets, framing presets, transitions and a camera critic gate (speed/framing). Rejected 3D Blender/rendered-video feedback. |
| [CinemaTraj](https://arxiv.org/abs/2607.26910) (arXiv 2607.26910) | Atomic camera movements (dolly, orbit, crane, pan, tilt, zoom, arc), camera/subtitle relationship, collision-aware trajectories. | Adopted **shot presets + follow/pan/zoom with speed limits + screen-space text invariant** so captions/titles/speech boxes stay readable while the world camera moves. Rejected 3D scene graphs/RGB-D input. |
| [Motion Canvas](https://github.com/motion-canvas/motion-canvas) (MIT) | Programmatic timeline, real-time preview, editor. | Adopted the real-time shared-renderer preview idea already present in the studio; rejected adopting its React/TypeScript/Vite runtime as a dependency. |
| Revideo / HyperFrames (programmatic video engines) | Code-driven video composition and rendering stacks. | Reviewed as architectural references; rejected as dependencies to keep the package lightweight and offline-first. No code copied. |
| [Rive runtimes](https://rive.app/docs/runtimes) | State-machine character rigs, blend states, runtime interpolation. | Adopted the **hierarchical rig + pose/contact/gait state** thinking; rejected the proprietary editor/runtime dependency. |
| [Meta Animated Drawings](https://github.com/facebookresearch/AnimatedDrawings) (MIT) | Skeleton-based animation, motion retargeting, pose annotation workflow. | Confirmed the value of a clean rig + pose library and human-fixable data. Rejected ML pose estimation/torch stacks for the lightweight core. |
| [Unicode UAX #9](https://www.unicode.org/reports/tr9/) | Bidirectional algorithm: levels, weak/neutral resolution, reordering (L1–L4), mirroring. | Our `bidi.js` implements a Canvas2D-oriented subset: directional token runs, neutral resolution, bracket mirroring, visual run ordering, punctuation kept at sentence ends. Full ICU/WASM UBA rejected as heavy; tests cover Persian punctuation/mixed text. |
| HarfBuzz shaping | Complex-script shaping (Arabic joining, mark positioning). | Already provided by Skia/HarfBuzz inside `@napi-rs/canvas` and browsers; no extra dependency added. |

### License notes
- Motion Canvas is MIT; Animated Drawings is MIT; HarfBuzz is MIT; the Unicode Standard/UAX #9 is published under the Unicode License. StickStudio copied no source code from these projects and added no dependencies. Papers/preprints were used for concepts only. External assets are only imported by the user through the explicit optional asset tool with source/license metadata fields.

## 2. Review & brainstorm (current system, gaps, decisions)

### Architecture & extensibility
- **Gap:** scene compilation grew organically; camera was a keyframe-only afterthought; validation gates and studio save had separate repair logic.
- **Approach:** keep pure data modules (`camera-plan.js`, `movement.js`, `layout.js`, `modes.js`, `composer.js`), one shared renderer (`render/frame.js`), and one validation/repair path used by CLI, studio, and DirectorScript. Camera shots are normalized in compile and evaluated statelessly; layout/validation consume projected screen boxes.
- **Benefit:** any new feature (shots, props, overlays) plugs into the same compile → validate → review pipeline; projects stay deterministic and portable.

### Agent scene composition & reliability
- **Gap:** camera control absent; agent could only rely on default push; malformed/overlapping shots could not be expressed or repaired.
- **Approach:** `scene.camera.shots[]` with presets (`wide`, `medium`, `mediumCloseUp`, `closeUp`, `face`, `extremeCloseUp`, `twoShot`, `group`, `overShoulder`, `custom`), targets (actor id / list / `all` / `{x,y}`), timing (`at`, `move`, `ease`), `follow`, optional `zoom/x/y`. `SceneBuilder.shot()/shots()`; DSL validation; camera critics (`camera_too_fast`, `camera_invalid`, `camera_subject_offscreen`); save auto-repair stretches too-fast moves.
- **Benefit:** the agent can direct close-ups, wide establishing shots, two-shots and face reactions while gates prevent teleporting cameras or off-screen subjects.

### Character models, motion, acting, emotions
- **Gap:** legacy speech tails/character accessories looked attached; motion overlap could cause snaps.
- **Approach (earlier + retained):** plain capsule rig, no scarf/collar/cape; fixed-bone IK + planted gaits; central speed contract (walk 240/cap 360, run 440/cap 620, sneak 120/cap 200) with linear travel and action-overlap normalization; explicit emotion actions and 25+ expressions; speaking mouths.
- **Future:** richer secondary hand/hip acting, body turn blends, per-shot detail LOD for extreme close-ups. (Not added now to preserve plain design/lightweight.)

### Camera & cinematography (implemented in Step 3)
- **Gap:** camera only had manual keyframes/default push; no subject framing, no follow, no shot grammar, no camera-aware layout.
- **Approach:** `src/video/camera-plan.js` computes framing from screen-pixel goals (face shots keep the head ~200–380 px wide with headroom for speech boxes); world/backdrop transform under camera; overlays stay screen-space. Camera transitions use `easeInOutSine` and controlled speed caps; target subjects are validated after arrival; subtitles/titles/speech boxes are projected/avoided in screen space; speech boxes can sit beside the head when a close shot leaves no room above. Studio has a Camera shots editor; CLI/`applySceneEdit` supports `shot-add/update/delete/camera-set`.
- **Benefit:** expressive, smooth cinematography with readable faces, subtitles and dialogue in every shot.

### Layout, text, subtitles, fonts
- **Gap:** layout was screen-space only; close shots could push projected actors under pop-ups or boxes under heads.
- **Approach:** layout resolver + validator now project actors through the evaluated camera at sampled times; bubbles use projected head positions with above-or-side placement and a hard invariant that box/tail never overlap the head circle; captions/titles stay centered and unzoomed; custom fonts already supported (`assets/fonts/custom/`).
- **Future:** per-shot safe-area presets (e.g., subtitles top in tight close-ups), auto text contrast sampling on images.

### Transitions, pacing, retention
- **Gap:** pacing is deterministic but mostly scene-level; transitions leave little room for camera-driven energy.
- **Approach:** camera shots create visual rhythm without adding invented content; narration planner adds a light medium → medium-close shot grammar; motion/reading gates keep readable pacing.
- **Future:** match-cut suggestions based on motion vectors, beat-aligned transitions for dialogue exchanges, configurable shot grammar presets per mode.

### Studio & editing workflow
- **Gap:** camera could not be edited in UI; save/preview errors were possible.
- **Approach:** camera shot cards in the Elements tab (shot type, target, start, move, zoom, follow, view-at-settled-shot, delete/add); scene font/duration, add text/bubble/pop/prop, image URL; auto-save before preview; human-edit repair (timing, duration sync, textless state, layout, camera speed); responsive grid.
- **Future:** inline timeline with shot markers and drag-to-retime; visual drag handles on canvas; undo/redo stack.

### Rendering quality & performance
- **Gap:** zoomed camera needed crisp backdrop and fast rendering.
- **Approach:** cached backdrop bitmap for gentle pushes; vector redraw under camera for close-ups; single shared renderer; cached text layouts; raw RGBA streaming and segment cache retained. Camera evaluation is O(shots + sampled actor state) and stateless.
- **Future:** targeted background focal caching for repeated close-up segments if benchmark shows need; optional 60fps preset already supported.

### Skill, CLI, developer experience
- **Gap:** camera vocabulary and roadmap lessons not yet documented; skill needed camera tools and studio guidance.
- **Approach:** updated `prompts/director.md`, scene/director schemas, production skill (`references/scene-tools.md`, `design.md`, `studio.md`, `cli.md`, sample prompt/script), `docs/usage-guide.md`, `docs/agent-tools.md`, README, roadmap, AGENTS and maintainer lessons; `tools --json` lists shot presets; CLI `scene-edit --op` supports camera operations.

### Other ecosystem capabilities
- ✅ Optional internet/local images with safety checks and image processing (frames, shapes, ken-burns, filters, duotone, captions).
- ✅ Custom fonts for English/Persian.
- ✅ Narration-first verbatim captions + estimated duration.
- ⏳ Future: reusable shot/character presets library; multi-scene camera consistency planner; storyboard preview with camera framing thumbnails; subtitles timing editor; multilingual per-scene fonts; evolving synthesized non-voice music and foley/ambience scoring are implemented offline; human voice/TTS and paid audio remain out of scope.

## 3. Roadmap

| # | Area | Gap | Chosen approach | Source | Expected benefit | Status |
|---|---|---|---|---|---|---|
| 1 | Camera system | Only keyframes/default push; no subject-aware framing | Shot presets + targets + follow + smooth transitions + validation | FilmAgent, FilmFlow, CinemaTraj | Expressive, controllable cinematography | ✅ Implemented |
| 2 | Camera-aware layout | Pop-ups/bubbles screen-space only | Project actors/bubbles through camera in resolver/validator; side-of-head bubble fallback; head-clearance invariant | CinemaTraj camera/subtitle sync idea | No overlaps or covered faces in any shot | ✅ Implemented |
| 3 | Studio camera editing | No UI for camera | Camera shot cards (type/target/at/move/zoom/follow), view button, CLI ops | Motion Canvas editor idea | Non-technical editing of cinematography | ✅ Implemented |
| 4 | Narration camera pacing | Default push only | Light shot grammar for long narration scenes | FilmFlow pacing | More engaging narration films without invented content | ✅ Implemented |
| 5 | Roadmap/research capture | Lessons scattered | This roadmap + maintainer lessons/AGENTS | ManimAgent reflection memory | Future sessions start from accurate context | ✅ Implemented |
| 6 | Timeline shot markers & drag retiming | Shot `at/move` edited numerically only | Visual timeline strip with draggable markers | Motion Canvas timeline | Faster editing | ⏳ Future |
| 7 | Autosave/named revisions | Single saved scene state | Named revisions + diff/restore | Studio UX | Safe iteration | ⏳ Future |
| 8 | Per-shot title safe-area | Titles always top-center | Shot-aware overlay anchor hints | CinemaTraj | Even better close-up composition | ⏳ Future |
| 9 | Motion-vector match cuts | Cuts are fades/wipes | Suggest cut times from actor motion | CinemaTraj | Smoother scene transitions | ⏳ Future |
| 10 | Storyboard camera thumbnails | Storyboard is text/scene-level | Render tiny framing previews per shot | FilmFlow Scout/Critic idea | Directing review before render | ⏳ Future |

### Rejected ideas
| Idea | Why rejected |
|---|---|
| Embedding Manim/Python code generation (Code2Video, Manimator) | Breaks the data-only/lightweight boundary; executable code is a security risk; StickStudio's deterministic Canvas2D compiler already gives control and reproducibility. |
| VLM/image-model critic loops or paid vision APIs | Adds paid/third-party dependencies; offline-first and text-only LLM boundary. Our critics are deterministic geometry/pixel metrics + human review. |
| Full 3D engine / Blender / virtual film sets (FilmAgent, FilmFlow, CinemaTraj) | Heavy stack, large runtime, unnecessary for the 2D stick-figure/prop design; concepts (shots, atomic movements, follow, framing) were adapted to 2D. |
| Adopting Motion Canvas / Revideo / HyperFrames as runtime | React/Vite/browser editor stack would substantially increase dependencies and bundle weight; our single-canvas renderer + lightweight studio provides the needed preview/edit loop. |
| Rive runtime/editor integration | Proprietary toolchain/format and runtime weight; our fixed-bone rig + pose library already delivers deterministic expressive animation. |
| ML pose estimation / drawing animation (Animated Drawings) | Torch/models violate lightweight offline boundary; plain procedural rig plus custom fonts/props covers the product scope. |
| Full ICU or HarfBuzz WASM for bidi/shaping | Bundle/performance cost; Skia already shapes complex scripts and `bidi.js` handles UAX#9 ordering needed for Canvas2D text runs, verified with Persian/mixed tests. |
| Human voice, TTS, lip-sync, vocals | Never voice: on-screen text carries narration/dialogue; music is synthesized instrumentally and has no vocals. |
| Automatic web image fetching during render | Non-deterministic/offline-unsafe/SSRF risk; assets are explicit (`asset search/add`) and stored locally. |
| Generic rounded-rectangle UI kit / heavy design system | Requirement for one minimal modern shape language; use shared cut-corner `panelPath` geometry instead of adding a UI framework. |

## 4. Implementation notes (Step 3)

- `src/video/camera-plan.js`: shot presets/aliases, framing math in screen pixels (faces stay clear in close-ups; headroom for speech boxes), normalized shots, projection, camera bounds, speed diagnostics.
- `src/video/draw/camera.js`: legacy keyframe camera + shot-based evaluation; world-to-screen helpers.
- `src/video/render/frame.js`: world-space backdrop/characters/props under camera; screen-space presentation/captions/chrome; bubbles receive camera projection; cached backdrop bitmap for gentle pushes and vector redraw under close-ups.
- `src/video/draw/bubbles.js`: projected heads, above/side placement, minimal cut-corner box, tail geometry that stops outside the head halo.
- `src/video/layout.js` + `src/video/validate.js`: camera-aware collision checks (presentation–actor, bubble–other actor, bubble–head/tail), camera gate (`camera_invalid`, `camera_too_fast`, `camera_subject_offscreen`), dense timeline sampling.
- `src/video/scene/compile.js` + `scene/dsl.js`: shot normalization/validation, camera preserved in compiled scenes.
- `src/video/composer.js` + `prompts/director.md`: `scene.camera.shots`, `.shot()/.shots()` tool methods, tool schema.
- `studio-core.js` + `studio.html`: camera shot operations in `applySceneEdit`; camera shot cards in studio; camera-speed auto-repair on save.
- Samples: EN dialogue/animation/explainer scripts use multi-shot camera; FA narration uses medium → medium-close-up grammar; previews re-rendered.

## 5. Verification & follow-ups
- `npm test`, `npm run doctor`, `npm run verify:done`, plus studio edit → save → reload → preview flow and EN/FA preview renders.
- Future work (⏳ above) can be layered on the same shot/evaluation modules without changing the renderer contract or adding dependencies.
