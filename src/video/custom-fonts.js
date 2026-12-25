'use strict';

const fs = require('fs');
const path = require('path');

const FONT_EXT = new Set(['.ttf', '.otf', '.woff', '.woff2']);

function customFontDir() {
  return path.join(__dirname, '..', '..', 'assets', 'fonts', 'custom');
}

function safeName(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9 _.\-]+/g, '').replace(/^\.+/, '').trim().slice(0, 64);
}

function readManifest(dir) {
  const manifestPath = path.join(dir, 'fonts.json');
  if (!fs.existsSync(manifestPath)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const list = Array.isArray(data) ? data : (data && Array.isArray(data.fonts) ? data.fonts : []);
    return list.map((entry) => {
      if (!entry) return null;
      const file = String(entry.file || '').replace(/\\/g, '/').replace(/^\.\//, '');
      if (!file || /(^|\/)\.\.(\/|$)/.test(file) || path.isAbsolute(file)) return null;
      const name = safeName(entry.name || path.basename(file, path.extname(file)));
      if (!name) return null;
      return {
        name, file, weight: entry.weight || '400', style: entry.style || 'normal',
        locale: entry.locale || null, source: 'manifest'
      };
    }).filter(Boolean);
  } catch (e) {
    return [];
  }
}

function scanCustomFonts() {
  const dir = customFontDir();
  if (!fs.existsSync(dir)) return [];
  const manifest = readManifest(dir);
  const byFile = new Map(manifest.map((m) => [m.file, m]));
  const out = [];
  const names = new Set();
  for (const entry of manifest) {
    const full = path.join(dir, entry.file);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) continue;
    if (names.has(entry.name)) continue;
    names.add(entry.name);
    out.push(Object.assign({}, entry, { path: full, present: true }));
  }
  let files = [];
  try { files = fs.readdirSync(dir); } catch (e) { files = []; }
  for (const file of files.sort()) {
    const ext = path.extname(file).toLowerCase();
    if (!FONT_EXT.has(ext)) continue;
    const full = path.join(dir, file);
    try { if (!fs.statSync(full).isFile()) continue; } catch (e) { continue; }
    if (byFile.has(file)) continue;
    const base = safeName(path.basename(file, ext));
    if (!base || names.has(base)) continue;
    names.add(base);
    out.push({ name: base, file, weight: '400', style: 'normal', locale: null, source: 'file', path: full, present: true });
  }
  return out;
}

function registerCustomFonts(canvas) {
  const dir = customFontDir();
  const results = [];
  for (const font of scanCustomFonts()) {
    let ok = false;
    try { ok = Boolean(canvas.GlobalFonts.registerFromPath(font.path, font.name)); } catch (e) { ok = false; }
    results.push({ alias: font.name, file: 'custom/' + font.file, ok, custom: true, weight: font.weight, style: font.style, locale: font.locale });
  }
  return { dir, results };
}

module.exports = { customFontDir, safeName, scanCustomFonts, registerCustomFonts, FONT_EXT };
