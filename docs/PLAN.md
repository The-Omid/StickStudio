# StickStudio Animation Wizard — Full Execution Plan & Agent Prompt

> **How to use this file:** paste this entire document as the task prompt for the implementation agent. The agent must execute the phases in order, produce the listed artifacts, and verify every acceptance criterion before claiming completion.
>
> **Workspace:** `/home/opium/Desktop/workspace/stickstudio`
> **Read-only reference skill:** `/home/opium/Desktop/workspace/stickman-video-director/skills/directing-stickman-videos`
> **Read-only reference repo (MIT):** `https://github.com/atharv01h/Stickman-Studio` (clone to `/tmp/stickman-studio-ref` if absent) — analysis in [`docs/analysis/stickman-studio-analysis.md`](analysis/stickman-studio-analysis.md)
> **Context guide format:** [`docs/context-guide.md`](context-guide.md)
> **Reference context guide:** [`docs/examples/childhood-amnesia.md`](examples/childhood-amnesia.md)
> **Product:** `StickStudio` — a text-LLM-driven wizard and deterministic animation studio that turns one prompt or one context guide into a finished, silent, Full-HD stickman animation (10–20 minutes), with English and Persian text support, strong 2026 visual design, story-first movement, and presentation-grade explanatory scenes.
> **Execution mode:** ONE-SHOT. After Phase 0, implement every phase without waiting for further user questions. Record choices as assumptions and keep going. This plan is final: run it end-to-end.

---

## 0. Operating Contract (do not violate)

1. **Execute, do not only advise.** Work directly in `/home/opium/Desktop/workspace/stickstudio`. Preserve the existing `.miobject` viewer, build script, server, and smoke tests; extend them without breaking `npm test`.
2. **No image-generation models, no video-generation models, no paid APIs, no audio.** The only AI dependency is a text LLM that returns structured JSON/text. Everything visual must be drawn procedurally by local scripts and encoded with local `ffmpeg`.
3. **Silent films only.** Do not synthesize narration, music, SFX, ambience, or LUT-style audio. The final MP4 must have no audio stream (`-an`). Keep this explicit in project metadata: `"audio": false`, `"voice_over": false`.
4. **Never ship an image slideshow.** A "scene" is a choreographed, deterministic animation with moving rigs, props, camera, and typography. Static slides with Ken Burns, random fades, or a global zoom do not count as animation.
5. **Text LLM authors data, never executable code.** The LLM produces JSON conforming to our schemas. No `eval`, no dynamically executed LLM JavaScript/Python, no shell commands from LLM output. All rendering logic is human-written, versioned project code.
6. **Read-only reference.** Do not modify anything inside `/home/opium/Desktop/workspace/stickman-video-director/`. Only read, analyze, and extract ideas.
7. **Offline-testable.** Every pipeline stage must work with a deterministic mock planner and fixtures; the real text-LLM provider is an adapter behind one interface.
8. **Evidence-first.** A passing technical check is not visual approval. Generate review artifacts (keyframe sheets, contact sheets, metrics reports, HTML preview) and never fabricate a pass. If the agent cannot see images, rely on deterministic geometry/typography checks plus human-viewable artifacts; state that limitation honestly.
9. **Only stop for real blockers** (missing runtime dependency that cannot be installed, missing user decision that materially changes the product). Otherwise make reasonable choices, record them as assumptions, and continue.
10. **Keep the user's constraints visible in code and docs:** CommonJS + HTML, Persian + English, 1920×1080, 30 fps, 10–20 minute films, no sound, minimal-question wizard, 2026 stickman design.
11. **Context guide is a first-class input.** `docs/context-guide.md` defines the reusable script/scenario format; `docs/examples/childhood-amnesia.md` is the golden bilingual fixture. A prompt can be one line or a full context guide; both enter the same pipeline. Audio/music notes in a guide become pacing/emotion metadata only — no audio is ever rendered.
12. **One-shot implementation.** Execute Phase 0 → Phase 8 continuously in a single run. Do not ask the user to choose architecture, file names, themes, or test data; choose the documented defaults, log assumptions in `docs/IMPLEMENTATION_LOG.md`, and only pause for a true blocker.
13. **Small, complete documentation.** Docs live under `docs/` and follow the short-doc contract in §3.10. Keep one canonical location per fact; link instead of duplicating. Each doc has a single purpose, a working example, and a command that verifies its claims.
14. **Reusable ecosystem, not a one-film script.** Implement registries and stable contracts (actions, props, themes, rigs, scene templates, renderer backends, LLM providers) so future styles, stories, and languages extend data/packs rather than editing the engine.
15. **Second reference is MIT and read-only.** `Stickman-Studio` is an algorithm/architecture reference only (motion constraints, procedural rig, bounded vector props, visual critic, scene graph, export verification). Do not copy its Windows/Qt/audio/TTS/image-gen layers. If code or close adaptations are ported, add `THIRD_PARTY_NOTICES.md` with the MIT notice and source list. Read `docs/analysis/stickman-studio-analysis.md` before Phase 0 planning and verify the key files in the repo.
16. **One unified system, many methods.** Combine the skill's authoring/production grammar with Stickman-Studio's motion/asset/validation kernel behind ONE `SceneSpec` contract and ONE compiler/renderer. The user should only see `create` (prompt or context guide) → preview → full render; internal method selection (archetype, style pack, candidate direction, contact pose) is automatic and registry-driven.

---

## 1. Product Definition

### 1.1 The one-prompt wizard experience

The user starts with one command or web input, for example:

```bash
npm run studio -- create "مفهوم اصلی: چرا عادت‌ها ما را شکست می‌دهند؟ یک انیمیشن ۱۲ دقیقه‌ای بساز"
```

The wizard must:

1. Extract whatever is already known from the prompt (`topic`, `duration`, `language`, `tone`, `audience`, `key points`, `style`).
2. Ask **only the minimum high-impact questions** not answered by context — normally 2–5, never a long form. First ask duration if missing, then context if missing, then only high-leverage choices (language, audience, tone/visual direction, story focus). Every question must offer a sensible recommended default and an `auto` option.
3. **Auto-fill** the rest with explicit assumptions (recorded in `brief.assumptions`) rather than interrogating the user.
4. Show a compact editable brief (title, logline, language, duration, audience, tone, style, structure, assumptions) and ask for a single confirmation/change.
5. Generate the story, chapters, scenes, timing, visual plan, and animation program.
6. Build a representative preview (first ~20 seconds or first complete scene) first, then render the full film after confirmation/auto-confirm.
7. Support resume, revision of one scene, regeneration of one scene, localization to the other language, and re-render without rebuilding everything.

The wizard must be available through:

- a **CLI** (`npm run studio -- ...`),
- a **CommonJS API** (`require('stickstudio').studio.create(...)`),
- a **browser UI** (`studio.html` or an upgraded `index.html` panel) that talks to the same core logic through the local CommonJS bundle/server.

### 1.2 Context-guide (high-fidelity) mode

A user may supply a Markdown context guide instead of a short prompt:

```bash
npm run studio -- create --context docs/examples/childhood-amnesia.md
```

`docs/context-guide.md` is the format contract. It supports:

- global metadata (title, total duration, format, languages, visual throughline, cast, motifs, tone);
- ordered scenes with time ranges (`mm:ss–mm:ss`), narrative goal, English and Persian blocks, bullet animation directions, and optional pacing/emotion notes;
- partial guides (only one language, no timings, loose outline) that the planner completes.

When a context guide is supplied, the wizard must not re-ask what the guide already states. It validates the parse, asks only for missing high-impact fields (language/duration if absent), shows a compact parsed brief, and proceeds. The guide's scene structure, scene goals, and animation directions are mandatory anchors; the planner maps every animation-direction bullet to concrete beats, presentation elements, or text cues and records coverage. If the requested duration differs from the guide's total, reconcile explicitly by expanding with new causal content or compressing — never by padding holds or repeating frames.

### 1.3 Film requirements

- **Duration:** 10–20 minutes (600–1200 seconds) as the target class; default guided presets 10m, 12m, 15m, 20m; exact requested duration is honored, not rounded. Context guides may be shorter (e.g. the 6:58 reference fixture); use them for parsing/quality tests or reconcile them to a requested 10–20 minute target via structured expansion.
- **Resolution / fps:** 1920×1080, 30 fps default; 60 fps optional per project; H.264 MP4, `yuv420p`, `faststart`, `-an`.
- **Language:** English, Persian (fa-IR), and bilingual text support. Full RTL layout, shaping, line breaking, mixed-direction strings, Persian digits, font fallback.
- **Format:** default 16:9; architecture must not preclude 9:16, but do not ship untested ratios as supported.
- **Content:** topic explainers, stories, parables, presentation-style educational films, conceptual deep-dives, business/science/philosophy/history/life lessons. The project must be able to tell a complete story with characters, conflict, consequence, and visual motif — not just display bullet points.
- **No audio:** text, typography, and motion carry all meaning.

### 1.4 Non-goals for this phase

- No audio/voice/music/SFX generation or mixing.
- No generative imagery or video clips.
- No publishing/uploading, analytics, or cloud accounts.
- No editing of the cloned skill folder.
- No need to support every style in the reference skill; pick a coherent StickStudio design system and make it excellent.

---

## 2. Phase 0 — Complete Analysis of the Reference Skill

**Goal:** understand the skill deeply enough to reuse its best engineering and storytelling patterns, not to copy its audio/image/video pipelines. Produce `docs/analysis/skill-analysis.md` and `docs/analysis/pattern-map.md`.

### 2.1 Mandatory reading coverage

Read at least:

