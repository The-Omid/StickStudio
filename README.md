# StickStudio

**One prompt or context guide → a finished silent stickman film.** Deterministic 2D animation, 1920×1080, 30 fps, English + Persian, no audio, no image/video generation models.

[Repo](https://github.com/The-Omid/StickStudio) · [Quickstart](docs/quickstart.md) · [API](docs/api.md) · [Docs](docs/README.md) · [MIT](LICENSE)

## Preview — three visual directions

Click any image to watch the 20-second 1080p preview (MP4, silent).

| **Midnight Glass** — cinematic night | **Ink & Paper** — warm editorial | **Signal Pop** — bold data poster |
|:---:|:---:|:---:|
| [![Midnight Glass](projects/theme-demos/midnight-glass.png)](projects/example-preview-en/output/preview.mp4) | [![Ink & Paper](projects/theme-demos/ink-paper.png)](projects/example-childhood-amnesia/output/preview.mp4) | [![Signal Pop](projects/theme-demos/signal-pop.png)](projects/example-preview-fa/output/preview.mp4) |
| [▶ Watch English preview](projects/example-preview-en/output/preview.mp4) | [▶ Watch EN preview](projects/example-childhood-amnesia/output/preview.mp4) · [فارسی](projects/example-childhood-amnesia/output/preview-fa.mp4) | [▶ Watch فارسی preview (RTL)](projects/example-preview-fa/output/preview.mp4) |
| [Contact sheet](projects/example-preview-en/review/preview-contact-sheet.png) | [Contact sheet EN](projects/example-childhood-amnesia/review/preview-contact-sheet.png) · [FA](projects/example-childhood-amnesia/review/preview-fa-contact-sheet.png) | [Contact sheet](projects/example-preview-fa/review/preview-contact-sheet.png) |

**More previews:** [10-minute full-film preview (600 s plan)](projects/example-habits-e2e/output/preview.mp4) · [418 s guide expanded to 600 s](projects/example-childhood-amnesia-expanded/output/preview.mp4) · [Theme contrast audit](projects/theme-demos/contrast-audit.json)

The 10-minute full film (`600 s`, 18,000 frames) and caches are **not committed** (large). Re-render locally with:
`npm run studio -- render example-habits-e2e --auto --workers 4`

## What it does

- **Prompt → film:** `create "topic" --auto` parses topic/language/duration/style, plans story → chapters → scenes → beats, draws every frame procedurally, validates, and renders.
- **Context guide → high-fidelity film:** `create --context guide.md` anchors on your scenes, timings, bilingual text, goals, and every `Animation direction` bullet (53/53 covered in the golden fixture) and validates coverage.
- **Minimal wizard:** without `--auto` it asks only missing high-impact questions (≤4 first turn, ≤2 later), each with a default and an `auto` option. Everything auto-filled is recorded as assumptions.
- **Real animation:** fixed-bone stick rig, analytic 2-bone IK, planted-foot walk/run/sneak gaits, push/pull/press/grab/contact poses, expressive faces, scarf/hair secondary motion, contact shadows. No slideshows.
- **2026 design system:** 3 full themes as JSON StylePacks, editorial typography, minimal 2-line captions with word highlights, 20 archetypes, 39 emblems + bounded vector props, progressive diagrams/timelines/counters/puzzle/memory bars.
- **English + Persian:** LTR/RTL layout, Vazirmatn shaping, Persian digits, reading-time pacing (180 wpm EN / 160 wpm FA), glyph/contrast checks. Bilingual guides localize with no replanning.
- **Preview → review → full render:** 20 s preview plus contact sheet, keyframes, metrics, validation and HTML review packet. Final MP4 is ffprobe-verified (H.264, 1920×1080, 30 fps, `yuv420p`, exact packet count, duration, **0 audio streams**) before replacing output.
- **Optional text LLM only:** deterministic offline planner works with no API key; an OpenAI-compatible adapter returns JSON data only and falls back safely. No audio, image, video, or paid APIs.

## Quick start

```bash
git clone https://github.com/The-Omid/StickStudio.git && cd StickStudio
npm install
npm run doctor

# Prompt → 10-minute project (auto)
npm run studio -- create "Why habits defeat us and how to build focus" --auto --id my-film --duration 10m

# 20 s preview + review packet → full silent film
npm run studio -- preview my-film --seconds 20 --accept
npm run studio -- render my-film --auto --workers 4

# Context guide (bilingual EN + FA)
npm run studio -- create --context docs/examples/childhood-amnesia.md --auto --id amnesia
npm run studio -- preview amnesia --seconds 20 --accept
npm run studio -- preview amnesia --lang fa --seconds 20 --accept

# Browser studio (wizard + live 1080p preview)
npm run start   # → http://127.0.0.1:4173/studio
```

Requires Node ≥ 18, `ffmpeg` + `ffprobe`. `npm run doctor` checks runtime, fonts, Persian shaping, and encoders.
**Context guide format:** [`docs/context-guide.md`](docs/context-guide.md) · golden fixture [`docs/examples/childhood-amnesia.md`](docs/examples/childhood-amnesia.md) (8 scenes, 418 s, EN+FA, 53 directions + 12 sub-items).

## Samples in this repo

| Project | Theme | Contents |
|---|---|---|
| [`example-preview-en`](projects/example-preview-en/) | Midnight Glass | English prompt, 12 min plan, 20 s preview + review |
| [`example-preview-fa`](projects/example-preview-fa/) | Signal Pop | Persian prompt, RTL, 20 s فارسی preview + review |
| [`example-childhood-amnesia`](projects/example-childhood-amnesia/) | Ink & Paper | Golden context guide, 418 s, EN + FA previews, 53/53 coverage |
| [`example-childhood-amnesia-expanded`](projects/example-childhood-amnesia-expanded/) | Ink & Paper | Same guide expanded to 600 s (16 scenes, reconciliation map) |
| [`example-habits-e2e`](projects/example-habits-e2e/) | Midnight Glass | 10 min / 600 s / 24 scenes plan + preview; full film re-renders locally |
| [`theme-demos`](projects/theme-demos/) | all | Theme PNGs + contrast audit |

Full films, caches and film keyframes are git-ignored; previews, plans, storyboards, scenes, validation and preview review pages are kept. Committed preview MP4s are re-encoded at CRF 22 for repo size and re-verified.

## Docs

- [Quickstart](docs/quickstart.md) · [Concepts](docs/concepts.md) · [API](docs/api.md) · [Context guide](docs/context-guide.md)
- [Design](docs/design.md) · [Design system](docs/architecture/design-system.md) · [Architecture](docs/architecture.md) · [Quality](docs/quality.md)
- [Implementation log](docs/IMPLEMENTATION_LOG.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## Development

```bash
npm test              # bundle build + legacy viewer smoke + 31 tests
npm run verify:done   # tests + docs check + sample ffprobe/packet/audio checks
npm run benchmark     # 1080p render speed
```

31/31 tests pass; `verify:done` passes 66/66 checks. Maintainer context for future changes: [`AGENTS.md`](AGENTS.md) and [`skills/stickstudio-maintainer/SKILL.md`](skills/stickstudio-maintainer/SKILL.md).

MIT licensed. Third-party notices and OFL font licenses: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
