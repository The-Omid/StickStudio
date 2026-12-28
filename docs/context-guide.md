# Context Guide Format (short reference)

A **context guide** is the reusable input format for a StickStudio film. It can start from a one-line prompt, but this format is the highest-fidelity way to give the system story, timing, language, and visual intent.

Full example: [`examples/childhood-amnesia.md`](examples/childhood-amnesia.md).

## Required structure

```markdown
# <Title> — Context Guide Sample

## Global
- Title / عنوان:
- Total duration: 06:58
- Format: 16:9 (1920×1080) or 9:16 (1080×1920), 30 fps, sound on by default (no human voice)
- Languages: English + Persian
- Visual throughline: ...
- Lead character: ...
- Recurring motifs: ...
- Design tone: ...

## <n>. <SCENE NAME> — mm:ss–mm:ss
**Narrative goal:** ...

### English
```text
...
```

### Persian
```text
...
```

### Animation direction
- ...
- ...

**Pacing/emotion notes:** ...
```

## Parsing rules

1. **Global metadata** supplies defaults; explicit user prompt flags override it.
2. Each `##` scene becomes one `ChapterSpec` candidate with its time range. The parser converts `mm:ss–mm:ss` to seconds and validates continuity/coverage.
3. `### English` / `### Persian` blocks are parallel language variants of the same semantic beat. They are **not** meant to be shown at the same time; the active project locale selects one. Mixed-language keyword labels remain allowed when the author includes them in the direction.
4. `### Animation direction` is the visual contract. It is parsed into scene intent, props, characters, camera, text hierarchy, and action beats; the LLM expands it into the strict `SceneSpec` JSON schema.
5. `**Pacing/emotion notes:**` and sound/music directions are **optional timing hints**. They map to holds, pauses, energy changes, transitions and emphasis; scene/audio cues can also render matching synthesized ambience, effects and instrumental music without any human voice.
6. Missing English or Persian is allowed; the project is single-language. If both exist, the other locale can be produced later via localization without re-planning the story.
7. Unsupported or unverifiable factual claims stay as written by the author; the system must not invent numbers, quotes, or citations. If the guide is a raw topic without a guide, the wizard asks the minimum questions and the planner fills structure with explicit assumptions.

## Quality rules for writers

- One clear **narrative goal** per scene.
- Every scene contains at least one **visible causal action** (not just text on a slide).
- Animation directions should name **objects, character actions, camera moves, and text reveals** in order.
- Keep on-screen text short; long spoken-style paragraphs are meaning blocks, not single caption cards.
- Include a **pattern interrupt**, contrast, or visual motif when the idea benefits; avoid repeating the same composition.
- End with a resolved image/feeling; CTA is optional and never required.
- Timing must sum to the declared total (tolerance ±1s), with no gaps/overlaps.

## Guide adaptation

| Guide cue | StickStudio rendering |
|---|---|
| “short pause” / “music stops” | Hold frame/motion for 0.3–0.8s; no new text or moving accent |
| “music shifts” | Change palette layer / camera energy / transition style at the beat |
| “fast transition” | 0.2–0.5s wipe/slide/match cut with object continuity |
| “push camera toward face” | Camera `push` with ease-in/out and a settle hold |
| “pattern interrupt” | Freeze animation on a deliberate static frame, then resume |
| English + Persian blocks | Locale-selected master; optional bilingual project renders both |

## Map to structured data

The parser produces:

- `ContextGuide` → `Brief` (title, locale(s), duration, format, motifs, tone)
- each scene heading → `ChapterSpec` (time range, narrative goal, locales)
- `Animation direction` + `Pacing notes` → scene visual intent + beat seeds for the LLM/offline planner
- everything → `SceneSpec` JSON → compiler → renderer

The same contract supports: a raw one-line prompt, an outline, a full script, or this context-guide format.
