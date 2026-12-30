'use strict';

// License inventory for everything bundled with StickStudio. If a license is
// unclear, the asset is left out. This list is surfaced by `licenses` and in
// the pre-publish report.

const BUNDLED = [
  { name: 'StickStudio source code', type: 'code', license: 'MIT', source: 'LICENSE (this repository)', commercialUse: true },
  { name: 'Poppins (Bold, SemiBold)', type: 'font', license: 'SIL Open Font License 1.1', source: 'assets/fonts/Poppins-*.ttf + OFL-Poppins.txt', commercialUse: true },
  { name: 'Archivo Black', type: 'font', license: 'SIL Open Font License 1.1', source: 'assets/fonts/ArchivoBlack.ttf + OFL-ArchivoBlack.txt', commercialUse: true },
  { name: 'Noto Sans', type: 'font', license: 'SIL Open Font License 1.1', source: 'assets/fonts/NotoSans.ttf + OFL-NotoSans.txt', commercialUse: true },
  { name: 'Vazirmatn (Regular, SemiBold, Bold)', type: 'font', license: 'SIL Open Font License 1.1', source: 'assets/fonts/Vazirmatn-*.ttf + OFL-Vazirmatn.txt', commercialUse: true },
  { name: 'Font Awesome Free icons', type: 'icons', license: 'CC BY 4.0 (icons) / SIL OFL 1.1 (fonts) / MIT (code)', source: 'assets/icons/fontawesome + THIRD_PARTY_NOTICES.md', commercialUse: true, attribution: 'Font Awesome Free by Fonticons, Inc.' },
  { name: 'Procedural characters, sets, props, samples and sounds', type: 'original content', license: 'Original work created for StickStudio (MIT project license)', source: 'src/video, projects/*, fixtures/*', commercialUse: true },
  { name: 'Custom fonts (optional, user supplied)', type: 'font', license: 'Must be documented by the user before commercial use', source: 'assets/fonts/custom/', commercialUse: false, note: 'Only add fonts whose license permits commercial use.' }
];

const EXTERNAL_RULES = [
  'Any optional image imported with `asset add` keeps its recorded license/creator/source metadata in the scene asset and appears in the pre-publish report.',
  'Do not use stock art, watermarked images, third-party characters, channel mascots, brands or reference compositions.',
  'Only include music/SFX that are synthesized offline by this project; no third-party recordings are bundled.'
];

function list() { return BUNDLED.slice(); }

module.exports = { BUNDLED, EXTERNAL_RULES, list };
