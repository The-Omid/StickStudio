# Optional Internet Assets

Internet assets are an add-on. StickStudio works fully offline with procedural props/emblems; never block production on network access.

## Search (Openverse, no API key)
```bash
npm run studio -- asset search "park bench illustration" --json
```
Returns `{ok, provider:"openverse", results:[{title,url,thumbnail,license,licenseVersion,creator,source,width,height,page}]}`. If offline or blocked: `{ok:false, error, offline:true, results:[]}` — continue without assets.

## Add an image
```bash
npm run studio -- asset add my-film --url "https://…/photo.png" --scene s01 --frame polaroid --ken-burns --filter '{"saturate":0.8}' --label "Park"
npm run studio -- asset add my-film --file ./my-image.png --scene s02 --duotone "#5eead4" --caption "One step"
```
Downloads (or copies) into `projects/<id>/assets/<name>-<sha8>.<ext>`, validates type/size (≤10 MB), blocks private/local hosts and unsafe redirects, sanitizes SVG, stores metadata (`id,file,width,height,mime,sha256,sourceUrl,license,creator,alt`), then adds an `image` presentation item and runs layout/validation.

Supported: PNG, JPEG, WebP, GIF, BMP, SVG (sanitized). Images are referenced locally at render time (`asset` id); the project never fetches URLs during render, so output is reproducible offline.

## Image processing options
`fit` (`cover|contain`), `frame` (`none|photo|polaroid`), `shape` (`rounded|circle|arch|rect`), `reveal` (`fade|wipe|wipe-up|iris|slide`), `kenBurns` (`zoomFrom,zoomTo,panX,panY,ease`), `filter` (`grayscale,sepia,brightness,contrast,saturate,blur,hue,invert`), `duotone` (`[tint,bg]`), `tint`, `tintMode`, `gradient`, `blend`, `rotate`, `caption`/`topText`/`bottomText` (pop-style meme caption), `label`.

## In DirectorScript
```json
{
  "assets": [{"id":"park-photo","file":"assets/park.png","alt":"Park at sunrise"}],
  "scenes": [{"id":"s01","setting":"park","images":[{"asset":"park-photo","at":0.5,"dur":3.2,"frame":"polaroid","kenBurns":{"zoomTo":1.12,"panX":0.06},"filter":{"saturate":0.85},"label":"Morning"}]}]
}
```
If `file` points to a local path or `url` to an http(s) image, `compose`/`create --director` imports it into the project `assets/` folder before planning; unreachable assets are skipped with a warning so offline runs still succeed.