- `SKILL.md`
- `llms.txt` and the top-level `README.md` sections about architecture and styles
- `references/mode-execution-boundaries.md`
- `references/autopilot.md` and `references/autopilot-runtime.md`
- `references/autopilot-production-qa.md`
- `references/cross-platform-code-animation.md`
- `references/mode-execution-boundaries.md`
- `references/storyboard-template.md`
- `references/narrative-blueprints.md`
- `references/style-catalog.md`
- `references/b1-minimal-handdrawn.md`
- `references/b9-live-sketch.md`
- `references/b10-scene-storytelling.md`
- `references/b10-performance-direction.md`
- `references/b1-b2-b3-native-portrait.md`
- `references/a-production-and-review.md`
- The scripts that define the production architecture: `scripts/autopilot.mjs`, `scripts/autopilot-core.mjs`, `scripts/autopilot-render.mjs`, `scripts/b-code-motion-kit.mjs`, `scripts/b1-ui-kit.mjs`, `scripts/b9_sketch_kit.py`, `scripts/b9_check_stroke_schedule.py`, `scripts/align_captions.py`.
- The runnable examples: `examples/b10-window/*` and at least one `b1`/`b5` example.
- The project context-guide contract and reference fixture: `docs/context-guide.md`, `docs/examples/childhood-amnesia.md`, `docs/README.md`.
- Second reference repo (read-only; use `docs/analysis/stickman-studio-analysis.md` as the map): `src/animation/kinematics.py`, `src/animation/stickman.py`, `src/animation/scene_composer.py`, `src/engine/scene_contract.py`, `src/engine/scene_graph.py`, `src/engine/world_state.py`, `src/engine/story_context.py`, `src/engine/script_intelligence.py`, `src/engine/vector_drawing.py`, `src/engine/procedural_object_engine.py`, `src/engine/dynamic_object_engine.py`, `src/engine/cis_storyboard_planner.py`, `src/engine/cis_manifest_builder.py`, `src/engine/cis_manifest_renderer.py`, `src/engine/visual_direction.py`, `src/engine/visual_critic.py`, `src/engine/quality_control.py`, `src/engine/text_sanitizer.py`, `src/engine/timeline_manager.py`, `src/styles/style_packs.py`, `src/video/encoder.py`, and relevant tests under `tests/`.

Inventory every style A1–A10 and B1–B10 in a table: visual idea, motion idea, code-renderability, required text/audio, useful patterns, what to reject for StickStudio (no audio, text-LLM-only). Also inventory the Stickman-Studio moving-kernel mechanisms and map them to StickStudio modules in a combined table.

### 2.2 Core patterns already identified (verify and extend)

| Pattern | Evidence in skill | StickStudio adaptation |
|---|---|---|
| **Deterministic code animation, not slideshow** | `cross-platform-code-animation.md` rule 1; B1/B2/B3/B5/B10 engines | Every scene is an evaluated timeline of rig, prop, camera, and typography tracks. Add an automated "static-frame / motion energy" gate. |
| **Two-layer system: authoring data vs deterministic renderer** | B1–B4 manifest JSON; B10 `stage.cjs` + `motion.cjs` + `timing-plan.json`; B9 editable strokes | LLM produces declarative `SceneSpec`/`ProjectSpec`; human-written compiler + renderer executes it. |
| **Action-first causal grammar** | B10 performance: trigger → preparation → contact/action → visible consequence → reaction/choice → settle | Make this the mandatory beat model for every scene and story chapter. Validate that each scene has at least one visible causal event. |
| **Full-body rig, joint limits, contact checks** | `examples/b10-window/motion.cjs`: IK reach assertions, planted soles, foot roll, pelvis arc, gait phases | Build a reusable 2D stick rig with 2-bone IK, planted feet, reachable targets, hand-contact locks, and validation that throws on bone overreach/detachment. |
| **Semantic beats as the timing source** | B10 action-timed captions; B1 word-onset reveals; `relWordAt` discipline | Since there is no voice, build a **reading-time + action-beat clock**. Text cues attach to semantic beats; every reveal/animation attaches to a beat time, never arbitrary 0.12/0.3/0.45 bursts. |
| **One idea per scene; progressive builds** | B1/B9/B10; "at least 55–65% paper whitespace" in B1/B9 | Presentation scenes have one focal idea, progressive reveal, and readable hold. Use generous negative space and a clear hierarchy. |
| **Continuity ledger across shots** | `a-production-and-review.md` action/camera continuity; B10 state/contact; storyboard continuity row | Maintain `castState`, `propState`, `locationState`, `costume`, `motif`, `cameraDirection`, `actionIn/out` across scenes and validate handoffs. |
| **Native composition per ratio** | portrait contracts; B10 native 16:9/9:16 | Design 16:9 natively; keep layout tokens parameterized for later 9:16 work, never crop a finished film. |
| **Style contract as data** | style profiles, palettes, fonts, line weight, caption rules; approved reference samples | Encode our 2026 design as theme tokens + style packs + typography rules; validate contrast, margins, and consistency across scenes. |
| **Review gates tied to actual encoded output** | `delivery.compare`, contact sheets, actual MP4 review, sample approval | Produce preview (20s), keyframe/contact sheets, automated metrics, full-film sampled review; full render only after preview acceptance (or explicit auto mode). |
| **Reproducibility, caching, resumability** | content-addressed shot cache, checkpoints, approximate 20s preview | Content-hash scenes/assets/theme/renderer version; render per-scene/chunk segments; resume; concat with ffmpeg. |
| **Multilingual typography is a first-class gate** | font coverage checks; B10 "other languages keep equivalent typography"; glyph coverage | Bundle OFL Persian + Latin fonts; golden shaping tests for Persian, mixed bidi, punctuation, digits; RTL layout mirroring; per-locale timing rules. |
| **No unreliable AI visual review** | skill distinguishes technical diagnostics from human/independent review | Separate automatic geometry checks from visual acceptance. If the agent is text-only, generate a browser review packet + deterministic metrics. |

### 2.3 Skill ideas to adapt to a silent film

- Replace voice-aligned word timings with **semantic beat timing + reading-speed model**:
  - English default: ~160–200 words/min reading pace; Persian default: ~140–180 words/min; configurable per project.
  - Each text card gets a computed hold = word count / locale rate + emphasis + result pause; min/max bounds; no cue may flash unreadably.
  - Every beat has a visible action aligned to the cue's semantic onset (e.g., object arrives on the keyword, character reacts on the consequence phrase).
- Use B10's full-body, weight-bearing action as the motion default for stories/teaching scenes; use B1/B9's progressive diagram/typography building for presentation moments.
- Use B9's single-pen drawing idea as an optional visual motif (e.g., ink line drawing itself), not as a required renderer.
- Use the skill's "hook → setup → escalation → turn → payoff → button" story arcs per chapter and across the whole film.
- Reject the skill's heavy audio-led timing, TTS, music sourcing, and generated-image dependency. Reject its style catalog sprawl; choose a focused house style.

### 2.4 Second reference — Stickman-Studio (MIT) mechanisms to combine

Read-only repo: `https://github.com/atharv01h/Stickman-Studio` (commit `93bbf39`, MIT © 2026 Atharv Hatwar). Full analysis: [`docs/analysis/stickman-studio-analysis.md`](analysis/stickman-studio-analysis.md). It is a Python/Pillow Windows desktop app; take its **motion/asset/validation kernel**, not its UI/audio/TTS/image-gen layers.

| Adopt | Reference source | StickStudio module | Why it matters |
|---|---|---|---|
| Stateless stage constraints + analytic 2-bone IK + planted stride + actor separation + contact poses (push/pull/lift/carry/sit/stand/ride/climb/fall/recover) | `src/animation/kinematics.py` | `src/video/rig/ik.js`, `rig/constraints.js`, `rig/contacts.js` | Weight, reachability, planted feet, shared rig/prop anchors; same evaluation for preview and export. |
| Continuous procedural rig: walk/run/sneak cycles, counter-swing, pose sequences with snap/overshoot, breathing/sway, emotion posture offsets, cyclical gestures, expressions | `src/animation/stickman.py` | `rig/gait.js`, `rig/pose.js`, `rig/character.js`, `expressions.js` | Expressive 2026 movement without per-frame hand animation; deterministic and reusable. |
| StylePack as a complete visual identity (palette, line width/head radius/taper/technique/wobble, outfits, rim, grain, scanlines, motion feel/overshoot, pacing, transition/camera defaults, caption styling, variants) | `src/styles/style_packs.py` | `theme.js`, `registry/styles.js`, `themes/*.json` | One data object drives look + feel; makes new styles a pack, not a code change. |
| Scene contract/normalizer + gesture alternatives + protected physical actions + anti-repetition repair | `src/engine/scene_contract.py`, `scene_templates.py` | `scene/dsl.js`, `validate.js`, `scene/compile.js` | Bounded safe inputs, no repeated lead poses, physical actions never silently substituted. |
| Scene graph with stable IDs, time recompute, registries, versioned migration | `src/engine/scene_graph.py` | `project.js`, `scene/graph.js`, `schemas/` | Scalable projects for 10–20 min films and future editing/regeneration. |
| Bounded data-only vector props: normalized, ≤48 nodes, depth ≤3, ≤12 keys, strict colors/kinds, anchors; safe SVG subset; semantic object synthesizer | `src/engine/vector_drawing.py`, `dynamic_object_engine.py`, `procedural_object_engine.py` | `draw/vector.js`, `registry/props.js` | Unlimited fresh props safely from data/LLM without arbitrary code or SVG/script injection. |
| Named layout/choreography archetypes and visual metaphors | `cis_storyboard_planner.py`, `scene_composer.py` | `registry/archetypes.js`, `templates/scene/`, `presentation.js` | Presentation+animation hybrid without writing a custom scene each time. |
| Candidate visual direction: generate blocking/timing variants, render preview samples, fingerprint/frame-hash, score, visual memory, reject near-duplicates | `visual_direction.py`, `visual_memory.py` | `review/direction.js`, `review/frame-metrics.js` | Algorithmic anti-repetition and better composition selection; honest preview-based decisions. |
| Deterministic visual critic: luma/contrast, empty-canvas, safe-area crowding, collisions, bounds, floating props, vector validity; honest metadata-only vs frames mode | `visual_critic.py` | `review/metrics.js`, `review/artifacts.js` | Text-only agent still gets real automated quality signals; never fakes visual approval. |
| Deterministic script/story signals: sentence→beat segmentation, subject/action/prop/contact extraction, stage continuity, world state | `script_intelligence.py`, `story_context.py`, `world_state.py` | `context/signals.js`, `story.js`, `continuity.js` | Fast pre-LLM understanding + deterministic fallback when no API key. |
| Text sanitizer (strip metadata/code/stage directions), timeline pre-render checks | `text_sanitizer.py`, `timeline_manager.py` | `review/sanitize-text.js`, `validate.js` | Clean on-screen text and safe LLM output. |
| Export verification: ffprobe packet counts, duration/start/dimensions/frame count, atomic replace only after validation, useful error diagnostics | `src/video/encoder.py` | `render/verify.js`, `render/ffmpeg.js` | No truncated/old/corrupt MP4 is ever reported as success. |
| Encoder reliability: streaming frames, CPU libx264 fallback, concise diagnostics | `src/video/encoder.py` | `render/node.js`, `render/ffmpeg.js` | Reliable long-form rendering on Linux without hardware assumptions. |

