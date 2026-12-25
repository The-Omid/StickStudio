# Context Guide Analysis — `docs/examples/childhood-amnesia.md`

## Facts verified from source
- 8 scenes plus a trailing `Production takeaway` prose section (not a scene).
- Time ranges: 00:00–00:48, 00:48–01:40, 01:40–02:36, 02:36–03:28, 03:28–04:16, 04:16–05:17, 05:17–06:10, 06:10–06:58 → contiguous, total **418 s** (`06:58`).
- Every scene has `Narrative goal`, fenced `English` and `Persian` blocks, and an `Animation direction` section.
- Direction list lines: **53 top-level bullets + 12 sub-items** (nested bullets/scene 3,5,8 and numbered items/scene 7). Parser maps top-level bullets to coverage entries and preserves sub-items as structured `items`.
- Per-scene top-level direction counts: 6, 7, 7, 6, 7, 7, 6, 7 (sum 53).
- Pacing/emotion notes exist for all scenes; scene 6 also has a `Pattern interrupt` note; audio/music mentions are hints only.

## Bilingual structure
EN and FA blocks are parallel semantic variants. The active locale selects one; no simultaneous display. Word counts differ; per-locale reading rates must be applied independently. The fixture's FA text uses Persian digits and ZWNJ.

## Silent adaptation rules
- `music stops` / short pause → hold with no new motion for one beat.
- `music shifts` / visual energy shifts → palette layer/camera energy/transition change.
- `push camera toward face` → camera push with settle.
- `pattern interrupt` → deliberate freeze frame, then resume.
- `slow/fast rhythm` → hold extension or tighter beat spacing; never audio.

## Parser test expectations
- `parseContextGuide(childhood-amnesia.md)` → 8 scenes, total 418 s, locales `['en','fa']`, all scene goals, all direction bullets mapped in coverage.
- `signals` detect: scene 1 cake/photos; scene 2 Alex/box/button; scene 3 brain/hippocampus/library/books; scene 4 timeline/hard drive; scene 5 park/tree/bird/father hand; scene 6 mirror/photo; scene 7 four puzzle pieces/brain; scene 8 child+adult/walk/light.
- Normalized golden JSON: `fixtures/context-guide/childhood-amnesia.json`.
- Zero wizard questions when auto-created: duration, languages, title, tone all present.
