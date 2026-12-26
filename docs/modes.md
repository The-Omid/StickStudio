# Modes, Content Policy & New Capabilities

## Core principle

Nothing appears unless the user wants it. Pop-ups, titles, captions, subtitles, speech bubbles and extra on-screen text are opt-in (or part of an explicitly chosen mode). The system never fabricates facts, statistics, quotes or content. Narration-first preserves the source text verbatim.

## Four modes

| Mode | Default on-screen content | Purpose |
|---|---|---|
| `animation` | None — characters, props, setting only | Pure animation. If text is requested, it is large, pop-styled and collision-free (`popText`/`layout:"pop"`). |
| `dialogue` | Minimal speech boxes above speakers | Conversations. Lines come from the user/DirectorScript; speakers alternate by default; mouth animates and listeners react. Boxes use the shared cut-corner frame with a slim tail that always stops above the head. |
| `explainer` | None — setting, props, emotions and circumstances carry meaning | Situational story / visual explanation, not a slide deck. |
| `presentation` | Captions + pop-ups | Slides, cards, diagrams, timelines, quotes, takeaway strips (explicitly requested). |

Flags override per project/scene: `--mode`, `--captions/--no-captions`, `--popups/--no-popups`, `--bubbles/--no-bubbles`, `--text/--no-text`, `--chrome`. The DirectorScript itself is explicit user/agent composition, so items supplied in a script are honored.

## Input types

1. **Prompt/topic** — mode-aware deterministic planner (offline) or optional text-only LLM DirectorScript pass. Visual-only modes do not invent captions/pop-ups; if text is requested, it uses the user's own prompt sentences.
2. **Narration-first** — `create --narration <file>` (or a long multi-sentence prompt auto-detected). Captions are verbatim source text in order; duration is estimated from reading time; settings/actions come from the material's own words; headings become pop-ups only with `--popups`. No padding or rewriting.
3. **Context guide** — existing bilingual anchors/coverage flow, now with presentation-mode defaults and layout/bidi improvements.
4. **DirectorScript** — agent-composed scenes with explicit actors, settings, props, actions, emotions, dialogue, requested text, images, camera and effects. `compose script.json`.
5. **Optional images** — `asset search` (Openverse) / `asset add --url|--file`; project renders from local `assets/`; offline works fully without it.

## Locations and emotions

- Locations: `stage, void, room, park, office (computer/workstation), cafe, home, bedroom, classroom, library, street, gym, beach, forest, mountain, space, studio, kitchen, hospital, transit`. Each adds simple readable environment props (park: bench, lamp post, tree, clouds, sun; office: desk, monitor, keyboard, chair, cup, window, plant; etc.) and a procedural backdrop.
- New emblems/props: bench, lampPost/streetLamp, monitor, laptop, keyboard, chair, table, sofa, bed, whiteboard, cup, ball, mountain, sun, moon, building, sign, guitar, microphone, trophy, flag, umbrella, backpack (plus existing 39).
- Emotions/acting actions: `smile, frown, grieve, sigh, cheer, clap, tremble, pace, kneel, bow, stretch, yawn, dance, kick, read, eat, drink, listen, whisper, give, take, search, sleep, wake`; expressions add `grief, angry, scared, bored, proud, grateful, embarrassed, hopeful, relieved, determined, awed, disgusted, sleepy, shy`; `react` accepts all of them.

## Layout and collision control

- Presentation items (pop-ups, cards, images) avoid each other, actors and the caption band deterministically; props avoid actors unless interactive/environment; custom text cues avoid presentation.
- Speech boxes are placed per frame above the speaker head; the tail tip stays above the head silhouette (never covers the face/head) and boxes avoid active presentation, captions, other boxes and other actors; explicit `x/y` is respected.
- Day/night settings are independent of themes: outdoor daytime scenes stay bright even with a dark theme; `timeOfDay:'night'` restores night.
- Movement uses a central speed contract (`movement.js`) with constant-velocity travel and compile/validate caps; overlapping same-actor actions are normalized so nothing snaps.
- Titles use contrast-safe ink (pure white on dark themes, including the Persian top label); captions are centered in their box for both EN and FA.
- Custom fonts in `assets/fonts/custom/` can be referenced by name at scene or element level (`font`); see `docs/usage-guide.md`.
- Camera shots (`scene.camera.shots`): wide/medium/close-up/face/two-shot/group with targets, smooth transitions and validation; captions/titles/pop-ups/speech boxes stay crisp screen-space and collision-checked while world/backdrop move. Studio + CLI/API editing supported.
- `validate.js` samples the timeline and reports `layout_overlap` errors (presentation–presentation, presentation–caption, presentation–bubble, bubble–bubble, bubble–caption, bubble–other actor, presentation–actor with significant overlap; prop–prop warnings). Compile resolves layout before validation; manual edits set `lockedLayout` to preserve intentional placement.
- Studio and `scene-edit` let humans nudge/delete elements while keeping validation active.

## Persian / RTL correctness

Root cause fixed: Canvas/Skia lays out each text run without full UAX#9 paragraph bidi, so trailing punctuation in an LTR base was drawn at the start of the last Persian word. `src/video/bidi.js` now splits words/punctuation into directional runs, resolves neutral punctuation by context, mirrors brackets, preserves RTL/LTR/digit runs and orders them visually. All canvas text (captions/subtitles, pop-ups/cards, pop-text, speech bubbles, presentation labels, chrome, image meme captions) goes through it. Persian fonts load in Node and browser; studio inputs use `dir="auto"`, Vazirmatn, and the shared renderer for live preview. Mixed Persian/English/numbers and sentence-ending punctuation render correctly (verified in the Persian sample preview).
