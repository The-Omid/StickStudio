'use strict';

const path = require('path');
const fs = require('fs');
const customFonts = require('../custom-fonts');

let registered = null;

function fontFiles() {
  const dir = path.join(__dirname, '..', '..', '..', 'assets', 'fonts');
  return {
    'SS-Display': { file: 'Poppins-Bold.ttf', path: path.join(dir, 'Poppins-Bold.ttf'), family: 'Poppins', weight: 700 },
    'SS-Body': { file: 'Poppins-SemiBold.ttf', path: path.join(dir, 'Poppins-SemiBold.ttf'), family: 'Poppins', weight: 600 },
    'SS-Poster': { file: 'ArchivoBlack.ttf', path: path.join(dir, 'ArchivoBlack.ttf'), family: 'Archivo Black', weight: 900 },
    'SS-Fa': { file: 'Vazirmatn-Regular.ttf', path: path.join(dir, 'Vazirmatn-Regular.ttf'), family: 'Vazirmatn', weight: 400 },
    'SS-FaSemi': { file: 'Vazirmatn-SemiBold.ttf', path: path.join(dir, 'Vazirmatn-SemiBold.ttf'), family: 'Vazirmatn', weight: 600 },
    'SS-FaBold': { file: 'Vazirmatn-Bold.ttf', path: path.join(dir, 'Vazirmatn-Bold.ttf'), family: 'Vazirmatn', weight: 700 },
    'SS-Fallback': { file: 'NotoSans.ttf', path: path.join(dir, 'NotoSans.ttf'), family: 'Noto Sans', weight: 400 }
  };
}

function ensureFonts() {
  if (registered) return registered;
  let canvas;
  try {
    canvas = require('@napi-rs/canvas');
  } catch (error) {
    throw new Error('@napi-rs/canvas is required for Node rendering: ' + error.message);
  }
  const results = [];
  for (const [alias, info] of Object.entries(fontFiles())) {
    if (!fs.existsSync(info.path)) {
      results.push({ alias, file: info.file, ok: false, reason: 'missing_file' });
      continue;
    }
    let ok = false;
    try { ok = canvas.GlobalFonts.registerFromPath(info.path, alias); } catch (error) { ok = false; }
    results.push({ alias, file: info.file, ok: Boolean(ok) });
  }
  const custom = customFonts.registerCustomFonts(canvas);
  for (const r of custom.results) results.push(r);
  registered = { results, ok: results.filter((r) => !r.custom).every((r) => r.ok || r.alias === 'SS-Fallback'), customDir: custom.dir, customCount: custom.results.filter((r) => r.ok).length };
  return registered;
}

function fontInventory() {
  const builtin = Object.keys(fontFiles()).map((alias) => {
    const info = fontFiles()[alias];
    return { alias, file: info.file, path: info.path, present: fs.existsSync(info.path), bytes: fs.existsSync(info.path) ? fs.statSync(info.path).size : 0, custom: false };
  });
  const custom = customFonts.scanCustomFonts().map((f) => ({
    alias: f.name, file: 'custom/' + f.file, path: f.path, present: true,
    bytes: fs.existsSync(f.path) ? fs.statSync(f.path).size : 0, custom: true, weight: f.weight, style: f.style, locale: f.locale
  }));
  return builtin.concat(custom);
}

module.exports = { fontFiles, ensureFonts, fontInventory, customFonts };
