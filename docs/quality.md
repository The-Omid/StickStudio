# Quality & Evidence

A passing technical check is **not** visual approval. StickStudio produces deterministic metrics plus human-viewable artifacts, and states its limits.

## Automated gates (`validate.js`)

| Check | What it verifies |
|---|---|
| schema | SceneSpec/fields/shape, required fields; scenes may be textless (pure animation) or dialogue-only; empty scene error allows dialogue/presentation text |
| audio/code safety | No human-voice fields (voice/TTS/speech/vocal) or code/script/eval/URL/imagePrompt fields; scene `audio` cues are whitelisted and voice-like names rejected |
| story / causality | Every scene has ≥1 visible causal action; each chapter has hook/payoff and existing scenes |
| layout | Dense time-sampled collision gate across presentation items, captions, speech boxes, camera-projected moving actors and props (including prop–actor and prop–prop); compile resolves collisions (including locked manual nudges on save); bubbles stay above or beside the head with tails outside the head halo (`bubble-head`, `bubble-tail-head` errors) |
| movement | Sampled actor displacement while walking/running/sneaking must respect the central speed contract (`movement_too_fast` error); compile caps travel durations and normalizes overlapping actions |
| camera | Shot validation: finite/in-range camera state (`camera_invalid`), controlled zoom/pan speed (`camera_too_fast`), targeted actor head inside the frame after transition (`camera_subject_offscreen`); layout checks use camera-projected actors; save auto-stretches too-fast moves |
| dialogue | Speech-bubble sanitization, bounds and readability (min hold, dense warning); bubbles must not overlap each other, captions, pop-ups or other actors |
| IK | Sampled actor states: finite joints, unchanged bone lengths, no complete exit from stage |
| contact | Contact targets reachable; hand locked to target for grab/place/press; actor separation (non-contact overlap) |
| gait | Planted foot world position stays fixed while root advances (walk/run/sneak) |
| motion | Principal picture activity (beats, presentations, non-camera effects) at least every 2.5 s; camera-only motion rejected; no scene without motion source |
| text | Sanitizer/glyph coverage, no overflow, max 2 caption lines, centered alignment, layout inside safe area (warning), bidi run ordering for RTL, safe font names |
| dialogue | Speech-box sanitizer/bounds/readability; box, tail and speaker clearance; no overlap with captions/pop-ups/boxes/other actors |
| readingTime | Locale reading rate: reject cues that are too fast or too short; no overlaps; cues within scene |
| contrast | Theme pairs ≥ 4.3:1 (accent on bg ≥ 2.4:1); titles resolve to contrast-safe ink (pure white on dark themes, including Persian chrome) |
| vector | Bounded data-only vectors; strict colors/kinds; no scripts/URLs |
| sanitize | No metadata/code/stage-direction leaks in text/presentation strings |
| antiRepetition | Non-protected lead action can't repeat >2× in a row (compile repairs by substituting a registered alternative; protected actions exempt) |
| timeline | Content end within scene duration; scene not text-empty |
| continuity | Cast identity (height/accessories) consistent; explicit handoffs/transitions checked |
| contextCoverage | Strict guide mode: every top-level direction bullet has ≥1 valid target; unmapped = error |
| duration | Sum of compiled scenes matches brief target (±1 s / 0.5%) |
| chapterCoverage | All chapters have scenes and sceneIds resolve |
| ffprobe | Recorded after render: h264, project width×height (9:16 or 16:9), yuv420p, 30 fps, packet count = expected frames, duration match, start_time ~0; AAC 48 kHz stereo when audio is on (loudness ≈ -14 LUFS, true peak ≤ -1 dBTP), **0 audio streams** when disabled |
| hashes | Story/scene/film content hashes recorded |

`checks.ffprobe` and `checks.hashes` are honestly `not_checked` in `review/validation.json` at plan time and filled after render.

## Visual critic (honest modes)

- **metadata_only** (no frames): geometry bounds, prop bounds, vector validity, start collisions, entity counts. Explicitly labeled as not visual.
- **metadata_and_frames** (after preview/film): sampled rendered frames analyzed for mean luma, contrast std, center contrast, non-background activity, bottom safe-area crowding, edge crowding, empty/flat detection, 8×8 luma fingerprint + frame hash. Thresholds: contrast < 4.5 → flat/empty; activity < 1.5% → empty canvas; bottom active > 82% → crowding; etc.
- **Limits:** pixel statistics cannot judge taste, story clarity, acting nuance, or readability in motion. The implementation agent in this environment could not view images directly; visual acceptance requires a human to watch the MP4 and inspect keyframes and the preview video. Every review packet says this explicitly.

## Review artifacts (`projects/<id>/`)

- `storyboard.html` — brief, assumptions, story acts/chapters, scene beats/cues/presentation, coverage.
- `review/validation.json` — full machine-readable gate report.
- `review/preview-review.html` + `preview-contact-sheet.png` + `keyframes/preview-*.png` + `preview-review.json` + `preview-metrics.json`.
- `review/film-review.html` + `film-contact-sheet.png` + `keyframes/film-*.png` + `film-review.json` + `film-metrics.json`.
- `review/index.html` — landing page linking preview/film reviews, validation, storyboard.
- `output/preview*.mp4`, `output/film*.mp4`. Committed sample previews are re-encoded at CRF 22 `veryfast` for repository size and re-verified (frame count/duration/resolution/fps/zero-audio); the pipeline default remains CRF 19 and full films/caches are git-ignored.

## Verification commands

```bash
npm run doctor             # runtime, fonts, Persian shaping probe, ffmpeg
npm test                   # legacy smoke + full test suite
npm run verify:done        # test + docs check + artifacts/sample verification
npm run benchmark          # measured 1080p render speed
npm run studio -- status example-prompt-habits
```

## Encoding rules

libx264, `-pix_fmt yuv420p`, 30 fps, CRF 19 default (18–20 range), `-movflags +faststart`, `-an`. Destination is replaced atomically only after ffprobe verification succeeds; failed/truncated renders never overwrite a previous good file. Diagnostics redact tokens/URLs.

## Reading-time model

EN default 180 wpm, FA default 160 wpm (configurable via locale packs/options). Cues: 2-line max, chunked clauses, min/max holds; compressed context guides proportionally allocate time by word count and are rejected if they exceed comfortable reading speed. Motion micro-beats/effects keep the picture moving during longer holds; holds are never padded audio/silence tricks.

## Known limits

- Mock planner text is template-based; use a real text LLM for bespoke prose. Blueprint chapters beyond 6 use generic extension arcs.
- Only 16:9 is shipped/tested; 9:16 tokens exist but are unverified.
- Story arcs and visual quality are deterministic heuristics; review output like a director, not just a linter.
- Persian shaping uses Skia/HarfBuzz; a Pillow+Raqm text-layer fallback path is documented (`STICKSTUDIO_TEXT_FALLBACK=pillow`) if a host's canvas shaping probe fails.