**How the two references combine into one simple system:** the first skill defines *what to make and how to direct/review it* (story, context guide, beats, B1/B9/B10 grammars, reading time, continuity, preview gates, typography); Stickman-Studio defines *how the body moves, props are synthesized, layouts are chosen, and output is verified*. Both feed one `SceneSpec` → one compiler → one renderer. The user never selects engines: a single `create` call auto-selects style pack, archetype, contact/gait solver, candidate direction, and fallback path.

### 2.5 Deliverables for Phase 0

- `docs/analysis/skill-analysis.md`: complete architecture summary, all 20 styles, exact commands/scripts, strengths, limitations, what to reuse/reject.
- `docs/analysis/pattern-map.md`: each pattern → StickStudio module/decision → evidence path.
- `docs/analysis/stickman-studio-analysis.md`: already seeded; verify against the cloned repo, add exact commit/license/source paths, and expand the combined method map.
- `docs/analysis/combined-methods.md`: one table of every adopted method (from both references) → runtime module → test → user-visible effect; includes explicit reject list and attribution requirements.
- `docs/analysis/context-guide-analysis.md`: anatomy of `docs/examples/childhood-amnesia.md`, scene/time breakdown, bilingual structure, animation-direction bullets, silent adaptation rules, and parser test expectations.
- `docs/analysis/environment-audit.md`: Node/npm/Python/ffmpeg versions, available fonts, rendering backend probes, Persian shaping probe, render speed benchmark for 1080p frames, disk/CPU/memory.
- `docs/analysis/stack-decision.md`: measured go/no-go recommendation for the runtime stack (see §3.8) with fallback triggers.
- `docs/IMPLEMENTATION_LOG.md`: append-only one-shot execution log (phase start/end, commands run, decisions, assumptions, failures, next step). Do not start implementation before the analysis files exist.

---

## 3. Target Architecture

### 3.1 Repository layout (extend existing `stickstudio`)

```text
stickstudio/
  index.html                    # existing viewer; add entry to studio UI
  studio.html                   # new wizard + preview + project dashboard
  index.js                      # Node entry, re-exports src + studio
  package.json
  src/
    index.js
    math.js                     # existing matrix/vector helpers
    miobject.js                 # existing loader (keep compatible)
    renderer.js                 # existing static viewer renderer (keep)
    style.js                    # existing style helpers (keep/extend)
    studio.js                   # existing mount (keep/extend)
    video/
      index.js                  # main API
      schema.js                 # runtime assertion/validation
      project.js                # project load/save/compile
      brief.js                  # wizard/brief state machine
      planner.js                # offline/deterministic planner + LLM orchestration
      story.js                  # story bible, act/chapter/scene generation
      timing.js                 # reading-time/beat clock
      continuity.js             # state ledger + handoff checks
      validate.js               # all validators + aggregate report
      i18n.js                   # locale packs, bidi, digits, direction
      text.js                   # shaping/layout/font coverage
      theme.js                  # style packs + theme tokens
      context/
        parse.js                # Markdown context guide -> ContextGuide
        normalize.js            # ContextGuide -> Brief/ChapterSpec/Scene seeds
        coverage.js             # every animation-direction bullet mapped to beats
        signals.js              # deterministic script signals: action/prop/contact/stage
      registry/
        actions.js              # action vocabulary + parameter validators
        props.js                # prop kinds + draw/interaction handlers
        archetypes.js           # choreography + presentation layout templates
        styles.js               # style/theme packs registry
        templates.js            # reusable chapter/scene/presentation templates
        providers.js            # LLM + renderer backend registries
      rig/
        skeleton.js             # stick figure model + proportions
        ik.js                   # 2-bone IK, reach/anatomy checks
        constraints.js          # stage bounds, actor separation, contact anchors
        contacts.js             # push/pull/lift/carry/sit/stand/ride/climb/fall/recover
        gait.js                 # walk/run/sneak cycles with planted feet + counter-swing
        pose.js                 # pose library + pose mixing + snap/overshoot
        character.js            # draw character from solved skeleton
        expressions.js
      draw/
        canvas.js               # Canvas2D adapter (browser/Node interchangeable)
        primitives.js           # capsules, ink strokes, cards, arrows, panels
        vector.js               # bounded data-only vector props + safe SVG subset
        gradients.js
        effects.js              # grain, glow, shadow, particles, smears
        camera.js               # 2D camera, parallax, depth layers
        captions.js             # typography/caption layout + reveal animation
        presentation.js         # cards, diagrams, counters, charts, chapter cards
      scene/
        dsl.js                  # declarative action/prop/camera/text DSL
        graph.js                # stable IDs, time recompute, registry sync
        compile.js              # SceneSpec -> deterministic timeline program
        transition.js          # cuts, match cuts, wipes, object-carried transitions
      render/
        frame.js                # renderFrame(ctx, compiledScene, t)
        browser.js              # requestAnimationFrame preview
        node.js                 # Node Canvas frame loop / segment renderer
        ffmpeg.js               # spawn ffmpeg, concat, probe, verify
        verify.js               # ffprobe packet-count checks + atomic replace
        cache.js                # content hashes, checkpoints, resume
      wizard/
        questions.js            # minimal question bank + auto-fill rules
        prompts.js              # LLM prompt builders + repair prompts
        flow.js                 # create/answer/confirm/generate state machine
        llm.js                  # provider adapter (OpenAI-compatible, mock)
      review/
        metrics.js              # geometry/text/motion/contrast validators
        frame-metrics.js        # luma/contrast/empty/safe-area/collision CV metrics
        direction.js            # candidate variants, fingerprint, frame hash, memory
        sanitize-text.js        # strip metadata/code/stage-direction leaks
        artifacts.js            # contact sheets, keyframes, review HTML
  templates/
    project/                    # scaffold copied by create (brief, README, config)
    scene/                      # fallback scene templates (explain, story, diagram)
  fixtures/
    context-guide/              # golden parsed outputs for regression tests
    reference/                  # small independent fixtures for motion/vector/direction tests
  schemas/
    context.schema.json
    brief.schema.json
    project.schema.json
    story.schema.json
    scene.schema.json
    graph.schema.json
    vector.schema.json
    timeline.schema.json
    theme.schema.json
  themes/
    ink-paper.json
    midnight-glass.json
    signal-pop.json
  prompts/
    system-planner.md
    question-master.md
    context-mapper.md
    story-architect.md
    chapter-breakdown.md
    scene-expander.md
    repair.md
  assets/
    fonts/                      # OFL fonts: Vazirmatn, Manrope or Space Grotesk, Noto fallback
    icons/                      # original procedural/bundled icon set if needed
  projects/
    example-.../                # generated projects, each self-contained
  scripts/
    build.js
    serve.js
    studio.js                   # CLI entry
    doctor.js                   # environment + fonts + renderer probes
    smoke-test.js
    benchmark-render.js
  docs/
    README.md                   # doc index
    PLAN.md                     # this plan
    context-guide.md            # input format contract
    examples/                   # reference context guides
    analysis/                   # phase 0 outputs
    architecture.md             # module map + extension points
    api.md                      # CLI + CommonJS API
    design.md                   # rig, motion, themes, typography
    quality.md                  # gates, artifacts, review
    quickstart.md               # install -> preview -> full render
    concepts.md                 # brief/chapter/scene/beat/action/locale
  dist/                         # generated browser bundle
```

### 3.2 Runtime layers

```text
User prompt ────────────┐
Context guide file ─────┤
                        ▼
             Intake + Context Parser (guide -> anchors, locales, timing, direction coverage)
                        │
                        ▼
             Wizard (only missing high-impact Q&A + auto-fill assumptions)
                        │
                        ▼
             Brief (confirmed, editable, assumptions explicit)
                        │
                        ▼
             LLM Planner / Mock Planner (outline -> chapters -> scene cards)
                        │
                        ▼
             Scene Expander (SceneSpec JSON per scene, batched; context anchors preserved)
                        │
                        ▼
             Validators + Repair loop (schema, IK/contact, text, timing, continuity, coverage)
                        │
                        ▼
             Compiler (SceneSpec -> deterministic timeline)
                        │
                        ▼
             Preview render (first ~20s / first scene, 1080p) + review packet
                        │
                        ▼
             Full render (scene/chunk cache, worker parallel, ffmpeg concat, -an)
                        │
                        ▼
             Final MP4 (1920×1080, 30fps, silent) + project archive + review artifacts
```

### 3.2.1 Context-guide ingestion contract

- Input: any Markdown matching `docs/context-guide.md`; parser must tolerate partial guides and extra prose.
- Parse global fields, scene headings (`## <n>. <NAME> — mm:ss–mm:ss`), `Narrative goal`, fenced `English`/`Persian` blocks, bullet `Animation direction`, and `Pacing/emotion notes`.
- Output `ContextGuide` normalized object: `title`, `durationSec`, `locales`, `global`, `scenes[{id, number, name, startSec, endSec, goal, textByLocale, directions[], pacingNotes[]}]`.
- Validation: times parse correctly, are ordered, cover 0..duration with ≤1s gaps/overlap; at least one locale; directions non-empty; no audio fields become render actions.
- Direction coverage: every animation-direction bullet must be mapped by the scene expander to a concrete beat/action/prop/text/presentation/camera element; `context/coverage.js` reports `covered` vs `unmapped` bullets. Unmapped bullets are blocking in strict mode.
- The guide's scene count and time ranges are preserved by default. If the user requests a different duration, apply explicit duration reconciliation (§5 Phase 5) and record the mapping in `story.json.reconciliation`.
- Golden fixture: `docs/examples/childhood-amnesia.md` must parse to 8 scenes, total 418 seconds (00:00–06:58), both `en` and `fa` locales, with direction bullets for all 8 scenes.

### 3.3 Core data contracts

Use JSON Schema files under `schemas/` and runtime validators in `src/video/schema.js`. LLM outputs must pass schema + semantic validation before compile.

