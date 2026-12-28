# Usage Guide — From Simplest to Most Advanced

Everything StickStudio produces is a **16:9 or vertical 9:16, 30 fps film with sound on by default (synthesized effects, ambience and instrumental music — no human voice)**. Nothing appears on screen unless requested: no invented pop-ups, captions, facts or quotes.

## 0. Install & verify

```bash
git clone https://github.com/The-Omid/StickStudio.git && cd StickStudio
npm install
npm run doctor        # Node ≥18, ffmpeg/ffprobe, @napi-rs/canvas, fonts, Persian shaping
```

Start the local studio: `npm run start` → `http://127.0.0.1:4173/studio` (legacy `.miobject` viewer at `/`).

## 1. Simplest: create and edit in the studio

1. Click **New project**.
2. Choose **Input** — Prompt/topic, Complete narration/source text, or Director script JSON.
3. Pick a **Mode**:
   - **Animation** — pure visuals; no text unless requested (requested text is large, pop-styled).
   - **Dialogue** — minimal speech boxes above speakers.
   - **Explainer** — situational story; props/setting/emotions carry meaning.
   - **Presentation** — captions + pop-ups (explicitly requested).
4. Type the prompt/narration/script, choose language/theme (duration is Auto by default), and toggle captions/pop-ups/bubbles only if you want them.
5. **Create & plan** → open the project.
6. Use the **live preview** (Play, scrub, scene tabs, language switch). In **Elements** you can:
   - edit text cues, speech bubbles, pop-ups, image labels, prop positions, actor expressions;
   - nudge any element with arrows (manual placement is locked where you put it);
   - delete elements; add a text cue, bubble, pop text, prop or image;
   - choose a **scene font** or per-element font (including custom fonts in `assets/fonts/custom/`).
7. Every change updates the live preview. **Save changes** validates and repairs timing/layout; **Render preview** and **Render full film** auto-save dirty edits before starting. Outputs, review packet and storyboard links appear below the preview.

The studio is responsive (desktop, tablet, phone) and uses the same renderer as the exported MP4, so what you preview is what renders.

## 2. Beginner CLI: prompt → visual film

```bash
# Visual explainer (no invented text)
npm run studio -- create "A friend helps Alex take one small step in a park" --mode explainer --auto --id my-story

# Pure animation, text requested as large pop-styled line
npm run studio -- create "Two friends play with a ball in a sunny park" --mode animation --text --auto --id my-play

# Dialogue with exact lines ("Name: text" or "quoted lines"); boxes appear above speakers
npm run studio -- create "Alex: I feel stuck today. Sam: Let's take one small step." --mode dialogue --auto --id my-talk

# Presentation (explicitly requests captions + pop-ups)
npm run studio -- create "Why habits defeat us and how to build focus" --mode presentation --duration 10m --auto --id my-slides

# Fast preview, then full render
npm run studio -- preview my-story --seconds 20 --accept --preset ultrafast
npm run studio -- render my-story --auto --workers 4
```

Flags: `--mode`, `--lang en|fa`, `--theme midnight-glass|ink-paper|signal-pop`, `--duration 30s|10m`, `--captions/--no-captions`, `--popups/--no-popups`, `--bubbles/--no-bubbles`, `--text/--no-text`, `--mock`, `--json`.

## 3. Narration-first: give the full narration or teaching material

```bash
npm run studio -- create --narration narration.md --lang fa --popups --auto --id fa-story
npm run studio -- preview fa-story --seconds 24 --accept --preset ultrafast
```

- Captions follow the supplied material **verbatim and in order** (only Markdown markers are stripped).
- Duration is estimated from reading rate (EN 180 wpm / FA 160 wpm + readable holds); nothing is padded.
- Settings, light props, emotions and actions are chosen from the material's own words.
- `--popups` may show source headings as pop-ups; nothing else is fabricated.
- Quotes, names, numbers and Persian punctuation (`، ؛ ؟ .`) are preserved; mixed Persian/English/numbers render correctly.

## 4. Agent-composed scenes: DirectorScript

Use JSON data to control exact staging: actors, emotions, locations, props, dialogue, requested text, images, camera and effects.

```bash
npm run studio -- compose docs/examples/sample-agent-en.json --id one-small-step --preview --seconds 20 --preset ultrafast
npm run studio -- tools --json          # print tool vocabulary + action/prop/location/expression lists
```

