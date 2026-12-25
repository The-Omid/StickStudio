# Task: repair

You are given a SceneSpec JSON and validator errors. Return only the corrected SceneSpec JSON object.

Rules:
- Fix every listed error with the smallest edit that preserves the story intent, scene anchors, and text meaning.
- Do not add audio, image generation, code, or unsupported actions.
- Do not shorten or drop context-guide direction coverage.
- If an error is impossible to fix, output the scene with a "limitations" array explaining what remains.
