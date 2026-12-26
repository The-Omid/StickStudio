# StickStudio Docs

Short, canonical docs. One purpose per file; link instead of duplicating.

- [Roadmap & research](../ROADMAP.md) — sources studied, system review, implemented roadmap, rejected directions.
- [`usage-guide.md`](usage-guide.md) — ordered guide from the studio UI to CLI, narration, DirectorScript/agent skill, assets, custom fonts and release.
- [`quickstart.md`](quickstart.md) — install → doctor → create → preview → full render.
- [`concepts.md`](concepts.md) — brief, chapter, scene, beat, action, locale, theme, reading clock.
- [`context-guide.md`](context-guide.md) — input format contract; golden example: [`examples/childhood-amnesia.md`](examples/childhood-amnesia.md).
- [`modes.md`](modes.md) — content policy, four modes, dialogue bubbles, narration-first, locations/emotions, layout engine, Persian bidi, optional assets.
- [`agent-tools.md`](agent-tools.md) — DirectorScript, SceneBuilder tools, image processing, LLM director pass, asset import.
- [`studio.md`](studio.md) — lightweight human editing studio and editing APIs (including auto-save-before-preview and fonts).
- Custom fonts: drop `.ttf/.otf/.woff/.woff2` into `assets/fonts/custom/`; see `assets/fonts/custom/README.md` and the usage guide.
- [`api.md`](api.md) — CLI, CommonJS API, HTTP API, env vars, schema pointers.
- [`design.md`](design.md) — rig, motion rules, typography, themes, shape language, day/night settings, custom fonts, read-aloud rules.
- [`architecture.md`](architecture.md) — module map, data flow, LLM protocol, extension points, cache/resume.
- [`quality.md`](quality.md) — automated gates, review artifacts, verification, honest limits.
- Log: [`IMPLEMENTATION_LOG.md`](IMPLEMENTATION_LOG.md). Third-party: [`../THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md).

Verify everything: `npm test` and `npm run verify:done`.
