# Changelog

## 2.1.0 — Warm expressive storybook style and original-content safeguards
- **New default look:** `storybook-bright` theme plus five mood palettes (`bright`, `warm-evening`, `night`, `dramatic`, `clean`) and layered set backdrops (`explainer` clean stage added).
- **Characters rebuilt:** original cast (twelve members in the refined version) covering women, men, girls, boys, young adults and elderly; layered clothing, hair, hats, glasses, facial hair, shoes, mitten hands with thumb; 30 expressions; outlined eye rings and paired catchlights signature; old cast ids/names map deterministically.
- **On-the-word reveal:** narration captions include per-word timings; `wordReveal`/`wordTimings` supported in scene format, validation and drawing (RTL/LTR safe); `--timing <file>` accepts creator recorded-voice timing; `--word-reveal/--no-word-reveal`.
- **Content safeguards:** stillness check, sameness check vs previous projects, 11 story shapes, creator contribution record (`--angle`, `--research`, `--source-note`, `--editorial`, `--perspective`), pre-publish report and CLI, safe-defaults scan, license inventory.
- **Engine output:** text scene descriptions (`describe <id>`), geometry + rendered-pixel visual audit (`audit <id>`), CLI `cast`/`licenses`/`prepublish`.
- **Samples:** rebuilt 13 samples with distinct topics, structure, sets, cast and moods, including a Persian family story (woman/child/elderly), 16:9 word-reveal explainer, bright child adventure and gentle night mystery; regenerated previews, posters and a clean cast lineup image.
- **Docs:** new style guide, character guide, content rules, licenses, review list and this changelog; README/usage/design updated; old zombie/last-human samples removed.

## 2.1.1 — Follow-up refinement
- Removed every head covering/head-wrap/hood from cast, outfits, samples, prompts, schema and docs; legacy head covering values resolve to a normal bob. Hair rewritten as a small simple front/back library; long hair falls behind shoulders; hats sit only on top.
- Light minimal lines: single `src/video/rig/line-style.js` setting, outline ~0.6% of height, outer 0.7%, inner ~0.35%; removed rim strokes, halos and crown crescent highlight; separation is by colour/brightness.
- New proportions: adult/elderly head 38% · neck 4% · torso 31% · legs 27%; child 44/3/30/23; visible neck column at all tilts, clean torso/waist/hip shape, legs inside hips; poses, gait, reach and layouts retuned.
- Cast expanded to 12 with four main leads (Mira, Dara, Setareh, Parvin kept recognizable), natural hair colours, top-only hats and memorable single features. Outfits and professions (16) separated as data. (Superseded by 2.1.2: universal white fill, one universal outfit pack, no skin-tone/ethnic/culture-specific designs.)
- Object sizing from character landmarks (`prop-fit.js`); automatic audit checks floating, intersecting, off-screen, out-of-scale and face-blocking props, run on every frame of every sample via `audit --every-frame`.
- Contact-sheet mechanism, files, docs and references removed; useful previews/keyframes kept; cast lineup rendered through the normal character path.

## 2.1.2 — Final round: one universal character design
- Every character now uses one plain white fill (`#FFFFFF`, neutral shade `#E8E9EC`); removed skin-tone palette, skin-tone settings and ethnic features. Removed the Iranian pack and all culture-specific designs; one universal outfit pack with 16 professions. Persian language/RTL support unchanged.
- Redesigned hair: nine cute cartoon styles (sidepart, crop, quiff, childtuft, ponytail, topbun, pigtails, bob, elder) with back/front pieces, smooth volume curves, natural hairline, shade + highlight, motion bounce and natural colours; one global hair on/off setting (`STICKSTUDIO_HAIR=off`/`setHairEnabled`); tested across angles/tilts for eye/brow clearance.
- Retained earlier refinements: thin lines, visible neck and landmark proportions, outfits separate from characters, mitten hands, landmark-sized/anchored props, no contact-sheet generation. Removed stale previews/docs.
