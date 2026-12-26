# Lightweight Studio

`npm run start` → `http://127.0.0.1:4173/studio` (legacy viewer at `/`). No new dependencies; one HTML file + existing server/core APIs.

- **New project**: choose input (prompt / complete narration / Director script JSON), mode cards (Animation, Dialogue, Explainer, Presentation), language, optional duration (Auto by default), theme, and only three opt-in text checkboxes (captions, pop-ups, speech bubbles) whose defaults follow the mode.
- **Projects**: open agent-created projects from the sidebar.
- **Live preview**: shared `renderSceneFrame` (identical to rendered film), play/pause, scrubber, scene tabs, locale switch, cached backgrounds, loaded image assets.
- **Elements inspector**: scene font and duration, add text cue / speech box / pop text / prop, **Camera shots** (shot preset, target actor, start, move, optional zoom, follow, View settled shot, Add/Delete) with live shared-renderer preview; edit captions, speech boxes (speaker/text/timing/font), pop-ups/images (text/position/timing/font), props and actors; per-element font selectors (built-in + custom fonts); nudge elements with arrows (sets `lockedLayout`); delete elements; add an image URL. Save auto-repairs timings/textless/causal actions/layout collisions and validates; errors list inline; changes reload accurately; Revert restores.
- **Project settings**: title, logline, language, theme, optional duration override.
- **Outputs**: Render preview (default 20 s, ultrafast) and Render full film (worker selector); dirty edits are auto-saved first so preview always works after changes; progress polling, embedded preview/film video, review and storyboard links.
- **Responsive grid**: sticky sidebar/inspector on desktop, clear grid spacing, stacked layout on tablet/phone with full-width controls.
- **Persian/RTL**: inputs use `dir="auto"` and Vazirmatn; live preview goes through the bidi renderer (same as output video).

## HTTP API (for scripts)
- `GET /api/health|projects|themes|fonts|project/:id|job/:id|status/:id` (fonts lists `assets/fonts/custom/`)
- `POST /api/create` (prompt/context/narration/director, mode/features), `/api/compose`, `/api/answer`, `/api/confirm`, `/api/plan`, `/api/preview`, `/api/render`, `/api/scene/save`, `/api/scene/edit`, `/api/asset/add`, `/api/localize`, `/api/regenerate-scene`

## Fixed studio failure modes

- `/api/scene/save` now calls the exported `saveSceneRevision`, repairs human edits (longer text extends cue/bubble/clip timing and scene+story+brief duration; deleting all text makes the scene textless; deleting beats adds a causal opener; manual nudges are re-resolved if they collide), then validates and reloads.
- Preview/render buttons auto-save dirty edits; validation errors show exact codes inline.

## CLI equivalent
```bash
npm run studio -- scene-edit my-film s01 --edit text:s01-t1:text="Short text." --nudge presentation:s01-p1:40:-20 --delete prop:s01-tree-1
npm run studio -- confirm my-film --title "New title" --theme ink-paper
```
