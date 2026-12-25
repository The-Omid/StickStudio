# Task: chapterBreakdown

Expand one chapter into scene cards for a silent stickman film. Return strict JSON:
{"chapterId":"ch01","scenes":[{"id":"s0101","title":"...","duration":25,"summary":"...","goal":"...","setting":"stage|room|park|library|mirror|timeline|void","archetype":"character-stage","keyText":["short caption 1","short caption 2"],"visuals":["card","diagram","timeline","counter","quote","callout","icon","split","takeawayStrip"]}]}

Rules:
- 3-6 scenes per chapter, integer seconds summing to the chapter duration.
- Captions are 6-14 words and form a coherent reading order.
- Every scene states a visible causal action, not just a topic label.
