# StickStudio

**Text prompt or context guide → finished silent stickman film.** StickStudio is a CommonJS + HTML animation studio that turns one idea into a deterministic, procedurally drawn 1920×1080, 30 fps animation (10–20 minute class) with English and Persian text. No audio, no image/video generation models, no paid APIs.

[![Node 18+](https://img.shields.io/badge/Node.js-18%2B-3c873a?style=flat-square)](https://nodejs.org/) [![Silent film](https://img.shields.io/badge/audio-none-5eead4?style=flat-square)](#silent-by-design) [![1920×1080 · 30fps](https://img.shields.io/badge/1920%C3%971080-30fps-fbbf24?style=flat-square)](#films) [![English + فارسی](https://img.shields.io/badge/EN%20%2B%20%D9%81%D8%A7%D8%B1%D8%B3%DB%8C-RTL-8b9cf9?style=flat-square)](#languages) [![License MIT](https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square)](LICENSE)

Repository: **https://github.com/The-Omid/StickStudio**

---

## Preview demos

Click a contact sheet to play the 20-second 1080p preview (H.264, silent).

### Midnight Glass — one-prompt film (English)

[![Midnight Glass preview contact sheet](projects/example-preview-en/review/preview-contact-sheet.png)](projects/example-preview-en/output/preview.mp4)

> `npm run studio -- create "Why habits defeat us and how to build focus" --auto --id example-preview-en --style midnight-glass`
> 12-minute project (28 scenes, 720 s) → 20 s preview. [Storyboard](projects/example-preview-en/storyboard.html) · [Preview review](projects/example-preview-en/review/preview-review.html)

### Signal Pop — Persian prompt, RTL (فارسی)

[![Signal Pop Persian preview contact sheet](projects/example-preview-fa/review/preview-contact-sheet.png)](projects/example-preview-fa/output/preview.mp4)

> `npm run studio -- create "مفهوم اصلی: چرا عادت‌ها ما را شکست می‌دهند؟ یک انیمیشن ۱۲ دقیقه‌ای بساز" --auto --id example-preview-fa --style signal-pop`
> Persian typography (Vazirmatn), Persian digits, RTL layout, localized on-screen labels.

### Ink & Paper — context-guide film (bilingual)

[![Ink & Paper context guide preview](projects/example-childhood-amnesia/review/preview-contact-sheet.png)](projects/example-childhood-amnesia/output/preview.mp4) · [Persian preview (preview-fa.mp4)](projects/example-childhood-amnesia/output/preview-fa.mp4) · [FA contact sheet](projects/example-childhood-amnesia/review/preview-fa-contact-sheet.png)

> `npm run studio -- create --context docs/examples/childhood-amnesia.md --auto --id example-childhood-amnesia`
> Golden fixture: 8 scenes, 418 s, English + Persian, **53/53 direction bullets mapped**, 0 unmapped. Both languages render from the same scenes — no replanning.

### 10-minute full film (local full render)

[![10-minute film preview](projects/example-habits-e2e/review/preview-contact-sheet.png)](projects/example-habits-e2e/output/preview.mp4)

> `example-habits-e2e` is a complete 10-minute (600 s, 18,000 frames) film. The large full MP4 (~185 MB with the sample `ultrafast` preset) and render caches are intentionally **not committed**; the 20 s preview, storyboard, scenes, story, validation and frame metrics are. Re-render the full film locally with:
> `npm run studio -- render example-habits-e2e --auto --workers 4`
> Verified output: 1920×1080, 30 fps, H.264, `yuv420p`, 18,000 packets, 600.000 s, 0 audio streams.

### Theme gallery

| Midnight Glass | Ink & Paper | Signal Pop |
|---|---|---|
| ![Midnight Glass](projects/theme-demos/midnight-glass.png) | ![Ink & Paper](projects/theme-demos/ink-paper.png) | ![Signal Pop](projects/theme-demos/signal-pop.png) |

Also see [`projects/example-childhood-amnesia-expanded`](projects/example-childhood-amnesia-expanded/) — a 418 s guide expanded to 600 s with 8 structured new causal scenes and a recorded reconciliation map.

---

## What it does

- **One prompt → film**: `create "topic" --auto` parses topic, language, duration, and style; plans a story with acts → chapters → scenes → beats; draws every frame procedurally; validates; renders with ffmpeg.
- **Context guide → high-fidelity film**: `create --context guide.md` anchors on your scenes, time ranges, bilingual text, goals, and `Animation direction` bullets. Every direction bullet is mapped to a concrete beat/presentation/prop/camera/text target and coverage is validated.
- **Minimal-question wizard**: without `--auto`, asks only missing high-impact fields (first turn ≤ 4, later ≤ 2). Every question has a default and an `auto` option; the rest is auto-filled and recorded in `brief.assumptions`.
- **Deterministic 2D stickman animation**: fixed-bone rig, analytic 2-bone IK, planted-foot walk/run/sneak gait, contact poses (push/pull/lift/carry/press/grab/place/fall/recover…), pose library, blinking/expressive faces, scarf/hair secondary motion, contact shadows. No slideshows.
- **2026 design system**: three full StylePacks (`midnight-glass`, `ink-paper`, `signal-pop`) as JSON data; editorial typography; 2-line minimal captions; 20 layout archetypes; 39 original emblems + bounded data-only vector props; progressive presentation elements (cards, diagrams, timelines, counters, puzzle, memory bar, mirror, split, bridge, iceberg, takeaway).
- **English + Persian**: LTR/RTL layout, Vazirmatn shaping, Persian digits, mixed text, reading-time model (180 wpm EN / 160 wpm FA), glyph coverage checks. Bilingual context guides localize without rebuilding.
- **Preview → review → full render**: 20 s preview first, with contact sheet, keyframes, frame metrics, validation report and HTML review packet. Full render verifies the encoded MP4 with ffprobe (codec, dimensions, fps, pixel format, packet count, duration, **zero audio**) and only then atomically replaces the output.
- **Resumable and cacheable**: per-scene content-hash segments, worker pool, `checkpoint.json`; failed/truncated renders never overwrite a good file.
- **Offline-testable**: deterministic mock planner works with no API key; an optional text-only OpenAI-compatible LLM adapter (JSON only, schema validated, redacted, retried) improves prose and falls back safely. No image/video/audio models anywhere.

## Quick start

```bash
git clone https://github.com/The-Omid/StickStudio.git
cd StickStudio
npm install
npm run doctor
```

```bash
# 1) One-prompt project (10-minute class), auto mode
npm run studio -- create "Why habits defeat us and how to build focus" --auto --id my-film --duration 10m

# 2) 20-second preview + review packet
npm run studio -- preview my-film --seconds 20 --accept

# 3) Full silent film + ffprobe verification
npm run studio -- render my-film --auto --workers 4
```

```bash
# Context-guide mode (bilingual fixture)
npm run studio -- create --context docs/examples/childhood-amnesia.md --auto --id amnesia
npm run studio -- preview amnesia --seconds 20 --accept
npm run studio -- preview amnesia --lang fa --seconds 20 --accept   # Persian from same scenes
```

```bash
# Interactive minimal-question wizard
npm run studio -- create "Focus and deep work"

# Browser studio (wizard + live 1080p preview + review links)
npm run start
# → http://127.0.0.1:4173/studio     (legacy .miobject viewer remains at /)
```

Requirements: Node.js ≥ 18, ffmpeg + ffprobe on PATH, and `npm install` (adds `@napi-rs/canvas`). `npm run doctor` verifies everything including a real Persian shaping probe.

Outputs live in `projects/<id>/`: `brief.json`, `story.json`, `scenes/`, `storyboard.html`, `review/`, `output/`, `checkpoint.json`. See [Quickstart](docs/quickstart.md).

## Context guides

A context guide is Markdown: global metadata, timed scenes, bilingual text blocks, `Animation direction` bullets, pacing/emotion notes. The format contract is [`docs/context-guide.md`](docs/context-guide.md); the golden example is [`docs/examples/childhood-amnesia.md`](docs/examples/childhood-amnesia.md) (8 scenes, 418 s, EN+FA, 53 top-level directions + 12 sub-items). Audio/music notes in a guide become pacing/energy metadata only — no audio is ever rendered.

If a requested duration differs from the guide total, StickStudio reconciles explicitly: **expand** with new structured causal scenes or **compress** scene durations; anchors and direction coverage are preserved and the mapping is stored in `story.reconciliation` / `contextGuide.reconciliation`. `example-childhood-amnesia-expanded` shows 418 s → 600 s expansion.

## Languages

| | English (`en`) | Persian (`fa`) |
|---|---|---|
| Direction | LTR | RTL, mirrored layout |
| Fonts | Poppins Bold / SemiBold (OFL) | Vazirmatn Regular/SemiBold/Bold (OFL) |
| Digits | Latin | Persian (۰۱۲۳۴۵۶۷۸۹) |
| Reading pace | 180 wpm default | 160 wpm default |
| Typography gate | fit ≤ 2 lines, glyph coverage, contrast ≥ 4.3:1 | same + shaping probe (`npm run doctor`) |

Single-language prompt projects can be created in either language with `--lang`; bilingual context guides localize instantly with `localize <id> --lang fa`.

## Sample projects (in this repo)

| Project | Input | Theme | What's inside |
|---|---|---|---|
| [`example-preview-en`](projects/example-preview-en/) | English prompt, 12 min | midnight-glass | 28 scenes, 20 s preview MP4, contact sheet, review packet, storyboard |
| [`example-preview-fa`](projects/example-preview-fa/) | Persian prompt, 12 min | signal-pop | RTL Persian film, 20 s preview, review packet, storyboard |
| [`example-habits-e2e`](projects/example-habits-e2e/) | English prompt, 10 min | midnight-glass | 24 scenes / 600 s plan + preview + full-render config & validation (full MP4 + cache ignored; render locally) |
| [`example-childhood-amnesia`](projects/example-childhood-amnesia/) | Golden context guide, 418 s | ink-paper | 8 scenes, EN + FA previews, 53/53 direction coverage, 12 sub-items, bilingual localization |
| [`example-childhood-amnesia-expanded`](projects/example-childhood-amnesia-expanded/) | Same guide, requested 600 s | ink-paper | 16 scenes, expansion reconciliation map, 20 s preview |
| [`theme-demos`](projects/theme-demos/) | Reference scene at t=2.6 s | all three | Static 1920×1080 PNG per theme + contrast audit |

Full films, caches, and film keyframes are git-ignored (see `.gitignore`); previews, plans, storyboards, validation, preview review pages, preview MP4s and contact sheets are kept. Committed preview MP4s are re-encoded at CRF 22 (`veryfast`) from the rendered previews to keep the repository light (the live pipeline default is CRF 19; frame counts, duration, resolution, fps and zero-audio are re-verified).

## How it works

```text
Prompt / Context guide (.md)
   → context/parse + normalize (+ signals, coverage)
   → wizard/questions → brief.json (approval + assumptions)
   → planner (offline deterministic blueprint planner OR optional text-LLM outline + fallback)
   → story.json + scenes/<id>.json (SceneSpec)
   → scene/dsl (strict validation) → scene/compile (timeline, targets, camera, effects)
   → validate.js (schema, IK, contacts, gait, text fit, reading time, contrast, motion, coverage, continuity)
   → preview (~20 s) + review packet → preview gate
   → full render (per-scene content-hash segments, worker pool, ffmpeg concat)
   → verify.js (ffprobe packet counts, codec, yuv420p, 30 fps, 0 audio, duration) → atomic replace
```

The **same** `renderSceneFrame(ctx, compiled, t, theme, locale)` runs in the browser preview and the Node exporter. The only optional AI dependency is a text LLM returning JSON — it never produces code, images, video, or audio.

## Documentation

- [Quickstart](docs/quickstart.md) — install → doctor → create → preview → render
- [Concepts](docs/concepts.md) — brief, chapter, scene, beat, action, locale, theme, reading clock
- [Context guide format](docs/context-guide.md) — input contract + golden fixture
- [API](docs/api.md) — CLI, CommonJS API, HTTP API, env vars, schemas
- [Design](docs/design.md) — rig, motion, typography, themes ([detailed design system](docs/architecture/design-system.md))
- [Architecture](docs/architecture.md) — module map, data flow, LLM protocol, extension points
- [Quality & evidence](docs/quality.md) — gates, metrics, review artifacts, honest limits
- [Implementation log](docs/IMPLEMENTATION_LOG.md) — decisions, assumptions, benchmarks
- [Third-party notices](THIRD_PARTY_NOTICES.md) — MIT reference, OFL fonts
- Analysis of references: [skill analysis](docs/analysis/skill-analysis.md), [pattern map](docs/analysis/pattern-map.md), [combined methods](docs/analysis/combined-methods.md), [context-guide analysis](docs/analysis/context-guide-analysis.md), [environment audit](docs/analysis/environment-audit.md), [stack decision](docs/analysis/stack-decision.md)

## CLI at a glance

| Command | What it does |
|---|---|
| `create "<prompt>" [--auto] [--lang en\|fa] [--duration 10m\|12m\|15m\|20m] [--style ...]` | One-prompt wizard (auto plans immediately) |
| `create --context <file> [--auto] [--duration ...]` | Context-guide mode with explicit reconciliation |
| `answer <id> --set key=value ...` / `confirm <id> [--plan]` | Minimal-question wizard + brief confirmation |
| `plan <id>` · `preview <id> [--lang fa] [--accept]` | Plan/validate · render 20 s preview + review packet |
| `render <id> [--auto] [--workers 4] [--preset medium\|fast\|veryfast\|ultrafast]` | Full film + ffprobe verification + review packet |
| `render-scene <id> <sceneId>` · `revise-scene <id> <sceneId>` | Single scene clip · regenerate one scene |
| `localize <id> --lang fa [--preview] [--render]` | Localize bilingual projects without replanning |
| `status <id>` · `list` · `review <id>` · `brief <id>` | Inspect project state/artifacts |
| `parse-context <file>` · `doctor` · `benchmark` | Guide parser · environment probe · 1080p speed test |

All commands accept `--json`. Run `npm run studio -- --help` for flags.

## Programmatic API

```js
const StickStudio = require('./index.js'); // or require('stickstudio')
const { studio } = StickStudio;

await studio.create({ prompt: 'Why habits defeat us', auto: true, id: 'my-film', durationSec: 600 });
await studio.preview('my-film', { seconds: 20, accept: true });
const film = await studio.render('my-film', { auto: true, workers: 4 });
console.log(film.output, film.verification.ok, film.verification.info.packetCount);
```

Pure engine: `StickStudio.video` (planner, compiler, rig, draw, frame renderer, context parser, registries, validators). Browser bundle: `dist/stickstudio.js` (rebuilt by `npm run build`; legacy viewer smoke test included in `npm test`).

## Silent by design

There is no audio pipeline. Schema/DSL reject audio/voice/music fields, prompts forbid them, the ffmpeg encoder passes `-an`, and every render is ffprobe-verified to contain **0 audio streams**. Pacing/emotion notes become holds, reveals and camera energy only.

## Tests, quality & benchmarks

```bash
npm test             # bundle build + legacy viewer smoke test + 31 engine/pipeline tests
npm run verify:done   # tests + docs link check + sample artifact & ffprobe verification
npm run doctor       # Node, ffmpeg, canvas, fonts, Persian shaping
npm run benchmark    # measured 1080p frame speed
```

- 31/31 tests pass (unit + integration + ffprobe + preview gate + review packet + HTTP studio API + LLM adapter against fake server).
- 1080p frame render after optimization: ~59 ms/frame single process (~17 fps). Full 10-minute film (18,000 frames) verified: H.264, 1920×1080, 30 fps, `yuv420p`, 18,000 packets, 600.000 s, 0 audio.
- Automated checks are evidence, not visual approval. The review packet explicitly states this; contact sheets and keyframes are provided for human review.

## Contributing / future updates

- Read [`AGENTS.md`](AGENTS.md) and the maintainer skill [`skills/stickstudio-maintainer/SKILL.md`](skills/stickstudio-maintainer/SKILL.md) before changing anything.
- Keep changes deterministic, silent, data-driven, and covered by tests. Adding a theme, prop, action, locale, or provider should not require editing renderer internals.
- Do not commit caches or full movies. Previews are tracked.

## License

MIT (see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for Stickman-Studio MIT attribution, reference-skill note, and OFL font licenses).
