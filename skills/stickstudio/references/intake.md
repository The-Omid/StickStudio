# Ordered Intake Flow

Ask only for missing information, in this order. Never re-ask what the user or source already answered. First turn: at most 4 questions; later turns: at most 2. Every question has a default and an auto option. Record auto-filled choices as assumptions.

1. **Input type** — Prompt/idea, complete narration/source text, or DirectorScript? If the prompt is long prose with many sentences, propose narration-first and confirm.
2. **Core content** — What happens, or what is being explained? Capture concrete actions and relationships; do not invent facts. For narration, ask the user to paste the full text and state that it will not be rewritten.
3. **Mode** — `animation` (visuals only), `dialogue` (speech bubbles), `explainer` (situational story), `presentation` (captions + pop-ups). Default: `explainer` for a topic; `dialogue` if two speakers/conversation are requested; `animation` if "pure animation/no text" is requested; `presentation` only if slides/pop-ups/captions are requested.
4. **Language** — `en`, `fa`, or bilingual. Persian input keeps Persian punctuation and mixed Persian/English/numbers; use Persian digits when supplied.
5. **Duration** — explicit (`30s`, `10m`) or Auto. For narration: always estimate from content; do not pad or truncate text to hit a number. Explain if the user's target conflicts.
6. **Cast and setting** — Who appears (one/two/more characters, roles), where (park, office/computer, cafe, home, bedroom, classroom, library, street, gym, beach, forest, mountain, space, studio, kitchen, hospital, transit), and which 1–3 simple props define it. Default: one lead character, `stage`/`room`, no extra props beyond location defaults.
7. **Dialogue lines** — Only in dialogue mode (or if the user wants characters to speak). Ask for exact lines and order, or "auto" to alternate speakers using provided content. Never invent quotes in narration-first mode.
8. **On-screen text** — Captions? Pop-ups/cards? Bubbles? Large pop-styled text? Default: none except mode defaults (dialogue bubbles only; presentation pop-ups/captions). Text content must come from the user or the approved script.
9. **Look, camera and assets** — Theme (`midnight-glass`, `ink-paper`, `signal-pop`), desired camera shots (wide/medium/close-up/face/two-shot), optional image/assets (only if the user wants them), optional custom font name from `assets/fonts/custom/`. Never require internet.
10. **Confirmation** — Print one compact block: title, input type, mode, language, duration, cast, setting, requested on-screen text, theme, assets. Ask to confirm; then produce.

## Auto assumptions (record them, don't hide them)
- No theme → `midnight-glass`.
- No language → detect from prompt/source; default `en`.
- No mode → `explainer` for topics, `dialogue` if conversation is explicit, `animation` if "pure/no text".
- Narration without duration → estimate using EN 180 wpm / FA 160 wpm plus readable holds.
- Dialogue without order → alternate speakers.
- No assets → procedural props/emblems/environment presets only.

## Never ask
- Do not ask for human voice/TTS/voice-over or paid/video-generation APIs (not supported). Sound is synthesized offline by default (SFX, ambience, instrumental music) and can be turned off; ask only whether the user wants sound on or off if relevant.
- Do not ask the user to manually arrange coordinates unless they want exact staging; the composer and layout engine place scene elements automatically and resolve collisions.