Minimal script:

```json
{
  "title": "One Small Step", "locale": "en", "mode": "dialogue", "theme": "midnight-glass",
  "scenes": [{
    "id": "s01", "setting": "park", "duration": 10,
    "actors": [{ "id": "alex", "name": "Alex", "x": 560, "visible": true },
               { "id": "sam", "name": "Sam", "x": 1340, "facing": -1, "visible": true }],
    "actions": [
      { "actor": "alex", "action": "grieve", "at": 0.8, "dur": 1.6 },
      { "actor": "alex", "action": "smile", "at": 6.4, "dur": 1.2 }
    ],
    "dialogue": [
      { "actor": "alex", "text": "I feel stuck today.", "at": 1.0, "dur": 2.5 },
      { "actor": "sam", "text": "Let's take one small step.", "at": 4.0, "dur": 2.6 }
    ]
  }]
}
```

Full reference: [`docs/agent-tools.md`](agent-tools.md) and the bundled skill `skills/stickstudio/references/scene-tools.md`. The optional text LLM pass produces the same DirectorScript data and validates/falls back safely.

## 5. Using an agent with the self-contained skill

Point your coding agent at **`skills/stickstudio/SKILL.md`**. It bundles:

- ordered intake questions and an automatic clarification procedure;
- modes and the "nothing unless requested" rule;
- narration-first rules;
- scene tools, locations, emotions, props, image processing, assets, custom fonts;
- CLI reference, design guidelines, studio guide;
- an attached sample prompt (`assets/sample-prompt.md`) and runnable sample files.

Typical agent flow: determine input type → ask only missing fields (≤4 questions) → write a DirectorScript or call the CLI → validate → render 20 s preview → report honestly.

## 6. Optional images and memes

Works fully offline; network is an add-on.

```bash
npm run studio -- asset search "park bench illustration" --json
npm run studio -- asset add my-film --url "https://…/photo.png" --scene s01 --frame polaroid --ken-burns --filter '{"saturate":0.9}'
npm run studio -- asset add my-film --file ./meme.png --scene s02 --caption "Top text" --bottom-text "Bottom text"
```

Images are validated (type, size ≤10 MB, SSRF protection, SVG sanitized), saved under `projects/<id>/assets/`, then processed with fit/frame/shape/reveal/Ken Burns/filters/duotone/tint/captions. Rendering never fetches the internet.

## 7. Custom fonts (English, Persian, any text)

1. Put `.ttf` / `.otf` / `.woff` / `.woff2` files into `assets/fonts/custom/`.
2. Refer to the font by name:
   - filename `MyFont-Regular.ttf` → font name `MyFont-Regular`;
   - or add `assets/fonts/custom/fonts.json` mapping `{ "name": "MyFont", "file": "MyFont-Regular.ttf" }`.
3. Set it on a scene (all text), or per caption / speech bubble / pop-up / image caption:
   - DirectorScript: `"font": "MyFont"` at scene level or inside `text` / `dialogue` / `popTexts` / `images` items;
   - CLI: `npm run studio -- scene-edit my-film s01 --edit text:s01-t1:font=MyFont`;
   - Studio: use the **Font** selector after adding the file and refreshing.

Node rendering and browser preview both register every file in the folder automatically; `npm run doctor` lists custom fonts. See `assets/fonts/custom/README.md`.

## 8. Smooth movement, layout, themes and readability (built-in)

- **Movement contract** (`src/video/movement.js`): walk/run/sneak speeds are centralized and capped; compile lengthens too-fast travel, trims overlapping actor actions, and validation fails `movement_too_fast`. Characters never rush then slow unpredictably.
- **Collision control**: layout resolves pop-ups, captions, speech boxes, props and actors along moving paths; validation samples densely. Manual nudges are re-resolved if they would collide.
- **Speech boxes** are minimal cut-corner frames with a crisp tail that always stops above the character's head; no cloud shapes, no scarf/cape on characters.
- **Day/night**: outdoor daytime settings (park, beach, forest, mountain, street) use a bright daylight environment regardless of dark themes; `timeOfDay: "night"` restores night. Themes never override the scene's setting/time of day.
- **Readability**: titles use contrast-safe ink (pure white on dark themes, including Persian top labels); subtitles are centered inside the reading box with correct RTL/LTR direction and intelligent sizing.
- **One shape language**: cards, captions, speech boxes, badges and image frames share the cut-corner panel geometry (`draw/primitives.js:panelPath`).

