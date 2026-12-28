# Concepts

**Sound on, no human voice** — Sound is on by default: deterministic offline synthesis builds action-synced SFX, matching ambience and instrumental music, loudness-normalized to about -14 LUFS with true peak ≤ -1 dBTP and muxed as AAC (H.264 video). No speech, TTS, vocals or voice-like audio exists; `voice_over` is always `false`. Projects can disable sound (`--no-audio`), in which case the MP4 is `-an` with zero audio streams. Formats: 9:16 vertical (1080×1920) is first-class alongside 16:9.

**Context guide** — Optional Markdown input ([`context-guide.md`](context-guide.md)) with global metadata, timed scenes, bilingual text blocks, `Animation direction` bullets, and pacing notes. Guides are anchors, not suggestions: every top-level direction bullet must map to a concrete target. Missing timings/text are completed by the planner; a partial guide still works.

**Brief** — The confirmed contract: title, logline, locale (+ secondary), duration, audience, tone, style pack, assumptions, approval. Stored in `brief.json`. Auto mode fills all fields and marks approval.

**Chapter / Act / Scene** — Story is acts → chapters → scenes. A chapter has a hook, development, payoff, and handoff. A scene is one focal idea with a `SceneSpec` (`scenes/<id>.json`), typically 8–25 s in prompt mode.

**Beat** — A semantic event at a scene-time: `action`, `contact`, `prop`, `camera`, `text`, `stage`, `effect`, or `pause`. Every scene needs at least one visible causal action (`action`/`contact`); `description` is mandatory. Action beats use the strict vocabulary in `src/video/registry/actions.js`.

**Action vocabulary** — Locomotion (`enter`, `walkTo`, `runTo`, `fall`, `sit`, `stand`, …), acting (`point`, `gesture`, `reach`, `press`, `react`, …), props (`show`, `pulse`, `open`, `moveTo`, …), stage (`cameraTo`, `focusOn`, …), text (`showText`, …), effects (`particles`, `speedLines`, `impact`, `drawStroke`, …). Audio/image/code actions are rejected outright. Physical actions (`push`, `pull`, `press`, `place`, `fall`, …) are flagged `protected`.

**Presentation element** — Screen-space visual that builds progressively: `chapterCard`, `card`, `callout`, `quote`, `counter`, `bar`, `timeline`, `connector`, `diagram`, `icon`, `memoryBar`, `puzzle`, `photoStrip`, `brain`, `library`, `mirror`, `split`, `stairs`, `domino`, `bridge`, `orbit`, `iceberg`, `takeawayStrip`, `spotlight`, `banner`. Each has a reveal time and lives above the stage.

**Context guide coverage** — `scene.context.directions[]` records each bullet and its targets (beat/presentation/prop/camera/text IDs). `context/coverage.js` computes covered/unmapped. Strict guide validation fails on unmapped bullets.

**Reading-time clock** — With no voice, captions are timed by locale reading rate (EN 180 wpm, FA 160 wpm) with min/max holds, clause chunking, and max two caption lines. `timing.validateReadingTime` rejects unreadably fast/too-short cues. Motion micro-beats/effects keep the picture moving at least every 2.5 s without padding holds.

**Locale** — `en` (LTR) and `fa` (RTL, Persian digits, Vazirmatn). Bilingual context guides produce cues for both languages in the same scenes; `preview/render --lang fa` switches locale without replanning.

**Theme / StylePack** — A complete data identity in `themes/*.json`: palette, character colors, line width/technique/wobble, effects (grain/vignette/glow), typography sizes/fonts per locale, layout safe areas, caption styling, motion feel/ease/overshoot/pacing. Built-ins: `midnight-glass`, `ink-paper`, `signal-pop`.

**Direction candidate** — For unlocked scenes, 2–3 staging/camera variants are generated deterministically, scored, fingerprinted, compared against recent visual memory, and the best non-duplicate is selected. Locked scenes (context-guide anchors) keep author staging.

**Reconciliation** — If a requested duration differs from a context guide's total, the planner expands with new structured causal scenes or compresses scene durations proportionally; anchors and direction coverage are preserved and the mapping is stored in `story.reconciliation` / `contextGuide.reconciliation`. Expansion never pads holds.

**Continuity ledger** — `continuity` records actor/prop/location state out of each scene; validation checks cast identity (height/accessories) and handoffs.

**Mock planner** — Deterministic offline planner. Generates complete blueprint-based films with template content; logs assumptions. The real text-LLM adapter only improves story/text, never drawing code.


**Mode** — User-controlled output style: `animation` (visuals only), `dialogue` (speech bubbles), `explainer` (situational story), `presentation` (captions + pop-ups). Features (`captions, popups, bubbles, text, chrome`) gate on-screen text; nothing is inserted unless requested. See [`modes.md`](modes.md).

**DirectorScript** — Agent-composed JSON describing scenes with actors, settings, props, actions, emotions, dialogue, requested text, images and camera. Compiled through the flexible scene tools (`composer.js`) with collision-free layout and normal validation. See [`agent-tools.md`](agent-tools.md).

**Narration-first** — Treats a complete narration/source document as the full track: captions verbatim in order, duration estimated from reading time, light visuals drawn from the content's own words, no padding or invented data.

**Dialogue / speech bubble** — `scene.dialogue[]` cues rendered as minimal cut-corner speech boxes above the speaker with a slim tail that stops above the head and speaking mouth animation; collisions with pop-ups/captions/other boxes/actors are avoided deterministically.

**Layout engine** — `layout.js` resolves presentation/prop/caption collisions deterministically and validation samples the timeline for overlaps across characters, props, bubbles, pop-ups, subtitles and assets.

**Bidi text** — `bidi.js` splits text into directional runs and reorders them for Canvas2D, keeping Persian sentence-final punctuation at the end and mixed Persian/English/numbers correct in captions, bubbles, pop-ups, labels and studio. Captions are centered in both English and Persian.

**Movement contract** — `movement.js` defines walk/run/sneak speeds and caps; travel is constant-velocity, compile normalizes durations/overlaps and validation rejects fast or snapping motion.

**Custom font** — `.ttf/.otf/.woff/.woff2` files in `assets/fonts/custom/` registered by name (filename or `fonts.json`) and usable via `scene.font` or per-element `font` in Node and browser.

**Setting vs theme** — outdoor daytime settings use a daylight palette regardless of theme; `timeOfDay:'night'` restores night.

**Optional asset** — Images/vectors fetched explicitly via `asset search`/`asset add` (Openverse or direct URL) or imported from a local file into `projects/<id>/assets/`; offline production works without it. Images support fit/frame/shape/reveal/ken-burns/filters/duotone/tint/caption processing.
