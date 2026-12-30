# Stick Studio: New Visual Style and Original-Content Safeguards

## 0. Read this first

You cannot view images, and you do not need to. **This document is the complete brief and the only visual reference.** Do not ask for the reference images. They were described by someone who saw them; sizes, positions and colors below are estimates by eye, so treat numbers as good starting points.

This is a new task, separate from earlier ones. Do it as **one continuous implementation**, not a series of plans or phases. Spend your effort on code, rendered output and verification. Technical choices are yours: study the repository and decide what fits it.

## 1. My request

The infrastructure we built is flexible and large. Now I want the **design style and the characters to change completely**. The current character system, its finger system and its overall look are not appealing enough, and most people prefer a newer style.

I want a style that is attractive to everyone (children, women, men, young and old), clearly inspired by the references described below, but **original and recognizably our own**.

I also want the videos made with this product to avoid the problems that get YouTube animation channels demonetized, to infringe no one's copyright, and to follow the rules in section 5.

All code, samples and documentation must be updated to match, and all previews regenerated so the program can be seen working.

Keep from earlier work: the direction layer for the text LLM, correct Persian rendering, a tidy repository with generated files git-ignored, simple hands by default (finger system kept only as opt-in), and no contact sheet mechanism. Where this document conflicts with earlier plans about visual style, this one wins.

## 2. The references, described

These belong to other people. Use them to understand a feeling and a craft level only. **Do not recreate any scene, character, title or composition described in this section.**

### Reference A: six dramatic YouTube thumbnails

A 3×2 grid on a dark page. Each thumbnail is 16:9. All share one look.

**Shared look**
- Character: a very large, smooth, bald, round head in pale warm grey or cream. Big white eyes with small dark pupils, heavy upper lids, soft reddish-grey shading around the eyes that reads as tired or anxious. Tiny mouth, practically no nose. Thick dark outline. Soft gradient shading makes the head look like a matte 3D ball or a digital painting. Body in the same pale material, hands thick and rounded.
- Light: very dark background, one strong colored light, and a bright thin rim along the edge of the head and shoulders.
- Framing: very close. The face and upper body fill most of the frame below the title.
- Title: huge, heavy, rounded, white capitals with a soft dark shadow or edge, across the top quarter to third, nearly full width, two to four words, ending in punctuation.

**The six**
1. A bathroom mirror, cold grey monochrome. The back of the head fills the left foreground; the mirror shows the same face, worried, teeth slightly showing, skin blotchy.
2. Near-black. Thick black cables coil around the character and fill the frame; two chubby hands grip a game controller at bottom center; a sweat drop; wide nervous eyes.
3. Black background with one giant word in rough red brush strokes behind the character. Waist-up, slanted brows, half-closed eyes, red light along the edges of the head and body.
4. The character sinks into black smoke-like tendrils and reaches toward the viewer with a hugely foreshortened open hand, lit warm orange.
5. A snowy pine forest at night in deep blue. A dark winter jacket dusted with snow, sharply angled brows, determined eyes, visible white breath, falling snow.
6. In bed in the dark, covers pulled up, holding a phone whose orange glow is the only warm light on a wide-eyed, sweating face.

**Take:** emotion readable instantly, expressive eyes, rim light, visual metaphors, bold short hooks.
**Leave:** constant gloom, adult themes, one face in one mood.

### Reference B: one hand-drawn frame

- Pure white background with much empty space.
- A round white head, very large (about two thirds of the frame height), right of center, with a black outline of slightly uneven, hand-drawn weight and a pale blue crescent of shade down one side.
- Short, spiky, messy dark grey hair covering the top, with sideburns.
- Two very thick dark eyebrows: one slanted down toward the middle (suspicious), the other flatter and raised.
- White oval eyes with small dark pupils pushed to the top, looking up at an idea.
- A large drooping dark grey mustache about half the head width, and a small crooked smirk beneath it.
- Body: a single thin black line. One bent arm holds a small flip phone to the side of the head; the other crosses the chest and supports that elbow.
- Top left: a cloud-shaped thought bubble containing a big black "!", with two small circles leading down to the head.

**Take:** the face does the acting; hair, brows and mustache give instant identity; a simple symbol shows the thought; clean space.

### Reference C: four vertical 9:16 story frames (the most important reference)

**Shared look**
- Heads: round, cream white, thick black outline, about 35–40% of the character's height. Eyes often half-lidded with sly, smug or serious brows.
- Bodies: **real clothes** (suits, shirts, ties, vests, uniforms, caps, hats) over the torso and arms; thin black stick legs; small simple hands.
- Worlds: detailed flat-color environments with soft gradient shading, clear foreground, middle and background, real perspective, and a different color mood in each.
- Captions: a single word or two, bold white with a black outline, centered in the lower part, roughly 70% of the way down.