**Brief (`projects/<id>/brief.json`)**
- `id`, `createdAt`, `rawPrompt`, `locale`, `secondaryLocale`, `title`, `logline`
- `durationSec`, `ratio`, `resolution`, `fps`
- `audience`, `purpose`, `tone`, `stylePack`, `theme`
- `chaptersHint`, `mustInclude[]`, `mustAvoid[]`, `keyTakeaways[]`
- `wizard.answers`, `wizard.openQuestions`, `assumptions[]` (with confidence/why)
- `approved` (boolean), `approvedAt`, `revision`

**Story (`story.json`)**
- `title`, `thesis`, `hook`, `throughline`, `motifs[]`, `characters[]`
- `acts[]`: `id`, `title`, `goal`, `durationSec`, `chapters[]`
- each chapter: `id`, `title`, `hook`, `summary`, `beats[]`, `payoff`, `transitionOut`, `sceneIds[]`
- `castStatePlan`, `props`, `locations`, `continuityNotes`

**Scene (`scenes/<sceneId>.json`)**
- `id`, `chapterId`, `title`, `duration`, `summary`, `setting`, `mood`
- `camera`: initial frame, keyframes/actions (`push`, `pull`, `pan`, `follow`, `settle`)
- `actors[]`: id, castId, start/end state, pose, expression, z-layer
- `props[]`: id, kind, start/end, interactions
- `beats[]`: `{id, at, dur, kind, description, actor?, target?, params?}` using strict action vocabulary (see §3.5)
- `text[]`: `{id, lang, text, role: title|keyword|explanation|quote|chapter|takeaway, start, end, emphasis[], anchor, layout}`; no cue may overflow or overlap validated regions
- `presentation[]`: cards, diagrams, counters, progress rails, timelines, charts
- `transitionIn/Out`: cut, matchCut, wipe, carry, pushMatch
- `continuity`: `{in: {...}, out: {...}}`
- `seed` (deterministic variation)

**Project (`project.json`)**
- Metadata + brief snapshot + theme/style + cast/locations/props + chapter/scene references + render settings + pipeline state + approval checkpoints + content hashes.

**Theme (`themes/*.json`)**
- palette roles (background, surface, ink, body, accent1..3, success, danger, muted)
- typography scale, line heights, font stacks per script
- line weight, corner radius, shadow/glow, grain, motion tokens (durations/eases)
- layout grids/safe areas for 16:9, caption boxes, chapter-card layout

### 3.4 LLM protocol (text LLM only)

- Provider adapter in `src/video/wizard/llm.js` with:
  - `complete({system, messages, schema, temperature})`
  - provider from env (OpenAI-compatible base URL/key/model) + `mock` provider for tests
  - never log secrets; never execute code from output.
- **Staged generation** to handle 10–20 minutes within context budgets:
  1. `planBrief`: parse prompt → structured brief + missing questions + assumptions.
  2. `outline`: thesis, hook, acts, chapters, durations, scene counts, continuity plan.
  3. `chapterBreakdown`: for one chapter at a time → beat sheet + scene cards + text cues.
  4. `expandScene`: for batches of 3–6 scenes → full `SceneSpec` JSON.
  5. `repair`: given validator errors + failing checks, return corrected JSON only (max 2–3 retries per scene, then deterministic fallback scene template + logged limitation).
- Every prompt returns strict JSON (or JSON inside a single fenced block) and is immediately schema-validated. Do not ask the LLM for prose mixed with data in production.
- **Question master** prompt: given raw prompt + known answers, output only the next 1–3 questions with options/defaults/reason, or `questions: []` if enough. Hard cap: first turn asks at most 4 questions total; later turns at most 2.
- **Auto-fill:** low-risk choices (e.g., accent palette, chapter count within duration) are made automatically and written into `assumptions`; only high-impact unknowns (duration, language, audience/story premise, style) can be asked.
- **Determinism:** store prompts/versions/model IDs/temperature/response hashes in project checkpoint. Prefer low temperature (0–0.3) for structure; allow variation only with explicit seed.
- **Fallback planner:** deterministic offline planner (`--mock` or no provider configured) must still create a complete scaffold and render a demo film; the real LLM only improves story/content.

### 3.5 Scene DSL / compiler / action vocabulary

Make the scene DSL expressive, strict, and renderer-agnostic. Required action vocabulary (extend as needed):

- Locomotion: `enter`, `exit`, `walkTo`, `runTo`, `turn`, `stepBack`, `jump`, `fall`, `land`, `sit`, `stand`, `crouch`, `lean`
- Acting: `lookAt`, `nod`, `shakeHead`, `point`, `gesture`, `reach`, `grab`, `release`, `pull`, `push`, `place`, `throw`, `open`, `close`, `write`, `draw`, `hug`, `shrug`, `react` (with expression keys)
- Props: `show`, `hide`, `moveTo`, `follow`, `attachTo`, `detach`, `transform`, `pulse`, `typeOn`, `countTo`, `fill`, `highlight`
- Stage: `cameraTo`, `focusOn`, `letterbox`, `transition`, `chapterCard`, `progress`
- Text: `showText`, `emphasize`, `swapText`, `hideText`, `quote`, `takeaway`
- Effects: `drawStroke` (optional ink motif), `particles`, `speedLines`, `glow`, `shadow`, `impact`
- Audio actions are rejected/ignored by schema.

Compile rules:
- Compile each SceneSpec into sampled/computable tracks; resolve cast/props to rig instances; validate targets exist. Stable IDs + time recompute + registry sync follow `scene/graph.js`; no silent ID collisions.
- Fixed bone lengths; analytic 2-bone IK returns joint positions and clamps to a reachable annulus; validation fails on unreachable target or detached hand.
- **Stateless stage kernel:** evaluate every frame from scene data + time (same result for seek, preview, export). Actor separation prevents non-contact overlap; travel actions plant feet at ground speed; contact actions (push/pull/lift/carry/sit/stand/ride/climb/fall/recover/grab/place) couple hands/feet/props to shared anchors.
- Foot planting/ground contact checks for walk/run/sneak/sit/stand; pelvis weight transfer; contact locks hold; prop attachment anchors must exist and stay in bounds; no entity outside the safe stage unless explicitly declared.
- **Anti-repetition + protected actions:** deterministic gesture alternatives may replace a repeated non-physical lead pose; physical actions (contact/grab/place/fall/etc.) are protected and never silently substituted. Flags `protected`, `intentional_repeat`, `continuous_action` are explicit.
- **Bounded vector props:** props may be registry items or data-only vector drawings (normalized coords, ≤48 nodes, depth ≤3, ≤12 keys/node, ≤8 anchors, `line|rect|ellipse|path|bezier|group`, `#RRGGBB` only). The LLM/semantic synthesizer may only return this data; raw SVG/JS/code is rejected. Optional safe SVG subset conversion forbids scripts/external URLs.
- Deterministic random from `seed` (no `Math.random`).
- Scene duration = max of last beat/cue end + settle; validate against `duration`.
- **Text safety:** sanitize all on-screen text, captions, and bubble text; strip leaked labels/metadata/code/stage directions; reject code-like content.

### 3.6 Presentation + animation hybrid

Each chapter should alternate/combine:

- **Story/action scenes:** character-driven full-body performance, causal event, consequence, reaction; minimal text support; no static hold > 2.5s.
- **Presentation scenes:** one focal takeaway, progressive diagram/cards/counters with animated ink/line/camera; character acts as guide/reacts; text hierarchy (title/keyword/body) and generous whitespace; readable holds allowed up to reading time but with motion/principal picture progression.
- **Recap/bridge scenes:** chapter marker, motif callback, progress rail; short and purposeful.

Presentation elements: chapter cards, callout cards (max 1 primary + 1 supporting), arrows/connectors that draw with progress, proportion bars, timelines, counters with semantic context, quote cards, takeaway strips, background grids/gradients, progress indicator. Avoid dashboard clutter and generic bullet slides.

Archetype registry (`registry/archetypes.js`) — curated set adapted from both references, parameterized by the SceneSpec; LLM chooses by id, renderer decides layout variants:
- Story: `character-stage` (default), `interaction-contact` (two-actor handoff/push/pull), `split-screen` (two timelines/choices), `scale-contrast` (small vs large idea), `crowd-reaction`.
- Presentation: `big-typo-banner`, `editorial-spread`, `kinetic-concept-card`, `diagram-build`, `timeline-build`, `counter-chart`, `quote-card`, `chapter-card`.
- Metaphor: `stairs-progress`, `domino-chain`, `spotlight-reveal`, `mirror-compare`, `bridge-cross`, `orbit-network`, `iceberg-layers` — each is a deterministic scene template with validated props/anchors, not free-form code.
- Candidate direction (`review/direction.js`): for non-locked scenes generate 2–4 blocking/timing variants within the beat's meaning; score semantic relevance/layout diversity; preview-render 3 samples; fingerprint + frame-hash compare against recent visual memory; pick best non-duplicate. Deterministic seed; record chosen variant and reason in project review.

### 3.7 2026 Stickman Design System

Create `docs/architecture/design-system.md` and implement in `theme.js` + `draw/character.js`:

- **Character:** rounded capsule limbs with tapered joints, consistent 4.5–5 head-tall proportions (unless a style deliberately uses big head), clean clean ink line + soft fill, minimal expressive face (two solid oval/rounded eyes + brows, optional mouth), optional signature traits (hair tuft, scarf, hoodie, bag) for cast identity. No cluttered facial detail. Strong silhouettes.
- **Movement:** 12 principles applied lightly: anticipation, follow-through, overlap (scarf/hair/limb overshoot), squash/stretch on impacts, arcs, timing/easing contrast, secondary motion, held beats with breathing only as support, deliberate pose-to-pose acting, expressive hands (simplified) and feet.
- **Rendering:** layered depth (background, mid, guide character, foreground props, text/UI), soft contact shadows, rim light, subtle gradient fills, paper grain/noise overlay (static or deterministic), optional halftone/duotone accents. Avoid flat MS-Paint stick figures.
- **Typography:** editorial 2026: strong display face for titles, clean grotesk for UI/keywords, Vazirmatn for Persian; optical sizes; capsules/labels used sparingly; captions bold with stroke/shadow only if needed for contrast; no walls of text.
- **Themes (3 built-in, JSON tokens):** each theme is a full StylePack (not just colors): background/surface/ink/body/accent roles; character palette, head fill, line width, head radius, limb taper, line technique (`crisp|hand_drawn|bold_ink|glow`), wobble, outfit/accessory defaults, rim color, vignette, grain, scanlines, motion feel, ease overshoot, tremble, pacing multiplier, preferred transition/camera, caption typography/pill styling, and named variants.
  - `ink-paper`: warm bone paper, graphite ink, vermilion accent, sage highlight; editorial presentation + hand-inked charm.
  - `midnight-glass`: deep blue-black, luminous ivory body, cyan + amber accents, soft glows/glass cards; cinematic night explainers.
  - `signal-pop`: off-white/cobalt/tangerine/mint; energetic, modern poster-like data storytelling.
