# Content Rules, Originality and Pre-Publish Checklist

Understanding of platform policy as of late December 2026; always re-check the current official rules. **Checks warn and explain; they never guarantee monetization or legal safety.**

## Safe defaults
- No sexual, gory, shocking or manipulative-distress content.
- Avoid relying on disturbing themes without a coherent story; no shock clips or deceptive realistic imagery.
- Never present an AI persona as a human expert on health, legal, financial or political topics.
- Do not invent facts, statistics, quotes, sources or the creator's perspective. Ask for the creator contribution record instead:
  `contribution: { angle, research[], sources[], editorialDecisions[], personalPerspective }` (CLI: `--angle`, `--source-note`, `--research`, `--editorial`, `--perspective`).
- Set "made for kids" truthfully and disclose realistic AI-generated/altered material where required. StickStudio uses procedural Canvas2D and optional text-only JSON planning; it does not generate realistic images or video.

## Built-in checks
1. **On-the-word reveal** tied to narration timing — estimated reading time or a supplied recorded human-voice timing file (`--timing`). Each element/word can appear exactly when narration reaches it.
2. **Stillness check** — warns about long stretches with no meaningful picture change (default >3.5 s). Camera drift and moving filters do not count as change.
3. **Story shapes** — journey, mystery, comparison, problem-solution, day-in-life, myth-fact, origin, comeback, tutorial, adventure, slice-of-life. Fit the shape to the material and vary it between episodes.
4. **Sameness check** — compares topic, title, opening, structure, sets, shot order, ending and thumbnail cue against previous projects in `projects/`.
5. **Creator contribution record** — angle, research, sources, editorial decisions and personal perspective; the pre-publish report flags missing fields.
6. **Pre-publish report** (`npm run studio -- prepublish <id>`) — originality question, stillness, repetition, honest title/thumbnail checklist, sensitive topics, asset licenses, made-for-kids reminder and AI disclosure reminder, plus text scene descriptions.
7. **Safe defaults / sensitive-topic scan** — explicit sexual terms are errors; gore, shock and manipulative-distress wording are warnings with guidance to replace them with story-serving treatment.

## Advice from creator studies (observations, not official rules)
Frozen pictures for half the running time or more were far more common among demonetized stickman channels; camera moves over still pictures did not help. Many channels reused the same subjects, titles and episode structures. One channel that regained monetization revealed each element exactly when narration mentioned it. Vary topic, structure, sets and endings; make motion serve the story; ask: "Without my channel name, why would someone choose this over ten similar videos?"

## Copyright and licenses
- Every character, set, prop, composition and sample is original. Do not imitate a specific artist, channel, mascot, brand or any reference scene.
- Every font, sound, music track, texture and library has a known commercial-use license. See [`docs/licenses.md`](licenses.md). Imported assets keep license/creator/source metadata and are flagged if missing.
