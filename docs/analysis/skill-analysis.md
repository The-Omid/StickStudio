# Reference Skill Analysis — `directing-stickman-videos`

- Source (read-only): `/home/opium/Desktop/workspace/stickman-video-director/skills/directing-stickman-videos`
- Scope read: `SKILL.md`, `references/mode-execution-boundaries.md`, `autopilot*.md`, `cross-platform-code-animation.md`, `storyboard-template.md`, `narrative-blueprints.md`, `style-catalog.md`, `b1/b9/b10` guides, `a-production-and-review.md`, and the production scripts (`autopilot*.mjs`, `b-code-motion-kit.mjs`, `b1-ui-kit.mjs`, `b9_sketch_kit.py`, `b9_check_stroke_schedule.py`, `align_captions.py`), `examples/b10-window/*`, `examples/b1/*`, `examples/b5-*`.

## Architecture in one paragraph

The skill is a two-engine authoring system: **A (Model Engine)** produces storyboards and prompts/clips for external video models; **B (Code Engine / Autopilot)** renders deterministic code-driven videos locally with FFmpeg (`SKILL.md` "Two modes, one Skill"). B splits into style runtimes: shared manifest renderer for B1–B4, dedicated runtimes for B5/B6/B7/B8/B9/B10, each with its own acceptance contract. The strongest engineering patterns for StickStudio are the two-layer split between declarative authoring data and a reviewed renderer, word/semantic-beat anchored reveals (`b1-minimal-handdrawn.md:49`), action-first causal grammar (`b10-performance-direction.md:64`), full-body planted/IK animation with explicit continuity assertions (`examples/b10-window/motion.cjs:64-130`), single-pen stroke scheduling (`b9-live-sketch.md:21-28`), and review gates tied to the actual encoded file (`SKILL.md` references to `delivery.compare` / `delivery.verify`).

## Style inventory (A1–A10, B1–B10)

| Style | Visual idea | Motion idea | Code-renderable? | Text/audio in skill | Useful for StickStudio | Reject for StickStudio |
|---|---|---|---|---|---|---|
| A1 Classic Minimalist | White/black field, mono line, ≤3 accents | Video-model acting | Only as reference | Prompt-driven; optional VO | Negative space, hierarchy | Model-generated clips |
| A2 Modern Beanie Studio Tech | White tech studio, cyan glass UI | Model acting | No (needs model) | Prompt-driven | Editorial tech layout | Beanie brand identity, generated video |
| A3 Prehistoric Dark Comedy | Earthy hand-drawn, fire accents | Model acting | No | Prompt-driven | Contrast/payoff rhythm | Art style scope |
| A4 Cozy Storytelling | Full-color soft locations | Model acting | No | Prompt-driven | Warm ending tone | Location sprawl |
| A5 Historical Cartoon | Painterly era wardrobe | Model acting | No | Prompt-driven | Cast cards, continuity | Era packs |
| A6 Amber Noir | Neon-noir reference-guided | Model acting | No | Narration/finishing | Rim-light, noir palettes | Model/voice pipeline |
| A7 Rubber Hose | 1930s ink, thin limbs | Model acting | No | MV prompts | Tapered limb look | Prompt contracts |
| A8 Ghibli | Hand-painted naturalism | Model acting | No | Prompts | Warm light cues | Image/model dependency |
| A9 Voxel Sandbox | Blocky 3D sandbox | Model/video | No | Prompts | Player/identity continuity | 3D scope |
| A10 Paper Stop Motion | Paper craft | Model/video | No | Prompts | Layered paper depth idea | Asset pipeline |
| B1 Minimal Handdrawn | White paper, single-line stickman, ≥55–65% whitespace | Progressive builds, word-onset reveals | Yes (manifest + canvas) | VO/word timings; captions | Whitespace budget, progressive builds, semantic anchoring | Voice/audio timing, generated art |
| B2 Colorful Handdrawn | Warm paper, muted color fills | Progressive builds | Yes | Same | Flat muted palette, paper caption label | Image-layer assets |
| B3 Retro TV | Dark field, CRT finish | Semantic motion + CRT | Yes (Python) | VO/captions/SFX | Semantic "one visible change" rule | CRT scanline-heavy finish |
| B4 Survival Thriller | Comic ink, white gloves | Picture animation ≤3s shots | Partial (image layers) | VO/music/SFX | Shot length discipline, continuity | Image-gen, audio, white-glove look |
| B5 Avatar Explainer | Oversized presenter head, hand gestures | Rig word-flash/mouth sync | Partial (rig kit) | VO/TTS/RMS | Rigid speaker rig, contact poses | TTS sync, image presenter |
| B6 Dynamic Meme | Painted world, exaggerated acting | Puppet/plate, camera accordion | Partial | VO/SFX | Camera energy, contact staging | Painted raster pipeline |
| B7 Pixel Theater | Pixel primitives | Code pixel scenes | Yes | VO/SFX | Deterministic pixel acceptance | Pixel scope, audio |
| B8 Greek Mythology | Painted figures | Plate compositor | No (image ripped) | VO | Proposal/keypose discipline | Image dependence, nude myth scope |
| B9 Live Sketch | White `#FEFEFC` field, editable strokes | Single-pen stroke queue | Yes (Python strokes) | VO/captions | Optional `drawStroke` ink motif, stroke schedule check | Pen/editor UI, Python runtime |
| B10 Slice of Life | Luminous filled white figures, dark/warm palettes | Causal action photography, contact/gait | Yes (project-local JS) | Action-timed captions; audio/SFX optional | Full-body rig, planted feet, IK checks, causal beats, action-timed captions | Audio-first timing, raster artwork |

Evidence: style matrix `style-catalog.md:12`; A6–A10 routing in `SKILL.md`; B1 rules `b1-minimal-handdrawn.md:49`; B9 rules `b9-live-sketch.md:14-28`; B10 causal performance `b10-performance-direction.md:64`; B10 window gait/IK assertions `examples/b10-window/motion.cjs:64-137`.

## Exact commands/scripts reviewed

- Skill entry contracts: `SKILL.md`; routing `references/mode-execution-boundaries.md`; autopilot `scripts/autopilot.mjs` (278 lines), `autopilot-core.mjs` (283), `autopilot-render.mjs` (556).
- Motion helpers: `scripts/b-code-motion-kit.mjs` (625 lines), `scripts/b1-ui-kit.mjs` (191), `scripts/b9_sketch_kit.py` (407), `scripts/b9_check_stroke_schedule.py` (81), `scripts/align_captions.py` (44).
- Examples: `examples/b10-window/{stage.cjs,motion.cjs,timing-plan.json,render.py,README.md}`, `examples/b1/project.json`, `examples/b5-*`.
- Reference examples are read-only; no files under the skill were modified.

## Reuse / reject summary

**Reuse as design principles (reimplemented in CommonJS):** deterministic code animation; authoring-data vs renderer split; causal beat grammar (trigger → preparation → contact/action → consequence → reaction → settle); full-body IK/planted stride/contact locks; semantic beat timing instead of arbitrary bursts; progressive in-scene builds; continuity ledger across shots; style-contract tokens; review gates tied to encoded output; content-addressed caching/resumability; multilingual typography as a gate; preview-before-full-render.

**Reject:** all A model engines, TTS/voice/music/SFX, image generation, platform uploads, style-catalog sprawl (20 styles), audio-driven word alignment, Windows-specific tooling, Python-only project-local renderers.
