# Design

StickStudio is a **2026 animated editorial** system (sound on by default, no human voice): warm or cinematic backgrounds, clean ink-line figures with soft fills, generous negative space, readable typography, and purposeful motion. Visual logic is deterministic: the same `SceneSpec` + theme + locale + time always draws the same frame.

## Character rig (`src/video/rig/`)

- Proportions: ~4.8 head-tall figure; fixed bone lengths (`skeleton.js`): hip 0.465H, torso 0.255H, neck 0.075H, head offset 0.115H, head radius 0.105H, upper arm 0.16H, forearm 0.15H, thigh 0.235H, shin 0.23H, foot 0.105H.
- **Analytic 2-bone IK** (`ik.js`) returns elbow/knee and clamps to the reachable annulus; validation fails on changed bone lengths, NaN joints, and unreachable contact targets.
- **Planted gait** (`gait.js`): walk/run/sneak cycles with stance/swing, counter-swing, pelvis bob/sway, and a planted-foot invariant (stance foot world position stays fixed while root advances).
- **Contact poses** (`contacts.js`): push, pull, lift, carry, grab, place, press, open/close, sit/stand, ride, climb, fall, recover. Hand targets are clamped to the arm annulus; detached/unreachable contacts are validation errors.
- **Actor evaluation** (`actor.js`) is stateless: position, facing, base pose, transient action pose, gait, expression and visibility are computed from scene time. Actions include enter/exit/walk/run/jump/fall/land/sit/stand/look/point/reach/grab/push/pull/place/open/press/react/gesture/type/think/wave/celebrate/facepalm/cry/laugh/reflect and more.
- **Pose library** (`pose.js`): rest, point, think, reach, carry, sit, surprise, slump, celebrate, wave, shrug, facepalm, type/write/draw, cry, crouch, fall, land, jump, ride, climb, hug, reflect, offer, openHands. Idle motion adds breathing, head drift and pose-specific secondary motion (wave, type, laugh, cry, celebrate).
- **Expressions** (`expressions.js`): eye openness, brow angle/height, mouth shape (line, softSmile, smile, grin, smallO, o, frown, smirk, wavy, pursed), deterministic blink.
- **Rendering** (`character.js`): intentionally simple and plain — outlined capsule limbs, tapered joints, shaded back limbs, radial-lit head, rim arc, small hair tuft, contact shadow, expressive face and speaking mouth. No scarf, cape, collar or extra accessories are drawn (an explicit `accessories.bag` remains optional). Back/front limbs draw in depth order. `hand_drawn` themes add a tiny deterministic wobble.

## Motion principles (applied lightly)

Anticipation → action → overshoot/settle (`snap`, `easeOutBack`); overlapping secondary motion (head drift, arm follow-through); arcs; contrast between fast accents and held reading beats; pose-to-pose acting driven by beats, never random jitter. Camera moves are subtle (default 1.0→1.035 push) and never substitute for principal picture progress.

**Movement contract** (`src/video/movement.js`): walk 240 px/s (cap 360), run 440 (cap 620), sneak 120 (cap 200), scaled by figure height. Travel cycles are strictly constant-velocity (linear root + linear gait progress) — no ease-in/ease-out speed changes. Compile lengthens over-fast travel to the cap, trims overlapping non-travel actions, and shifts later beats after a travel arrival; validation fails `movement_too_fast`. Actors never rush in and stall.

## Presentation + story hybrid

Each scene has an archetype (`registry/archetypes.js`): `character-stage`, `interaction-contact`, `split-screen`, `scale-contrast`, `crowd-reaction`, `big-typo-banner`, `editorial-spread`, `kinetic-concept-card`, `diagram-build`, `timeline-build`, `counter-chart`, `quote-card`, `chapter-card`, `recap`, `stairs-progress`, `domino-chain`, `spotlight-reveal`, `mirror-compare`, `bridge-cross`, `orbit-network`, `iceberg-layers`. These are data/templates (rects, reveal timing, components), not free-form code.

