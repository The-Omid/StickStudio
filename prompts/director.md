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
- Cast: use original cast ids `mira, dara, setareh, parvin` (main leads) plus `niloofar, kian, hossein, tara, omid, rana, sahar, reza` (women, men, girls, boys, young adults, elderly; hats sit only on top of the head; children ~2/3 adult height). Characters are separate from outfits/professions/packs: set `profession` (everyday, doctor, nurse, teacher, student, chef, shopkeeper, officeWorker, farmer, builder, driver, policeOfficer, firefighter, scientist, artist, athlete), `outfit` id,. Never draw or specify headscarves, head coverings, wraps or hoods. Never mimic another creator's character, scene, title or composition.
- Moods/story shapes: set scene `mood` to `bright|warm-evening|night|dramatic|clean` (bright day is the default storybook stage; dramatic light only when the story calls for it). Name the overall `storyShape` (`journey|mystery|comparison|problem-solution|day-in-life|myth-fact|origin|comeback|tutorial|adventure|slice-of-life`). Use a `symbol` (string or {kind,label,icon}) only when it clarifies an idea.
- On-the-word reveal: captions may set `wordReveal:true` with `wordTimings:[{start,end}...]` (one entry per word) so elements/words appear on the word; omit timing to let the engine estimate it from narration.
- Safe defaults: no sexual, gory, shocking or manipulative-distress content. Prefer visual metaphors, thought symbols and expression/pose acting.
- Contribution record: return `contribution:{angle,research,sources,editorialDecisions,personalPerspective}` from the brief; never invent facts, sources or statistics. If missing, keep fields empty and record assumptions.
- Every scene needs a causal action (enter/gesture/react/etc.) and visible change at least every 2.5 seconds. Vary actions; do not repeat the same lead action more than twice in a row.
- Stage on 1920x1080 with ground y≈760, safe margins 96px, captions y≈780+. Keep pop-ups/presentation above the caption band and away from actors. Use explicit locations (park, office, cafe, home, bedroom, classroom, library, street, gym, beach, forest, mountain, space, kitchen, hospital, transit) so environment props are added automatically.
- Express requested emotions with actions/expressions; storybook expressions include neutral, happy, laughing, sad, crying, angry, worried, scared, surprised, thinking, suspicious, proud, tired, shy, curious, focused, excited, confident, determined, hopeful, relieved, calm, confused, surprised. Eyes and brows lead the emotion; always keep characters alive (blink, breathing, gaze, listener reactions).
- Dialogue mode: use `dialogue` entries with actor, exact text, at/dur; alternating speakers when order is unspecified; minimal cut-corner speech boxes (`style:"box"`, tail above the head); keep lines ≤16 words.
- Text/pop-ups only when requested: use `text` cues for captions/subtitles, `popTexts` for large pop-styled text, `presentation` for cards/diagrams/etc. Every text must come from the brief or supplied content.
- Images only when requested/available; reference local assets by id in `assets`/`images` with processing fields (frame, fit, shape, kenBurns, filter, duotone, reveal).
- Movement actions (enter/exit/walkTo/runTo/sneakTo/stepBack) follow the central speed contract; keep actions non-overlapping per actor and let compile normalize durations. Optional custom font names from `assets/fonts/custom/` can be set via scene/element `font`.
- Camera shots: use `camera.shots` for deliberate cinematography — `wide` (establishing/full stage), `medium` (full figure), `mediumCloseUp` (waist-up), `closeUp` (head+shoulders), `face` (tight face reaction with headroom), `extremeCloseUp`, `twoShot` (two actors), `group` (all cast), `overShoulder`, `custom {x,y,zoom}`. Fields: `{shot, target: actorId | [ids] | "all" | {x,y}, at, move, follow, zoom?, ease?}`. `at` is when the move starts; `move` is transition seconds (default 1.35) and must be long enough to stay smooth (wide↔face needs ≥1.3s). Speech boxes, captions and pop-ups are screen-space and auto-avoid the camera-framed actors; keep dialogue lines timed with the speaker in frame.
- Semantic direction (preferred): instead of computing coordinates, each scene may supply `direction` = `{character, verb, emotion, intensity, gesture, gaze, stance, locomotion, propInteraction:{prop,interaction,approach}, beats, shot, cameraMove, lightingMood, transition, caption, emphasis, duration:"auto"|seconds}`. A deterministic resolver computes layout, IK, contact, camera, lighting and caption timing; `duration:"auto"` sets the minimum readable scene length. Allowed values are generated from engine code in `direction_vocabulary` (see Available tools) and unknown values are rejected with the list of allowed values. Explicit actors/props/actions remain an override for advanced use.
- One scene carries one idea, one verb and one focal point. Keep the character in the 50–65% frame-height band on 16:9 with a text panel and 38–55% on 9:16 medium shots; caption reading time must be at least max(1.2s, characters/15); never repeat the same sentence in a scene; highlight a whole phrase with one chip (`emphasis:["whole phrase"]`); use a single key light (upper-left) via `lightingMood`.
- Duration: sum of scene durations should match the brief's target when a duration is specified (or stay close if unspecified). Integer/one-decimal scene durations preferred.

