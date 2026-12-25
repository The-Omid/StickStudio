# Combined Methods Map (both references → runtime → test → effect)

| Method | Source | Runtime module | Test | User-visible effect |
|---|---|---|---|---|
| Analytic 2-bone IK with reach clamp | Stickman-Studio `src/animation/kinematics.py:15` (`solve_chain`) | `src/video/rig/ik.js` | `tests/rig.test` | Limbs reach targets without stretching |
| Planted stride / ground-speed walk | `kinematics.py:27` (`plant_stride`), B10 `motion.cjs:29-80` | `src/video/rig/gait.js` | `tests/rig.test` | No foot sliding |
| Actor separation / anti-overlap | `kinematics.py:81` (`separate`) | `src/video/rig/constraints.js` | `tests/rig.test` | Actors do not overlap unintentionally |
| Contact poses (push/pull/lift/carry/sit/stand/ride/climb/fall/recover) | `kinematics.py:127` (`contact_pose`) | `src/video/rig/contacts.js` | `tests/rig.test` | Hands stay locked to props |
| Procedural rig cycles, poses, breathing, expressions | `src/animation/stickman.py` | `rig/{pose,character,expressions}.js` | `tests/rig.test` | Expressive 2026 movement |
| StylePack as complete identity | `src/styles/style_packs.py:33-125` | `themes/*.json`, `theme.js`, `registry/styles.js` | `tests/registry.test` | One data pack changes look/motion |
| Scene contract + protected actions / alternatives | `src/engine/scene_contract.py` | `scene/dsl.js`, `registry/actions.js`, `review/direction.js` | `tests/validation.test` | No accidental repeated lead poses; physical actions protected |
| Scene graph stable IDs / time recompute / migration | `src/engine/scene_graph.py` | `scene/graph.js`, `schemas/graph.schema.json` | `tests/graph.test` | Editable long-form project |
| Bounded data-only vector props | `src/engine/vector_drawing.py:31-60` (48 nodes, depth 3, 12 keys, colors) | `draw/vector.js`, `schemas/vector.schema.json` | `tests/vector.test` | Fresh props without code/SVG injection |
| Semantic emblem synthesizer | `procedural_object_engine.py`, `dynamic_object_engine.py`, `vector_drawing.py:145-241` | `registry/props.js` | `tests/vector.test` | Unknown concepts still get props |
| Layout/choreography archetypes | `cis_storyboard_planner.py`, `scene_composer.py` | `registry/archetypes.js`, `templates/scene/` | `tests/compile.test` | Presentation/story hybrids without custom code |
| Candidate visual direction + visual memory | `visual_direction.py`, `visual_memory.py` | `review/direction.js` | `tests/direction.test` | Non-duplicate composition selection |
| Deterministic visual critic, honest mode | `visual_critic.py:36-87` | `review/frame-metrics.js`, `review/metrics.js` | `tests/metrics.test` | Real luma/contrast/empty/safe-area signals |
| Script signals / story context / world state | `script_intelligence.py`, `story_context.py`, `world_state.py` | `context/signals.js`, `story.js`, `continuity.js` | `tests/context.test` | Deterministic pre-LLM understanding and offline fallback |
| Text sanitizer | `text_sanitizer.py` | `review/sanitize-text.js` | `tests/sanitize.test` | Clean on-screen text; rejects code/metadata |
| Export verification, atomic replace | `src/video/encoder.py:35-59,391-398` | `render/verify.js`, `render/ffmpeg.js` | `tests/render.test` | No corrupt/audio file reported as success |
| Causal beat model | Skill `b10-performance-direction.md:64` | `scene/dsl.js`, compiler, planner | `tests/compile.test` | Weight-bearing story action |
| Reading-time / semantic beat clock | Skill semantic timing (`b1-minimal-handdrawn.md:49`) | `timing.js` | `tests/timing.test` | Readable silent pacing |
| Progressive presentation builds | Skill B1/B9/B10 rules | `draw/presentation.js`, planner | `tests/compile.test` | One focal idea builds in place |
| Preview gate + review artifacts | Skill `b5-first-preview.md`, `a-production-and-review.md` | `render/artifacts.js`, `scripts/studio.js` | `tests/render.test` | Human-viewable preview packet |

## Explicit reject list
- Model/video/image generation, TTS, narration, music, SFX, audio mixing, audio-driven word alignment.
- Qt/Windows desktop UI, embedded LLM, LCM backgrounds, 18+ style packs, portrait support claims.
- Arbitrary LLM code, raw SVG/JS execution, shell commands from model output.

## Attribution
Stickman-Studio is MIT © 2026 Atharv Hatwar (commit `93bbf3960042053b9078e9e59a3eeaa587d89209`). Implementations here are independent CommonJS reimplementations of described algorithms; see `THIRD_PARTY_NOTICES.md`. Skill reference is used read-only for design guidance.
