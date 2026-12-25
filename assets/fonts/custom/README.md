# Custom fonts

Drop font files (`.ttf`, `.otf`, `.woff`, `.woff2`) in this folder and refer to them by name in StickStudio.

- **By filename:** `MyFont-Regular.ttf` → use `"font": "MyFont-Regular"` on a scene, caption, speech bubble, pop-up or image caption.
- **Explicit manifest:** create `fonts.json` next to the fonts:

```json
{
  "fonts": [
    { "name": "MyFont", "file": "MyFont-Regular.ttf", "weight": "400", "style": "normal", "locale": "en" },
    { "name": "MyFont-Bold", "file": "MyFont-Bold.ttf", "weight": "700", "style": "normal", "locale": "en" }
  ]
}
```

Examples:

```bash
npm run studio -- scene-edit my-film s01 --edit text:s01-t1:font=MyFont
npm run studio -- scene-edit my-film s01 --edit text:s01-t1:font=MyFont-Bold
```

In a DirectorScript set `"font": "MyFont"` at scene level (all text in that scene) or on individual `text`/`dialogue`/`popTexts`/`images` items. In the studio, choose the font from the Font selector on the scene or element after adding files here and refreshing. Node rendering and browser preview both register every file in this folder automatically; `npm run doctor` lists them.