- **Format:** native 16:9 layouts: safe margins 64–96 px; caption/title safe regions; 12-column grid; focal subject placement; chapter progress chrome minimal. Define tokens so 9:16 can be added later.

### 3.8 Rendering stack decision

Phase 0 must probe and record evidence. Preferred architecture:

- **Shared deterministic draw function:** `renderFrame(ctx, compiledScene, timeSec, theme)` uses only Canvas2D-like drawing primitives. Browser preview and Node offline renderer call the same function through a thin adapter.
- **Node offline renderer (primary):** `@napi-rs/canvas` (Skia Canvas2D) for offscreen 1920×1080 frames + `ffmpeg` for H.264 encoding. CommonJS, Node 18+ compatible. Use worker threads/child processes for chunk rendering.
- **Browser preview:** native Canvas2D with same scene code, requestAnimationFrame playback, scrubber. Use for fast visual checking and the studio UI.
- **Persian shaping probe:** test actual shaping of `سلام دنیا! این یک آزمایش ۱۲۳۴ است.` and mixed Latin/Persian strings in both backends. If Node canvas shaping/layout is incorrect, implement one of these documented fallbacks:
  1. render text layers via Python Pillow+Raqm (verified available: Pillow with Raqm and `arabic_reshaper`/`bidi` on this machine) into transparent PNG/atlas consumed by Node renderer; or
  2. switch offline text rendering to a small Python helper; keep all animation/layout logic in CommonJS.
  Never ship Persian as disconnected/reversed glyphs or tofu boxes.
- **FFmpeg settings:** libx264, `-pix_fmt yuv420p`, `-r 30`, `-crf 18–20`, `-preset medium`, `-movflags +faststart`, `-an`. Render chunks (e.g., 20–60s segments) in parallel, concat with ffmpeg concat demuxer. Final validation uses `ffprobe -count_packets` (stream type, width/height, packet count = expected frames, duration, start_time) and only replaces the destination atomically after all checks pass; failed renders never overwrite a previous good file. Diagnostics redact tokens/URLs.
- **Performance target:** measured; aim ≥ 10–20 fps effective at 1080p per worker (or enough workers to render 15 min in reasonable time). Optimize by caching static backgrounds/glyph layouts, avoiding per-frame allocations, reusing buffers, pre-rendering cross-scene assets, and parallelizing segments. Optional 2× supersampling for high-motion scenes only if benchmark allows.

### 3.9 Reusable ecosystem and extension points

The engine must be a small platform, not a script for one video. Keep core rules stable and move variety into data packs:

- **Registries** (`src/video/registry/`): `actions`, `props`, `styles/themes`, `templates`, `providers` (LLM + renderer). Every registry has `register(id, def)`, `get(id)`, `list()`, validation of definition shape, and deterministic ordering.
- **Stable contracts:** versioned JSON Schemas (`schemaVersion: 1`); additive changes only until a migration is written; runtime validators return structured errors with paths/ids.
- **Packs as data:** new theme = JSON token file; new presentation card = template entry + component; new story archetype = prompt/template pack; new locale = locale pack (direction, digits, reading rate, fonts); new LLM = provider adapter. Adding content must not require editing renderer internals.
- **Scene templates:** reusable `explain`, `story-action`, `diagram-build`, `quote`, `chapter-card`, `recap` templates in `templates/scene/`; the LLM fills parameters, the compiler still validates every action.
- **Backward compatibility:** keep the existing `.miobject` viewer and `src/` modules working as a legacy viewer route; new engine lives under `src/video/` and is exported from the same package entry.
- **Self-contained projects:** each generated project folder contains `brief.json`, `story.json`, `scenes/`, `storyboard.html`, `review/`, `output/`, `checkpoint.json`, and enough data to resume/re-render without the original chat.
- **No silent global coupling:** renderer reads a compiled timeline + theme + locale; it never reads LLM text or network state. The wizard/planner writes data; compile/render are pure functions of inputs + deterministic seed.
- **Extensibility tests:** tests prove registering a new theme, prop, action, and mock LLM requires no engine edits.

### 3.10 Documentation system (short, useful, consistent)

Docs must be the opposite of a wall of text: one purpose per file, one source of truth, working commands, links instead of repetition. `PLAN.md` is the sole execution prompt; other docs are for users/developers after implementation.

| Doc | Purpose | Target length |
|---|---|---|
| `docs/README.md` | index + 1-line purpose per doc | ≤ 40 lines |
| `docs/quickstart.md` | install → doctor → 20s preview → full render | ≤ 120 lines |
| `docs/concepts.md` | brief, chapter, scene, beat, action, locale, theme | ≤ 120 lines |
| `docs/context-guide.md` | input format contract + example link | ≤ 150 lines |
| `docs/api.md` | CLI + CommonJS API + schema pointers | ≤ 150 lines |
| `docs/design.md` | rig, motion rules, typography, 3 themes | ≤ 150 lines |
| `docs/architecture.md` | module map, data flow, extension points | ≤ 150 lines |
| `docs/quality.md` | automated gates, artifacts, honest limits | ≤ 120 lines |

Rules: every command shown must be executed by `npm test` or `npm run verify:done`; examples must point to real files; no duplicated schema definitions (link to `schemas/`); update `docs/README.md` whenever a doc is added; add `scripts/check-docs.js` (link/path/command smoke check) and run it in `verify:done`.

### 3.11 Unified method selection — many methods, one simple usage

Every technique from both references is exposed through one automatic pipeline, never as extra user configuration:

| User-facing step | Automatic internal method combination |
|---|---|
| `create "prompt"` or `create --context guide.md` | Context parser + deterministic signal extraction → minimal wizard → brief with assumptions. |
| Brief confirmed | Story planner chooses long-form arc + chapter durations; reading-time scheduler sets text holds. |
| Scene planning | LLM/offline planner emits SceneSpec; registry picks an archetype/layout; style pack supplies look + motion feel; deterministic fallback if LLM weak. |
| Scene compile | Analytic IK + planted gait + contact solver + actor separation + bounded vector props + action alternatives; validators run before any frame. |
| Direction | For non-locked scenes, candidate blocking/timing variants are scored, preview-rendered, fingerprinted against visual memory, and best non-duplicate selected. |
| Preview | 20s/1080p render + keyframe/contact sheets + deterministic frame metrics + honest metadata-vs-frames critic report. |
| Full render | Chunked worker rendering, content-addressed cache, ffmpeg concat, packet-count verification, atomic output replace. |
| Review | Compare against story/context coverage, continuity ledger, metrics, and human-viewable review packet. |

Rules: user-facing flags stay tiny (`--lang`, `--duration`, `--style`, `--context`, `--auto`, `--mock`, `--workers`, `--scene`, `--from/--to`); advanced options can exist as env/config but must not be required. A selected method must be deterministic from project data + seed. No runner should require the user to know whether an "archetype", "candidate direction", or "contact solver" was used.

---

## 4. Implementation Phases & One-Shot Runbook

Each phase ends with runnable verification; do not skip acceptance checks.

### One-shot execution rules

1. **Run continuously:** Phase 0 → 8 in one session; do not ask the user for permission, naming, or design choices. Log every assumption/decision in `docs/IMPLEMENTATION_LOG.md`.
2. **Default choices when unspecified:** themes `midnight-glass` (default demo), `ink-paper`, `signal-pop`; 1920×1080; 30 fps; 16:9; English + Persian; Node 18-compatible CommonJS; text LLM adapter + mock provider.
3. **Bootstrap policy:** use existing tools first (`ffmpeg`, `node`, `python3`, Pillow+Raqm). Install `@napi-rs/canvas` only if the Phase 0 probe passes on Node 18; otherwise use the documented Pillow+Raqm fallback for rendering or text layers. Do not block on network; mock LLM and deterministic fixtures are always available.
4. **Vertical slice order:** after each phase run its acceptance command and append results to the log. Never leave the repo in a non-running state for more than one work chunk.
5. **Failure policy:** for each failing gate, repair locally (max 2–3 attempts); if still failing, use the deterministic fallback/template, record the limitation, and continue. Stop only if a mandatory dependency is truly unavailable and no documented fallback exists.
6. **No fake completion:** at the end run `npm run verify:done` (create it) and include its full report. If any primary deliverable is unverified, mark it explicitly instead of claiming done.
7. **No git commits/pushes** unless the user explicitly asks; leave working tree changes for review.

### Phase 0 — Skill analysis + environment audit (required first)

**Tasks**
1. Read mandatory references/scripts/examples listed in §2.1, plus `docs/context-guide.md` and `docs/examples/childhood-amnesia.md`.
2. Write `docs/analysis/skill-analysis.md`, `docs/analysis/pattern-map.md`, `docs/analysis/combined-methods.md`; verify/expand `docs/analysis/stickman-studio-analysis.md` against `/tmp/stickman-studio-ref`; write `docs/analysis/context-guide-analysis.md`, `docs/analysis/environment-audit.md`, `docs/analysis/stack-decision.md`; start `docs/IMPLEMENTATION_LOG.md`.
3. Run `doctor` probes: Node/npm/ffmpeg/ffprobe, Python/Pillow/Raqm, available fonts (Vazirmatn/Noto Arabic/Latin fonts), `@napi-rs/canvas` install/test, Persian shaping test, 1080p frame benchmark (e.g., 120 frames simple + complex scene), ffmpeg encode test.
4. Verify existing `npm test` passes and existing viewer still renders `assets/Stickman.miobject`.
5. Record the context-guide fixture facts: 8 scenes, 00:00–06:58 = 418 s, bilingual EN/FA, animation-direction bullets and pacing hints; confirm the planned parser test checks these exactly.
6. Record the second-reference commit/license and the adopted-mechanism list; add `THIRD_PARTY_NOTICES.md` stub if any code/algorithm is ported.

