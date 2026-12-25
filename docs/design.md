# Design

StickStudio is a **silent 2026 animated editorial** system: warm or cinematic backgrounds, clean ink-line figures with soft fills, generous negative space, readable typography, and purposeful motion. Visual logic is deterministic: the same `SceneSpec` + theme + locale + time always draws the same frame.

## Character rig (`src/video/rig/`)

- Proportions: ~4.8 head-tall figure; fixed bone lengths (`skeleton.js`): hip 0.465H, torso 0.255H, neck 0.075H, head offset 0.115H, head radius 0.105H, upper arm 0.16H, forearm 0.15H, thigh 0.235H, shin 0.23H, foot 0.105H.
- **Analytic 2-bone IK** (`ik.js`) returns elbow/knee and clamps to the reachable annulus; validation fails on changed bone lengths, NaN joints, and unreachable contact targets.
- **Planted gait** (`gait.js`): walk/run/sneak cycles with stance/swing, counter-swing, pelvis bob/sway, and a planted-foot invariant (stance foot world position stays fixed while root advances).
- **Contact poses** (`contacts.js`): push, pull, lift, carry, grab, place, press, open/close, sit/stand, ride, climb, fall, recover. Hand targets are clamped to the arm annulus; detached/unreachable contacts are validation errors.
- **Actor evaluation** (`actor.js`) is stateless: position, facing, base pose, transient action pose, gait, expression and visibility are computed from scene time. Actions include enter/exit/walk/run/jump/fall/land/sit/stand/look/point/reach/grab/push/pull/place/open/press/react/gesture/type/think/wave/celebrate/facepalm/cry/laugh/reflect and more.
- **Pose library** (`pose.js`): rest, point, think, reach, carry, sit, surprise, slump, celebrate, wave, shrug, facepalm, type/write/draw, cry, crouch, fall, land, jump, ride, climb, hug, reflect, offer, openHands. Idle motion adds breathing, head drift and pose-specific secondary motion (wave, type, laugh, cry, celebrate).
- **Expressions** (`expressions.js`): eye openness, brow angle/height, mouth shape (line, softSmile, smile, grin, smallO, o, frown, smirk, wavy, pursed), deterministic blink.
- **Rendering** (`character.js`): outlined capsule limbs, tapered joints, shaded back limbs, radial-lit head, rim arc, hair tuft, accent collar, flowing scarf (secondary motion), optional bag, contact shadow. Back/front limbs draw in depth order. `hand_drawn` themes add a tiny deterministic wobble.

## Motion principles (applied lightly)

Anticipation → action → overshoot/settle (`snap`, `easeOutBack`); overlapping secondary motion (scarf, head drift); arcs; contrast between fast accents and held reading beats; pose-to-pose acting driven by beats, never random jitter. Camera moves are subtle (default 1.0→1.035 push) and never substitute for principal picture progress.

## Presentation + story hybrid

Each scene has an archetype (`registry/archetypes.js`): `character-stage`, `interaction-contact`, `split-screen`, `scale-contrast`, `crowd-reaction`, `big-typo-banner`, `editorial-spread`, `kinetic-concept-card`, `diagram-build`, `timeline-build`, `counter-chart`, `quote-card`, `chapter-card`, `recap`, `stairs-progress`, `domino-chain`, `spotlight-reveal`, `mirror-compare`, `bridge-cross`, `orbit-network`, `iceberg-layers`. These are data/templates (rects, reveal timing, components), not free-form code.

Layout: 1920×1080; safe margins 96 px sides / 72 px top-bottom; ground at y=760; captions boxed at y≈780 above the bottom safe area; presentation lives in the upper side region (right in LTR, mirrored left in RTL); characters play on the stage with props; captions are readable on their own card with accent bar and emphasized keywords.

## Typography

- Display: Poppins Bold (`SS-Display`) / Vazirmatn Bold (`SS-FaBold` for Persian).
- Body/captions: Poppins SemiBold (`SS-Body`) / Vazirmatn (`SS-Fa`, SemiBold for labels).
- Sizes per theme: title ≈ 92–104 px, keyword ≈ 68–74 px, explanation 44–45 px, quote ≈ 52–54 px, takeaway ≈ 50–52 px, body 38 px.
- Captions: 2 lines max, auto-shrink to 70% then validation fails; word-level accent highlight for emphasis; RTL word ordering; Persian digits; Vazirmatn shaping via Skia/HarfBuzz; glyph coverage check.
- Fonts are OFL and bundled in `assets/fonts/` (see `THIRD_PARTY_NOTICES.md`).

## Three StylePacks (data only: `themes/*.json`)

| Theme | Idea | Palette | Surface | Motion feel |
|---|---|---|---|---|
| `midnight-glass` | Cinematic night explainer | deep blue-black, ivory, cyan + amber + violet | glass cards, soft glows, grain 0.055 | cinematic, easeInOutCubic, overshoot 1.06 |
| `ink-paper` | Warm editorial / hand-inked | bone paper, graphite ink, vermilion + sage + ochre | paper cards, subtle wobble, grain 0.09 | editorial, easeInOutCubic, overshoot 1.03 |
| `signal-pop` | Bold data poster | off-white, cobalt + tangerine + mint | flat white cards, bold ink, grid | snappy, easeOutCubic, overshoot 1.12 |

A theme token set includes palette, character colors, line width/outline/taper/technique/wobble, effects, typography fonts/sizes/line-heights/max-lines, layout, caption tokens, motion tokens (feel, ease, overshoot, pacing, default camera/transition), and variants. Adding a theme is a JSON file + `theme.register`.

## Registry-driven elements

Actions, props/emblems, archetypes, styles, templates and providers are registries with `register/get/list`; adding a theme, prop (bounded vector or custom draw), action or provider requires no renderer edits. Vector props are bounded data (≤48 nodes, depth ≤3, ≤12 keys/node, ≤8 anchors, `#RRGGBB` only); raw SVG/script/URL content is rejected.

## Format

Only 16:9 is shipped and tested. Layout tokens are parameterized so 9:16 can be added later; never crop a finished 16:9 film.
