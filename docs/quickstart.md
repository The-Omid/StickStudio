# Quickstart

StickStudio turns a prompt, a complete narration/source text, a DirectorScript, or a context guide into a 16:9 or vertical 9:16, 30 fps film with sound on by default (no human voice): pure animation, dialogue with speech bubbles, visual explainer, or presentation. No human voice/TTS, no image/video models, no paid APIs; sound is synthesized offline by default and can be disabled.

## 0. Install & verify

```bash
npm install
npm run doctor
npm test
```

`npm run doctor` checks Node ≥ 18, ffmpeg/ffprobe, `@napi-rs/canvas`, bundled OFL fonts, and a real Persian connected-shaping probe. `npm test` builds the browser bundle, keeps the legacy `.miobject` viewer smoke test, and runs the full suite.

## 1. Prompt → film (modes; nothing invented by default)

```bash
# Visual explainer (default for topics: no captions/pop-ups invented)
npm run studio -- create "A friend helps Alex take one small step in a park" --mode explainer --auto --id my-story
npm run studio -- preview my-story --seconds 20 --accept --preset ultrafast

# Dialogue with minimal speech boxes (quoted lines or "Name: line")
npm run studio -- create "Alex: I feel stuck today. | Sam: Take one small step." --mode dialogue --auto --id my-talk

# Presentation (explicitly requests pop-ups/captions)
npm run studio -- create "Why habits defeat us" --mode presentation --auto --id my-slides --duration 10m
```

`create --auto` writes `brief.json`, `story.json`, `scenes/`, `storyboard.html`, `review/validation.json`, and `checkpoint.json` under `projects/<id>/`. Auto-filled choices are recorded as assumptions. See [`usage-guide.md`](usage-guide.md) for the complete ordered guide (studio → CLI → narration → dialogue → DirectorScript → skill → assets → custom fonts → editing).

## 1b. Narration-first (full narration or teaching material)

```bash
npm run studio -- create --narration narration.md --lang fa --auto --id my-narration
npm run studio -- preview my-narration --seconds 20 --accept --preset ultrafast
```

Captions follow the supplied text verbatim and in order; duration is estimated from reading rate and the full video is built to that length (no padding/rewriting). Add `--popups` to show source headings as pop-ups.

## 1c. Agent-composed DirectorScript & optional assets

```bash
npm run studio -- compose script.json --id my-composed --preview --seconds 20 --preset ultrafast
npm run studio -- asset search "park bench illustration" --json
npm run studio -- asset add my-composed --url "https://…/photo.png" --scene s01 --frame polaroid --ken-burns
```

See [`agent-tools.md`](agent-tools.md) and [`modes.md`](modes.md).

## 1d. Custom fonts

Put font files in `assets/fonts/custom/` and reference the name (e.g. `"font": "MyFont"` in a scene or text/bubble/pop-up item, `scene-edit ... --edit text:s01-t1:font=MyFont`, or pick it in the studio). Node render and browser preview both register the folder automatically; `npm run doctor` lists custom fonts.

Render the full film and verify it with ffprobe:

```bash
npm run studio -- render my-habits --auto --workers 4
```

Output: `projects/my-habits/output/film.mp4` — H.264, project resolution (1920×1080 or 1080×1920), 30 fps, `yuv420p`, `+faststart`, **AAC 48 kHz stereo when sound is on** (`--no-audio` gives zero audio streams). Review packet: `projects/my-habits/review/film-review.html`.

## 2. Context-guide film (high fidelity)

```bash
npm run studio -- create --context docs/examples/childhood-amnesia.md --auto --id amnesia
npm run studio -- preview amnesia --seconds 20 --accept
# Persian preview from the same bilingual scenes (no re-planning):
npm run studio -- preview amnesia --lang fa --seconds 20 --accept
```

The golden guide parses to 8 scenes, 418 s, `en` + `fa`, 53 top-level direction bullets + 12 sub-items, and every bullet maps to a concrete beat/presentation/prop/camera target (`coverage.unmapped === 0`).

## 3. Minimal-question wizard (interactive)

```bash
npm run studio -- create "Focus and deep work"
```

Only missing high-impact fields are asked (first turn ≤ 4 questions, later ≤ 2). Every question has a default and an `auto` option. Answers are recorded; low-impact choices are auto-filled as assumptions. Confirm the compact brief, then choose whether to plan and render the 20 s preview.

Non-interactive alternative:

```bash
npm run studio -- answer my-film --set duration=12m --set language=en
npm run studio -- confirm my-film --plan --auto
```

## 4. Browser studio

```bash
npm run start
```

Open `http://127.0.0.1:4173/studio` for the lightweight studio: clear new-project settings (input, mode, language, theme, opt-in text), live scene preview via the shared renderer, element inspector for text edits/nudges/deletes, preview/full render buttons and outputs. Details: [`studio.md`](studio.md). The legacy `.miobject` viewer stays at `/`.

## 5. Revision and localization

```bash
npm run studio -- revise-scene amnesia s03 --render
npm run studio -- localize amnesia --lang fa --preview --accept
npm run studio -- status amnesia
```

Scene revisions are saved to `scenes/<id>.json` and recompiled; other scenes are untouched.

## 6. Offline guarantee

Without `STICKSTUDIO_LLM_API_KEY`/`OPENAI_API_KEY`, the deterministic mock planner produces complete validated projects. With a key, the text-only OpenAI-compatible adapter is used for the outline and falls back to the deterministic planner on any failure. No code from LLM output is executed.