**Acceptance**
- All analysis files exist with concrete file/line evidence, including the confirmed commit/license for Stickman-Studio and the combined method map.
- Stack decision names exact runtime, dependencies, install commands, and Persian strategy.
- Benchmarks recorded.
- Context-guide fixture breakdown is recorded and consistent with the source file.
- No implementation code started before these artifacts.

### Phase 1 — Foundation: schemas, themes, text, renderer adapter

**Tasks**
1. Add `src/video/` skeleton, `schemas/*.json`, `themes/*.json` (3 themes), `prompts/*.md`.
2. Implement `src/video/schema.js` validator (no external dependency required; or use ajv if available) and clear error paths.
3. Implement `src/video/i18n.js` + `src/video/text.js`: locale direction, digit conversion, mixed bidi runs, text measurement, line wrapping by meaning/width, font fallback, glyco coverage report. Bundle OFL fonts (Vazirmatn + Latin display/body font + fallback).
4. Implement `src/video/draw/canvas.js` adapter compatible with browser Canvas2D and Node `@napi-rs/canvas`; primitives: rounded rect, capsule, path stroke, gradient, shadow, grain tile, clipping, layer/group transforms.
5. Implement `src/video/draw/captions.js` + `presentation.js` basic components: title/keyword/body cards, quote, chapter card, progress rail, callout, arrow/connector, counter, bar/proportion, card stack. Include word-wrap and safe-area checks.
6. Implement `src/video/draw/vector.js` + `schemas/vector.schema.json`: bounded normalized vector drawings (≤48 nodes, depth ≤3, ≤12 keys/node, ≤8 anchors, strict kinds/colors), safe style validation, optional safe SVG-subset parser (reject scripts/external URLs), and a small semantic emblem composer (`network`, `fraction`, `atom`, `sprout`-like) so arbitrary concepts get data-only props.
7. Implement `src/video/review/sanitize-text.js`: strip leaked labels/metadata/code/stage directions; reject code-like on-screen content.
8. Implement `src/video/render/verify.js` + `ffmpeg.js` packet-count validation (`ffprobe -count_packets`) and atomic output replace; build `scripts/doctor.js` and `scripts/benchmark-render.js`.
9. Add `studio.html` shell showing existing viewer + wizard panel (can be wired in Phase 7).

**Acceptance**
- Golden tests for Persian/Latin text layout (correct shaping direction, no overflow, mixed strings, digits) pass in both preview and Node rendering.
- Render 120-frame 1080p test with gradients, text, vector props, character primitives; ffmpeg produces valid silent MP4; ffprobe packet check confirms 1920×1080, 30fps, exact frame count, no audio.
- Vector vector-limit tests reject oversized/invalid/script-like data; text sanitizer golden tests pass.
- `npm test` still passes.

### Phase 2 — Rig and motion engine (core quality)

**Tasks**
1. `rig/skeleton.js`: stick figure with head, neck, spine/pelvis, shoulders, hips, upper/lower arms, hands, upper/lower legs, feet; configurable proportions, line weight, color, accessories; draw via smooth capsules and joints.
2. `rig/ik.js`: analytic 2-bone IK with reachable-annulus clamp, singular-fold avoidance, elbow/knee pole, foot roll pivot, hand grip points; validation errors for unreachable/detached contacts.
3. `rig/constraints.js`: stateless stage constraints — actor separation/anti-overlap pooling, stage bounds, shared rig/prop anchors, protected/intentional-repeat/continuous flags.
4. `rig/contacts.js`: contact poses coupling hands/feet/props: push, pull, lift, carry, sit/stand, ride/drive, climb, fall, recover, grab/place; shared crate/seat anchors; used by compiler and validated.
5. `rig/gait.js`: walk/run/sneak cycles with ground-speed planted stride, foot roll, hip bob, knee lift, counter-swing arms, start/stop blending; fixes from B10 window example and the MIT reference; validation checks ground contact and root continuity.
6. `rig/pose.js`: pose library (stand, idle, point, think, reach, carry, sit, surprise, slump, celebrate, wave, laugh, cry, fight, type/scroll, shrug, confused, facepalm, etc.), pose sequences with snap+overshoot, pose blending, cyclical gestures, emotion posture offsets (lean/slump/tremble), expression system (eyes/brows/mouth), look-at.
7. `rig/character.js`: evaluation at time t from tracks; breathing/sway idle; secondary motion: scarf/hair/tie overlap, squash/stretch, motion arcs/smears; contact shadow; rim light; style-pack-driven line technique/wobble/outfit.
8. `draw/camera.js`: 2D camera transform (pan/zoom/rotation minimal), parallax layers, follow target, push/pull, focus; deterministic.
9. `registry/props.js` + `registry/archetypes.js`: curated prop registry (desk, phone, door, window, lamp, paper, chart, plant, car, house, tree, brain, book, clock, heart, star, target, etc.) and layout/choreography archetype registry with validated anchors; prop attachment/contact locks.
10. Motion tests: keyframe-based unit tests verifying bone lengths, IK reach/contact, planted stride, actor separation, no NaN, continuity; motion strips for review; anti-repetition repair tests.

**Acceptance**
- A 10–15s test clip with two characters: one walks in, stops, points at prop, another reacts; plus a contact test (push/pull or handoff); no foot sliding, no detached hand, readable weight, actors never overlap unintentionally; silent 1080p MP4; metrics pass.
- Character appears unmistakably 2026 studio quality (capsule limbs, clean shading, expressive face, depth/shadow), not a crude stick figure.
- Style-pack test: changing theme tokens changes look + motion feel without touching engine code.

### Phase 3 — Scene DSL, scene graph, archetypes, direction, continuity, validators

**Tasks**
1. Define strict scene DSL + action semantics in `src/video/scene/dsl.js`; all actions validate types/ranges/targets and reject audio/image/video generation fields. Add action registry entries and gesture alternatives/protected physical actions.
2. Implement `scene/graph.js` + `schemas/graph.schema.json`: stable unique IDs, tracks adapted to silent output (Scenes, Characters, Objects, Backgrounds, Animations, Camera, Lighting, VFX, Transitions, Text, Presentation), timestamp parsing, `recomputeTimes`, `syncRegistries`, roundtrip/migration helpers.
3. Implement `compile.js`: resolve actors/props/settings; compile beats/camera/text/presentation into timeline; deterministic RNG; generate per-scene seeded variation; compute scene bounds/duration; invoke contact/constraint solver.
4. Implement `registry/archetypes.js` + `templates/scene/`: curated presentation/choreography templates with validated props/anchors; register `character-stage`, `interaction-contact`, `split-screen`, `scale-contrast`, `big-typo-banner`, `editorial-spread`, `kinetic-concept-card`, `diagram-build`, `timeline-build`, `counter-chart`, `quote-card`, `chapter-card`, `recap`; select by scene intent and style.
5. Implement `review/direction.js` + `visual-memory`: for non-locked scenes generate 2–4 candidate blockings/timings; score relevance/diversity; preview-render 3 samples at t=0.2/0.5/0.8; compute quantized fingerprint + frame hash; pick best non-duplicate using deterministic seed; record choice/reason; persist memory.
6. Implement `review/frame-metrics.js` + `review/metrics.js`: luma/contrast, empty-canvas, center activity, bottom safe-area crowding, entity bounds, collisions, floating props, vector validity, plus our text/typography/contrast/reading-time/motion gates; emit honest `evaluation_mode: metadata_only | metadata_and_frames`.
7. Implement `continuity.js`: validate and propagate `out` state to next scene `in`; cast identity/pose/position/accessory consistency; prop ownership; location/world state; motif/callback; camera direction.
8. Implement `validate.js` aggregate checks:
   - Schema/semantic errors;
   - IK reach/contact/gait/stage-bounds/actor-separation checks;
   - Text fit/glyph coverage/safe areas/overlap/sanitizer leaks;
   - Reading-time min holds per locale;
   - Motion gate: no principal-picture inactivity > 2.5s (or project option), detect static frames by expected animated tracks + geometric motion energy;
   - Anti-repetition: lead gesture repeats >2 without protected flag; near-duplicate visual fingerprint/frame hash;
   - Story gates: every beat has causal purpose, scene has active action, chapter has hook/payoff, text word count vs duration, no empty scenes, full timeline coverage;
   - Design gates: contrast ratio, palette role usage, safe margins, font sizes, caption line count;
   - Vector safety: bounded nodes/depth/keys/colors; no scripts/external refs.
9. Add scene template fallbacks for LLM failure; deterministic demo project generator (`example-stickman-demo`).
10. Tests: golden compile snapshots, negative tests for each validator, continuity roundtrip, graph migration roundtrip, vector-safety limits, direction anti-duplicate test, frame-metrics flat/empty/safe-area fixtures.

**Acceptance**
- Demo project (2–3 scenes) compiles, validates, and renders a 30–60s silent explainer/test film with character motion, presentation cards, Persian + English text variants.
- Validation report includes warnings/errors with scene/beat ids; visual critic report states metadata_only vs metadata_and_frames; `--strict` fails on any error.
- Candidate direction picks different compositions for repeated beats; scene graph roundtrip preserves IDs/durations; security rejects invalid vector/script input.

### Phase 4 — Context ingestion + LLM wizard + minimal Q&A + brief

**Tasks**
1. Implement `src/video/context/parse.js`, `normalize.js`, `coverage.js`, `signals.js` per §3.2.1 and `schemas/context.schema.json`:
   - parse global metadata, 8-section headings, time ranges, `English`/`Persian` fenced blocks, `Narrative goal`, bullet `Animation direction`, pacing/emotion notes;
   - normalize to `ContextGuide` + `Brief` seed + per-scene `SceneSeed`s;
   - deterministic signal extraction: sentence→beat segmentation, subject/action/prop/contact detection (give/pick/drop/push/pull/sit), stage/world continuity hints, suggested archetype ids;
   - validate timing continuity, bilingual parity, direction coverage;
   - fixture test against `docs/examples/childhood-amnesia.md`: 8 scenes, 418 seconds, both locales, all direction bullets present; write normalized output to `fixtures/context-guide/childhood-amnesia.json`.
   - Also test on the fixture that signals detect: birthday cake/photos (scene 1), Alex/box/button (scene 2), brain/hippocampus/library/books (scene 3), timeline/hard drive (scene 4), park/tree/bird/father's hand (scene 5), mirror/photo (scene 6), four puzzle pieces/brain (scene 7), child+adult/walk to light (scene 8).
