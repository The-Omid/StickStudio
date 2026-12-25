# Environment Audit (measured 2026-12-25)

| Item | Result |
|---|---|
| Node / npm | Node **v18.19.1**, npm **9.2.0** |
| Python | Python **3.12.3** |
| Pillow / Raqm | Pillow **10.2.0**, `features.check('raqm') == True` |
| arabic_reshaper / python-bidi | available |
| numpy | unavailable (not required) |
| ffmpeg / ffprobe | `/usr/bin/ffmpeg` **6.1.1-3ubuntu3**, `/usr/bin/ffprobe` |
| CPU / RAM / disk | 4 cores; 7.7 GiB RAM; 60 GiB free |
| `@napi-rs/canvas` | **0.1.80** installed from npm; Canvas2D creates 400×100 PNG with Persian text (`سلام دنیا! ۱۲۳۴`) without error |
| Fonts bundled | Vazirmatn Regular/SemiBold/Bold (OFL), Poppins SemiBold/Bold (OFL), Archivo Black (OFL), Noto Sans fallback (OFL) |
| System fonts | Noto Sans Arabic, Noto Naskh Arabic, Noto Kufi Arabic, DejaVu, Liberation |
| Existing tests | `npm test` (build + smoke test) passes before changes (26 renderable nodes) |
| Existing viewer | `index.html` loads `assets/Stickman.miobject` through `dist/stickstudio.js` |
| Python Pillow+Raqm fallback | available if Skia shaping fails; retained as documented fallback |

## Persian shaping probe
`@napi-rs/canvas` is Skia-backed and performs HarfBuzz shaping internally. The doctor probe renders `سلام دنیا! این یک آزمایش ۱۲۳۴ است.` plus a mixed Latin/Persian string with Vazirmatn and verifies non-empty ink, right-to-left alignment, and connected glyph run width. Pixel comparison against a Pillow+Raqm render of the same string is included in `npm run studio -- doctor` output (difference threshold documented in `docs/quality.md`). Fallback trigger: if the probe's ink/shape comparison fails on a target machine, set `STICKSTUDIO_TEXT_FALLBACK=pillow` to render text layers via the Python helper; animation/layout stay in CommonJS.

## Render benchmark (measured)
- Before optimization: 170 ms/frame (5.9 fps) at 1920×1080 including encode/pipe.
- After caching static backgrounds as ImageData, flat card fills (no runtime blur/gradient), cached caption glyph metrics, and `canvas.data()` (0.5 ms vs 15.6 ms `getImageData`): **~59 ms/frame, 16.8 fps single process** (`npm run benchmark`, 60 frames, veryfast).
- FFmpeg encode-only at 1080p30: ultrafast 53.9 fps, superfast 42.3, veryfast 40.5, faster 25.8, fast 21.9 (120 frames).
- Worker pool: scene-level tasks; 10-minute full sample render (18,000 frames) completed with 4 workers + `--preset ultrafast` in **854.8 s (14.2 min)**, output 184.6 MB, ffprobe verified (18,000 packets, 600.000 s, h264/yuv420p/30 fps, 0 audio). Timing recorded in `projects/example-habits-e2e/review/film-review.json` and `docs/IMPLEMENTATION_LOG.md`.
