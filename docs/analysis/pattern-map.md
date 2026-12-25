# Pattern Map — skill pattern → StickStudio module → evidence

| Pattern | Evidence path (skill) | StickStudio module / decision |
|---|---|---|
| Deterministic code animation, not slideshow | `references/cross-platform-code-animation.md`; B1/B9/B10 runtimes | `src/video/render/frame.js`, `src/video/scene/compile.js`, motion gate in `src/video/review/metrics.js` |
| Authoring data vs deterministic renderer | B1–B4 manifests; `examples/b10-window/stage.cjs` | LLM/mock planner writes `SceneSpec`; renderer reads compiled timeline only (`src/video/render/frame.js`) |
| Action-first causal grammar | `references/b10-performance-direction.md:64`; `b10-scene-storytelling.md` | Beat model `trigger/preparation/action/contact/consequence/reaction/settle`; validated in `src/video/validate.js` |
| Full-body rig, joint limits, contact checks | `examples/b10-window/motion.cjs:64-137`; `rig/` notes | `src/video/rig/{skeleton,ik,constraints,contacts,gait,pose,character}.js` |
| Semantic-beat timing over voice timing | `references/b1-minimal-handdrawn.md:49`; `b1-ui-kit.mjs` `relWordAt` | `src/video/timing.js` reading-time + beat clock; every cue/action anchored to a beat time |
| One idea per scene, progressive builds, whitespace | `references/b1-minimal-handdrawn.md:49` (≥55–65% whitespace) | `src/video/registry/archetypes.js`, `src/video/draw/presentation.js`, motion/text gates |
| Continuity ledger across shots | `references/a-production-and-review.md` continuity | `src/video/continuity.js`; `continuity.in/out` in scenes |
| Native composition per ratio | `references/b1-b2-b3-native-portrait.md`, B10 native 16:9/9:16 | Theme layout tokens; 16:9 native, 9:16 not shipped as tested support |
| Style contract as data | style profiles; `b-style-profiles.json` | `themes/*.json` + `src/video/theme.js` + `registry/styles.js` |
| Review gates on actual encoded output | `SKILL.md` delivery.compare/verify; `autopilot-production-qa.md` | `src/video/review/*`, `src/video/render/verify.js`, `scripts/studio.js review` |
| Reproducibility, caching, resumability | `references/autopilot-runtime.md` approvals/ledgers | `src/video/render/cache.js`, segment cache, `checkpoint.json` |
| Multilingual typography is a first-class gate | `references/b1-b2-b3-native-portrait.md`, B10 caption rules | `src/video/{i18n,text}.js`, Vazirmatn/Poppins/Archivo assets, golden wrapping tests |
| No fake AI visual review | skill distinguishes technical vs human review | `review/metrics.js` honest `metadata_only` vs `metadata_and_frames`; review packet |
| Single-pen ink drawing motif | `references/b9-live-sketch.md:14-28`; `b9_check_stroke_schedule.py` | Optional `drawStroke` action/effect; no concurrent pen enforcement needed outside effect |
| Preview before full render | `b5-first-preview.md`, `b5-visual-acceptance.md` | `preview` renders first ~20s + review packet; full render uses cache |
| Story arcs / narrative blueprints | `references/narrative-blueprints.md`, `storyboard-template.md` | Original blueprints in `src/video/story.js` (not copied text) |
| Silent adaptation | `docs/context-guide.md`; fixture notes | Reading-time holds; pacing notes become holds/energy only; `-an` enforced |
