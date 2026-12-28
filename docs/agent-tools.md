# Agent Tools & DirectorScript

The agent composes scenes with JSON data (`DirectorScript`) or programmatically with `SceneBuilder` (`src/video/composer.js`). The LLM returns data only; DSL validation rejects audio, code, scripts, URLs to execute and unknown actions.

## CLI

```bash
# Create + plan from a script (auto) and optionally preview
npm run studio -- compose my-script.json --id my-film --preview --seconds 20 --preset ultrafast
npm run studio -- create --director my-script.json --auto --id my-film

# Mode-aware prompt planning (visual-only by default)
npm run studio -- create "friend helps Alex focus in a park" --mode explainer --auto --id park
npm run studio -- create "Alex: ...\nSam: ..." --mode dialogue --auto --id talk
npm run studio -- create --narration narration.md --lang fa --popups --auto --id narration
```

## DirectorScript shape

Top level: `title, logline, locale, mode, theme, features, assets[], scenes[]`. Each scene accepts: `id, title, chapterId, chapterTitle, summary, setting/location, weather, timeOfDay, duration, mood, environment, actors[], props[], actions/beats[], emotes[], dialogue[], text/captions[], popTexts[], presentation/popups[], images[], effects[], camera, focus, transitions`.

- **actors**: `{id, name, castId, role, x, y, facing, height, pose, expression, accessories:{hair,bag} (scarf ignored), color}`. Stage is project format: 1920×1080 landscape (ground 760) or 1080×1920 vertical (ground 1236); default positions adapt. Props support `support:'ground'`, `on:'shelfId', row, col`, `mount:'wall'`, `ui`, or `heldBy:'actor', heldFrom/heldTo, grip, forward, holdUpright`; audio cues use `scene.audio` (`music`, `ambience`, `sfx`).
- **actions**: `{actor, action, at, dur, params, description, expression/target}`; aliases like `walk`, `run`, `look` are mapped. Valid actions are in `src/video/registry/actions.js` (movement, contact, emotion, effects, camera, texture). Emotions can use `emotes:[{actor,emotion,at,dur}]` or `react`+expression.
- **dialogue**: `{actor, text, at?, dur?, end?, style:"box", lang?, font?}`. Omit `at` for sequential scheduling. Minimal cut-corner speech box with a slim tail above the head; speaker mouth animates. Legacy cloud/round/speech names are accepted and mapped to the same minimal box.
- **text**: `{text, role, layout, start, end, emphasis, x?, y?, w?, h?, font?}`. `layout:"pop"` gives large pop-styled text. `popTexts` = overlay pop text.
- **font**: `scene.font` (all text in the scene) or per-element `font` on `text`, `dialogue`, `presentation`/`popText`/`image`; name refers to a file in `assets/fonts/custom/` (or `fonts.json`). See `docs/usage-guide.md`.
- **movement**: travel actions use the central speed contract (`movement.js`); explicit durations shorter than the speed cap are lengthened, later actions shift after arrival, and overlapping same-actor actions are trimmed so evaluateActor never snaps. `enter/exit/walkTo/runTo/sneakTo/stepBack` move at constant velocity.
- **presentation**: types `card, callout, quote, counter, bar, timeline, diagram, icon, split, image, popText, takeawayStrip, chapterCard, …`. Only include when requested.
- **images**: `{asset, at, dur, x,y,w,h, fit, frame, shape, reveal, kenBurns, filter, duotone, tint, gradient, blend, rotate, caption/topText/bottomText, label}` using assets from `assets[]`. Image drawing uses Canvas filters/transforms and deterministic animation.
- **camera**: `camera.shots:[{shot,target,at,move,follow?,zoom?,x?,y?,ease?}]` with presets `wide, medium, mediumCloseUp, closeUp, face, extremeCloseUp, twoShot, group, overShoulder, custom`; target = actor id / array / `all` / `{x,y}`. Smooth `easeInOutSine` transitions, follow tracking, speed/framing validation (`camera_invalid`, `camera_too_fast`, `camera_subject_offscreen`). Legacy `{zoom,push,panX,panY,shake}` / `{start,keyframes}` and `focus` beats still work when no shots are present. SceneBuilder: `.shot(type,target,{at,move,...})`, `.shots([...])`, `.camera({shots:[...]})`. World/backdrop move under camera; captions/titles/pop-ups/speech boxes stay screen-space, projected and collision-checked. See `skills/stickstudio/references/camera.md`.
- **effects/transitions**: `effects:[{type,at,dur,...}]`; `transitions:{in,out}`.
- **locations**: environment props auto-added unless `environment:false`. See `src/video/locations.js`.
- **validation**: compile resolves layout then `validate.js` gates schema/actions/IK/contact/gait/text/reading time/dialogue readability/motion/layout/continuity/duration. Fix errors minimally; do not bypass.

Full reference with examples and the action/prop/location vocabulary is bundled in the production skill: `skills/stickstudio/references/scene-tools.md` and `references/camera.md`. Controls: `compose <script.json>`, `create --director`, `tools --json`, per-scene `font`, `timeOfDay`, `weather`, `setting`, custom image items, camera shots. Camera editing via `scene-edit --op '{"op":"shot-add"...}'` or studio.

## Narration-first & LLM

- `src/video/narration.js`: parses headings/paragraphs/sentences, chunks captions verbatim at sentence boundaries, estimates duration (EN 180 / FA 160 wpm + readable holds), derives settings/actions from content keywords, fills motion, optionally shows source headings as pop-ups.
- `src/video/wizard/llm.js`: optional OpenAI-compatible text adapter. For non-presentation modes `planProject` requests a DirectorScript using `prompts/director.md` + tool descriptions; it compiles/validates and falls back to the deterministic planner on any error/validation failure. Presentation mode keeps the outline/blueprint path.

## Optional assets

`src/video/assets.js` (Node-only): `searchAssets` (Openverse), `downloadBuffer` (SSRF/private-host/timeout/size checks), `sanitizeSvg`, `importAsset` (sha256 filename under `projects/<id>/assets/`, dimensions, metadata). Rendering always reads local files; browser studio loads images from `/projects/<id>/assets/...`; Node preloads them into the scene cache. See `skills/stickstudio/references/assets.md`.

## Lightweight studio

`studio.html` + `scripts/serve.js` + `studio-core`: new-project panel (input type, mode cards, language, auto duration, theme, opt-in text checkboxes), live scene preview with shared renderer, element inspector (edit text/bubble/image text, nudge, delete, props/actors), validation inline, brief settings, preview/full render jobs and outputs. New APIs: `POST /api/compose`, `/api/scene/save`, `/api/scene/edit`, `/api/asset/add`. CLI equivalent: `scene-edit`, `asset add`.
