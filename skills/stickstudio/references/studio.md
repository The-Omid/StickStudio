# Lightweight Studio

`npm run start` → open `http://127.0.0.1:4173/studio`. The legacy viewer stays at `/`.

## What it does
- **Projects sidebar** — open any agent-created project.
- **New project** — minimal, clear form: input type (prompt / complete narration / Director script JSON), text box, mode cards with plain descriptions, language, optional duration (Auto by default), theme, and three opt-in on-screen text checkboxes whose defaults follow the mode. No excessive defaults or hidden sections.
- **Responsive grid** — sticky sidebar/inspector on desktop, stacked on tablet/phone.
- **Live preview** — selected scene rendered with the shared `renderSceneFrame` (same visuals as the movie); Play/pause and scrub; scene selector; preview language selector; preview seconds/workers.
- **Elements inspector** — small fixes without re-planning:
  - edit text cues (content/start/end/font)
  - edit speech boxes (text/speaker/start/end/font)
  - nudge any text cue, bubble, presentation item or prop with arrow buttons (writes x/y and locks the manual layout)
  - edit pop-up/image text, x/y/w/h, start/duration
  - edit prop position/scale, actor expression/x/y, delete elements
  - add an image by URL (optional network; uses the same asset importer)
  - Save changes (validates and recompiles; errors shown inline) or Revert.
- **Project settings** — title, logline, language, theme, optional duration override.
- **Elements tools** — scene font selector and scene duration, add text cue / speech box / pop text / prop, add image by URL; per-element font selector (built-in + custom fonts); **Camera shots** panel (shot type, target actor, start, move, optional zoom, follow, View, Add/Delete) with live preview through the shared camera renderer.
- **Outputs** — Render preview (20 s default, ultrafast), Render full film; dirty edits are auto-saved first so preview works after changes; progress status, embedded previews, review/storyboard links.
- **Saving** — auto-repairs longer text timing, scene/brief duration, textless state, causal actions, manual layout collisions; shows exact validation errors inline if something still cannot fit.
- **RTL/Persian** — text fields use `dir="auto"`, the Vazirmatn font is loaded, and the live preview uses the shared bidi renderer; Persian punctuation and mixed Persian/English/numbers display correctly everywhere in the studio and rendered output.

## Server API (used by studio and scripts)
`GET /api/health`, `/api/projects`, `/api/themes`, `/api/project/:id`, `/api/job/:jobId`, `/api/status/:id`.
`GET /api/fonts` (custom font list for the Font selectors).
`POST /api/create` (accepts prompt/context/narration/director + mode/features), `/api/compose`, `/api/answer`, `/api/confirm`, `/api/plan`, `/api/preview`, `/api/render`, `/api/scene/save`, `/api/scene/edit`, `/api/asset/add`, `/api/localize`, `/api/regenerate-scene`.

## CLI equivalents
- Edit: `scene-edit <id> <sceneId> --edit text:s01-t1:text="…" --nudge presentation:s01-p1:40:-20 --delete prop:s01-tree-1`
- Full JSON: `scene-edit <id> <sceneId> --scene-json scene.json`
- Settings: `confirm <id> --title "…" --lang fa --theme ink-paper`
- Preview/render: `preview`/`render` commands.

## Keeping it lightweight
No build step, no framework, no new dependencies. One HTML file plus existing server/core APIs; preview uses the existing browser bundle `dist/stickstudio.js` (rebuild with `node scripts/build.js` after changing shared modules).
