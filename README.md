# StickStudio

**Story-first procedural animation from a prompt, a narration, or a scene script.** Procedural Canvas2D characters, props and cinematography; minimal modern design; 16:9 and vertical 9:16 at 30 fps; English + Persian RTL; custom fonts; sound on by default (synthesized effects, ambience and instrumental music — **never human voice**); zero image/video generation models, zero paid APIs.

[Repo](https://github.com/The-Omid/StickStudio) · [Usage Guide](docs/usage-guide.md) · [Roadmap & Research](ROADMAP.md) · [Modes](docs/modes.md) · [Agent Tools](docs/agent-tools.md) · [Studio](docs/studio.md) · [Production Skill](skills/stickstudio/SKILL.md) · [Docs](docs/README.md) · [MIT](LICENSE)

---

## See what it makes

**A warm, expressive storybook stage:** original layered characters in living places. All characters, sets, props, texts and sounds are original procedural work; no image/video generation models and no paid APIs.

| **Persian family story (9:16, فارسی)** | **Gentle night mystery (9:16)** | **Bright child adventure (16:9)** | **16:9 explainer with on-the-word reveal** |
|:---:|:---:|:---:|:---:|
| [![Persian family story](docs/previews/example-persian-family-fa.jpg)](projects/example-persian-family-fa/output/preview.mp4) | [![Night mystery](docs/previews/example-night-mystery-en.jpg)](projects/example-night-mystery-en/output/preview.mp4) | [![Child adventure](docs/previews/example-child-adventure-en.jpg)](projects/example-child-adventure-en/output/preview.mp4) | [![Word reveal explainer](docs/previews/example-word-reveal-en.jpg)](projects/example-word-reveal-en/output/preview.mp4) |
| Woman, child and grandfather · [▶ Watch](projects/example-persian-family-fa/output/preview.mp4) · [Review](projects/example-persian-family-fa/review/preview-review.html) | Night palette, one warm light · [▶ Watch](projects/example-night-mystery-en/output/preview.mp4) · [Review](projects/example-night-mystery-en/review/preview-review.html) | Park play, warm evening · [▶ Watch](projects/example-child-adventure-en/output/preview.mp4) · [Review](projects/example-child-adventure-en/review/preview-review.html) | Narration-first word reveal · [▶ Watch](projects/example-word-reveal-en/output/preview.mp4) · [Review](projects/example-word-reveal-en/review/preview-review.html) |

| **Dialogue (16:9)** | **Explainer (16:9)** | **Pure animation (16:9)** |
|:---:|:---:|:---:|
| [![Dialogue preview](docs/previews/example-agent-en.jpg)](projects/example-agent-en/output/preview.mp4) | [![Explainer preview](docs/previews/example-explainer-en.jpg)](projects/example-explainer-en/output/preview.mp4) | [![Animation preview](docs/previews/example-animation-en.jpg)](projects/example-animation-en/output/preview.mp4) |
| Minimal speech boxes · [▶ Watch](projects/example-agent-en/output/preview.mp4) | Problem → small fix → result · [▶ Watch](projects/example-explainer-en/output/preview.mp4) | No text, acting and props · [▶ Watch](projects/example-animation-en/output/preview.mp4) |

| **Narration-first (فارسی)** | **Presentation (EN)** | **Presentation (فارسی)** |
|:---:|:---:|:---:|
| [![Narration-first Persian preview](docs/previews/example-agent-fa.jpg)](projects/example-agent-fa/output/preview.mp4) | [![Presentation EN preview](docs/previews/example-preview-en.jpg)](projects/example-preview-en/output/preview.mp4) | [![Presentation FA preview](docs/previews/example-preview-fa.jpg)](projects/example-preview-fa/output/preview.mp4) |
| Verbatim RTL captions, word reveal · [▶ Watch](projects/example-agent-fa/output/preview.mp4) | Clean explainer cards · [▶ Watch](projects/example-preview-en/output/preview.mp4) | RTL cards · [▶ Watch](projects/example-preview-fa/output/preview.mp4) |

| **Original cast lineup** | **Context guide (EN)** | **Context guide (فارسی)** |
|:---:|:---:|:---:|
| [![Cast lineup](docs/previews/cast-lineup.png)](docs/previews/cast-lineup.png) | [![Context guide preview](docs/previews/example-childhood-amnesia.jpg)](projects/example-childhood-amnesia/output/preview.mp4) | [![Context guide Persian preview](projects/example-childhood-amnesia/review/keyframes/preview-fa-01-s01.png)](projects/example-childhood-amnesia/output/preview-fa.mp4) |
| Twelve original cast members · [Character guide](docs/character-guide.md) | 418 s bilingual guide · [▶ Watch EN](projects/example-childhood-amnesia/output/preview.mp4) | [▶ فارسی](projects/example-childhood-amnesia/output/preview-fa.mp4) |

All previews are 10 s light clips (1080p, H.264 + AAC) rendered from the project scenes; full films and caches are git-ignored. Posters, cast lineup and the review list live in [`docs/previews/`](docs/previews/) and [`docs/review-list.md`](docs/review-list.md).

---

## Documentation map

[Style guide](docs/style-guide.md) · [Character guide](docs/character-guide.md) · [Content rules](docs/content-rules.md) · [Licenses](docs/licenses.md) · [Review list](docs/review-list.md) · [Usage guide](docs/usage-guide.md) · [Changelog](docs/CHANGELOG.md)

## What is new and different

- **Vertical 9:16 is first-class.** Projects compose directly for 1080×1920 with phone-safe text zones, taller framing and portrait row/column layouts; `--format 9:16` (or `SceneBuilder`/studio) selects it. 16:9, 1:1 and 4:5 still work; one project can be re-framed for another format.
- **Sound on by default (no human voice).** Deterministic offline synthesis builds three layers — action-synced SFX, environment ambience and evolving instrumental music — then mixes, loudness-normalizes to ≈ -14 LUFS with true peak ≤ -1 dBTP and muxes AAC 48 kHz stereo. Turn it off with `--no-audio` or the studio toggle; voice/TTS fields remain rejected.
- **Props rest on supports and held objects follow the hand.** Every prop resolves to ground, shelf, wall, hand, another prop or air, and composition validation rejects floating/unsupported or one-of-a-kind duplicates across the whole timeline. Held assets carry an explicit grip point and forward direction and track hand position/rotation.
- **Open-source icons + faithful pacing.** Font Awesome Free icons (CC BY 4.0, attributed) can be resolved into styled vector props with `icons`/`icon`, and default reading-time/pacing checks keep text on screen comfortably.
- **Nothing appears unless you ask.** Four user-controlled modes: **animation** (pure visuals), **dialogue** (minimal speech boxes above speakers), **explainer** (situational story), **presentation** (captions + pop-ups explicitly requested). No invented facts, quotes, captions or titles. If animation-mode text is requested it is large, outlined, pop-styled and collision-free.
- **Cinematography — camera as a first-class animation tool.** Add `camera.shots` to direct `wide`, `medium`, `mediumCloseUp`, `closeUp`, `face`, `extremeCloseUp`, `twoShot`, `group`, `overShoulder` or `custom` shots with actor targets, following, smooth speed-validated transitions and face-preserving framing. The world and backdrop move under the camera while captions, titles, pop-ups and speech boxes stay crisp in screen space and collision-checked against the projected actors. Edit shots in the studio, CLI/API or DirectorScript; narration adds a light medium → close-up shot grammar.
- **Smooth, managed movement.** One movement contract (`src/video/movement.js`) controls walk/run/sneak speeds; compile caps too-fast travel, removes overlapping actor actions and validation rejects teleporting or uneven speed. No more rushing in and stalling.
- **A warm, expressive storybook stage.** Every character uses one plain white fill (`#FFFFFF`, classic stickman tradition) with named, layered parts: proportions from character landmarks (adult: head 38%, neck 4%, torso 31%, legs 27%; child: 44/3/30/23), outlined eye rings and paired catchlights, light minimal lines in one setting (`LINE_STYLE`), cute cartoon hair library (side part, textured crop, quiff, child tuft, high ponytail, top bun, pigtails, short bob, elder side tufts; one global hair on/off setting), thin black legs, rounded mitten hands with a thumb, 30 expressions and real clothes. Characters are separate from swappable outfits and professions (one universal outfit pack; no skin-tone settings, ethnic features, culture-specific packs or head coverings/wraps/hoods). The original twelve-member cast includes four main story leads and spans women, men, girls, boys, young adults and elderly people; variety comes from age, gender, silhouette, expression, outfit, profession, hair and simple accessories (see [Character guide](docs/character-guide.md)); finger hands remain an explicit opt-in.
- **Worlds and moods.** Layered, recombinable sets (home, street, school, office, shop, park/nature, night exterior, clean white explainer space) plus five mood palettes: bright day (default), warm evening, calm night, dramatic and clean explainer. Characters separate from backgrounds by colour, brightness and thin ink outlines (no rim strokes or halos). Objects are sized from character landmarks (chair near knee, table near hip/waist, door taller than an adult) and anchored to floor, wall, surface or hand; automated checks flag floating, intersecting, off-screen, out-of-scale and face-blocking props.
- **Original-content safeguards.** On-the-word caption reveal tied to estimated or supplied human-voice timing (`--word-reveal`, `--timing`), a stillness check that ignores camera drift/filters, a sameness check across previous projects, eleven story shapes, a creator contribution record, a pre-publish report (originality question, honest title/thumbnail, sensitive topics, licenses, made-for-kids and AI disclosure reminders) and safe defaults. Checks advise; they never guarantee monetization or legal safety. See [Content rules](docs/content-rules.md).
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
node scripts/make-cast-lineup.js # regenerate docs/previews/cast-lineup.png
npm run benchmark     # 1080p render speed
node scripts/build.js # rebuild dist/stickstudio.js after changing shared modules
```

Maintainer context lives in [`AGENTS.md`](AGENTS.md) and [`skills/stickstudio-maintainer/SKILL.md`](skills/stickstudio-maintainer/SKILL.md).

## Samples in this repo

| Project | Type | Preview |
|---|---|---|
| [`example-child-adventure-en`](projects/example-child-adventure-en/) | Bright child-friendly adventure, 16:9, word-reveal captions, setareh + kian | [preview.mp4](projects/example-child-adventure-en/output/preview.mp4) |
| [`example-night-mystery-en`](projects/example-night-mystery-en/) | Gentle night mystery, 9:16, night mood, tara + hossein | [preview.mp4](projects/example-night-mystery-en/output/preview.mp4) |
| [`example-persian-family-fa`](projects/example-persian-family-fa/) | Persian everyday family story, 9:16, woman + child + grandfather, RTL word reveal | [preview.mp4](projects/example-persian-family-fa/output/preview.mp4) |
| [`example-word-reveal-en`](projects/example-word-reveal-en/) | 16:9 narration-first explainer with on-the-word reveal | [preview.mp4](projects/example-word-reveal-en/output/preview.mp4) |
| [`example-agent-en`](projects/example-agent-en/) | Dialogue with minimal speech boxes (cafe, warm evening) | [preview.mp4](projects/example-agent-en/output/preview.mp4) |
| [`example-explainer-en`](projects/example-explainer-en/) | Situational problem/solution explainer with word reveal | [preview.mp4](projects/example-explainer-en/output/preview.mp4) |
| [`example-animation-en`](projects/example-animation-en/) | Pure animation, no text | [preview.mp4](projects/example-animation-en/output/preview.mp4) |
| [`example-agent-fa`](projects/example-agent-fa/) | Narration-first Persian RTL, verbatim word-reveal captions | [preview.mp4](projects/example-agent-fa/output/preview.mp4) |
| [`example-preview-en`](projects/example-preview-en/) | Presentation EN, clean explainer mood | [preview.mp4](projects/example-preview-en/output/preview.mp4) |
| [`example-preview-fa`](projects/example-preview-fa/) | Presentation فارسی, clean explainer mood | [preview.mp4](projects/example-preview-fa/output/preview.mp4) |
| [`example-childhood-amnesia`](projects/example-childhood-amnesia/) | Golden bilingual context guide (418 s) | [EN preview](projects/example-childhood-amnesia/output/preview.mp4) · [FA preview](projects/example-childhood-amnesia/output/preview-fa.mp4) |
| [`example-story-continuity`](projects/example-story-continuity/) | Story continuity and motif carry-over | [preview.mp4](projects/example-story-continuity/output/preview.mp4) |
| [`example-action-showcase`](projects/example-action-showcase/) | Action showcase | [preview.mp4](projects/example-action-showcase/output/preview.mp4) |
| [`theme-demos`](projects/theme-demos/) | Three theme stills + contrast audit | [PNGs](projects/theme-demos/) |

MIT licensed. License inventory: [`docs/licenses.md`](docs/licenses.md) · Third-party notices: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
