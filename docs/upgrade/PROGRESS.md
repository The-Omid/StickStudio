# Upgrade Progress Log

## Phase status
- Phase 0 Audit/baseline: DONE — `docs/upgrade/AUDIT.md`, `docs/upgrade/baseline/manifest.json`, baseline contact sheets under `docs/upgrade/baseline/contact-sheets/`, P1–P3 reference copies.
- Phase 1 Harness + linter: DONE — `scripts/harness.js`, `scripts/lint-all.js`, `src/video/lint.js`; all sample lint/validation clean.
- Phase 2 Stage/layout/Persian typography: DONE — `src/video/stage.js`, format/theme tokens, safe areas, phrase highlight chip, dedupe/reading-time migration (`scripts/fix-samples.js`).
- Phase 3 Character canon/rig: DONE — 27% head, 5% limbs, 0.8% outline, adaptive body colors, mitten hands + thumb/shapes, sockets, gaze, held-prop grip state.
- Phase 4 Acting/motion: DONE — `src/video/acting.js`, beat envelopes, planted gait, new actions (`notice/gaze/block/closeDoor/lift/carry/jumpForJoy`), intensity, idle seeded life. Deferred polish: squash/stretch/smear, lip sync [X not applicable].
- Phase 5 Depth/light/palette: DONE — `src/video/draw/lighting.js`, light moods, ground contact shadows/ground pool, theme lighting/palette tokens, adaptive contrast rule. Deferred: per-limb wrap, gradient dither (X).
- Phase 6 Camera/transitions/story/sound: DONE — gentle push timing, shots/moves, matchCut/wipe/fade/cut, continuity story sample, timeline markers, silent clarity preserved.
- Phase 7 LLM direction layer: DONE — `src/video/direction.js`, generated vocabulary in tools + prompt, 10 recorded fixtures (`fixtures/direction/requests.json`), resolver text summary.
- Phase 8 Export/performance: DONE — default 1080p30 H.264/yuv420p, Skia AA + optional `--ssaa`, `--fps`, `--4k`, `--png-sequence`, `--transparent` (VP9/ProRes), hardware profile, draft mode; motion blur deferred.
- Phase 9 Regenerate/docs/verify: IN PROGRESS — all 13 sample previews regenerated via `npm run regen:previews`; before/after sheets in `docs/upgrade/before-after/`; docs updated; final `npm run verify:done` pending after render completes.

## Decisions
- Baseline MP4s (120 MB) not copied into git; ffprobe manifest + contact sheets committed.
- Existing sample projects migrated idempotently by `scripts/fix-samples.js`: low-contrast custom colors removed (adaptive canon takes over), duplicate on-screen text trimmed/deduped, captions retimed per language track to `max(1.2s, chars/15)` with tight repacking (childhood-amnesia kept at exactly 418 s), static picture gaps filled with sustaining actions, cast heights scaled to framing canon where validation stayed clean, and top-title camera overlaps fixed by holding a wide shot during the title.
- P1/P2/P3 rebuilt around verified script intent: P1 notices/reacts/points at the clock cue and the phrase appears once; P2 blocks sliding doors and closes the side door (no configurable hero color; adaptive light body on dark store); P3 performs a real jump-for-joy takeoff/landing on the ground, bag gripped with grip hand shape, car locked in place.
- Added `example-story-continuity` (3 scenes, setup→turn→payoff, semantic direction blocks) and `example-action-showcase` (4 scenes testing notice/wave, close/block, jump for joy, think).
- Camera close-up min zoom raised to 2.25 to keep face framing with the 50% character height canon; test updated.
- `chromeEnabled` now respects `features.chrome:false` (nothing appears unless requested).

## Blockers
- None technical. Pending: finish preview regeneration batch, run posters, update remaining docs, run `npm run verify:done`.