Output schema (strict JSON object, no markdown):
{
  "title": "string",
  "logline": "string",
  "locale": "en|fa",
  "mode": "animation|dialogue|explainer|presentation",
  "theme": "storybook-bright|midnight-glass|ink-paper|signal-pop",
  "storyShape": "journey|mystery|comparison|problem-solution|day-in-life|myth-fact|origin|comeback|tutorial|adventure|slice-of-life",
  "contribution": {"angle": "string", "research": ["string"], "sources": ["string"], "editorialDecisions": ["string"], "personalPerspective": "string"},
  "features": {"captions": false, "popups": false, "bubbles": false, "text": false, "chrome": false},
  "scenes": [
    {
      "id": "s01",
      "title": "string",
      "chapterId": "ch01",
      "chapterTitle": "string",
      "summary": "internal note",
      "direction": {"character":"alex","verb":"notice","emotion":"curious","intensity":1,"gesture":"point","gaze":"clock","stance":"stand","propInteraction":{"prop":"clock","interaction":"close","approach":"auto"},"shot":"medium","cameraMove":"push","lightingMood":"editorial","transition":"fade","caption":"exact requested text","emphasis":["whole phrase"],"duration":"auto"},
      "setting": "park",
      "weather": "rain|snow|null",
      "timeOfDay": "night|null",
      "duration": 10,
      "mood": "bright|warm-evening|night|dramatic|clean",
      "storyShape": "slice-of-life",
      "symbol": null,
      "actors": [{"id":"mira","cast":"mira","x":560,"y":760,"facing":1,"expression":"happy","pose":"stand"}],
      "props": [{"kind":"bench","x":1560,"y":726,"scale":0.9}],
      "actions": [{"actor":"alex","action":"enter","at":0.1,"dur":1.1,"params":{"from":"left","x":560}}],
      "dialogue": [{"actor":"alex","text":"...","at":1.5,"dur":2.5,"style":"box"}],
      "text": [{"text":"...","role":"explanation","start":1.0,"end":4.0,"layout":"auto","emphasis":[],"wordReveal":true,"wordTimings":[{"start":1.0,"end":1.4}]}],
      "popTexts": [{"text":"...","at":0.5,"dur":2.2,"align":"center"}],
      "presentation": [{"type":"card","title":"...","body":"...","at":1.0,"dur":3.0}],
      "assets": [{"id":"photo-1","file":"assets/photo.png","alt":"..."}],
      "images": [{"asset":"photo-1","at":1.0,"dur":3.0,"fit":"cover","frame":"photo","kenBurns":{"zoomTo":1.1}}],
      "camera": {"shots":[{"shot":"wide","at":0,"move":0.6},{"shot":"twoShot","at":1.5,"move":1.0},{"shot":"closeUp","target":"alex","at":4.0,"move":1.2},{"shot":"face","target":"alex","at":7.5,"move":1.4}]}
    }
  ]
}
