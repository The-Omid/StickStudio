# StickStudio

**Story-first procedural animation from a prompt, a narration, or a scene script.** Procedural Canvas2D characters, props and cinematography; minimal modern design; 16:9 and vertical 9:16 at 30 fps; English + Persian RTL; custom fonts; sound on by default (synthesized effects, ambience and instrumental music — **never human voice**); zero image/video generation models, zero paid APIs.

[Repo](https://github.com/The-Omid/StickStudio) · [Usage Guide](docs/usage-guide.md) · [Roadmap & Research](ROADMAP.md) · [Modes](docs/modes.md) · [Agent Tools](docs/agent-tools.md) · [Studio](docs/studio.md) · [Production Skill](skills/stickstudio/SKILL.md) · [Docs](docs/README.md) · [MIT](LICENSE)

---

## See what it makes

**Two upload-ready vertical Shorts (English + Persian, 1080×1920, H.264 + AAC, sound on):**

| **Zombie Supermarket — EN** · 64.5 s | **Zombie Supermarket — فارسی** · 64.5 s | **Last Human — EN** · 83.5 s | **Last Human — فارسی** · 83.5 s |
|:---:|:---:|:---:|:---:|
| [![Zombie Supermarket EN](docs/previews/example-zombie-supermarket.jpg)](projects/example-zombie-supermarket/output/preview.mp4) | [![Zombie Supermarket FA](docs/previews/example-zombie-supermarket-fa.jpg)](projects/example-zombie-supermarket-fa/output/preview.mp4) | [![Last Human EN](docs/previews/example-last-human.jpg)](projects/example-last-human/output/preview.mp4) | [![Last Human FA](docs/previews/example-last-human-fa.jpg)](projects/example-last-human-fa/output/preview.mp4) |
| [▶ 20 s preview](projects/example-zombie-supermarket/output/preview.mp4) · final `output/film.mp4` | [▶ 20 s preview](projects/example-zombie-supermarket-fa/output/preview.mp4) · final `output/film.mp4` | [▶ 20 s preview](projects/example-last-human/output/preview.mp4) · final `output/film.mp4` | [▶ 20 s preview](projects/example-last-human-fa/output/preview.mp4) · final `output/film.mp4` |


| **Pure animation** — no text, day park + office | **Dialogue** — minimal speech boxes, emotions, image processing | **Explainer** — situational story, props carry meaning |
|:---:|:---:|:---:|
| [![Pure animation preview](docs/previews/example-animation-en.jpg)](projects/example-animation-en/output/preview.mp4) | [![Dialogue preview](docs/previews/example-agent-en.jpg)](projects/example-agent-en/output/preview.mp4) | [![Explainer preview](docs/previews/example-explainer-en.jpg)](projects/example-explainer-en/output/preview.mp4) |
| **Animation + camera** · 16 s · [▶ Watch](projects/example-animation-en/output/preview.mp4) · [Review](projects/example-animation-en/review/preview-review.html) | **Dialogue + camera** · 20 s · [▶ Watch](projects/example-agent-en/output/preview.mp4) · [Review](projects/example-agent-en/review/preview-review.html) | **Explainer + camera** · 18 s · [▶ Watch](projects/example-explainer-en/output/preview.mp4) · [Review](projects/example-explainer-en/review/preview-review.html) |

| **Narration-first (فارسی)** — verbatim RTL captions + source headings | **Presentation (EN)** — pop-ups + captions | **Presentation (فارسی)** — RTL white top title |
|:---:|:---:|:---:|
| [![Narration-first Persian preview](docs/previews/example-agent-fa.jpg)](projects/example-agent-fa/output/preview.mp4) | [![Presentation EN preview](docs/previews/example-preview-en.jpg)](projects/example-preview-en/output/preview.mp4) | [![Presentation FA preview](docs/previews/example-preview-fa.jpg)](projects/example-preview-fa/output/preview.mp4) |
| **Narration-first FA** · 24 s · camera grammar · [▶ Watch](projects/example-agent-fa/output/preview.mp4) · [Review](projects/example-agent-fa/review/preview-review.html) | **Presentation EN** · 20 s · [▶ Watch](projects/example-preview-en/output/preview.mp4) · [Review](projects/example-preview-en/review/preview-review.html) | **Presentation FA** · 20 s · [▶ Watch](projects/example-preview-fa/output/preview.mp4) · [Review](projects/example-preview-fa/review/preview-review.html) |

| **Context guide (EN)** — 418 s bilingual guide | **Context guide (فارسی)** — same guide, RTL | **Themes** — 3 complete StylePacks |
|:---:|:---:|:---:|
| [![Context guide preview](docs/previews/example-childhood-amnesia.jpg)](projects/example-childhood-amnesia/output/preview.mp4) | [![Context guide Persian preview](projects/example-childhood-amnesia/review/keyframes/preview-fa-01-s01.png)](projects/example-childhood-amnesia/output/preview-fa.mp4) | [![Midnight Glass](projects/theme-demos/midnight-glass.png)](projects/theme-demos/midnight-glass.png) |
| **Context guide** · 20 s · [▶ Watch EN](projects/example-childhood-amnesia/output/preview.mp4) · [▶ فارسی](projects/example-childhood-amnesia/output/preview-fa.mp4) | **Context guide FA** · 20 s · [Review](projects/example-childhood-amnesia/review/preview-review.html) | [Midnight Glass](projects/theme-demos/midnight-glass.png) · [Ink & Paper](projects/theme-demos/ink-paper.png) · [Signal Pop](projects/theme-demos/signal-pop.png) |

Posters are generated from the actual compiled preview scenes with `npm run posters`. Full films and caches are git-ignored.

---

## What is new and different

- **Vertical 9:16 is first-class.** Projects compose directly for 1080×1920 with phone-safe text zones, taller framing and portrait row/column layouts; `--format 9:16` (or `SceneBuilder`/studio) selects it. 16:9, 1:1 and 4:5 still work; one project can be re-framed for another format.
- **Sound on by default (no human voice).** Deterministic offline synthesis builds three layers — action-synced SFX, environment ambience and evolving instrumental music — then mixes, loudness-normalizes to ≈ -14 LUFS with true peak ≤ -1 dBTP and muxes AAC 48 kHz stereo. Turn it off with `--no-audio` or the studio toggle; voice/TTS fields remain rejected.
- **Props rest on supports and held objects follow the hand.** Every prop resolves to ground, shelf, wall, hand, another prop or air, and composition validation rejects floating/unsupported or one-of-a-kind duplicates across the whole timeline. Held assets carry an explicit grip point and forward direction and track hand position/rotation.
- **Open-source icons + faithful pacing.** Font Awesome Free icons (CC BY 4.0, attributed) can be resolved into styled vector props with `icons`/`icon`, and default reading-time/pacing checks keep text on screen comfortably.
- **Nothing appears unless you ask.** Four user-controlled modes: **animation** (pure visuals), **dialogue** (minimal speech boxes above speakers), **explainer** (situational story), **presentation** (captions + pop-ups explicitly requested). No invented facts, quotes, captions or titles. If animation-mode text is requested it is large, outlined, pop-styled and collision-free.
- **Cinematography — camera as a first-class animation tool.** Add `camera.shots` to direct `wide`, `medium`, `mediumCloseUp`, `closeUp`, `face`, `extremeCloseUp`, `twoShot`, `group`, `overShoulder` or `custom` shots with actor targets, following, smooth speed-validated transitions and face-preserving framing. The world and backdrop move under the camera while captions, titles, pop-ups and speech boxes stay crisp in screen space and collision-checked against the projected actors. Edit shots in the studio, CLI/API or DirectorScript; narration adds a light medium → close-up shot grammar.
- **Smooth, managed movement.** One movement contract (`src/video/movement.js`) controls walk/run/sneak speeds; compile caps too-fast travel, removes overlapping actor actions and validation rejects teleporting or uneven speed. No more rushing in and stalling.
- **Plain, readable characters.** Simple capsule stickmen with expressive faces, speaking mouths and clean silhouettes — no scarf/cape or extra collar accessories. Grief, joy, fear, hope, determination and more are expressed through pose and face.
- **Minimal speech boxes.** Cloud bubbles were replaced by crisp cut-corner boxes with a slim tail that always stops above the speaker's head — never covering the face.
- **Collision-free in motion.** A deterministic layout engine samples characters along their moving paths and camera-projected positions and places pop-ups, captions, speech boxes, props and images together. Validation samples densely and fails overlaps across every pair, including speech-box tails crossing the speaker's head.
- **Themes never override the scene.** Outdoor daytime locations (park, beach, forest, mountain, street) use a bright daylight look even under dark themes; `timeOfDay: "night"` restores night. Titles are contrast-safe in every theme — pure white on dark backgrounds, including Persian top labels.
- **Centered, intelligent subtitles.** Persian and English captions are centered inside their minimal reading box, keep correct RTL/LTR bidi order (punctuation at sentence end), and shrink/fit intelligently.
- **One shape language.** Cards, captions, speech boxes, badges and image frames share a modern cut-corner panel geometry (`panelPath`) instead of generic rounded rectangles.
- **Custom fonts.** Drop `.ttf/.otf/.woff/.woff2` files in `assets/fonts/custom/` and use the name on a scene, caption, bubble, pop-up or image caption — Node render and browser studio both load them.
- **Narration-first.** Give the full narration or teaching document; captions stay verbatim and in order, duration is estimated from reading time, light visuals come from the content's own words. No padding, no rewriting.
- **Agent scene tools.** A documented DirectorScript/scene-tool API (`compose`, `SceneBuilder`, `tools --json`) composes any scene: actors, emotions, locations, props, dialogue, requested text, images with processing, camera and effects. Optional text-only LLM pass follows the same validated data path.
- **Optional internet assets, fully offline-safe.** Search Openverse or import a URL/local image; safety checks (type, size, SSRF, SVG sanitize), local `assets/` rendering, frames, shapes, reveal, Ken Burns, filters, duotone, tint and meme captions.
- **Lightweight studio that works.** Clear new-project settings, shared-renderer live preview, element inspector (edit text, nudge, delete, add text/bubble/pop/prop/image, per-scene and per-element fonts), responsive grid, auto-save before preview, and automatic repair so edits save and preview reliably.
- **One self-contained skill.** [`skills/stickstudio/`](skills/stickstudio/SKILL.md) bundles CLI usage, ordered intake, an automatic clarification gate, narration-first rules, scene tools, design guidelines, asset/font/studio guides, a detailed sample prompt and runnable example files.

---

## Quick start

```bash
git clone https://github.com/The-Omid/StickStudio.git && cd StickStudio
npm install && npm run doctor

# 1. Prompt → visual explainer (no invented text)
npm run studio -- create "A friend helps Alex take one small step in a park" --mode explainer --auto --id my-story

# 2. Dialogue (minimal speech boxes)
npm run studio -- create "Alex: I feel stuck today. Sam: Let's take one small step." --mode dialogue --auto --id my-talk

# 3. Narration-first (verbatim source, estimated duration)
npm run studio -- create --narration narration.md --lang fa --auto --id my-narration

# 4. Agent-composed DirectorScript (exact staging)
npm run studio -- compose docs/examples/sample-agent-en.json --id one-step --preview --seconds 20 --preset ultrafast

# 5. Preview → full film (H.264 + AAC, no voice)
npm run studio -- preview my-story --seconds 20 --accept --preset ultrafast
npm run studio -- render my-story --auto --workers 4

# 6. Studio UI
npm run start   # http://127.0.0.1:4173/studio
```

Requirements: Node ≥18, `ffmpeg` + `ffprobe`. The new step-by-step guide is [`docs/usage-guide.md`](docs/usage-guide.md).

## Modes at a glance

| Mode | On screen by default | Use for |
|---|---|---|
| `animation` | Nothing — characters, props, setting | Pure animation; large pop-styled text only when requested |
| `dialogue` | Minimal speech boxes above speakers | Conversations, alternating speakers, listening reactions |
| `explainer` | No text — setting/props/emotions carry meaning | Situational stories and topic explainers (not slides) |
| `presentation` | Captions + pop-ups (explicitly opted in) | Slides, cards, diagrams, timelines, recaps |

Override per project: `--captions/--no-captions`, `--popups/--no-popups`, `--bubbles/--no-bubbles`, `--text/--no-text`. Details: [`docs/modes.md`](docs/modes.md).

## Camera in 30 seconds

```json
"camera": { "shots": [
  { "shot": "wide", "at": 0, "move": 0.6 },
  { "shot": "twoShot", "at": 1.5, "move": 1.0 },
  { "shot": "closeUp", "target": "alex", "at": 4.0, "move": 1.2 },
  { "shot": "face", "target": "alex", "at": 7.5, "move": 1.4 }
] }
```

- Presets frame in screen pixels so faces stay clear in close shots; headroom keeps speech boxes readable.
- `target` can be an actor id, two actors, `"all"`, or `{x, y}`; `follow` tracks movement; `move` controls smooth transitions.
- Captions, titles, pop-ups and speech boxes never zoom; they are projected, centered and collision-checked in screen space. Speech boxes sit above or beside the projected head, never covering it.
- Drive it from the studio (Elements → Camera shots), CLI (`scene-edit --op '{"op":"shot-add",...}'`), DirectorScript, or `SceneBuilder.shot()`. Full reference: [`skills/stickstudio/references/camera.md`](skills/stickstudio/references/camera.md).

## Custom fonts in 30 seconds

```bash
cp MyFont-Regular.ttf assets/fonts/custom/
npm run studio -- scene-edit my-film s01 --edit text:s01-t1:font=MyFont-Regular
```

Or set `"font": "MyFont"` in a DirectorScript scene, or pick it in the studio's Font selector. Persian and English are both supported; filenames or `assets/fonts/custom/fonts.json` define the names. More: [`docs/usage-guide.md`](docs/usage-guide.md#7-custom-fonts-english-persian-any-text) and `assets/fonts/custom/README.md`.

## Studio for human edits

`npm run start` → `/studio`: open any project, preview live with the shared renderer, edit text/bubbles/pop-ups/images/props/actors, direct camera shots (shot type, target, timing, move, follow, View), choose custom fonts, change project settings, and render preview or full film. Saves auto-repair timing, layout and textless state; preview/render auto-save dirty edits first. Details: [`docs/studio.md`](docs/studio.md).

## Skill for agents

Point an agent at [`skills/stickstudio/SKILL.md`](skills/stickstudio/SKILL.md). It includes an ordered intake flow, automatic clarification gate, narration-first rules, agent scene tools, design and RTL rules, optional assets, custom fonts, studio usage, and an attached sample scenario/prompt at [`skills/stickstudio/assets/sample-prompt.md`](skills/stickstudio/assets/sample-prompt.md), plus runnable JSON/Markdown/image examples.

## Research & roadmap

[`ROADMAP.md`](ROADMAP.md) records the research sources (Awesome-Code2Video, Code2Video, Manimator, ManimAgent, FilmAgent, FilmFlow, CinemaTraj, Motion Canvas, Animated Drawings, Rive, UAX #9/HarfBuzz), the full system review, the implemented vs future roadmap, and rejected directions (heavy runtimes, executable-code pipelines, VLM critics, human voice/TTS, paid audio, automatic web fetching). No third-party code was copied and no runtime dependencies were added.

## Docs

- [Roadmap & Research](ROADMAP.md) — sources, review, roadmap, rejected ideas
- [Usage Guide](docs/usage-guide.md) — simplest to most advanced, all capabilities
- [Quickstart](docs/quickstart.md) · [Concepts](docs/concepts.md) · [Modes](docs/modes.md) · [Agent Tools](docs/agent-tools.md) · [Studio](docs/studio.md)
- [API](docs/api.md) · [Context Guide](docs/context-guide.md) · [Design](docs/design.md) · [Architecture](docs/architecture.md) · [Quality](docs/quality.md)
- [Implementation Log](docs/IMPLEMENTATION_LOG.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## Development

```bash
npm test              # build bundle + legacy viewer smoke + test suite
npm run verify:done   # tests + docs check + sample artifact/ffprobe checks
npm run posters       # regenerate README posters from sample projects
npm run benchmark     # 1080p render speed
node scripts/build.js # rebuild dist/stickstudio.js after changing shared modules
```

Maintainer context lives in [`AGENTS.md`](AGENTS.md) and [`skills/stickstudio-maintainer/SKILL.md`](skills/stickstudio-maintainer/SKILL.md).

## Samples in this repo

| Project | Type | Preview |
|---|---|---|
| [`example-animation-en`](projects/example-animation-en/) | Pure animation, no text | [preview.mp4](projects/example-animation-en/output/preview.mp4) |
| [`example-agent-en`](projects/example-agent-en/) | Dialogue with speech boxes, image processing, pop text | [preview.mp4](projects/example-agent-en/output/preview.mp4) |
| [`example-explainer-en`](projects/example-explainer-en/) | Situational explainer, no text | [preview.mp4](projects/example-explainer-en/output/preview.mp4) |
| [`example-agent-fa`](projects/example-agent-fa/) | Narration-first Persian RTL with verbatim captions + source headings | [preview.mp4](projects/example-agent-fa/output/preview.mp4) |
| [`example-preview-en`](projects/example-preview-en/) | Presentation EN | [preview.mp4](projects/example-preview-en/output/preview.mp4) |
| [`example-preview-fa`](projects/example-preview-fa/) | Presentation فارسی | [preview.mp4](projects/example-preview-fa/output/preview.mp4) |
| [`example-childhood-amnesia`](projects/example-childhood-amnesia/) | Golden bilingual context guide (418 s) | [EN preview](projects/example-childhood-amnesia/output/preview.mp4) · [FA preview](projects/example-childhood-amnesia/output/preview-fa.mp4) |
| [`example-zombie-supermarket`](projects/example-zombie-supermarket/) | Vertical Short, EN, 64.5 s, H.264 + AAC, held props + sound | [film.mp4](projects/example-zombie-supermarket/output/preview.mp4) · [preview](projects/example-zombie-supermarket/output/preview.mp4) |
| [`example-zombie-supermarket-fa`](projects/example-zombie-supermarket-fa/) | Vertical Short, فارسی, 64.5 s, RTL | [film.mp4](projects/example-zombie-supermarket-fa/output/preview.mp4) |
| [`example-last-human`](projects/example-last-human/) | Vertical Short, EN, 83.5 s, H.264 + AAC | [film.mp4](projects/example-last-human/output/preview.mp4) · [preview](projects/example-last-human/output/preview.mp4) |
| [`example-last-human-fa`](projects/example-last-human-fa/) | Vertical Short, فارسی, 83.5 s, RTL | [film.mp4](projects/example-last-human-fa/output/preview.mp4) |
| [`theme-demos`](projects/theme-demos/) | Three theme stills + contrast audit | [PNGs](projects/theme-demos/) |

MIT licensed. Third-party notices and OFL font licenses: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
