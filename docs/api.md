# API

## CLI

New commands: `compose <script.json>`, `create --narration <file>`, `create --director <file>`, `asset search`, `asset add`, `scene-edit <id> <sceneId> --edit/--nudge/--delete/--op`, and `create --mode animation|dialogue|explainer|presentation` with `--captions/--no-captions`, `--popups/--no-popups`, `--bubbles/--no-bubbles`, `--text/--no-text`. Full reference: [`agent-tools.md`](agent-tools.md), [`modes.md`](modes.md), [`studio.md`](studio.md), and the skill `skills/stickstudio/references/cli.md`. (`npm run studio -- ...`)

| Command | Purpose |
|---|---|
| `create "<prompt>" [--auto] [--lang en\|fa] [--duration 10m\|12m\|15m\|20m] [--style ...] [--id id] [--preview]` | One-prompt wizard. `--auto` plans immediately. |
| `create --context <file> [--auto] [--duration ...] [--lang ...] [--id id]` | Context-guide mode (reconciles duration if requested). |
| `answer <id> --set duration=12m --lang fa ...` / `--auto` | Answer wizard questions; `--auto` fills defaults/plans. |
| `confirm <id> [--title ..] [--duration ..] [--style ..] [--plan] [--auto]` | Confirm/edit the brief. |
| `plan <id> [--auto] [--mock]` | Story → scenes → compile → validate → storyboard. |
| `preview <id> [--seconds 20] [--lang fa] [--accept] [--workers N]` | First ~20 s MP4 + preview review packet. |
| `accept-preview <id>` | Mark preview accepted (manual gate). |
| `render <id> [--auto] [--accept] [--workers N] [--preset fast\|medium] [--crf 19]` | Full film, ffprobe verify, review packet. |
| `render-scene <id> <sceneId>` | One scene clip. |
| `revise-scene <id> <sceneId> [--render]` / `regenerate-scene` | Regenerate one scene (guide rebuild or alternate direction). |
| `localize <id> --lang fa [--preview] [--render]` | Switch active locale for bilingual projects. |
| `status <id>` · `list` · `brief <id>` · `review <id>` | Project inspection. |
| `parse-context <file>` | Parse/summarize/validate a context guide. |
| `doctor` · `benchmark [--frames N]` | Environment probes and 1080p speed measurement. |

All commands accept `--json` for machine-readable output. `--mock` forces the offline planner (also default with no API key).

## CommonJS API

`studio.compose(script, opts)`, `studio.applySceneEdit(id, sceneId, ops)` (supports `shot-add`, `shot-update`, `shot-delete`, `camera-set` plus element edits)
`video.camera-plan` (presets/framing/projection/validation helpers), `video.draw.camera` (legacy keyframes + shot evaluation), `studio.addAsset(id, opts)`, `studio.saveSceneRevision(...)`; `video.composer.compileDirector`, `video.narration.buildNarrationScenes`, `video.layout.resolveSceneLayout`, `video.locations.environmentProps`, `video.modes.resolveFeatures`, `video.bidi.layoutLine`.

```js
const StickStudio = require('stickstudio'); // or require('./index.js')
const { studio, video } = StickStudio;

const r = await studio.create({ prompt: 'Why habits defeat us', auto: true, id: 'my-film' });
// r.projectId, r.ok, r.brief, r.plan
await studio.preview('my-film', { seconds: 20, accept: true });
const film = await studio.render('my-film', { auto: true, workers: 4 });
console.log(film.output, film.verification.ok);

// Context guide:
const g = await studio.create({ contextPath: 'docs/examples/childhood-amnesia.md', auto: true, id: 'amnesia' });
await studio.localize('amnesia', { locale: 'fa' });

// Pure functions:
const guide = video.context.parse.parseContextGuide(md);
const compiled = video.compileScene(sceneJson, { fps: 30 });
video.render.frame.renderSceneFrame(ctx, compiled, t, video.theme.get('ink-paper'), 'fa', { width: 1920, height: 1080 });
```

Other methods: `studio.answer(id, answers, opts)`, `studio.confirmBrief(id, edits)`, `studio.planProject(id, opts)`, `studio.renderScene(id, sceneId, opts)`, `studio.reviseScene(id, sceneId, patch)`, `studio.regenerateScene(id, sceneId, opts)`, `studio.acceptPreview(id)`, `studio.status(id)`, `studio.list()`, `studio.load(id)`, `studio.briefSummary(brief)`, `studio.doctor()`.

Node entry: `index.js`; browser bundle entry: `src/index.js` + `src/video/browser-api.js` (`StickStudio.video`).

## HTTP API

New endpoints: `POST /api/compose`, `/api/scene/save`, `/api/scene/edit`, `/api/asset/add`; project payloads include full scenes, mode/features and asset URLs. See [`studio.md`](studio.md). (local studio server)

`npm run start` → `http://127.0.0.1:4173/studio` (also `/` legacy viewer, `/projects/...` artifacts).

- `GET /api/health` · `GET /api/projects` · `GET /api/themes` · `GET /api/project/:id` → project + compiled scenes + outputs/review links · `GET /api/status/:id`
- `POST /api/create` `{prompt|context|contextPath, auto, locale, duration, style, ...}` → wizard result
- `POST /api/answer` `{id, answers, auto}` · `POST /api/confirm` `{id, edits, plan}`
- `POST /api/preview` `{id, seconds, workers, locale}` → `{jobId}`; `POST /api/render` same → `{jobId}`
- `GET /api/job/:jobId` → `{status: running|done|failed, result}`
- `POST /api/localize` `{id, locale}` · `POST /api/regenerate-scene` `{id, sceneId}`

Jobs spawn the CLI in the background; the UI polls `GET /api/job/:jobId`.

## Environment

- `OPENAI_API_KEY` / `STICKSTUDIO_LLM_API_KEY`, `OPENAI_BASE_URL` / `STICKSTUDIO_LLM_BASE_URL`, `OPENAI_MODEL` / `STICKSTUDIO_LLM_MODEL` — optional text-only OpenAI-compatible provider.
- `FFMPEG` / `FFPROBE` — binary overrides.
- `STICKSTUDIO_PROJECTS_DIR` — project root override (default `./projects`).
- `PORT` / `HOST` — server bind (default `127.0.0.1:4173`).
- `STICKSTUDIO_DEBUG=1` — stack traces on CLI errors.

## Schemas

Runtime validator: `src/video/schema.js` (dependency-free JSON-Schema subset). Schemas in `schemas/`: `brief`, `context`, `scene`, `story`, `project`, `graph`, `vector`, `timeline`, `theme` (`*.schema.json`).

## HTTP/proxy note

If your shell sets `HTTP_PROXY`, curl to `127.0.0.1` may need `--noproxy '*'`; browsers normally bypass localhost.