2. Implement `src/video/wizard/llm.js`: mock provider + OpenAI-compatible text provider from env; JSON extraction; schema validation; retries; timeout; token accounting; logging redaction.
3. Implement `question-master` prompt + `questions.js`:
   - parse initial prompt or context guide into known fields;
   - if duration missing ask it first (with options 10/12/15/20/custom);
   - ask at most 4 questions in first turn; every question has `id`, `prompt`, `type` (choice/text/number), `options`, `default`, `why`, `allowAuto`;
   - when a context guide already supplies a field, never ask it again; auto-fill low-impact fields; produce explicit assumptions.
4. Implement `flow.js` state machine: `new → parsing → asking → confirmBrief → plan → expand → validate → preview → readyForFull → rendering → done`; persist `brief.json`, `checkpoint.json`, question transcript, parsed context guide.
5. Implement CLI `scripts/studio.js` and public API `studio.create`, `studio.answer`, `studio.brief`, `studio.plan`, `studio.preview`, `studio.render`, `studio.list`, `studio.status`, plus `--context <path>` / `studio.importContext(path)`.
6. Implement prompt files: system-planner, question-master, context-mapper, story-architect, chapter-breakdown, scene-expander, repair. Include strict JSON examples and anti-hallucination rules (preserve guide facts; mark assumptions; no invented statistics/quotes).
7. Tests with mock provider: a single command runs the entire wizard non-interactively (`--yes`/`--auto`) with defaults; interactive test simulates answers; ensure no more than 4 initial questions and no repeated questions; context-guide fixture creates an auto-filled brief with 0 questions and 8 anchored scenes.

**Acceptance**
- `npm run studio -- create "..." --auto` produces `brief.json`, `story.json`, scenes, storyboard HTML, and a preview-ready project without extra questions.
- `npm run studio -- create --context docs/examples/childhood-amnesia.md --auto` parses to 8 scenes/418s/bilingual, makes zero unnecessary questions, preserves every scene goal and maps every direction bullet to a beat.
- Interactive flow with missing duration asks duration first, then context/high-impact items only, and shows assumptions before asking confirmation.
- Works with no API key using mock planner; real provider adapter tested with a fake HTTP server.

### Phase 5 — Long-form story and content generation (10–20 min)

**Tasks**
1. Implement duration planner: acts/chapters/scenes/beats distribution for target seconds. Suggested defaults: 10m → 5–7 chapters, 12m → 6–8, 15m → 7–10, 20m → 9–12; each chapter 60–150s; each scene 8–25s; adjust by content density. Include hook (first 15–30s), premise, escalation, turn, reveal, closure; each chapter has a mini-arc (hook → development → payoff) and a continuity handoff.
2. Implement `story.js` generation in batches:
   - outline all chapters first;
   - then per-chapter scene cards;
   - then per-scene full specs in batches of 3–6;
   - context compaction: send story bible + active cast/prop state + neighboring scene summaries, not entire film.
