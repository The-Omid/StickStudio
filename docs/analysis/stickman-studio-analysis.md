# Reference Analysis — Stickman-Studio (MIT)

- Repo: `https://github.com/atharv01h/Stickman-Studio`
- Commit analyzed: `93bbf3960042053b9078e9e59a3eeaa587d89209` (2026-12-22)
- License: MIT, Copyright (c) 2026 Atharv Hatwar
- Local read-only clone used for analysis: `/tmp/stickman-studio-ref`
- Role in StickStudio: **algorithm/architecture reference**, not a runtime dependency. It is a Python/PySide/Pillow Windows desktop app with audio/TTS/local image models. StickStudio keeps its CommonJS + HTML + Node/Pillow-Raqm fallback stack and adapts the motion/validation/design mechanics. Any substantial copied code must keep the MIT notice and be listed in `THIRD_PARTY_NOTICES`.

## What it actually is

A complete offline desktop editor for script → stickman video: script/scene planner, two animation modes (Moving character choreography + Illustrated layered compositions), timeline/storyboard UI, procedural object drawing, optional local LLM/voice/background models, FFmpeg export, packaging/tests (~51k Python lines). The moving mode is the valuable part for StickStudio; its audio/TTS/image-gen/UI layers are out of scope.

## Key mechanisms worth adopting

| Mechanism | Where | What to take into StickStudio |
|---|---|---|
| **Stateless stage constraints** | `src/animation/kinematics.py` | Animation is a pure function of scene data + time; same evaluator for seeks, previews, exports. Add analytic 2-bone IK (`solve_chain`), planted-foot stride (`plant_stride`), actor separation/anti-overlap (`separate`), contact poses (`contact_pose` for climb, crate push/pull/lift/carry, sit/stand/ride, fall/recover). Shared anchors between rig and prop constraints. |
| **Continuous procedural rig** | `src/animation/stickman.py` | `_kinematic_walk` (walk/run/sneak cycles with counter-swing arms, hip bob, knee lift), pose sequence interpolation with snap + overshoot, breathing/sway, emotion posture offsets (lean/slump/tremble), cyclical gestures (wave/type/laugh/fight), expression drawing, accessories/costumes. |
| **StylePack as complete visual identity** | `src/styles/style_packs.py` | One style object controls palette, background, foreground, accent, character palette/head fill, line width/head radius/taper/line technique/wobble, outfits, rim color, lighting, vignette, paper grain, scanlines, motion feel/overshoot/tremble/pacing, transition/camera default, caption typography/pill style, plus variants and aliases. Adopt this shape for our 3 themes + 2026 tokens; keep runtime params data-driven. |
| **Scene contract + normalizer** | `src/engine/scene_contract.py`, `scene_templates.py` | Bounds/clamp all scene inputs, normalize characters/objects/effects, validate vector drawings, safe defaults, cap object counts, validate actions against the pose library. Anti-repetition repair only changes non-protected gestures to alternatives; specific physical actions stay protected. `intentional_repeat`/`continuous_action` flags. |
| **Action alternatives & protected runs** | `scene_contract.py` | Deterministic gesture alternatives to avoid three identical lead poses in a row, without mutating physical actions. Add to our anti-stale/anti-repetition validator. |
| **Scene graph with stable IDs + migration** | `src/engine/scene_graph.py` | 13 named tracks (Scenes, Characters, Objects, Backgrounds, Animations, Dialogue, Narration, Music, SFX, Camera, Lighting, VFX, Transitions), unique IDs, timestamp parsing, recompute times, sync registries, legacy-format conversion, validation. We adopt the track/registry/stable-ID idea, drop audio tracks. |
| **Bounded data-only vector drawing** | `src/engine/vector_drawing.py`, `dynamic_object_engine.py` | Normalized [0..1] nested vector drawings with strict limits: ≤48 nodes, depth ≤3, ≤12 keyframes per node, points bounded, colors only `#RRGGBB`, kinds line/rect/ellipse/path/bezier/group, anchors ≤8. LLM/procedural synthesizer returns this data, never SVG/JS. Safe SVG subset parser rejects scripts/external URLs. Great template for our prop DSL. |
| **Procedural object library + semantic synth** | `src/engine/procedural_object_engine.py`, `dynamic_object_engine.py` | ~50 hand-drawn object primitives (vehicle, tech, money, tools, health, nature, symbols) plus keyword→drawing synthesizer for open-ended descriptions. Adopt a curated registry of reusable props + a bounded semantic vector composer so unlisted props still render. |
| **Choreography/layout vocabulary** | `src/engine/cis_storyboard_planner.py`, `scene_composer.py` | Named composition archetypes (split screen, big typography banner, comic beats, floating callout, editorial spread) and visual metaphors (scale tipping, stairs, domino ripple, spotlight, mirror truth, bridge, orbit, iceberg, etc.). Adopt ~10–12 as registry templates, not all 40+. |
| **Visual direction by candidates + real previews** | `src/engine/visual_direction.py`, `visual_memory.py` | Generate multiple blocking/timing/composition candidates, score semantic relevance, render 3 preview samples, fingerprint quantized layout + frame-hash motion, pick a candidate unlike recent scenes, persist visual memory. Anti-repetition becomes algorithmic, not vibes. |
| **Deterministic visual critic** | `src/engine/visual_critic.py` | Frame CV metrics on specs: luma/contrast, center activity vs empty canvas, bottom safe-area crowding, entity bounds, character collision, floating static props, vector validity, transition validity; reports honest `metadata_only` vs `metadata_and_frames`; auto-repair simple issues. Adopt metrics + honesty, extend with text/typography checks. |
| **Script intelligence / story context** | `src/engine/script_intelligence.py`, `story_context.py`, `world_state.py` | Deterministic sentence → dramatic beat segmentation, subject/action regex extraction, prop/contact action detection (gives/picks/drops), stage continuity linking across scenes, world weather/location state. Use as a fast pre-LLM pass and deterministic fallback when the LLM is unavailable. |
| **Timeline & export verification** | `src/engine/timeline_manager.py`, `src/video/encoder.py` | Pre-render validation, text sanitizer for speech/thought, post-render ffprobe packet-count checks (video streams, duration, start time, dimensions, frame count, audio sync), atomic replace only after validation, encoder error diagnostics with redaction. Adopt packet-count validation and atomic output; drop audio sync. |
| **Text sanitizer** | `src/engine/text_sanitizer.py` | Strip leaked metadata/code/stage directions from on-screen text; reject code-like bubble content. Adopt as part of our text/LLM output safety gate. |
| **Encoder reliability** | `src/video/encoder.py` | Stream frames to ffmpeg, validate result before replacing existing file, surface first useful FFmpeg error. Keep CPU libx264 on Linux; no NVENC assumption. |

