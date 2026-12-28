---
name: stickstudio
description: Self-contained production skill for StickStudio — create 9:16 vertical or 16:9 animated films with sound on by default (synthesized SFX/ambience/instrumental music, never human voice), pure animations, dialogue scenes with minimal speech boxes, explainers, presentations, narration-first videos, agent-composed scene scripts, held/supported props, open-source icons, optional internet assets, Persian RTL typography, and lightweight human editing. Use when asked to turn a prompt, narration, teaching material, or scenario into an animated video with StickStudio.
license: MIT
metadata:
  repo: https://github.com/The-Omid/StickStudio
  version: "2.0.0"
  category: Animation / Storytelling Production
---

# StickStudio Production Skill

Everything you need to produce a StickStudio video is bundled in this directory. Read this file first; open only the reference you need.

**Core rule — nothing appears unless the user wants it.** Do not add invented pop-ups, titles, subtitles, facts, statistics, quotes, or decorative text. On-screen text, speech bubbles, captions and pop-ups appear only when the user asks for them or supplies the content. Visuals are procedural Canvas2D; sound is synthesized offline by default (SFX, ambience, instrumental music — no speech/TTS/vocals/voice-like audio), and image/video generation models and paid APIs do not exist. Characters are plain and simple (no scarf/cape); speech boxes and panels use one minimal cut-corner shape language; daytime outdoor scenes stay daylit regardless of theme; movement follows a central constant-speed contract.

## Automatic clarification gate (run before producing)

Before planning, check the user's request against `references/clarification.md`. Trigger it automatically whenever the input is unclear, incomplete, contradictory, or does not match the supported formats (missing goal, missing content for dialogue/presentation, mixed languages, unknown action/setting, duration vs narration conflict, unsafe or unsupported requests). The clarification procedure resolves and completes missing information with the ordered intake flow in `references/intake.md`; do not start production while a blocker is unresolved. If the user supplied a complete narration/source text, skip content questions and go to narration-first mode.

## Choose the input type

| User input | Use | Required reading |
|---|---|---|
| Prompt / topic / idea | Mode-aware planner (`create --mode …`) or Director script | `references/intake.md`, `references/cli.md` |
| Complete narration or teaching material | Narration-first (`create --narration file`) | `references/narration-first.md` |
| Detailed scenario, dialogue, or exact staging | Agent-composed DirectorScript (`compose`) | `references/scene-tools.md` |
| Extra image/vector/meme from the web (optional) | Asset tools (works offline without them) | `references/assets.md` |
| Custom fonts (English/Persian) | `assets/fonts/custom/` + `font` field | `references/fonts.md` |
| Camera shots / cinematography | `camera.shots` (wide/medium/closeUp/face/twoShot…) | `references/camera.md` |
| Small edits to an existing project | Lightweight studio or `scene-edit` | `references/studio.md` |

## Modes (user control; never silently escalate)

| Mode | On screen by default | Use for |
|---|---|---|
| `animation` | Nothing but characters, props, backgrounds | Pure animation; large pop-styled text only if requested |
| `dialogue` | Minimal speech boxes above speakers | Conversations with two or more characters |
| `explainer` | Nothing; setting, props, emotions, circumstances carry meaning | Situational stories / topic explainers without slides |
| `presentation` | Captions + pop-ups (explicitly opted in) | Slides, storytelling cards, recaps |

Explicit flags override defaults: `--captions/--no-captions`, `--popups/--no-popups`, `--bubbles/--no-bubbles`, `--text/--no-text`. In every mode: mentions of "pop-up", "subtitle", "title" mean the user asked for text; otherwise omit.

## Ordered intake flow (ask only what is missing)

1. **Input type** — prompt/idea, narration/source text, or DirectorScript?
2. **Core content** — what happens or what is being explained? (For narration: keep the text exactly; do not summarize.)
3. **Mode** — animation, dialogue, explainer, or presentation?
4. **Language** — English, Persian, or bilingual? Preserve Persian punctuation and mixed text.
5. **Duration** — explicit duration, or Auto (estimate from material; never pad narration).
6. **Cast and setting** — who is on screen, where, and what simple readable props define it? (e.g. park = bench + lamp post; computer scene = desk + monitor.)
7. **Dialogue** — only for dialogue mode: exact lines and speaker order; alternate if unspecified.
8. **On-screen text** — captions, pop-ups, speech boxes, large pop text? Only include what is requested.
9. **Look & camera** — theme (`midnight-glass`, `ink-paper`, `signal-pop`), desired shots (wide/medium/close-up/face/two-shot), optional images/assets.
10. **Confirm** — repeat title, mode, language, duration, cast, setting, and requested text in one compact block; then produce.

