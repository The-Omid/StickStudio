# Quickstart

StickStudio turns one prompt or one Markdown context guide into a silent 1920×1080, 30 fps stickman film (10–20 min class) with English and Persian text. No audio, no image/video models, no paid APIs.

## 0. Install & verify

```bash
npm install
npm run doctor
npm test
```

`npm run doctor` checks Node ≥ 18, ffmpeg/ffprobe, `@napi-rs/canvas`, bundled OFL fonts, and a real Persian connected-shaping probe. `npm test` builds the browser bundle, keeps the legacy `.miobject` viewer smoke test, and runs the full suite.

## 1. One-prompt film (auto mode)

```bash
npm run studio -- create "Why habits defeat us and how to build focus" --auto --id my-habits
npm run studio -- preview my-habits --seconds 20 --accept
```

`create --auto` writes `brief.json`, `story.json`, `scenes/`, `storyboard.html`, `review/validation.json`, and `checkpoint.json` under `projects/<id>/`. It asks zero questions and records every auto-filled choice in `brief.assumptions`.

Render the full film and verify it with ffprobe:

```bash
npm run studio -- render my-habits --auto --workers 4
```

Output: `projects/my-habits/output/film.mp4` — H.264, 1920×1080, 30 fps, `yuv420p`, `+faststart`, **no audio stream**. Review packet: `projects/my-habits/review/film-review.html`.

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

Open `http://127.0.0.1:4173/studio` for the wizard + live Canvas2D preview (same `renderSceneFrame` as the Node renderer) + review links. The legacy `.miobject` viewer stays at `http://127.0.0.1:4173/`.

## 5. Revision and localization

```bash
npm run studio -- revise-scene amnesia s03 --render
npm run studio -- localize amnesia --lang fa --preview --accept
npm run studio -- status amnesia
```

Scene revisions are saved to `scenes/<id>.json` and recompiled; other scenes are untouched.

## 6. Offline guarantee

Without `STICKSTUDIO_LLM_API_KEY`/`OPENAI_API_KEY`, the deterministic mock planner produces complete validated projects. With a key, the text-only OpenAI-compatible adapter is used for the outline and falls back to the deterministic planner on any failure. No code from LLM output is executed.