## What not to copy

- Windows/PySide desktop editor, installer, Qt UI, embedded llama.cpp, voice/TTS, music/SFX, audio ducking, local image generation, LCM backgrounds, packaging scripts.
- 18+ style packs with audio fields — too much sprawl; StickStudio keeps 3 strong 2026 themes and style-pack-shaped tokens.
- Legacy audio-driven timing and 24 fps assumptions; StickStudio uses silent reading-time/beat timing at 1080p30.
- Any direct Python runtime coupling; port algorithms into CommonJS modules with our own tests, or use Python Pillow+Raqm only as the documented text/rendering fallback.

## How it combines with the first reference skill

- Skill = **authoring/production system**: deterministic code animation, action-first storytelling, B1/B9/B10 visual grammars, review gates, caching/preview, multilingual typography.
- Stickman-Studio = **motion/asset/validation kernel**: stage constraints, contact/stride mechanics, procedural rig + style packs, bounded vector props, layout/choreography archetypes, candidate visual direction, visual critic metrics, scene graph/contract, export verification.
- StickStudio = one simple front door (`create` prompt/context guide) → both worlds behind one `SceneSpec` schema, registries, compiler, renderer, and quality gates.

## Concrete additions to the execution plan

- `rig/constraints.js` (stage constraints, actor separation, contact poses, shared anchors).
- `rig/gait.js` extended with walk/run/sneak + counter-swing arms + foot planting + sit/stand/fall/recover/climb.
- `draw/vector.js` bounded vector prop DSL + safe SVG subset (optional) + oscillator/procedural emblem composer.
- `registry/props.js` and `registry/archetypes.js` (curated objects + presentation/choreography templates).
- `review/direction.js` (candidate generation, fingerprint/frame hash, visual memory, candidate ranking) and `review/frame-metrics.js`.
- `review/sanitize-text.js` (metadata/code leak filtering).
- `render/verify.js` (ffprobe packet-count validation + atomic output replace).
- `scene/graph.js` (stable IDs, time recompute, registry sync, migration helpers).
- Tests: IK reach/stride/contact, actor separation, vector node/key limits, candidate anti-repetition, frame metrics (flat/empty/safe-area), packet-count ffprobe, text sanitizer, scene graph roundtrip.

## Attribution

If any algorithm or code is copied or closely adapted, add `THIRD_PARTY_NOTICES.md` with the MIT notice above and a source file list. Independent reimplementation from described behavior still benefits from a credit line in docs.
