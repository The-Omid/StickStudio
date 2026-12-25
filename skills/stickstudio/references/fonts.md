# Custom Fonts

StickStudio supports custom fonts for English, Persian and any other script.

## Add a font
1. Put `.ttf`, `.otf`, `.woff` or `.woff2` files in `assets/fonts/custom/` (repository root).
2. Name rules:
   - filename base is the default name: `MyFont-Regular.ttf` → `"MyFont-Regular"`;
   - or add `assets/fonts/custom/fonts.json`:

```json
{
  "fonts": [
    { "name": "MyFont", "file": "MyFont-Regular.ttf", "weight": "400", "style": "normal", "locale": "en" },
    { "name": "MyFont-Bold", "file": "MyFont-Bold.ttf", "weight": "700", "style": "normal", "locale": "fa" }
  ]
}
```

## Use a font by name
- **DirectorScript**: scene-level `"font": "MyFont"` applies to all text in that scene; override per element with `font` inside `text`, `dialogue`, `popTexts`, `presentation` or `images` items.
- **CLI**: `npm run studio -- scene-edit <id> <sceneId> --edit text:s01-t1:font=MyFont` or edit the scene JSON.
- **Studio**: refresh after adding files; choose the scene font at the top of the Elements tab or a per-element font from its Font selector.

Names are sanitized/validated (letters, numbers, spaces, `_ . -`, up to 64 chars). Node export registers every file in the folder automatically (`render/fonts.js` + `custom-fonts.js`); the browser studio loads `/api/fonts` and registers `FontFace`s; `npm run doctor` lists custom fonts. Offline works fully — no remote font loading.

## Notes
- Persian text still goes through the shared bidi renderer, so punctuation and mixed Persian/Latin/digits remain correct with any custom font.
- If a font name is missing or invalid, rendering falls back to the theme font; validation rejects unsafe font names.
- Test a new font quickly: `npm run studio -- preview <id> --seconds 10 --accept --preset ultrafast`, then check the keyframes under `projects/<id>/review/`.