3. Build original narrative blueprints for long-form explainers/stories (don't copy skill text): e.g., diagnostic ladder, system autopsy, historical chain, parable/reset, science scale ladder, business machine, habit loop — with reusable arc templates and visual metaphor suggestions. Keep `docs/analysis/pattern-map.md` as reference, not copied content.
4. Reading-time scheduler: per language reading rate, caption length limits, hold time, emphasis windows, result pauses; auto-split long lines at semantic boundaries; validate word/sec; tune pacing.
5. Continuity ledger + automatic repair: after each batch, validate and repair; if an LLM call fails, retry; after N failures use deterministic fallback scene and log.
6. Long-form review packet: chapter summaries, scene list, estimated duration, text cue count, cast/prop usage, static-risk report, mismatch between planned and actual duration.
7. Duration reconciliation for context guides: if guide total differs from requested target, expand with new causal beats/scenes (never pad holds, repeat frames, or add filler) or compress by merging/removing non-essential beats; preserve guide anchors; write mapping table to `story.json.reconciliation`. If no duration override is given, honor the guide's duration exactly.

**Acceptance**
- Generate a complete 10+ minute project JSON (mock or real LLM) with all chapters/scenes/text; validators pass (or logged non-blocking warnings).
- Timeline sums match target duration within tolerance; reading time and motion gates pass; no duplicated filler chapters; cast/prop continuity passes.
- A 20-minute project generation stress test completes in bounded time/memory; documented.
- Context-guide reconciliation test: expanding the 418s fixture to 600s adds meaningful beats with no empty padding; compressing keeps anchors and sums to target.

### Phase 6 — Preview, full render, caching, FFmpeg

**Tasks**
1. Implement `render/frame.js`: deterministic `renderFrame(ctx, compiled, t, theme, locale)` drawing background, depth layers, characters, props, effects, presentation, captions in correct order; no audio.
2. Implement Node frame pipeline: render frames to ffmpeg rawvideo stdin or per-segment encoders; worker parallel scenes/segments; progress reporting; cancel/retry.
3. Implement content-addressed cache: scene hash includes scene spec, cast/theme/fonts/renderer version; preview cache separate; checkpoint tracks completed segments and final hash; resume without redoing.
4. Preview render: first 20 seconds or first complete chapter/scene at 1920×1080 (or 1280×720 optional) + keyframes/contact sheet + review HTML. `preview` never overwrites full output.
5. Full render: segment chunks, concat, `render/verify.js` packet-count validation (ffprobe `-count_packets`: stream types, width/height, packet count = expected frames, duration, start_time; reject audio streams), atomic replace only after validation; final MP4 + report JSON + `storyboard.html` / `review/index.html`; failed output never overwrites a valid previous render.
6. Add `--range start,end` and `--scene id` re-render; revision workflow when a scene changes.
7. Benchmark 1080p 30fps and record expected render time; optimize hot paths (pre-render static layers, skip duplicate glyph shaping, cache gradients, batch draw calls).

**Acceptance**
- Preview MP4 (silent) plays and matches compiled timeline; full film renders from cached segments; interrupted render resumes.
- FFprobe packet check confirms 1920×1080, 30fps, H.264 yuv420p, exact expected frame count, no audio; concat has no timestamp gaps; atomic output swap and hash/report stored; deliberately truncated file is rejected.
- One 10–15 minute film rendered end-to-end from a generated project with clean output and review artifacts.

### Phase 7 — Studio web UI + wizard + review experience

**Tasks**
1. Upgrade `index.html` / add `studio.html`: dark editorial studio layout; left panel wizard (chat-like minimal questions + suggested chips), center preview canvas, right panel scene/chapter inspector & style switcher; preserve `.miobject` viewer route (`index.html?viewer=miobject` or tab).
2. Browser uses same `dist/stickstudio.js` bundle; serve projects through `scripts/serve.js` (add API endpoints for create/answer/plan/preview/render/status if needed, using CommonJS server).
3. Live preview controls: play/pause, scrub, speed, caption toggle, theme switch, language switch; scene navigation; storyboard view; reading-time warnings; assumptions panel.
4. Review page: contact sheet, keyframes, per-scene metrics, validation report, links to MP4; "regenerate scene" action.
5. Accessibility/responsiveness for the studio UI itself (not the film): keyboard-usable, readable, mobile-friendly enough for review.

**Acceptance**
- From `studio.html`, entering one prompt + minimal answers generates a brief and loads preview; user can scrub and inspect scenes; review artifacts accessible; existing `.miobject` viewer still works.
- No console errors; works with mock planner offline.

### Phase 8 — QA, samples, documentation, final hardening

**Tasks**
1. Automated test suites: unit (math, IK, stride, contacts, actor separation, pose/expression, text shaping, timing, context parser, vector limits, text sanitizer), schema/validation, integration (prompt→preview→render and context-guide→preview→render with mock LLM), direction anti-duplicate, frame-metrics fixtures, packet-count rejection, snapshot tests, benchmark.
2. Produce final sample films:
   - **Sample A:** 20-second English teaser/preview.
   - **Sample B:** 20-second Persian preview (RTL, Persian digits, mixed English terms).
   - **Sample C:** complete 10–15 minute silent English or Persian film (one primary full-length deliverable; if time allows produce both languages or a 15–20 minute stress film).
   - **Sample D (context-guide fidelity):** parse `docs/examples/childhood-amnesia.md`; render its 20s opening preview in both EN and FA, and if budget allows the full 6:58 guide film. Must preserve all 8 anchored scenes and direction coverage.
   - Optional: 15–20s style test for each of the 3 themes.
3. Full review packet for Sample C + D: contact sheets every N seconds, keyframe strips for key actions, per-scene metrics, validation report, ffprobe report, project archive; user-facing README with commands and architecture summary.
4. Documentation: create short canonical docs per §3.10 (`quickstart.md`, `concepts.md`, `api.md`, `design.md`, `architecture.md`, `quality.md`), update `docs/README.md` and root `README.md` with only essential pointers; implement `scripts/check-docs.js` and `scripts/verify-done.js`; finalize `THIRD_PARTY_NOTICES.md` if any MIT code/algorithm was adapted.
5. Clean temporary files; ensure `npm test` passes; build bundle; stop background dev servers; summarize what's verified vs what needs human visual review.

**Acceptance — Final Definition of Done**
- `npm test` green; `npm run studio -- doctor` green; `npm run verify:done` green; bundle built.
- Existing viewer and new studio work from `npm start`.
- One-command mock flow creates a complete project; real LLM adapter implemented and tested against mock HTTP.
- Context-guide golden test passes: 8 scenes, 418s, EN+FA, all direction bullets covered, zero unnecessary questions, rendered preview valid; sample context guide output exists.
- Final silent 10–15 minute 1080p MP4 exists with no audio stream; ffprobe passes; cached re-render works.
- Persian and English golden typography tests pass; sample Persian preview/render visually valid per checks.
- Short docs exist, `docs/README.md` links them, `check-docs` passes, every documented command works.
- Registry extensibility tests pass (new theme/prop/action/provider without engine edits); bounded vector/security tests pass; candidate direction anti-duplicate test passes; frame-metrics fixtures pass; truncated-MP4 rejection test passes.
- Combined-method mapping is complete for every adopted Stickman-Studio mechanism; attribution/licensing is documented if any code/algorithm was adapted.
- Quality gate report lists: schema, context coverage, IK/contact, reading time, text fit, contrast, motion/static, continuity, chapter coverage, ffprobe, hashes. Any `not_checked` item is honest and listed.
- No audio, no generated images/video, no LLM-executed code, no modifications to cloned skill.

---

## 5. CLI / API Contract

```bash
# Environment / diagnostics
npm run studio -- doctor
node scripts/studio.js doctor
npm run verify:done                  # not yet: final self-audit created in Phase 8
npm run check:docs                   # link/path/command smoke check

# Parse a context guide without creating a project yet
npm run studio -- parse-context docs/examples/childhood-amnesia.md --out fixtures/context-guide/childhood-amnesia.json

# Create project (interactive minimal wizard; asks missing high-impact questions)
npm run studio -- create "یک داستان انیمیشنی درباره‌ی تمرکز و عادت‌ها"
npm run studio -- create "..." --lang fa --duration 12m --style midnight-glass --auto

# Create from a context guide (no redundant questions; guide is the anchor)
npm run studio -- create --context docs/examples/childhood-amnesia.md --auto
npm run studio -- create --context docs/examples/childhood-amnesia.md --lang fa --duration 12m --style ink-paper --auto

# Continue Q&A / answer one or more questions
npm run studio -- answer <projectId> --set duration=12m --set audience="young professionals" --set tone="calm, wry"

# Generate plan (story + scenes + validation)
npm run studio -- plan <projectId> [--model ...] [--mock]

# Preview first ~20s or chosen range
npm run studio -- preview <projectId> [--seconds 20] [--ratio 16:9]

# Full render (silent 1080p MP4)
npm run studio -- render <projectId> [--workers 4] [--from 0 --to 900]

# Re-render one scene / revise
npm run studio -- scene <projectId> <sceneId> --prompt "..."
npm run studio -- render <projectId> --scene <sceneId>

# Inspect
npm run studio -- status <projectId>
npm run studio -- review <projectId>       # writes review/index.html + metrics
```

CommonJS API:

```js
const StickStudio = require('stickstudio'); // root index.js

// prompt mode
const project = await StickStudio.studio.create({
  prompt: '...',
  auto: true,
  lang: 'fa',
  durationSec: 720,
  stylePack: 'midnight-glass'
});

// context-guide mode
const guided = await StickStudio.studio.create({
  contextPath: 'docs/examples/childhood-amnesia.md',
  auto: true,
  lang: 'fa'
});

await StickStudio.studio.plan(project.id);
await StickStudio.studio.preview(project.id);
await StickStudio.studio.render(project.id);
```

---

## 6. Quality Gates (must be script-checked)

1. **Schema/contract:** all LLM data valid; no unknown actions; no audio fields; no code payloads.
2. **Story:** act/chapter/scene coverage; hook/payoff; no empty scene; every scene has ≥1 causal action; text coverage; duration match.
3. **Reading time:** per locale and per cue; max 2 caption lines; semantic breaks; no unreadable flash; computed hold ≥ threshold; title/keyword/body hierarchy.
4. **Typography:** glyph coverage for fa/en; RTL shaping; mixed bidi; digits; no overflow outside safe box; no caption overlapping focal zones declared by scene; contrast ratio.
5. **Rig/animation:** bone lengths preserved; IK targets reachable; planted feet/soles on floor; grip locks hold; pelvis/root continuity; no NaN; no teleport (position deltas continuous except declared cuts).
6. **Motion:** principal picture progress every ≤ 2.5s (configurable cap); detect static sections from animated bounds/tracks; no full-frame-only camera zoom counted as motion; no slideshow scene.
7. **Continuity:** cast identity/pose/position/accessory across scenes; prop ownership; location; transition state matches; no vanished props without event.
8. **Design consistency:** theme tokens; palette roles; type scale; line weight; safe margins; no overflow; contrast; chapter/progress consistency.
9. **Render integrity:** ffprobe checks (1920×1080, 30fps, H.264, yuv420p, no audio stream, duration/frame count); decode check; segment concat check; final sha256.
10. **Review artifacts:** preview MP4, keyframes/contact sheet, validation JSON, `review/index.html`, scene list, assumptions. Rectangular "technical pass" never labeled visual approval.
11. **Context-guide fidelity:** parsed scene count/time ranges match the guide (or explicit reconciliation map); both locales preserved; every animation-direction bullet has a mapped beat/action/prop/text/camera element; every guide anchor is present in the compiled timeline; pacing notes map to holds/energy changes only (no audio).
12. **Docs & ecosystem:** short docs exist and links resolve; every documented command works; adding a theme/prop/action/provider requires only registry data; one-shot report and `verify:done` evidence present; no TODO/FIXME stubs left in shipped paths.
13. **Composition variety & direction:** non-protected lead gestures do not repeat identically more than twice; chosen candidate differs from recent visual fingerprint/frame-hash; selected variant/reason recorded; protected physical actions never silently substituted.
14. **Asset safety:** vector props respect node/depth/key/anchor/color limits; no raw SVG scripts/external URLs/LLM code; text sanitizer has no leaked metadata/code; all prop anchors resolve.
15. **Frame metrics & honest critic:** flat/empty/underexposed/overexposed frames, safe-area crowding, collisions, bounds violations, floating static props detected; report states `metadata_only` vs `metadata_and_frames`; no frame claim without rendered samples.
16. **Export integrity:** `ffprobe -count_packets` validates stream kind, dimensions, duration, start time, exact frame count; truncated/wrong-dimension/with-audio files rejected; atomic replace verified with deliberate failure test.

---

## 7. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Text-only LLM cannot judge visual quality | Deterministic geometry/typography/contrast/motion checks + human-viewable review packets; sampled playthrough; no fake pass claims. |
| 10–20 min render too slow | Chunked parallel rendering, scene cache, static-layer caching, 30fps default, efficient Canvas2D; benchmark early in Phase 0/1. |
| LLM context/output limits for long films | Outline → chapter → scene batches; compact state/continuity summaries; repair loops; deterministic fallback planner. |
| Persian shaping/RTL broken in Node canvas | Early golden tests; Pillow+Raqm text-layer fallback; Vazirmatn/Noto fonts bundled; RTL layout mirroring tokens. |
| Animation feels robotic/slideshow | Rig/IK/gait tests; causal beat model; mandatory motion/static gate; pose library; secondary motion; storyboard review; use B10/B1 patterns. |
| LLM hallucinated facts / weird structure | System prompt guardrails; schema validation; source facts in brief; no invented numbers/quotes; deterministic structural planner; user brief assumptions. |
| Scope creep into 20 styles/audio | Hard non-goals: 3 themes, one house character system, no audio; focus on quality of one pipeline. |
| LLM repair loop burns time | Max 2–3 retries per scene; fallback scene template; record limitation; continue. |
| Context guide directions silently dropped | `context/coverage.js` maps every bullet to a concrete beat; strict mode blocks unmapped bullets; fixture tests. |
| One-shot run stalls on missing packages/network | Phase 0 probes and records fallbacks; Pillow+Raqm text/rendering fallback; mock LLM; never block on optional installs. |
| Docs drift or become bloated | Short-doc contract in §3.10, doc index, max lengths, `check-docs` run in `verify:done`. |
| Overcomplicating with two huge references | Hard scope: one `SceneSpec` contract, 3 themes, curated archetypes/props, only kernels listed in §2.4; 18+ styles and all audio/UI layers rejected. |
| Porting bugs from Python/reference drift | Reimplement only documented algorithms in CommonJS with independent unit/golden tests; record source paths/commit; MIT notice if needed. |
| Vector prop injection or pathological geometry | Bounded data-only drawing schema, strict color/kind checks, no raw SVG/JS execution, node/depth/key caps, security tests. |
| Repetitive visuals from LLM sameness | Candidate direction + visual memory + fingerprint/frame-hash duplicate rejection + gesture alternatives with protected physical actions. |

---

## 8. Immediate First Actions for the Implementation Agent

1. Read this plan fully and echo a short execution checklist (no long preamble).
2. Run Phase 0: inspect the skill, environment, and the context-guide fixture; write the analysis docs + stack decision; verify existing `npm test` passes and start `docs/IMPLEMENTATION_LOG.md`.
3. Do not pause for design/implementation choices. Continue automatically through Phase 1 → Phase 8 using the documented defaults and fallback policy.
4. Build in vertical slices that always render: text/renderer smoke → vector props + sanitizer + verify → rig IK/stride/contacts → context parser + signals → scene graph/archetypes/direction/compiler → wizard mock (prompt + context guide) → 20s previews EN/FA → full 10–15 min pipeline → studio UI → docs + `verify:done`.
5. Never claim completion without the Definition of Done in Phase 8, the quality gate report, `npm run verify:done`, and honest `not_checked` items.

---

## 9. Final Readiness Checklist (pre-flight)

This plan is final and ready to execute as a single no-pause run.

- [ ] References located: first skill path exists; `/tmp/stickman-studio-ref` exists or clone `https://github.com/atharv01h/Stickman-Studio` (commit `93bbf39`); `docs/analysis/stickman-studio-analysis.md` read.
- [ ] Plan + docs loaded: `docs/PLAN.md`, `docs/context-guide.md`, `docs/examples/childhood-amnesia.md`, `docs/README.md`.
- [ ] No open product questions: defaults are 1920×1080, 30 fps, 16:9, silent, Node 18 CommonJS, English+Persian, `midnight-glass` default theme, mock LLM fallback, Pillow+Raqm text fallback.
- [ ] Execution contract accepted: write analysis docs first; then implement Phase 1→8 continuously; no commits; log decisions/assumptions; repair or fallback; only stop on a true blocker.
- [ ] Expected final artifacts known: `docs/analysis/*`, `src/video/**`, `schemas/*`, `themes/*`, `prompts/*`, `scripts/studio.js`, `scripts/doctor.js`, `scripts/verify-done.js`, `scripts/check-docs.js`, `dist/stickstudio.js`, `studio.html`, short docs, `THIRD_PARTY_NOTICES.md` if needed, fixtures/projects, sample previews EN/FA, primary 10–15 min silent 1080p MP4, full review packet + quality gate report.
- [ ] First command to run: `npm run studio -- doctor` (after build) or `node scripts/studio.js doctor`; first smoke: existing `npm test`; first output: `docs/IMPLEMENTATION_LOG.md` + analysis docs.
- [ ] Then proceed without pausing: implement all code, run tests/renders, and finish with `npm run verify:done` + final report.
