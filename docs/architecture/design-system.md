# StickStudio 2026 Design System

This is the detailed design contract behind `theme.js`, `themes/*.json`, `rig/character.js`, `draw/presentation.js`, and `draw/captions.js`.

## Character (2026 stickman)

- 4.8 head-tall silhouette: capsule limbs with tapered joints, consistent limb weight (≈6% of figure height), rounded hands/feet, clean ink outline plus soft fill. Never flat MS-Paint sticks.
- Head: radial-lit fill, crisp outline, bright rim arc, two solid oval eyes with glints, brows, minimal mouth; optional hair tuft, accent scarf with flowing tail, optional bag. Strong readable silhouette at 1× and phone size.
- Palette from theme.character: body, bodyShade, limbShade, head, headShade, outline, eye, brow, mouth, hair, accent, accent2, scarf, rim, shadow.
- Back limbs use shade colors; front limbs use body; highlight strokes follow the character's front side.

## Motion language

- 12 principles applied lightly: anticipation, follow-through, overlap (scarf/hair/arm overshoot), arcs, squash/stretch via pelvis drop and bounce on impacts, timing contrast (snappy accents + calm holds), secondary motion (breathing, head drift, scarf), deliberate pose-to-pose acting, expressive hands/feet.
- Planted feet; feet never slide during stance. Walk/run/sneak stride cycles have counter-swing and pelvis bob.
- Full-body contact actions: push/pull/lift/carry/grab/place/press/open/close/sit/stand/ride/climb/fall/recover. Protected actions are never silently replaced by gesture alternatives.
- Idle is not frozen: subtle breathing, head drift, blink, scarf motion; holds still respect the motion gate (≤2.5 s without principal progress).

## Composition & layout

- Native 16:9 (1920×1080), 30 fps; safe margins: 96 px sides, 72 px top/bottom; 12-column grid token.
- Stage ground at y=760; actor base height 360 px (child 300 px for `alex-young` cast); props on/near stage; presentation panels in upper side region (right for LTR, mirrored for RTL), above caption band.
- Caption region: boxed card centered at y≈780, max width 1400–1440 px, max 2 lines, accent bar on the leading edge (left LTR / right RTL), emphasized words highlighted in accent. Takeaway strip uses accent fill with contrasting text.
- Negative space: generous; one focal idea per scene; at most 1 primary card + 1 supporting element per scene.
- Scene chrome: thin top progress rail + small chapter label (subtle, opacity 0.55–0.72).

## Typography

- Families: Poppins Bold (`SS-Display`), Poppins SemiBold (`SS-Body`), Vazirmatn Regular/SemiBold/Bold (`SS-Fa`, `SS-FaSemi`, `SS-FaBold`), Noto Sans fallback, Archivo Black (`SS-Poster`).
- Roles/sizes: title 92–104, keyword 68–74, explanation 44–45, quote 52–54, chapter 76–82, takeaway 50–52, body 38, label 28–29. Line heights 1.06–1.42.
- Wrapping: token-based with bidi-aware word placement (logical order, RTL right-to-left positions); auto-shrink from base size to 70% before overflow is reported; glyph coverage rejects emoji/control/unsupported glyphs; Persian digits in numeric displays for `fa`.
- Captions read at locale pace (EN 180 wpm / FA 160 wpm), prefer 6–14 words, clauses chunked, 2 lines max, no walls of text. Reading-time validation rejects fast/short cues.

## Themes (3 built-in full StylePacks)

- **midnight-glass** — deep blue-black bg/alt, glass surface, ivory ink, cyan `#5eead4` / amber `#fbbf24` / violet `#8b9cf9`; crisp capsule lines 10/4.5, glow, grain 0.055, vignette 0.42; cinematic ease, overshoot 1.06, default push + fade. Variants: dusk-cyan, amber-focus.
- **ink-paper** — warm bone paper `#f4ecdc`, graphite ink `#211c17`, vermilion `#d2462a`, sage `#3f6b58`, ochre `#b7791f`; skull-white figure with ink outline, hand-drawn wobble 1.1, grain 0.09, paper lines; editorial ease, overshoot 1.03, default pan + fade. Variants: manuscript, sage-note.
- **signal-pop** — off-white field, cobalt `#2148d6`, tangerine `#f26b1d`, mint `#16a37f`, heavy ink 11/5 bold-ink line, grid background, grain 0.03, vignette 0.08; snappy easeOutCubic, overshoot 1.12, default push + wipe. Variants: poster-blue, mint-flash.

Each theme JSON: palette roles, character colors, line (width/outline/taper/technique/wobble), effects (grain/vignette/glow/scanlines/shadowAlpha/paper), typography (fonts per role/locale, sizes, lineHeights, maxLines), layout (size/safe areas/ground/caption region/grid/chapter card), caption tokens, motion tokens (feel/ease/overshoot/tremble/pacing/default camera + transition), variants.

## Presentation elements

Cards/panels use flat surface fills + two-step offset faux shadow + crisp borders + accent bar (GPU-friendly; no heavy runtime blur). Elements: chapterCard (giant number, title, underline), editorial card (emblem + title + body + badge), callout (icon + title + body pill), quote (oversized quote mark, text, attribution), counter (animated value with prefix/suffix/decimals + label), bar (animated proportion), timeline (line draws, nodes pop, alternating labels), connector (animated arrow with progress), icon/emblem (39 original procedural emblems + bounded vector props), diagram (nodes + animated edges), memoryBar (four lit/dim segments), puzzle (four pieces converge + labels + glow), photoStrip (stacked photos move aside), brain↔library morph, mirror compare, split compare, stairs, domino chain, bridge, orbit network, iceberg layers, takeaway strip, spotlight, banner. All use semantic reveal timing and respect duration.

## Accessibility / contrast

Theme tokens are checked: ink/body/caption contrast ≥ 4.3:1, accent on bg ≥ 2.4:1. Text never relies on color alone (cards, size, accent bars, icons). Silent film: all meaning is carried by readable text, motion, and pictures.
