# Style Guide — Warm Expressive Storybook Stage

The default look is **a warm, expressive storybook stage**: layered original characters in living places with clear foreground, middle and background, readable acting faces and purposeful motion. It is inspired by the *craft* of modern story animation (instantly readable emotion, strong character identity, dressed bodies in cinematic sets, friendly celebratory accents, dramatic light only when the story calls for it) but every character, set, prop, composition and text is original to StickStudio. No scene, title, character, mascot, brand or composition from any reference may be recreated.

## Character construction
- Named, layered parts: head, hair, eyes, upper lids, brows, pupils, highlight, mouth, facial hair, torso, clothing, arms, hands, legs, shoes, headwear/accessories.
- **Signature trait (ours):** every head is a soft squashed circle with **outlined eye rings** (a thin dark ring around each white eye) and **paired catchlights** in every pupil. No rim strokes, halos or crown highlights are drawn; characters separate from backgrounds by colour and brightness.
- Proportions (share of standing height): **adult/elderly** head 38%, neck/collar gap 4%, torso 31%, legs 27%; **child** head 44%, neck gap 3%, torso 30%, legs 23%. Head diameter is stable at every head tilt because the neck is a short, visible skin column.
- **Line weight is one setting:** `src/video/rig/line-style.js` (`LINE_STYLE.outlineRatio` ≈ 0.6% of height, range 0.5–0.7%; head silhouette 0.7%; inner details 0.35%; thin black legs 3%). Tune `scale` or the ratios once there to change every character.
- Every character uses the **same plain white fill** (`#FFFFFF`, neutral shade `#E8E9EC`) — classic stickman tradition — with no skin-tone settings, ethnic features or culture-specific designs. Head/hands/lids are white.
- Nothing wraps the face or runs under the chin. **No head coverings, wraps or hoods exist** in cast, outfits, samples, prompts or schema; legacy values resolve to normal hair. Hats/caps sit only on top of the head. Hair is a cute cartoon library built from at most one back piece and one front piece with smooth curves rising slightly beyond the head outline, natural hairline, one shade and one highlight, small motion bounce, and natural colours only (black, dark brown, brown, ginger, blonde, grey): **side part, textured crop, quiff, child tuft, high ponytail, top bun, pigtails, short bob, elder** (bald with small side tufts). Hair never covers eyes/brows or closes under the chin. One global setting (`src/video/rig/style-settings.js`, env `STICKSTUDIO_HAIR=off`) turns hair off; characters stay complete through white heads, outfits, accessories, facial hair and silhouettes.
- Hands are rounded mittens with a thumb; separate fingers only via opt-in `handStyle:"fingers"`. Torso, waist and hips form one clean shape (garment envelope + optional waistline/belt), and legs start inside the hips.
- Eyes: large white ovals just below head centre, pupil about a third to half of the eye, small highlight, movable upper lids (blink + half-lidded expressions). Brows thick and detached. Mouth is small with many shapes. No nose.
- Clothes are separate from the character (face/skin/hair/body) and swappable by data: suits, shirts, tees, sweaters, vests, cardigans, coats, pinafores, uniforms, jackets. Flat colour + one shade step + simple folds; optional simple pattern (stripe, dots, plaid). Accessories: glasses, top-only hat/cap, bag.
- **Outfits:** one **universal** outfit pack (`default`) with varied colours/patterns/professions; no culture- or group-specific packs, no skin tones. Characters, outfits and professions are plain data (`src/video/rig/outfits.js`) with `registerOutfit`, `registerPack`, `cast.register`. Professions: everyday, doctor, nurse, teacher, student, chef, shopkeeper, officeWorker, farmer, builder, driver, policeOfficer, firefighter, scientist, artist, athlete.
- Expressions: neutral, happy, laughing, sad, crying, angry, worried, scared, surprised, thinking, suspicious, proud, tired, shy, plus calm, curious, focused, excited, confident, confused, grateful, determined, hopeful, relieved, awed, embarrassed, grief, bored, disgusted, sleepy.

## Worlds
- Reusable locations: home, street, school/classroom, office, shop/supermarket, park/nature, night exterior, clean white explainer space (`explainer`), plus existing cafes, forests, etc.
- Layers: background depth, middle play space, foreground props; lower contrast in the background so characters read first. Every character and prop stands on defined ground with a soft contact shadow.
- Sets are recombinable and driven by `setting` + `mood` + environment props.

## Colour and light (starting palettes)
| Mood | Main colours | Light |
|---|---|---|
| `bright` (default) | sky `#7EC4EA`→`#D6F0FA`, green `#7CB342`, warm `#F4C95D` | soft warm light from upper left |
| `warm-evening` | orange `#D98A45`, dusk violet `#9C86B8`, earth `#9A5B32` | low warm side light |
| `night` | `#0F1A38`→`#27447A`, window glow `#FFC978` | cool ambient plus one warm source |
| `dramatic` | near black `#0C0C10`, rim red `#E5483D` or orange `#FF9A3C` | strong rim, deep shadow |
| `clean` | white `#FDFCF8`, pale blue shade `#CFE3F2`, one accent | flat, minimal shadow |

Mood is a scene field (`scene.mood`) and maps synonyms like `calm`, `tense` or `mystery` to these palettes. Characters separate from every mood through skin/outfit colour, ink outlines and the background contrast rule — not via rim strokes or halos.

## Objects and placement
Object sizes derive from character landmarks (share of standing height H): knee ≈ 0.12H, hip ≈ 0.27H, waist ≈ 0.42H, shoulder ≈ 0.58H, head ≈ 0.81H. A chair seat sits near knee height, a table near hip/waist height, and a door is clearly taller than an adult (≈1.08H). `src/video/prop-fit.js` holds the landmark ranges and recommended heights; props without an explicit scale are fitted automatically. Every prop is anchored to floor, wall, a surface or a hand. Automated checks flag floating, intersecting, off-screen, out-of-scale and face-blocking props; fewer well-placed objects beat clutter.

## Framing and camera
Wide, medium, close-up, extreme close-up, over-the-shoulder, high/low angle and object insert through `camera.shots`. Story scenes keep the main character around 40–55% of frame height in medium framing. Camera moves follow meaning (push on realization, pull back for isolation, pan to discover). In 9:16 keep the bottom fifth free of essential content; captions sit around 68–76% of height. Text never covers a face or key action.

## Motion
Anticipation, weight shift, arcs, overshoot/settle, follow-through in hair/accessories, readable holds. Characters stay alive with blinking, breathing, gaze changes and listener reactions; eyes and brows lead emotion. Props and environment participate. Symbols and sparing accents (sparkles, sweat drop, tears, motion lines, snow) clarify meaning; they are never decoration without purpose.

## Text
Captions are short, bold and outlined, one word/short phrase following speech or narration. **On-the-word reveal** (`wordReveal:true` + `wordTimings`) shows each word as narration reaches it, estimated from reading timing or supplied from a creator's own recorded human voice (`--timing`). Persian letter joining and RTL order are preserved during reveal/highlighting. Large hooks use heavy rounded type at the top third only when requested.
