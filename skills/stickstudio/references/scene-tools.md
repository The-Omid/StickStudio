# Agent Scene Tools — DirectorScript

StickStudio's agent composes scenes with a small, flexible toolkit. The same tools are available as a JSON DirectorScript (`compose`/`create --director`), via the CLI planners, and programmatically through `src/video/composer.js` (`SceneBuilder`, `compileDirector`, `describeTools()`). The LLM produces **data only**; code/voice/URLs that execute are rejected by the DSL (scene `audio` cue data is allowed and synthesized offline).

## DirectorScript top level
```json
{
  "title": "A Park Conversation",
  "logline": "A short dialogue about taking one small step.",
  "locale": "en",
  "mode": "dialogue",
  "theme": "midnight-glass",
  "features": { "bubbles": true, "captions": false, "popups": false },
  "assets": [ { "id": "park-photo", "file": "assets/park.png", "alt": "Park" } ],
  "scenes": [ { "...": "SceneSpec-like input (below)" } ]
}
```
- `locale`: `en` or `fa`.
- `mode`: `animation | dialogue | explainer | presentation` (controls default on-screen features; explicit `features`/`text`/`dialogue`/`presentation` in the script are always honored because the script is the explicit request).
- `theme`: `midnight-glass`, `ink-paper`, `signal-pop`.
- `assets`: local images imported into `projects/<id>/assets/` (or `url` fetched when allowed; failed imports are skipped with a warning).

## Scene input
```json
{
  "id": "s01",
  "title": "The Park",
  "chapterId": "ch01",
  "chapterTitle": "The Park",
  "summary": "Internal scene note (not shown on screen).",
  "setting": "park",
  "weather": "rain | snow | null",
  "timeOfDay": "night | null",
  "duration": 9,
  "mood": "hopeful",
  "environment": true,
  "actors": [
    { "id": "alex", "name": "Alex", "x": 560, "y": 760, "facing": 1, "height": 360, "expression": "sad", "pose": "stand",
      "accessories": { "scarf": false, "hair": true, "bag": false } }
  ],
  "props": [ { "kind": "bench", "x": 1560, "y": 726, "scale": 0.9, "color": "#…" } ],
  "actions": [
    { "actor": "alex", "action": "enter", "at": 0.1, "dur": 1.1, "params": { "from": "left", "x": 560 } },
    { "actor": "alex", "action": "grieve", "at": 1.4, "dur": 1.8 }
  ],
  "emotes": [ { "actor": "alex", "emotion": "hopeful", "at": 6.0, "dur": 1.2 } ],
  "dialogue": [
    { "actor": "alex", "text": "I feel stuck today.", "at": 1.5, "dur": 2.8, "style": "box" },
    { "actor": "sam", "text": "Take a breath. One small step.", "at": 4.5, "style": "box" }
  ],
  "text": [ { "text": "One small step", "role": "explanation", "start": 5.0, "end": 8.0, "emphasis": ["small"] } ],
  "popTexts": [ { "text": "ONE STEP AT A TIME", "at": 0.5, "dur": 2.2, "align": "center" } ],
  "presentation": [ { "type": "card", "title": "Focus", "body": "…", "at": 1.0, "dur": 3.0 } ],
  "images": [ { "asset": "park-photo", "at": 0.8, "dur": 3.0, "fit": "cover", "frame": "polaroid", "kenBurns": { "zoomTo": 1.12 } } ],
  "effects": [ { "type": "confetti", "at": 6.2, "dur": 1.4 } ],
  "camera": { "zoom": 1.0, "push": 1.04, "panX": 0, "panY": 0, "shake": 0 },
  "transitions": { "in": "fade", "out": "fade" }
}
```
`actions` is an alias for `beats`; `line`/`dialogue`/`dialogueSay`; `text`/`captions`; `presentation`/`popups`; `popTexts`; `images`; `emotes`/`reactions`.

### Actors
- Stage is project format: 1920×1080 landscape (ground y=760) or 1080×1920 vertical (ground y=1236); defaults adapt. Lead/partner positions and camera framing follow the format, and a project can be re-framed. `height` ~360 in landscape / ~560 in portrait. Props use `support:'ground'`, `on:'shelfId', row, col`, `mount:'wall'`, `ui:true`, or `heldBy:'actor', heldFrom/heldTo, grip, forward, aim, holdUpright`. Open-source icons: `{kind:'icon', icon:'fa:cart-shopping'}`. Add `audio:{music:[{name,at,dur,gain}],ambience:[...],sfx:[...]}` — whitelisted cue names only, never voice.
- `expression`: `neutral, happy, curious, surprised, sad, focused, thinking, worried, excited, calm, confident, confused, grief, angry, scared, bored, proud, grateful, embarrassed, hopeful, relieved, determined, awed, disgusted, sleepy, shy`.
- `accessories`: `{ hair, bag }` (scarf is accepted for compatibility but never drawn; characters are plain); `pose`: `stand`, `walk`, `run`, `sit`, `crouch`, `lean`, `think`.

