# Clarification Skill (automatic)

This procedure is part of the skill and must run automatically before production whenever the request is unclear, incomplete, contradictory, or mismatched with StickStudio's supported inputs.

## Trigger conditions
Run this gate if any is true:
- The goal or what should happen on screen is missing or too abstract to visualize.
- Mode is ambiguous: e.g. "make a video" with no hint whether text/pop-ups/bubbles are wanted.
- Dialogue mode is requested but no lines/speakers are supplied.
- Presentation mode is requested but no slide/card content is supplied.
- Narration/source text is partial, cut off, or mixed with instructions that contradict "keep it verbatim".
- A requested duration conflicts with the narration length (target shorter → reading gate fails; target much longer → would require padding).
- Unknown setting, prop, action, or unsupported medium (human voice/TTS, video generation, interactive app, live footage) is requested.
- Language is unclear or mixed in a way that affects output (e.g. Persian text but English captions requested).
- The user asks for "surprise me", invented statistics, quotes, or data (must refuse to fabricate; ask for source or keep it visual/abstract).
- An asset URL is private/unreachable or the task requires internet when offline.

## Procedure
1. **Pause production.** Do not create or render until the gate clears.
2. **Classify the gap** (missing goal / missing mode / missing content / conflict / unsupported). State it in one sentence.
3. **Resolve automatically when safe:** use the intake defaults from `intake.md` only for low-impact fields; record each as an assumption in the brief. Never auto-fill factual content, quotes, dialogue lines, or slide claims.
4. **Ask minimal questions:** at most 2 per turn, each with concrete options and a recommended default. Prefer multiple-choice over open questions. Examples:
   - "Which output type do you want: pure animation (no text), dialogue with speech bubbles, visual explainer, or presentation with pop-ups?"
   - "Should the dialogue use lines from your text, or will you provide exact lines?"
   - "Your narration estimates ~41s. Should I render ~41s (no padding), or do you want to cut content?"
5. **Resolve the conflict explicitly:** for narration duration conflicts, explain the estimate and let the user decide; never silently pad or rewrite. For unsupported requests, offer the closest valid option (9:16 or 16:9, procedural visuals, synthesized non-voice sound, text-only LLM data).
6. **Confirm and proceed.** Once resolved, update the brief/script assumptions and continue with the normal workflow.
7. **Runtime errors:** if planning/validation fails (unknown action, missing asset, layout collision, reading-time failure, missing locale text), report the exact error code, fix with the smallest change that preserves intent (drop unsupported field, adjust timing to content, adjust placement), and re-validate. Do not bypass gates silently; `--force` only when the user explicitly accepts the consequence.