## 8b. Camera and cinematography

Direct the film with `scene.camera.shots` (DirectorScript, CLI, API or studio):

```json
"camera": { "shots": [
  { "shot": "wide", "at": 0, "move": 0.6 },
  { "shot": "twoShot", "at": 1.5, "move": 1.0 },
  { "shot": "closeUp", "target": "alex", "at": 4.0, "move": 1.2 },
  { "shot": "face", "target": "alex", "at": 7.5, "move": 1.4 }
] }
```

Presets: `wide`, `medium`, `mediumCloseUp`, `closeUp`, `face`, `extremeCloseUp`, `twoShot`, `group`, `overShoulder`, `custom`. `target` = actor id, array of ids, `"all"`, or `{x,y}`; `at` = move start; `move` = smooth transition seconds (default 1.35); `follow` (default true) tracks the actor; optional `zoom/x/y`. Faces keep clear screen-pixel framing with headroom; the world/backdrop transform under camera while captions, titles, pop-ups and speech boxes remain crisp screen-space and collision-checked. Speech boxes project with the speaker's head and sit above or beside it (never covering the head).

Rules: space shots ~2 s apart (wide↔face needs ≥1.3 s), keep actors in frame after the transition, don't use camera motion instead of acting. Validation: `camera_invalid`, `camera_too_fast`, `camera_subject_offscreen`. Studio edits shots in **Elements → Camera shots**; CLI: `scene-edit <id> <sceneId> --op '{"op":"shot-add","shot":{"shot":"closeUp","target":"alex","at":4,"move":1.2}}'` (also `shot-update`, `shot-delete`, `camera-set`). The narration planner adds a light medium → medium-close-up shot grammar automatically. Full reference: [`../skills/stickstudio/references/camera.md`](../skills/stickstudio/references/camera.md).

## 9. Human edits via CLI

```bash
npm run studio -- scene-edit my-film s01 --edit text:s01-t1:text="New line" --edit dialogue:s01-d1:font=MyFont
npm run studio -- scene-edit my-film s01 --op '{"op":"shot-add","shot":{"shot":"closeUp","target":"alex","at":4,"move":1.2}}'
npm run studio -- scene-edit my-film s01 --nudge presentation:s01-p1:40:-20
npm run studio -- scene-edit my-film s01 --delete prop:s01-tree-1
npm run studio -- scene-edit my-film s01 --scene-json scene.json
```

Saving auto-repairs timing (extends cue/bubble duration or scene length), textless state, causal actions and layout collisions, then validates. `confirm` edits brief settings:

```bash
npm run studio -- confirm my-film --title "New title" --theme ink-paper --lang fa
```

## 10. Preview, review, release

```bash
npm run studio -- preview my-film --seconds 20 --accept --preset ultrafast
npm run studio -- status my-film
npm run studio -- render my-film --auto --workers 4 --preset medium
npm run studio -- review my-film          # review packet paths
npm test
npm run verify:done                       # tests + docs + sample preview ffprobe checks
npm run posters                           # regenerate README posters from samples
```

Every preview/film gets keyframes, contact sheet, metrics, validation JSON and HTML review under `projects/<id>/review/`. Full film output is ffprobe-verified H.264 at the project resolution (portrait or landscape), 30 fps `yuv420p`, with AAC 48 kHz stereo audio when sound is on (≈ -14 LUFS, true peak ≤ -1 dBTP); `--no-audio` produces 0 audio streams.

## Troubleshooting

- **`missing_locale_text`** — the project has text only in another language; edit/retranslate cues or render in the source locale. Visual-only/textless projects work in any locale.
- **Validation error on save** — the studio shows exact codes inline (e.g. text rejected, layout overlap, reading time). Most edits auto-repair; shorten very long captions if text-overflow remains.
- **Custom font not appearing** — ensure the file is in `assets/fonts/custom/`, refresh the studio page, and use the exact name; check `npm run doctor`.
- **Offline asset search** — expected; use `asset add --file` or procedural props. Everything else works offline.
- **Old preview looks different** — re-run `preview` after visual changes; cached segments are keyed by compiled scene/theme/content.