### Actions (pick from the registry; unknown actions are skipped with a warning)
Movement/poses: `enter, exit, walkTo, runTo, sneakTo, turn, stepBack, follow, moveTo, jump, fall, land, sit, stand, crouch, lean, kneel, bow`.
Contact/interaction: `lookAt, point, gesture, reach, grab, release, pull, push, place, throw, open, close, press, write, draw, type, hug, give, take, grab, show, hide, attachTo, detach`.
Emotion/acting: `smile, frown, grieve, sigh, cheer, clap, tremble, pace, dance, kick, stretch, yawn, read, eat, drink, listen, whisper, search, sleep, wake, react (params.expression), nod, shakeHead, shrug, wave, celebrate, type, think, facepalm, reflect, cry, laugh, gesture, say`.
Effects beats: `confetti, flash, sparkles, particles, speedLines, impact, glow, spotlight, letterbox, transition, cameraTo, focusOn`.

Movement speed is managed centrally (`movement.js`): travel actions use constant velocity and compile caps too-fast durations / normalizes overlaps. Useful params: `walkTo/runTo: {x,y}`; `enter/exit: {from|to:"left|right", x, y}`; `lookAt: {target|x,y}`; `gesture: {style:"explain|open|consider|offer"}`; `react: {expression}`; `gesture/target` props use prop IDs. `compile` resolves sequential start positions for `walkTo` automatically.

### Dialogue (speech bubbles)
- `dialogue: [{ actor, text, at?, end?, dur?, style?, lang?, font?, maxWidth?, size?, x?, y? }]`.
- Omit `at` to schedule sequentially with a 0.22 s gap; `dur` defaults from reading time. Style: `box` (default minimal cut-corner frame; legacy cloud/round/speech names map to the same box). Boxes sit above the speaker's head; the slim tail stops above the head silhouette and never covers it; the speaker's mouth animates while speaking. Bubbles auto-avoid pop-ups, captions, other bubbles and other actors (placement is deterministic); explicit `x/y` is used as a first candidate.
- For conversations: alternate actors when unspecified; keep each bubble ≤ ~16 words / 4 lines. No captions by default in dialogue mode; add `text`/`--captions` only if requested.

### Text, captions and pop-styled text
- Scene/element `font`: optional custom font name from `assets/fonts/custom/` (see `fonts.md`).
- `text` cues: `{ text, role: "title|keyword|explanation|quote|chapter|takeaway|body|pop|caption", layout: "auto|title|keyword|quote|takeaway|chapter|center|pop|caption", start, end, emphasis:[], x?, y?, w?, h?, size?, color?, align? }`.
- `layout: "pop"` (or `role: "pop"`) draws large pop-styled text with an outline/shadow, centered or aligned; use for explicitly requested big pop text. `popTexts` (type `popText`) is an overlay variant: `{text, at, dur, size, color, align, stroke, emphasis}`.
- Captions default to the minimal bottom reading card (y≈780–930); presentation items must stay above it. Custom cue `x/y` is clamped/resolved to avoid overlap.

### Custom fonts
Set `"font": "MyFont"` at scene level (or on a text/dialogue/popText/image item) after placing `MyFont*.ttf` in `assets/fonts/custom/`; see `fonts.md`.

### Settings / locations (auto environment props)
`stage, void, room, park, office (aliases: computer, workstation, desk, work), cafe, home, bedroom, classroom, library, street, gym, beach, forest, mountain, space, studio, kitchen, hospital, transit` (aliases include `city, road, school, livingRoom, restaurant, parkNight, …`). Environment props are added automatically from the setting unless `environment:false` or the same prop kind is already supplied. Examples: park → tree, bench, lampPost, cloud, sun; office → desk/table, monitor, keyboard, chair, cup, plant, window, shelf; cafe → table, cup, chairs, plant; home → sofa, table, lampPost, plant, window; street → buildings, lamp posts, bench.

### Props
`bench, lampPost/streetLamp, monitor, laptop, keyboard, chair, table/desk, sofa, bed, whiteboard, cup, ball, mountain, sun, moon, building, sign, guitar, microphone, trophy, flag, umbrella, backpack, tree, box, button, brain, hippocampus, library, book, timeline, hardDrive, bird, hand, mirror, puzzle, memoryBar, key, lock, lightbulb, clock, heart, star, target, chart, plant, phone, door, window, lamp, paper, car, house, cloud, arrow, check, cross, orb, cake, photo(s)`. Custom vector props: `{ kind, vector }` (bounded data-only vector; see `src/video/draw/vector.js`), or register in `registry/props.js`.

