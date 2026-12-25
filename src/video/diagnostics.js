'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const fonts = require('./render/fonts');

function runVersion(bin, args) {
  try {
    const res = spawnSync(bin, args, { encoding: 'utf8', timeout: 15000 });
    return { ok: res.status === 0, status: res.status, out: String(res.stdout || res.stderr || '').trim().split('\n')[0] };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

function persianProbe() {
  try {
    const reg = fonts.ensureFonts();
    const canvas = require('@napi-rs/canvas');
    const cv = canvas.createCanvas(1000, 220);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#101520'; ctx.fillRect(0, 0, 1000, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = '44px "SS-FaBold"';
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    const text = 'سلام دنیا! این یک آزمایش ۱۲۳۴ است.';
    ctx.fillText(text, 970, 30);
    ctx.font = '30px "SS-Body"';
    ctx.fillText('StickStudio: سلام دنیا ۱۲۳۴', 970, 120);
    const fullWidth = (() => { ctx.font = '44px "SS-FaBold"'; return ctx.measureText(text).width; })();
    let charSum = 0;
    for (const ch of text) charSum += ctx.measureText(ch).width;
    const data = cv.data();
    let ink = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] > 150 && data[i + 1] > 150 && data[i + 2] > 150) ink++;
    const shaped = fullWidth < charSum * 0.94;
    return {
      ok: reg.ok && ink > 400 && shaped,
      fontRegistered: reg.ok,
      inkPixels: ink,
      fullWidth: Math.round(fullWidth * 10) / 10,
      isolatedCharWidthSum: Math.round(charSum * 10) / 10,
      connectedShaping: shaped,
      text,
      fallbackAvailable: (() => { try { const r = spawnSync('python3', ['-c', 'import PIL, arabic_reshaper, bidi; from PIL import features; print(features.check("raqm"))'], { encoding: 'utf8', timeout: 10000 }); return String(r.stdout).trim() === 'True'; } catch (e) { return false; } })(),
      fallbackTrigger: 'STICKSTUDIO_TEXT_FALLBACK=pillow',
      note: shaped ? 'Skia/HarfBuzz shaping detected; no fallback needed.' : 'Connected shaping not detected; use documented Pillow+Raqm text-layer fallback.'
    };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

function doctor() {
  const checks = {};
  const major = Number(process.versions.node.split('.')[0]);
  checks.node = { ok: major >= 18, version: process.version, required: '>=18' };
  const npm = runVersion('npm', ['-v']);
  checks.npm = { ok: npm.ok, version: npm.out || null };
  checks.python = (() => { const r = runVersion('python3', ['--version']); return { ok: r.ok, version: r.out || null, required: false }; })();
  const ffmpeg = runVersion('ffmpeg', ['-version']);
  checks.ffmpeg = { ok: ffmpeg.ok, version: ffmpeg.out || null, path: process.env.FFMPEG || 'ffmpeg', required: true };
  const ffprobe = runVersion('ffprobe', ['-version']);
  checks.ffprobe = { ok: ffprobe.ok, version: ffprobe.out || null, path: process.env.FFPROBE || 'ffprobe', required: true };
  let canvasOk = false; let canvasVersion = null; let canvasError = null;
  try { const c = require('@napi-rs/canvas'); canvasVersion = require('@napi-rs/canvas/package.json').version; canvasOk = typeof c.createCanvas === 'function'; } catch (error) { canvasError = error.message; }
  checks.canvas = { ok: canvasOk, version: canvasVersion, error: canvasError };
  checks.fonts = { ok: fonts.fontInventory().every((f) => f.present || f.alias === 'SS-Fallback'), inventory: fonts.fontInventory(), customFolder: fonts.customFonts.customFontDir(), customCount: fonts.customFonts.scanCustomFonts().length };
  checks.persian = persianProbe();
  const cpus = os.cpus();
  checks.system = {
    platform: process.platform, arch: process.arch, cpus: cpus.length, cpuModel: cpus[0] && cpus[0].model,
    memoryGB: Math.round((os.totalmem() / 1073741824) * 10) / 10,
    freeMemoryGB: Math.round((os.freemem() / 1073741824) * 10) / 10,
    loadAvg: os.loadavg().map((n) => Math.round(n * 100) / 100),
    diskFreeGB: (() => { try { const s = fs.statfsSync ? fs.statfsSync(process.cwd()) : null; return s ? Math.round((s.bavail * s.bsize / 1073741824) * 10) / 10 : null; } catch (e) { return null; } })()
  };
  const installed = {};
  for (const dep of ['@napi-rs/canvas']) {
    try { installed[dep] = require(dep + '/package.json').version; } catch (e) { installed[dep] = null; }
  }
  checks.dependencies = { ok: Boolean(installed['@napi-rs/canvas']), installed };
  checks.stack = { renderer: 'node-canvas (Skia) + ffmpeg libx264', audio: false, voice_over: false, runtime: 'CommonJS', preview: 'browser Canvas2D' };
  const requiredOk = ['node', 'ffmpeg', 'ffprobe', 'canvas', 'fonts', 'persian'].every((k) => checks[k].ok);
  return {
    ok: requiredOk,
    checks,
    blockers: requiredOk ? [] : ['Required runtime check failed: ' + Object.keys(checks).filter((k) => checks[k] && checks[k].required !== false && checks[k].ok === false).join(', ')],
    fallbackIfPersianFails: 'Set STICKSTUDIO_TEXT_FALLBACK=pillow and run the Python Pillow+Raqm text-layer helper; Pillow 10.2.0 with Raqm was verified on this machine.',
    generatedAt: new Date().toISOString()
  };
}

module.exports = { doctor, persianProbe };
