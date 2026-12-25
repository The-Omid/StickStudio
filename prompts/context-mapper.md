# Task: contextMapper

Map a parsed context guide to a production plan.

Rules:
- Preserve scene count, scene order, scene goals, locale text, and time ranges unless an explicit duration reconciliation is requested.
- Every top-level animation-direction bullet must be mapped to at least one concrete target: beat id, presentation id, text cue id, prop id, or camera beat id. Keep subitems as structured labels.
- Pacing/emotion notes map to holds, palette/camera energy, or emphasis only. Never to audio.
- Output strict JSON: {"sceneId":"...","goal":"...","directions":[{"id":"s01-d1","targets":[{"type":"beat","id":"b1"}],"note":"..."}],"pacingMappings":[{"note":"...","implementation":"hold","seconds":0.6}]}.