### Presentation / pop-ups (only when requested)
Types: `card, callout, quote, counter, bar, timeline, connector, progress, icon, diagram, memoryBar, puzzle, photoStrip, brain, hippocampus, library, mirror, split, stairs, domino, bridge, orbit, iceberg, takeawayStrip, spotlight, banner, recap, stat, chapterCard, image, popText`. Common fields `{id,type,at,dur,x,y,w,h,title,body,text,label,items,value,unit,badge,…}`. Layout resolver moves colliding items to free slots (opposite side/top/etc.) and keeps them out of the caption band; actors are also avoided. Set `lockedLayout:true` only for intentional manual placement.

### Images and visual processing
`images: [{ asset, at, dur, x?, y?, w?, h?, fit:"cover|contain", frame:"none|photo|polaroid", shape:"rounded|circle|arch|rect", radius?, reveal:"fade|wipe|wipe-up|iris|slide", kenBurns:{zoomFrom,zoomTo,panX,panY,ease}, filter:{grayscale,sepia,brightness,contrast,saturate,blur,hue,invert}, duotone:["#hex","#hex"], tint:"#hex", tintMode:"multiply|screen|overlay|…", gradient, blend, rotate, caption, topText, bottomText, captionPosition, captionSize, label }]`. `image` is also a presentation type; add it via `images` or `presentation:[{type:"image",asset,…}]`.

### Camera, effects, transitions
- `camera`: `{ shots:[{shot,target,at,move,follow,zoom?,x?,y?}], start?, keyframes?, shake? }` — shot-based cinematography with `wide`, `medium`, `mediumCloseUp`, `closeUp`, `face`, `extremeCloseUp`, `twoShot`, `group`, `overShoulder`, `custom`. `target` = actor id / array / `all` / `{x,y}`; `move` default 1.35 s; smooth speed-validated transitions; overlays stay screen-space. Legacy `{ zoom, push, panX, panY, shake }` or `{ start, keyframes }` and `focus(target,{at,zoom})` still work when `shots` is absent. See `camera.md`.
- `effects`: `confetti, flash, sparkles, particles, speedLines, impact, glow, spotlight, letterbox, transition` with `{at,dur,...}` (colors from theme or `#hex`).
- `transitions`: `{ in: "cut|fade|wipe|pushMatch", out }`.

### Camera rules
- Prefer shot changes every ~2 s with enough `move` time (wide↔face needs ≥1.3 s) so `camera_too_fast` never triggers; targeted actors must be visible after the transition (`camera_subject_offscreen`).
- Camera moves only the world; captions/titles/pop-ups/speech boxes remain screen-space. Speech boxes use projected head positions and fall back beside the head in tight close-ups; layout validation checks projected actors/tails/bubbles at sampled times.
- The studio Camera shots section and CLI `scene-edit --op` edit the same `camera.shots` data.

### Collision and layout rules
- Compile runs `layout.resolveSceneLayout` then `validate` samples the timeline: overlaps between presentation items, captions, bubbles, other actors, and props are errors (warnings for minor prop overlaps). Keep `x/y` inside safe margins (96 px sides/top; captions start y≈780). Automatic resolve moves pop-ups/presentation items; manual nudges set `lockedLayout` so they stay where the human put them.
- Bubble placement is computed per frame against active presentation/caption boxes and other bubbles, so dialogue stays readable even when characters move.

### Storyboard and validation
Every scene needs a causal action (enter/gesture/react/etc.), motion every ≤2.5 s, readable cues (EN 180 wpm / FA 160 wpm, min hold 1.15 s), sanitized text (no code/URLs/SVG/scripts), valid actions, finite IK, contact reach, and exact duration. `finalizePlan` compiles and validates; fix reported errors minimally rather than bypassing gates.

## Minimal example
```json
{
  "title": "One Small Step",
  "locale": "en",
  "mode": "dialogue",
  "theme": "midnight-glass",
  "scenes": [{
    "id": "s01", "title": "In the park", "setting": "park", "duration": 10,
    "actors": [{ "id": "alex", "name": "Alex", "x": 560 }, { "id": "sam", "name": "Sam", "x": 1340, "facing": -1 }],
    "actions": [
      { "actor": "alex", "action": "enter", "at": 0.1, "dur": 1.0, "params": { "from": "left", "x": 560 } },
      { "actor": "sam", "action": "enter", "at": 0.3, "dur": 1.0, "params": { "from": "right", "x": 1340 } },
      { "actor": "alex", "action": "grieve", "at": 1.4, "dur": 1.6 }
    ],
    "dialogue": [
      { "actor": "alex", "text": "I feel stuck today.", "at": 1.5, "dur": 2.4 },
      { "actor": "sam", "text": "Let us take one small step together!", "at": 4.2, "dur": 3.0 },
      { "actor": "alex", "text": "You are right. Let us walk.", "at": 7.4, "dur": 2.2 }
    ]
  }]
}
```
Build with `compose script.json --id one-step --preview --seconds 20 --preset ultrafast`.