**The four**
1. An autumn farm at dusk: pale purple-orange sky, a house with a steep triangular roof, a wooden fence, orange-brown earth, a rectangular pit with a dirt pile in the foreground. Two adults: one with side-parted ginger hair, black suit, white shirt and tie; one with a wide brown hat, blue vest and orange shirt, raising an arm.
2. A sunny amusement ride: bright blue sky, white clouds, a red balloon, green trees, a white and red ride car on a wooden platform with rails. A crowd in several rows, giving depth. In front, a man with slicked black hair, jacket and tie, and a child in a red cap.
3. A prison-like room in teal grey: brick walls meeting in a corner, high barred windows, a diagonal beam of light, a vertical pink painted stripe. A stern officer with a mustache, navy uniform, peaked cap with a gold badge, holding up a small pink object.
4. A deep blue night outside a house: horizontal siding, a window with closed blinds glowing faintly, an outdoor air-conditioning unit, green grass, stones, a softly glowing mushroom, and a figure in dark clothes seen from behind, mostly in shadow.

**Take:** simple characters in rich, cinematic places. Simple enough to animate well, rich enough to look premium, and suited to any story.

### Reference D: a cheerful illustration (watermarked stock art)

- White background. A character with a white circular head (about 40% of total height), thick black outline, two small dot eyes, a wide open smile with a pink tongue.
- A white rounded capsule torso, thin black legs in a wide stance.
- One arm raised high holding a short golden sword with shine lines around it; the other holding a red rose with green stem and leaves.
- Standing on a small rounded green hill with grass tufts and tiny blue flowers; yellow four-point sparkles and little stars float around.

**Take:** warmth and friendliness, one or two saturated props against calm space, small celebratory accents, a little "island" of ground framing the character.
**Never** reproduce this scene: it is stock art owned by someone else.

## 3. The style to build

**A warm, expressive storybook stage:** C's dressed characters in living places, as the base; B's acting faces and strong identity; D's friendliness and color; A's dramatic light and bold hooks only when the story calls for them.

### 3.1 Character construction

- Draw characters from named, layered parts (head, hair, eyes, lids, brows, mouth, facial hair, torso, clothing, arms, hands, legs, shoes, accessories) so they can be mixed, animated and checked individually.
- **Our own signature:** give the cast at least one distinctive, consistent trait in head shape, eye construction or line treatment that none of the references has. Document it.
- **Superseded by section 9:** adult/elderly head 38%, neck gap 4%, torso 31%, legs 27%; child 44/3/30/23. Outline 0.5–0.7% in one line-style setting; no rim light/halo. Head/hand fill uses each character's skin tone (default warm cream `#F6F1E4`) with a soft shade away from the light.
- Eyes: large white ovals just below head center, dark pupils about a third to half of the eye, a small highlight, movable upper lids. Brows thick and detached. Mouth small but with many shapes. No nose, or the barest hint.
- Hands: rounded mitten with thumb. No separate fingers.
- Clothes are flat color with one shade step and simple folds.
- Expressions at least: neutral, happy, laughing, sad, crying, angry, worried, scared, surprised, thinking, suspicious, proud, tired, shy.
- **Superseded by section 9:** at least 8 original characters (12 in the shipped cast) with varied skin tones, hair, outfits, professions and packs (international + Iranian); no head coverings/wraps/hoods. Creators can build and save characters/outfits through data.

### 3.2 Worlds

- Layered, recombinable sets: home, street, school, office, shop, park or nature, night exterior, and a clean white explainer space, each with variations in props, time of day and palette.
- Foreground, middle and background with perspective and gentle depth fading. Background contrast stays lower than the characters'.
- Every character and prop stands on a defined ground with a soft contact shadow.

### 3.3 Color and light (starting palettes)

| Mood | Main colors | Light |
|---|---|---|
| Bright day (default) | sky `#7EC4EA`→`#D6F0FA`, green `#7CB342`, warm `#F4C95D` | soft warm light from upper left |
| Warm evening | orange `#D98A45`, dusk violet `#9C86B8`, earth `#9A5B32` | low warm side light |
| Calm night | `#0F1A38`→`#27447A`, window glow `#FFC978` | cool ambient plus one warm source |
| Dramatic | near black `#0C0C10`, rim red `#E5483D` or orange `#FF9A3C` | strong rim, deep shadow |
| Clean explainer | white `#FDFCF8`, pale blue shade `#CFE3F2`, one accent | flat, minimal shadow |

Characters must stay clearly separated from the background in every mood; add a rim or halo where needed.

### 3.4 Framing and camera

