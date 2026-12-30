# Licenses

StickStudio is MIT-licensed. Bundled assets are listed in `src/video/licenses.js` and printed by `npm run studio -- licenses`.

| Asset | Type | License | Source |
|---|---|---|---|
| StickStudio source code | code | MIT | `LICENSE` |
| Poppins Bold, SemiBold | font | SIL Open Font License 1.1 | `assets/fonts/Poppins-*.ttf`, `OFL-Poppins.txt` |
| Archivo Black | font | SIL Open Font License 1.1 | `assets/fonts/ArchivoBlack.ttf`, `OFL-ArchivoBlack.txt` |
| Noto Sans | font | SIL Open Font License 1.1 | `assets/fonts/NotoSans.ttf`, `OFL-NotoSans.txt` |
| Vazirmatn Regular/SemiBold/Bold | font | SIL Open Font License 1.1 | `assets/fonts/Vazirmatn-*.ttf`, `OFL-Vazirmatn.txt` |
| Font Awesome Free | icons | CC BY 4.0 (icons), SIL OFL 1.1 (fonts), MIT (code) | `assets/icons/fontawesome`, `THIRD_PARTY_NOTICES.md`; attribution: Font Awesome Free by Fonticons, Inc. |
| Characters, sets, props, samples, synthesized sounds | original content | Original work created for StickStudio | `src/video`, `projects/*`, `docs/examples/*` |
| Custom fonts (optional) | font | User must document a commercial-use license | `assets/fonts/custom/` |

## Rules
- Optional images imported with `asset add` must record license, creator and source; unknown licenses trigger a pre-publish warning.
- Do not add stock art, watermarked images, third-party characters, channel mascots, brands or reference compositions.
- Audio is synthesized offline by this project; no third-party recordings are bundled.
- If a license is unclear, leave the asset out.
