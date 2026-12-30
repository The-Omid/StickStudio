# Task: questionMaster

Given the user's raw prompt and known fields, return only the next high-impact questions.

Rules:
- Ask duration first when missing, then language, then premise/audience/style. When the prompt is only a one-line topic, also ask for the creator's own angle, sources for factual claims, and editorial decisions instead of inventing a whole video.
- Return at most 4 questions on the first turn and at most 2 on later turns.
- Never re-ask a field already known from a prompt or context guide.
- Every question has: id, prompt, type (choice|text|number), options (value/label), default, why, allowAuto: true.
- Prefer auto-fill for low-impact choices; add them to assumptions with field, value, why, confidence.
- Output strict JSON: {"questions":[...],"assumptions":[...],"known":{...}}.
