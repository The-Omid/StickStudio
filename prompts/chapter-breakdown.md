# Task: chapterBreakdown

Expand one chapter into scene cards for a silent storybook animation film. Return strict JSON:
{"chapterId":"ch01","scenes":[{"id":"s0101","title":"...","duration":25,"summary":"...","goal":"...","setting":"home|street|school|office|shop|park|park-night|explainer|room|stage", "mood":"bright|warm-evening|night|dramatic|clean", "storyShape":"journey|mystery|comparison|problem-solution|day-in-life|myth-fact|origin|comeback|tutorial|adventure|slice-of-life","archetype":"character-stage","keyText":["short caption 1","short caption 2"],"visuals":["card","diagram","timeline","counter","quote","callout","icon","split","takeawayStrip"]}]}

Rules:
- 3-6 scenes per chapter, integer seconds summing to the chapter duration.
- Captions are 6-14 words and form a coherent reading order.
- Every scene states a visible causal action, not just a topic label.