- Shots: wide, medium, close-up, extreme close-up on eyes, over-the-shoulder, high angle, low angle, object insert.
- In story scenes the main character is large: about 40–55% of frame height in a medium shot, much larger in close-ups.
- Camera movement follows meaning: push on a realization, pull back for isolation or reveal, pan to discover.
- Keep faces and text inside safe areas. In 9:16 keep the bottom fifth free of essential content, and place captions around 68–76% of the height.

### 3.5 Motion

- Characters perform the story: anticipation, weight shift, arcs, overshoot and settle, follow-through in hair and accessories, readable holds.
- Always alive: blinking, breathing, gaze changes, small reactions from listeners.
- Eyes and brows lead an emotion before the body follows.
- Props and environment participate: if the narration says someone lost everything, we see the loss happen.
- Thought bubbles, symbols and visual metaphors where they clarify an idea.
- Small accents (sparkles, sweat drop, motion lines, breath, snow, dust) used sparingly and for a reason.

### 3.6 Text

- Short hooks: very heavy rounded type, white with dark edge or shadow, two to four words, top third.
- Captions: bold, outlined, one word or a short phrase following the speech.
- Excellent Persian and English support with fonts licensed for commercial use. Never break Persian letter joining or right-to-left order when highlighting or revealing words.
- Text never covers a face or the key action.

## 4. Text LLM and project format

- Update the scene format, LLM prompts, examples and validation so a text request can choose cast members, expressions, actions, sets, moods, shots, camera moves, reveals, symbols and story shapes.
- The LLM describes intent; the engine computes positions.
- The engine can output a text description of each key moment (who is visible, where, expression, what they touch, what text shows) so the LLM and you can check a scene without seeing it.
- Existing project files still open and render, mapped to the new cast.

## 5. Original content, YouTube rules and copyright

### 5.1 YouTube policy

Understanding as of late December 2026. If you have web access, re-check https://support.google.com/youtube/answer/1311392 (stored copies may be outdated; the rules were reorganized in July 2026).

