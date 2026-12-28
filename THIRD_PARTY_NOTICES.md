# Third-Party Notices

## Stickman-Studio (MIT)

- Source: https://github.com/atharv01h/Stickman-Studio (commit `93bbf3960042053b9078e9e59a3eeaa587d89209`)
- Copyright (c) 2026 Atharv Hatwar
- License: MIT — https://opensource.org/license/mit

StickStudio adopts algorithm/architecture ideas only (analytic 2-bone IK, planted stride, actor separation, contact poses, style packs, bounded vector props, scene contract/graph, visual critic/direction/visual memory, export verification). Its Windows/Qt UI, audio/TTS, and image/video-generation layers are not used. The CommonJS implementations in `src/video/` are independent reimplementations; no Python source files from that repository are redistributed. Full MIT license text follows:

```
MIT License

Copyright (c) 2026 Atharv Hatwar

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Reference skill (read-only, no code redistributed)

`directing-stickman-videos` at `/home/opium/Desktop/workspace/stickman-video-director/skills/directing-stickman-videos` was read for design/authoring guidance only. No files in that directory were modified. No code or assets from it are redistributed except unmodified OFL fonts (see below) which are separately licensed.

## Fonts (SIL Open Font License 1.1)

- **Vazirmatn** — © Vazirmatn contributors; OFL 1.1. Files: `assets/fonts/Vazirmatn-{Regular,SemiBold,Bold}.ttf`; license: `assets/fonts/OFL-Vazirmatn.txt`.
- **Poppins** — © The Poppins Project Authors; OFL 1.1. Files: `assets/fonts/Poppins-{SemiBold,Bold}.ttf`; license: `assets/fonts/OFL-Poppins.txt`.
- **Archivo Black** — © The Archivo Project Authors; OFL 1.1. File: `assets/fonts/ArchivoBlack.ttf`.
- **Noto Sans** — © The Noto Project Authors; OFL 1.1. File: `assets/fonts/NotoSans.ttf`.

## Libraries

- `@napi-rs/canvas` — MIT, Skia Canvas2D bindings for Node.js (prebuilt binary).
- Node.js built-ins, FFmpeg/FFprobe (system install; FFmpeg is LGPL/GPL depending on build — invoked as an external process, not linked).


## Font Awesome Free (icons)

Bundled subset of Font Awesome Free 6.7.2 solid SVG icons in `assets/icons/fontawesome/`.
Attribution: Font Awesome Free 6.7.2 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2024 Fonticons, Inc.
See `assets/icons/fontawesome/LICENSE.txt`.
