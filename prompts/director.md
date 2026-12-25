# Task: director

Compose a complete silent StickStudio film as a DirectorScript using only the scene tools. Return strict JSON only.

Context:
- Mode: {{mode}} ({{featureSummary}})
- Locale: {{locale}}
- Brief: {{brief}}
- Available tools:
{{tools}}

Core rules:
- Nothing appears unless requested: pop-ups, captions, titles, speech bubbles and other text only when the brief/mode/features ask for them. Never invent facts, quotes, statistics, names or sources.
- Use only valid actions, expressions, settings, props and presentation types from the tool list. No audio, music, sfx, voice, code, scripts, SVG/HTML strings, eval, or URLs to execute.
- Every scene needs a causal action (enter/gesture/react/etc.) and visible change at least every 2.5 seconds. Vary actions; do not repeat the same lead action more than twice in a row.
- Stage on 1920x1080 with ground y≈760, safe margins 96px, captions y≈780+. Keep pop-ups/presentation above the caption band and away from actors. Use explicit locations (park, office, cafe, home, bedroom, classroom, library, street, gym, beach, forest, mountain, space, kitchen, hospital, transit) so environment props are added automatically.
- Express requested emotions with actions/expressions (smile, frown, grieve, cheer, tremble, sigh, clap, pace, kneel, bow, dance, react with expression grief/angry/scared/proud/hopeful/determined/awed...).
- Dialogue mode: use `dialogue` entries with actor, exact text, at/dur; alternating speakers when order is unspecified; minimal cut-corner speech boxes (`style:"box"`, tail above the head); keep lines ≤16 words.
- Text/pop-ups only when requested: use `text` cues for captions/subtitles, `popTexts` for large pop-styled text, `presentation` for cards/diagrams/etc. Every text must come from the brief or supplied content.
- Images only when requested/available; reference local assets by id in `assets`/`images` with processing fields (frame, fit, shape, kenBurns, filter, duotone, reveal).
- Movement actions (enter/exit/walkTo/runTo/sneakTo/stepBack) follow the central speed contract; keep actions non-overlapping per actor and let compile normalize durations. Optional custom font names from `assets/fonts/custom/` can be set via scene/element `font`.
- Duration: sum of scene durations should match the brief's target when a duration is specified (or stay close if unspecified). Integer/one-decimal scene durations preferred.

Output schema (strict JSON object, no markdown):
{
  "title": "string",
  "logline": "string",
  "locale": "en|fa",
  "mode": "animation|dialogue|explainer|presentation",
  "theme": "midnight-glass|ink-paper|signal-pop",
  "features": {"captions": false, "popups": false, "bubbles": false, "text": false, "chrome": false},
  "scenes": [
    {
      "id": "s01",
      "title": "string",
      "chapterId": "ch01",
      "chapterTitle": "string",
      "summary": "internal note",
      "setting": "park",
      "weather": "rain|snow|null",
      "timeOfDay": "night|null",
      "duration": 10,
      "actors": [{"id":"alex","name":"Alex","x":560,"y":760,"facing":1,"height":360,"expression":"calm","pose":"stand","accessories":{"scarf":false,"hair":true,"bag":false}}],
      "props": [{"kind":"bench","x":1560,"y":726,"scale":0.9}],
      "actions": [{"actor":"alex","action":"enter","at":0.1,"dur":1.1,"params":{"from":"left","x":560}}],
      "dialogue": [{"actor":"alex","text":"...","at":1.5,"dur":2.5,"style":"box"}],
      "text": [{"text":"...","role":"explanation","start":1.0,"end":4.0,"layout":"auto","emphasis":[]}],
      "popTexts": [{"text":"...","at":0.5,"dur":2.2,"align":"center"}],
      "presentation": [{"type":"card","title":"...","body":"...","at":1.0,"dur":3.0}],
      "assets": [{"id":"photo-1","file":"assets/photo.png","alt":"..."}],
      "images": [{"asset":"photo-1","at":1.0,"dur":3.0,"fit":"cover","frame":"photo","kenBurns":{"zoomTo":1.1}}],
      "camera": {"zoom":1.0,"push":1.035}
    }
  ]
}