Rules: ask at most 4 questions in the first turn and 2 later; every question has a default and an "auto" option; never re-ask known fields; record assumptions explicitly instead of fabricating. Full procedure and edge cases: `references/intake.md` and `references/clarification.md`.

## Production workflow (CLI)

```bash
# 1. Prompt / topic (visual-only explainer/animation by default)
npm run studio -- create "<prompt>" --mode explainer --lang en --theme midnight-glass --format 9:16 --auto --id my-film

# 2. Dialogue (speech bubbles; quoted lines or "Name: line" lines)
npm run studio -- create "Alex: ...\nSam: ..." --mode dialogue --lang en --auto --id my-dialogue

# 3. Narration-first (captions verbatim, duration estimated; optional --popups for source headings)
npm run studio -- create --narration docs/examples/demo-narration.md --lang fa --auto --id my-narration

# 4. Agent-composed DirectorScript (recommended for exact staging, emotions, props, images)
npm run studio -- compose my-script.json --id my-composed --preview --seconds 20 --preset ultrafast

# 5. Preview (fast, 20 s) and full render
npm run studio -- preview my-film --seconds 20 --accept --preset ultrafast
npm run studio -- render my-film --auto --workers 4 --preset ultrafast

# 6. Optional internet/local image
npm run studio -- asset search "park bench illustration" --json
npm run studio -- asset add my-film --url "https://…/image.png" --scene s01 --frame photo --ken-burns
npm run studio -- asset add my-film --file ./photo.png --scene s02 --filter '{"grayscale":0.4}' --duotone "#5eead4"

# 7. Human edits (or use the studio UI)
npm run studio -- scene-edit my-film s01 --edit text:s01-t1:text="New line" --nudge presentation:s01-p1:40:-20
npm run studio -- scene-edit my-film s01 --delete prop:s01-tree-1

# 8. Studio UI
npm run start     # http://127.0.0.1:4173/studio
```

Full CLI reference and flags: `references/cli.md`. Custom fonts: `references/fonts.md`. Camera: `references/camera.md`.

## Agent-composed scenes (DirectorScript)

For exact direction, write JSON consumed by `compose`/`create --director`. Use the documented scene tools: actors, settings/locations, props, emotions, actions, dialogue bubbles, text/pop-ups, images with processing, camera, effects, transitions. Schema, field names, allowed action vocabulary, location presets, prop kinds, image filters, and a complete example are in `references/scene-tools.md`. Never add audio, code, URLs that execute, or unsupported actions; the DSL rejects them.

## Narration-first mode (summary)

When the user supplies a complete narration or teaching material, recognize it as the full track (explicit `--narration`, or a long multi-sentence prompt). The planner:
- splits only at sentence/heading boundaries, keeps every word and punctuation in order (no rewriting, no padding, no invented facts);
- estimates duration from reading rate (EN 180 wpm, FA 160 wpm + readable holds) and builds the full video of that length;
- keeps captions verbatim when captions are enabled;
- chooses settings, light props, emotions and actions from the content's own words;
- uses source headings verbatim as pop-ups only if pop-ups were requested.

Details, edge cases, and rules: `references/narration-first.md`.

## Camera & cinematography (summary)

Add `camera.shots` to direct the film: `wide`, `medium`, `mediumCloseUp`, `closeUp`, `face`, `extremeCloseUp`, `twoShot`, `group`, `overShoulder`, `custom`. Each shot: `{shot, target, at, move, follow, zoom?}`. Camera transforms the world/backdrop while captions, titles, pop-ups and speech boxes stay screen-space and collision-checked; speech boxes sit above or beside the projected head and never cover it. Use `{at, move}` spacing of ~2 s so moves are smooth; validation fails `camera_too_fast` and `camera_subject_offscreen`. Studio edits camera shots in the Camera shots section; CLI uses `scene-edit --op '{"op":"shot-add",...}'`. Full details: `references/camera.md`.

## Visual and quality guidelines

