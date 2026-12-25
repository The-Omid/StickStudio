# Stack Decision — GO

- **Runtime:** Node 18 CommonJS, browser Canvas2D preview, local ffmpeg.
- **Offline renderer:** `@napi-rs/canvas@0.1.80` (Skia Canvas2D) + `ffmpeg` libx264 (`yuv420p`, 30 fps, CRF 18–20, `+faststart`, `-an`).
- **Preview:** browser `studio.html` uses the same `renderFrame()` through `dist/stickstudio.js`.
- **Persian strategy:** Vazirmatn bundled; Skia shaping is the primary path. Documented fallback: Pillow+Raqm text-layer helper (`scripts/text-layer.py`) if a machine's canvas shaping fails; no disconnected/reversed glyphs are accepted.
- **LLM:** text-only adapter (`src/video/wizard/llm.js`) with offline deterministic `mock` provider and an OpenAI-compatible HTTP provider. No image/video/audio models.
- **Validation:** dependency-free JSON-schema subset validator plus semantic validators; `@napi-rs/canvas` only for actual frame rendering/metrics.
- **Install:** `npm install` (adds `@napi-rs/canvas`). No native compiler needed on this machine (prebuilt binary installed).
- **Fallback triggers:** (1) canvas install fails → Pillow text-layer/fallback renderer; (2) shaping probe fails → Pillow+Raqm text layers; (3) ffmpeg missing → doctor fails with exact install instruction (true blocker).
- **Go/No-Go:** **GO** — all probes passed; 4-core machine can parallelize scene segments.
