# Narration-First Mode

Narration-first treats the user's complete prose or source document as the full spoken track (given to StickStudio as text). It is a first-class input, not a fallback.

## Recognition
Recognize narration-first when:
- the user passes `--narration <file>` or `--source <file>` or `create --narration "<text>"`;
- or an agent sees a complete multi-sentence narration/teaching material (the CLI also auto-detects prompts of ≥70 words with ≥4 sentences when no explicit mode/text flags are set);
- or the user says "here is the full script/narration/lesson".

If content is only an outline or partial notes, use clarification: ask for the complete material or confirm that the agent should draft a scenario (with the user's approval).

## Rules (non-negotiable)
1. **Preserve content.** Do not add, remove, reorder, rewrite or "improve" facts, names, numbers, quotes, or claims. Strip only formatting markers (`#`, `**`, list bullets), never punctuation or words.
2. **Preserve structure and flow.** Markdown headings become chapters/scenes (verbatim); paragraphs/sentences stay in order. Long sections may be split at sentence/clause boundaries for scene/caption pacing only.
3. **Estimate duration from material.** Reading cues use EN 180 wpm / FA 160 wpm plus readable holds (about 1.7–8.5 s per cue, cue gap 0.18 s, lead 0.55 s); total is rounded up to the next whole second by adding a small tail to the last scene. Never stretch to an arbitrary longer duration and never pad with invented content.
4. **Captions** are on by default and contain the source text verbatim (chunked at sentence boundaries; max ~14–16 words per cue). `--no-captions` is allowed only when the user explicitly wants visuals without captions; timing still follows the narration.
5. **Light visuals.** Choose settings from the text's own words (park → bench/lamp/tree; computer/office → desk/monitor; cafe → table/cup; etc.), cast one lead (two if the text says "we/friends/together" etc.), and schedule simple actions/emotions from keywords (walk, read, think, smile, grieve, drink, cheer, listen, type, etc.) with motion every ~2 s. No invented text, no invented facts.
6. **Pop-ups** appear only if requested (`--popups`); then source headings (verbatim) may be shown as pop-styled text. Nothing else is fabricated.
7. **Dialogue quotes** stay inside the narration text; narration mode does not turn them into invented dialogue. Use dialogue mode or a DirectorScript when bubbles are wanted.

## Sample flow
```bash
npm run studio -- create --narration narration.md --lang fa --popups --auto --id fa-story
npm run studio -- preview fa-story --seconds 20 --accept --preset ultrafast
```
`narration.md` with `##` headings produces one scene per heading/section (split if longer than ~26 s), caption cues from the exact sentences, RTL-correct Persian rendering, and a project duration equal to the estimate. Review the storyboard/scene JSON to confirm cue text equals source text.
