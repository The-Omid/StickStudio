# CLI Reference

Run `npm run studio -- <command> ...` (or `node scripts/studio.js ...`). `--json` returns machine-readable output.

## Commands

- `create "<prompt>"` — wizard/prompt project. Key flags: `--mode animation|dialogue|explainer|presentation`, `--auto`, `--accept`, `--id`, `--lang en|fa`, `--duration 30s|10m|auto`, `--theme midnight-glass|ink-paper|signal-pop`, `--captions`, `--no-captions`, `--popups`, `--no-popups`, `--bubbles`, `--no-bubbles`, `--text`, `--no-text`, `--mock`, `--preview`.
- `create --context <file>` — Markdown context-guide mode (scene anchors and coverage preserved).
- `create --narration <file>` — narration-first mode: text is preserved verbatim, duration is estimated. `--source <file>` is an alias; `--popups` renders source headings as pop-ups.
- `create --director <file>` / `compose <script.json>` — agent-composed DirectorScript. `compose` plans automatically; `--preview --seconds 20 --preset ultrafast` renders a preview in the same command.
- `plan <id>` — regenerate story/scenes/validation/storyboard from the saved brief/script/narration.
- `preview <id>` — render first N seconds (`--seconds 20`, `--workers 1`, `--preset ultrafast|veryfast|fast|medium`, `--lang`, `--accept`).
- `render <id>` — render the full film; requires accepted preview or `--auto`. Options: `--workers N`, `--preset`, `--output <file>`, `--format 9:16|16:9`, `--no-audio`. Output is verified with ffprobe (H.264; AAC 48 kHz stereo with ≈ -14 LUFS and true peak ≤ -1 dBTP when sound is on; `--no-audio` gives zero audio streams).
- `render-scene <id> <sceneId>` — one scene clip.
- `revise-scene <id> <sceneId>` — regenerate a scene (alternate direction, guide rebuild, or `--scene` JSON via API).
- `scene-edit <id> <sceneId>` — human edits without the UI:
  - `--edit kind:id:field=value` (kind: `text`, `dialogue`, `presentation`, `prop`, `actor`, `asset`)
  - `--nudge kind:id:dx:dy`
  - `--delete kind:id`
  - `--op '<JSON>'` or `--scene-json <file>` for full control.
- `asset search <query>` — optional Openverse search (JSON, offline-safe failure).
- `asset add <id> --url <url> | --file <path>` — import into project `assets/` and optionally place an image item in a scene (`--scene`, `--at`, `--dur`, `--x --y --w --h`, `--fit`, `--frame`, `--shape`, `--filter '<json>'`, `--duotone`, `--tint`, `--caption`, `--label`, `--ken-burns`, `--no-place`, `--allow-network`).
- `confirm <id>` — edit brief: `--title`, `--logline`, `--lang`, `--duration`, `--theme`, `--plan`.
- `answer <id> --set k=v` — answer pending intake questions.
- `localize <id> --lang fa` — switch locale for projects with matching cues/bubbles (visual-only projects work in any locale).
- `status <id>`, `list`, `brief <id>`, `review <id>`, `accept-preview <id>`, `parse-context <file>`, `doctor`, `benchmark`.

## Files

Project root `projects/<id>/`: `brief.json`, `story.json`, `scenes/<id>.json`, `project.json`, `assets/`, `storyboard.html`, `review/validation.json`, `review/{preview,film}*`, `output/preview*.mp4`, `output/film*.mp4` (ignored by git), `cache/` (disposable).

## Exit codes

`0` success; `1` validation/render failure (details in stdout/JSON); `2` bad usage.

## Environment

`STICKSTUDIO_PROJECTS_DIR` (project root override), `STICKSTUDIO_LLM_API_KEY` / `OPENAI_API_KEY`, `STICKSTUDIO_LLM_BASE_URL` / `OPENAI_BASE_URL`, `STICKSTUDIO_LLM_MODEL` / `OPENAI_MODEL`, `PORT`, `HOST`. `--mock` forces the deterministic planner.

## Common recipes

```bash
npm run studio -- create "Two friends meet in a park and rebuild their focus" --mode explainer --auto --id park-focus
npm run studio -- preview park-focus --seconds 20 --accept --preset ultrafast
npm run studio -- scene-edit park-focus s01 --edit text:s01-t1:text="A new sentence." --nudge presentation:s01-p1:40:-20
npm run studio -- compose script.json --id agent-film --preview --seconds 20 --preset ultrafast
```