- 9:16 vertical (1080×1920) is first-class alongside 16:9 (1920×1080), 30 fps default (60 optional); 1:1/4:5 supported. Sound is on by default (AAC 48 kHz stereo, about -14 LUFS, true peak ≤ -1 dBTP); `--no-audio` produces a silent `-an` file. Never add human voice.
- Simple readable settings: park = bench + lamp post + tree; office/computer = desk + monitor + keyboard + chair; cafe = table + cup + chairs. Environment props are added from the chosen location automatically; add more only when meaningful.
- Emotions are explicit: `smile`, `frown`, `grieve`, `cheer`, `tremble`, `sigh`, `clap`, `pace`, `kneel`, `bow`, `dance`, etc., or `react` with an expression (`grief`, `angry`, `scared`, `proud`, `hopeful`, `determined`, `awed`, …).
- Layout is resolved deterministically and validated for collisions across characters, props, speech bubbles, pop-ups, captions and downloaded assets. Fix collisions by adjusting `x/y/w/h` or keeping presentation items off the caption band (landscape bottom ≈ y 780+; portrait captions start ≈ y 1454, safe bottom 250) and clear of actors; never disable validation silently.
- Every prop rests on a support: `support:'ground'` (or grounded kinds auto-snap), `on:'shelfId', row, col` for shelf items, `mount:'wall'` for wall props, `ui:true` for screen overlays, or `heldBy:'actor', heldFrom, heldTo, grip, forward, holdUpright` for held objects (they follow the hand and aim by facing/forearm). Use open-source icons via `props:[{kind:'icon',icon:'fa:cart-shopping'}]` and keep attribution/license metadata; never invent filler icons or decorations.
- Pacing: give viewers time to read (1–2 short sentences ≈ 3–4 s; longer text more), include natural pauses and establishing holds, avoid changing text every beat; one Short should stay within the platform limit (3 minutes) or be split.
- Before rendering, inspect frames across the whole timeline (hand moves, jumps, pickups, scene changes) and check audio loudness/clipping with ffprobe/ebur128. Do not claim visual approval from automated metrics alone.
- Persian/RTL: all text uses the shared bidi renderer (punctuation stays at the sentence end, mixed Persian/English/numbers reorder correctly) in captions, bubbles, pop-ups and studio inputs. Use `SS-Fa` fonts; do not hardcode Latin fonts for Persian. Verify with `npm run doctor` and inspect rendered frames.
- Images: prefer flat, readable composition; use `fit`, `frame`, `shape`, `reveal`, `kenBurns`, `filter`, `duotone`, `tint`, `caption` for visual flexibility. Assets must be local files in the project `assets/` folder at render time; network fetch happens only through the optional asset tool.
- Retention: open with a clear action, change the main picture at least every ~2.5 s, vary actions, keep captions brief (2 lines max), and end on a settle/reaction. Never invent facts for retention.

Detailed design guidance: `references/design.md`.

## Optional internet assets (add-on only)

`asset search` (Openverse, no key) and `asset add --url` download and validate PNG/JPEG/WebP/GIF/BMP/SVG (size/type/SSRF checks, SVG sanitized) into `projects/<id>/assets/`. Without internet, everything works fully with procedural props or local files. See `references/assets.md`.

## Lightweight studio and human edits

`npm run start` → `/studio`: projects list, a clear new-project panel (input type, mode, language, duration Auto, theme, opt-in text checkboxes), live scene preview using the shared renderer, scene list, element inspector (edit text, nudge elements, delete elements, edit bubble speaker/text, props/actors/expressions, images), validation errors, brief settings, preview and full render buttons with outputs. CLI equivalent: `scene-edit`. See `references/studio.md`.

## Verification and honesty

```bash
npm test
npm run doctor
npm run verify:done
npm run studio -- preview <id> --seconds 20 --accept --preset ultrafast
npm run studio -- status <id>
```

Automated checks and metrics are technical evidence, not visual approval. Inspect keyframes/contact sheets and watch the preview; state honestly what was not checked.

## Attached sample prompt and runnable examples

A complete worked example — detailed scenario plus a production-ready prompt using every capability — is bundled at `assets/sample-prompt.md`. Use it as a pattern for writing new scenarios and prompts.

Also bundled for immediate use:
- `assets/sample-director-script.json` — runnable DirectorScript (park dialogue + office focus scene, image processing, pop-styled text).
- `assets/sample-morning.png` — local image referenced by the script.
- `assets/sample-narration.md` — Persian narration-first source with `##` headings.

```bash
npm run studio -- compose skills/stickstudio/assets/sample-director-script.json --id skill-demo --preview --seconds 20 --preset ultrafast
npm run studio -- create --narration skills/stickstudio/assets/sample-narration.md --lang fa --popups --auto --id skill-narration
```