Layout: landscape 1920×1080 (safe 96/72, ground 760, captions y≈780) or portrait 1080×1920 (safe margins ~72 sides, 160 top, 250 bottom; ground 1236, captions y≈1454, larger phone-readable type); presentation lives in the upper side region (right in LTR, mirrored left in RTL); characters play on the stage with props. A deterministic layout resolver samples moving actor paths, moves colliding presentation/props/cues and keeps them out of the caption band; speech boxes auto-avoid pop-ups/captions/other actors and stay strictly above the speaker's head. Validation samples densely across the timeline for every pair (presentation, caption, speech box, actor, prop, image).

**Shape language** (`primitives.panelPath`): all cards, caption boxes, speech boxes, badges and image frames use one modern cut-corner panel (top-right and bottom-left chamfered, tiny radius elsewhere) with consistent stroke weights and flat faux shadows. Speech boxes are minimal frames (cloud shapes removed) with a crisp triangular tail that stops 16 px above the head silhouette. Captions are centered in their box with vertical centering and RTL/LTR bidi order preserved.

Modes & content: pure animation (no text), dialogue (minimal speech boxes with tail above the speaker and mouth animation), explainer (situational story), presentation (opt-in pop-ups/captions). Nothing is shown unless requested. Large requested text uses pop-style outline/shadow (`popText`/`layout:"pop"`). Locations add simple readable environment props (park: bench/tree/lamp post; office: desk/monitor/keyboard/chair/cup; etc.). Emotions use explicit pose+face actions (`smile, frown, grieve, cheer, tremble, sigh, dance, …`) and expanded expressions (`grief, angry, scared, proud, hopeful, determined, awed, …`).

Persian/RTL: `src/video/bidi.js` implements directional run layout for Canvas2D so sentence-final punctuation stays at the end and mixed Persian/English/numbers reorder correctly in captions, bubbles, pop-ups, labels and studio. Captions are fully centered in both English and Persian while preserving RTL direction. Titles use contrast-safe ink: pure white on dark themes (including the Persian top label) and dark ink on light themes.

**Setting vs theme**: outdoor daytime settings (`park, beach, forest, mountain, street` with `timeOfDay !== 'night'`) draw a bright daylight environment and daylight prop palette independent of the theme; `timeOfDay: 'night'` restores night colors. Dark themes never turn a daytime scene into night.

Images can be filtered/framed/animated (fit, panel cut-corner frame, shape, reveal, ken-burns, filters, duotone, tint, caption).

## Typography

- Display: Poppins Bold (`SS-Display`) / Vazirmatn Bold (`SS-FaBold` for Persian).
- Body/captions: Poppins SemiBold (`SS-Body`) / Vazirmatn (`SS-Fa`, SemiBold for labels).
- Sizes per theme: title ≈ 92–104 px, keyword ≈ 68–74 px, explanation 44–45 px, quote ≈ 52–54 px, takeaway ≈ 50–52 px, body 38 px.
- Captions: 2 lines max, auto-shrink to 72% then validation fails; centered alignment inside the reading box (both EN and FA); word-level accent highlight for emphasis; RTL bidi run ordering (punctuation at sentence end, mixed digits/Latin); Persian digits; Vazirmatn shaping via Skia/HarfBuzz; glyph coverage check.
- Built-in fonts are OFL and bundled in `assets/fonts/` (see `THIRD_PARTY_NOTICES.md`).
- **Custom fonts**: put `.ttf/.otf/.woff/.woff2` files in `assets/fonts/custom/`; refer to the font by filename base (or via `assets/fonts/custom/fonts.json`) using `scene.font` or `font` on any `text`, `dialogue`, `presentation`/`popText`/`image` item. Node registers them automatically; studio loads them from `/api/fonts` and offers font selectors; `npm run doctor` lists them. Font names are validated (`SAFE_FONT_NAME`) and sanitized before building canvas font strings.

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
