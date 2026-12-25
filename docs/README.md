# StickStudio Docs

Short, canonical docs. One purpose per file; link instead of duplicating.

- [`quickstart.md`](quickstart.md) — install → doctor → create → preview → full render.
- [`concepts.md`](concepts.md) — brief, chapter, scene, beat, action, locale, theme, reading clock.
- [`context-guide.md`](context-guide.md) — input format contract; golden example: [`examples/childhood-amnesia.md`](examples/childhood-amnesia.md).
- [`api.md`](api.md) — CLI, CommonJS API, HTTP API, env vars, schema pointers.
- [`design.md`](design.md) — rig, motion rules, typography, themes; deeper: [`architecture/design-system.md`](architecture/design-system.md).
- [`architecture.md`](architecture.md) — module map, data flow, LLM protocol, extension points, cache/resume.
- [`quality.md`](quality.md) — automated gates, review artifacts, verification, honest limits.
- [`PLAN.md`](PLAN.md) — execution plan (historical prompt).
- Analysis: [`analysis/skill-analysis.md`](analysis/skill-analysis.md), [`analysis/pattern-map.md`](analysis/pattern-map.md), [`analysis/combined-methods.md`](analysis/combined-methods.md), [`analysis/context-guide-analysis.md`](analysis/context-guide-analysis.md), [`analysis/environment-audit.md`](analysis/environment-audit.md), [`analysis/stack-decision.md`](analysis/stack-decision.md), [`analysis/stickman-studio-analysis.md`](analysis/stickman-studio-analysis.md).
- Log: [`IMPLEMENTATION_LOG.md`](IMPLEMENTATION_LOG.md). Third-party: [`../THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md).

Verify everything: `npm test` and `npm run verify:done`.