- Stickman art, code-made animation and AI tools are not banned in themselves.
- Not eligible for monetization: content that looks template-made or repetitive across a channel (the same situations with the same outcomes, image slideshows, templated storylines, AI content without the creator's own perspective).
- Not eligible: unsatisfying or off-putting content (disturbing themes repeated without a coherent story, shock clips, deceptive realistic imagery).
- Not eligible: AI personas presented as human experts on health, legal, financial or political topics.
- Reused content without substantial original contribution is not eligible.

### 5.2 Findings from a creator's study of 1,077 animation channels

These are observations from one video, not official rules or proven causes.

- At least 28 channels publicly confirmed demonetization.
- Frozen pictures for half the time or more were about 6 in 10 among demonetized channels versus about 2 in 10 among monetized ones. Camera moves or moving filters over still pictures did not save channels.
- Many channels shared the same subjects, names, titles, thumbnails and episode structures; survival stories were especially crowded.
- One channel that got monetization back reveals each element exactly when the narration mentions it. The reason for the reversal is unknown.
- Advice: borrow production technique, not another channel's subject or identity; make motion serve the story; vary episode structure; before publishing ask, "Without my channel name, why would someone choose this over ten similar videos?"

### 5.3 Build these into the product

1. **On-the-word reveal** tied to narration timing, supporting my own recorded human voice as well as estimated timing.
2. **Stillness check:** warn about long stretches with no meaningful change. Camera drift and filters do not count.
3. **Several story shapes** (journey, mystery, comparison, problem and solution, day in a life, myth and fact and others), chosen to fit the material.
4. **Sameness check** against my previous projects: topic, title, opening, structure, sets, shot order, ending, thumbnail.
5. **Creator contribution record:** angle, research, sources for factual claims, editorial decisions. The LLM asks for these instead of inventing a whole video from one line, and never presents guesses as facts.
6. **Pre-publish report:** originality question, stillness, repetition, honest title and thumbnail, sensitive topics, asset licenses, reminder to set "made for kids" truthfully, reminder to disclose realistic AI-generated or altered material.
7. **Safe defaults:** no sexual, gory, shocking or manipulative-distress content.

Checks warn and explain. Never claim they guarantee monetization or legal safety.

### 5.4 Copyright

- Every character, set, prop, composition and sample is original. Do not imitate a specific artist, channel, mascot or brand, or anything described in section 2.
- Every font, sound, music track, texture and library has a known license that allows commercial use. Keep a list with sources. If unclear, leave it out.

## 6. Update the whole project

- Replace the old default style everywhere.
- Rebuild **every** sample, visibly different from one another in topic, structure, set, cast and mood. Include at least: a Persian everyday story with a woman, a child and an elderly person; a 16:9 explainer using on-the-word reveal; a bright child-friendly adventure; a gentle night mystery.
- Regenerate all preview videos, images and posters, including one clean cast lineup image (not a contact sheet tool).
- Update README, usage, style guide, character guide, content rules and changelog. Remove stale references to the old style.
- Commit only source, needed assets and a few light previews.

## 7. Verifying without seeing

You cannot judge beauty by sight, so check what can be measured and leave the judgment to me.

- From geometry: no overlapping faces or covered text, everything inside safe areas, feet on the ground, hands meeting the objects they hold, correct layer order, no detached body parts, character size within the ranges above.
- From rendered pixels: text and character contrast, blank or missing regions, stillness duration, motion jumps.
- From the text scene descriptions: each moment matches the script's intent.
- Fix every failure and render again. A passing test suite alone is not enough.
- **Never state that the result looks good.** Say that visual quality is awaiting my review.
- Give me a short review list: for each preview, the file path, the timestamps to watch and what I should see there, so I can report problems in words.

## 8. Finishing

Complete every item; do not stop at a partial result or a list of next steps. Ask me only before destructive actions, paid services, large new dependencies (including any image-generation service) or uncertain licenses. If code-based rendering cannot reach part of the described look, get as close as you can and tell me where the gap is.

Then run all tests and builds, confirm a clean clone can render the samples, review the staged files, and commit with a clear message. Do not push.

Report to me **in Persian**: what changed, preview locations and the review list, how the cast and style work, what the content checks do, the license list, test results, the commit hash, and anything incomplete.

## 9. Follow-up refinements (priority overrides)

These rules override conflicts above (head coverings, line weight, rim/halo effects, body proportions, head color):

- **No head wraps:** no head covering, wrap or hood and no continuous shape around the face/under the chin in cast, outfits, presets, samples, prompts, schema or docs. Hats only on top. Legacy head-covering values render as a normal bob.
- **Lines:** outline ≈0.5–0.7% of character height, inner details thinner; single style setting `src/video/rig/line-style.js`. No rim strokes, halos or crown highlight; separate characters by colour/brightness. Thin legs stay readable on phones.
- **Proportions:** adult/elderly head 38%, neck gap 4%, torso 31%, legs 27%; child head 44%, neck 3%, torso 30%, legs 23%. Visible neck, clean torso/waist/hips, legs inside hips.
- **Hair:** small clean front (+ optional back) library; no fine strands; eyes/brows clear; long hair behind shoulders; test every style with tilts/angles.
- **Cast:** warmer, cuter, more diverse (skin tones, ethnic features, hair/clothing colors, body types, ages) without stereotypes; Parvin, Dara, Setareh recognizable; four simple main leads (Mira, Dara, Setareh, Parvin); professions doctor, nurse, teacher, student, chef, shopkeeper, office worker, farmer, builder, driver, police officer, firefighter, scientist, artist, athlete.
- **Outfits/packs:** character (face, skin, hair, body) separate from outfits/accessories; data-defined; two packs `international` and `iranian` (Iranian feel via colors/patterns/homes/objects/places, never head coverings); expose packs/outfits/skin tones/professions to the LLM and validate.
- **Objects:** size from character landmarks (knee, hip, shoulder, head) in `src/video/prop-fit.js`; anchor floor/wall/surface/hand; scale with depth; automatic checks for floating, intersecting, off-screen, out-of-scale and face-blocking props on every frame of every sample; prefer fewer well-placed objects.
- **No contact sheet mechanism:** remove code, commands, tests, generated/tracked files and documentation references; keep useful preview PNGs; cast lineup is an ordinary scene rendered through the normal preview path.


## 10. Final-round override (wins over all sections above)

- **One universal character design:** every character has the same plain white fill (`#FFFFFF`, neutral shade only if needed). No skin tones, skin-tone settings, ethnic features, culture-specific designs or Iranian style pack. Variety comes only from age, gender, silhouette, expression, outfit, profession, hair and simple accessories. Persian RTL support unchanged. Keep Parvin, Dara and Setareh recognizable.
- **Hair:** nine cute cartoon styles (sidepart, crop, quiff, childtuft, ponytail, topbun, pigtails, bob, elder) built from at most one back + one front piece with smooth volume, natural hairline, shade + highlight, small bounce and natural colours (black, dark brown, brown, ginger, blonde, grey). One global hair-off setting. Hair never covers eyes/brows or closes under the chin.
- Keep earlier corrections: thin minimal outlines (no halos/rim), visible neck, short legs and clean torso/hip join, outfits separate, simple hands, landmark-sized/anchored objects, no contact-sheet generation.
- Final polish: full mechanism review, live prompt tests, regenerate all samples/previews, delete removed-design previews, all tests/linters/builds/clean-clone, commit (no push).
