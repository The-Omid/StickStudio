# Camera & Cinematography

StickStudio's camera transforms the **world layer** (backdrop, characters, props) while captions, titles, pop-ups and speech boxes stay in crisp **screen space**. Speech boxes are projected from the speaker's on-screen head, so they remain attached and readable in every shot.

## Shot presets
| Preset | Framing | Notes |
|---|---|---|
| `wide` | Full stage (1920×1080 or 1080×1920) | Establishing shot / environment + both characters |
| `medium` | Full figure with caption headroom | Head top high, feet above the caption band |
| `mediumCloseUp` (`mcu`) | Waist-up | Clear face + hands; speech boxes can sit beside head |
| `closeUp` (`close`) | Head and shoulders | Head ≈200 px wide; headroom for a speech box above |
| `face` | Tight face close-up | Head ≈300 px wide; expressions/eyes stay readable; headroom reserved |
| `extremeCloseUp` (`ecu`) | Very tight face detail | Emotional beat; speech boxes fall to the side |
| `twoShot` | Two actors balanced | Auto zoom from their spacing; ideal for dialogue |
| `group` | All visible actors | Ensemble/wide beat |
| `overShoulder` (`ots`) | Offset close medium | Subject-facing over-shoulder feel |
| `custom` | Explicit `x`, `y`, `zoom` (world coords) | Use when you know exact framing |

Framing is expressed in screen pixels so faces stay readable independent of actor height. Zoom is clamped to ~0.85–5.5.

## DirectorScript
```json
"camera": {
  "shots": [
    { "shot": "wide", "at": 0, "move": 0.6 },
    { "shot": "twoShot", "at": 1.5, "move": 1.0 },
    { "shot": "closeUp", "target": "sam", "at": 4.0, "move": 1.2 },
    { "shot": "face", "target": "alex", "at": 7.5, "move": 1.4 },
    { "shot": "medium", "target": "alex", "at": 10.5, "move": 1.2 }
  ]
}
```
- `shot`: preset name (see table) or `custom`.
- `target`: actor id, array of ids (twoShot/group), `"all"`, or `{x,y}` world point. Omit for wide/stage.
- `at`: when the move starts (seconds). `move`: transition duration (default 1.35 s). `follow` (default true): track moving targets while holding the shot; `follow:false` locks to target positions at `at`.
- Optional: `zoom` override, `x`/`y` world overrides, `offsetX`/`offsetY`, `ease` (default `easeInOutSine`).
- Legacy `camera.start`/`keyframes` and `focus`/`cameraTo` beats still work when there are no `shots`.

## Agent tools
```js
builder.shot('wide', null, { at: 0, move: 0.6 });
builder.shot('twoShot', null, { at: 1.5, move: 1.0 });
builder.shot('closeUp', 'alex', { at: 4, move: 1.2 });
builder.shot('face', 'alex', { at: 7.5, move: 1.4 });
builder.camera({ shots: [...] });
```
`npm run studio -- tools --json` lists presets. The LLM director prompt (`prompts/director.md`) documents the same schema.

## Editing
- **Studio:** Elements tab → **Camera shots** → `+ Add shot`; pick Shot, Target, Start at, Move, optional Zoom, Follow; `View` jumps to the settled shot; Delete removes it.
- **CLI / API:**
  ```bash
  npm run studio -- scene-edit my-film s01 --op '{"op":"shot-add","shot":{"shot":"closeUp","target":"alex","at":4,"move":1.2}}'
  npm run studio -- scene-edit my-film s01 --op '{"op":"shot-update","id":"shot-1","fields":{"shot":"face","move":1.5}}'
  npm run studio -- scene-edit my-film s01 --op '{"op":"shot-delete","id":"shot-2"}'
  npm run studio -- scene-edit my-film s01 --op '{"op":"camera-set","camera":{"shake":{"amount":3}}}'
  ```
- Saving auto-stretches too-fast camera moves during repair; validation reports remaining issues.

## Validation invariants
- `camera_invalid`: non-finite/out-of-bounds state.
- `camera_too_fast`: sampled zoom rate or world pan speed exceeds the controlled-speed contract (`maxZoomRate 4.0/s`, `maxPanSpeed 2400 px/s`). Default `move` 1.35 s keeps wide↔face smooth.
- `camera_subject_offscreen`: after a shot settles, a targeted actor's head is outside the safe frame.
- Layout validation is camera-aware: projected actors are checked against presentation items and other speech boxes; speech box/tail must never overlap the speaker's own head (`bubble-head`, `bubble-tail-head`).
- Captions, titles and chrome never zoom; they stay centered/readable in screen space.

## Pacing tips
- Open wide/two-shot to establish the space; move to `medium`/`closeUp` on the speaking character; use `face` for an emotional turn; return to `twoShot`/`wide` for a resolution.
- Keep shots at least ~1.8–2.5 s apart so transitions settle; don't hop camera during a short dialogue line unless it is an intentional reaction.
- Do not use camera motion to replace acting — every scene still needs principal actor action.
- Never invent text/pop-ups when adding camera shots; cinematography only changes how the requested content is shown.
