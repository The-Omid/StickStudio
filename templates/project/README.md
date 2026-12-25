# New StickStudio project scaffold

Use `npm run studio -- create "<prompt>" --auto --id <id>` (or `--context <guide.md>`) to generate a full self-contained project.

A generated project contains:

- `brief.json` — confirmed brief + assumptions
- `story.json` — acts, chapters, beats, cast plan, reconciliation
- `scenes/<sceneId>.json` — SceneSpec files (editable)
- `project.json` — metadata, chapters, render settings, pipeline state, hashes
- `checkpoint.json` — stage checkpoints (brief / plan / preview / render)
- `context-guide.json` — parsed guide (if used)
- `storyboard.html` — storyboard + cues + beats + coverage
- `review/` — validation, preview/film review packets, contact sheets, keyframes
- `output/` — preview/film MP4s (silent, 1920×1080, 30 fps)
- `cache/` — content-addressed scene segments for resume/re-render

Edit a scene with `npm run studio -- revise-scene <id> <sceneId>` and re-render; unchanged segments are reused from cache.
