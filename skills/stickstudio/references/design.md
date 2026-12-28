# Design Guidelines

## Content and modes
- Nothing appears unless the user wants it: no invented captions, titles, pop-ups, facts, data, quotes, or extra visual gimmicks. Pop-ups/captions/bubbles are opt-in or mode-defined.
- Four user-controlled modes:
  1. **Pure animation** — characters/avatars interacting; no text at all. If text is requested, make it large, pop-styled, brief, and collision-free.
  2. **Dialogue** — speech clouds above speakers, readable text, alternating or user-specified order; speaking character's mouth animates; listeners react.
  3. **Explainer / situational story** — not slides: setting, props, emotions and circumstances carry the meaning.
  4. **Presentation / storytelling** — existing cards/pop-ups/timelines/counters/diagrams, extended with new layout safety and text controls.
- Narration-first preserves the supplied text exactly and pairs it with light, meaningful visuals.

## Staging and locations
- 16:9 landscape 1920×1080 (safe margins ~96 px sides/top, ground y≈760, captions y≈780–930) or 9:16 vertical 1080×1920 (safe ~72 px sides, 160 top, 250 bottom; captions start ≈ y 1454 with phone-readable type). Keep characters on the ground line unless jumping/lying/sitting; avoid placing them over the caption band.
- Props must rest on supports (ground/shelf/wall/another prop) or be attached to a hand; directional held items declare `grip` and `forward`. Pacing: 1–2 short sentences ≈ 3–4 s, longer text more; include pauses and establishing holds; no filler icons.
- Simple readable settings: park (bench + lamp post + tree + clouds/sun), office/computer (desk + monitor + keyboard + chair + cup + plant + window/shelf), cafe (table, cup, chairs), home (sofa, table, lamp, plant), bedroom (bed, desk, laptop), classroom (whiteboard, desks), library (shelves, table), street (buildings, lamp posts, bench), gym, beach, forest, mountain, space, studio, kitchen, hospital, transit. Environment props are placed behind the action; keep interactive props within arm reach (~0.31×height from shoulder).
- Use staged left/right balance for dialogue and presentation; use foreground/background z-order (environment 1–2, interactive props 4, actors 4–5, bubbles/pop-ups above).
- Use weather (`rain`, `snow`) and `timeOfDay: "night"` only when it serves the story/request.

## Emotions and acting
- Show feelings with pose + face + timing, not labels: grief = slumped posture, lowered head, grief face; joy/excitement = cheer/celebrate bounce, smile, open arms; sadness = frown/reflect/sigh; fear = tremble; anger = react(angry)/stomp; pride = proud face; hope = hopeful expression and upward gaze; relief = sigh/smile; love/support = hug/reach. Pair an emotion with a causal beat and a settle.
- Motion rhythm: a principal action or visual change at least every ~2.5 s; vary actions (avoid repeating the same non-protected lead action more than twice in a row). Open on an action, close on a reaction/settle.
- Speech boxes: minimal cut-corner frame (cloud shapes removed); 2–4 lines; ~16 words max; keep text large enough (~32 px) and away from pop-ups; the slim tail points just above the speaker's head and never covers the face.

## Typography and color
- Theme fonts: `SS-Display` (Poppins Bold) / `SS-Body` (Poppins SemiBold) for Latin, `SS-Fa`/`SS-FaSemi`/`SS-FaBold` (Vazirmatn) for Persian, `SS-Poster` (Archivo Black) for poster text. All rendered text goes through the shared locale-aware font + bidi renderer.
- Minimal caption card: soft surface, no border, no accent bar/underline; subtle accent highlight for emphasis words.
- Pop-styled text: large display font, outline in background color + offset flat shadow, brief on-screen duration, centered/aligned, never colliding with actors/captions/other elements.
- Contrast: ink/background ≥ 4.3, caption ink/caption bg ≥ 4.3, accent/background ≥ 2.4. Themes: `midnight-glass` (cinematic deep blue + cyan/amber), `ink-paper` (warm light editorial), `signal-pop` (high-energy bright).
- Persian/RTL: base direction RTL; punctuation stays at sentence end (period/question mark/comma attached correctly), mixed Persian/English/numbers reorder by direction runs; Persian digits preserved; `dir="auto"` in studio inputs; verify rendered frames and `npm run doctor`. Subtitles are centered in their box in both English and Persian; titles use contrast-safe ink (pure white on dark themes including Persian top labels).
- Setting vs theme: daytime outdoor settings stay bright regardless of theme; use `timeOfDay:"night"` for night. Characters are plain (no scarf/cape); panels/cards/bubbles/images share the cut-corner shape language. Movement uses `movement.js` constant speeds; do not hand-author overlapping actions for the same actor.

## Images and visual flexibility
- Use images when the user wants them or supplies content assets; otherwise keep procedural. Process images for a cinematic feel: `kenBurns` slow push/pan, `frame: "photo"`/`"polaroid"`, `shape` circles/arches, `reveal: wipe/iris/slide`, restrained `filter`/`duotone`/`tint`, captions only when requested. Never stretch or distort: `fit:"cover"` crops, `"contain"` letterboxes cleanly.
- Keep effects purposeful: confetti for small wins, sparkles for wonder, speed lines for chases, impact for realizations, rain/snow for mood. No heavy per-frame blur/gradients/shadows (performance and flat-design consistency).

## Cinematography
- Use wide/two-shot to establish space, medium/close-up for dialogue and action, face/extreme close-up for emotional beats. Keep faces clear: presets frame heads in screen pixels with headroom for speech boxes. Keep moves smooth (default 1.35 s easeInOutSine) and avoid camera-only motion. Captions/titles/speech boxes stay screen-space, centered/readable, and collision-checked against camera-projected actors. See `camera.md`.

## Layout and collision
- Use the automatic layout resolver and validation gate. Presentation items should occupy side/top zones; chapter cards are top banners (keep them clear of heads and captions). Bubbles are placed dynamically above speakers with collision avoidance. Downloaded assets are treated like presentation items.
- When nudging manually, keep locked positions inside safe areas and re-run validation. Fix overlap errors by moving or shrinking rather than removing content or disabling checks.

## Audience appeal (2026–2027)
- Strong opening image/action, clear rhythm, emotionally readable characters, crisp minimal composition, varied camera pushes, intentional color, brief text only when it earns its place. End with a calm settled frame (or an explicit CTA only if the user requests text).
- Do not use fake metrics/claims or invent data for retention; make the user's own content clearer and more engaging.

## Custom fonts

Put font files in `assets/fonts/custom/` and refer to names via `scene.font` or element `font`; see `fonts.md`.
