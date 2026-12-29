'use strict';

// Hardware detection and render tuning. Canvas2D rendering is CPU/Skia based;
// a GPU is only a small optional signal for ffmpeg filters, so the CPU path is
// always the fallback and never changes output determinism.

const os = require('os');
const fs = require('fs');

function hasGpu() {
  try {
    if (fs.existsSync('/dev/dri')) {
      const entries = fs.readdirSync('/dev/dri');
      if (entries.some((e) => /^renderD\d+$/.test(e))) return true;
    }
  } catch (e) { /* ignore */ }
  try {
    if (fs.existsSync('/proc/driver/nvidia/version')) return true;
  } catch (e) { /* ignore */ }
  return false;
}

function totalMemoryGb() {
  try {
    const raw = fs.readFileSync('/proc/meminfo', 'utf8');
    const m = raw.match(/MemTotal:\s+(\d+)\s+kB/);
    if (m) return Math.round((Number(m[1]) / 1024 / 1024) * 10) / 10;
  } catch (e) { /* ignore */ }
  return Math.round((os.totalmem() / 1073741824) * 10) / 10;
}

function detect() {
  const cpus = Math.max(1, os.cpus().length);
  const memoryGb = totalMemoryGb();
  const gpu = hasGpu();
  const workers = Math.max(1, Math.min(4, cpus, Math.floor(memoryGb / 1.5) || 1));
  const preset = memoryGb >= 6 ? 'medium' : (memoryGb >= 3 ? 'fast' : 'veryfast');
  return {
    platform: process.platform,
    arch: process.arch,
    cpus,
    memoryGb,
    gpu,
    backend: 'node-canvas (Skia CPU)',
    recommended: { workers, preset, draftPreset: 'ultrafast', draftCrf: 26, ssaa: 1 },
    notes: [
      'Canvas2D is CPU/Skia; GPU is not required and is never used to change pixels.',
      'Cached static backdrops and parallel scene segments are used for speed.'
    ]
  };
}

function applyRenderProfile(options) {
  const o = Object.assign({}, options || {});
  const hw = detect();
  if (o.draft) {
    o.preset = o.preset || hw.recommended.draftPreset;
    o.crf = o.crf === undefined ? hw.recommended.draftCrf : o.crf;
    o.ssaa = 1;
    o.draft = true;
  } else {
    if (o.workers === undefined) o.workers = hw.recommended.workers;
    if (!o.preset) o.preset = hw.recommended.preset;
    if (o.ssaa === undefined) o.ssaa = hw.recommended.ssaa;
  }
  o.hardware = hw;
  return o;
}

module.exports = { detect, applyRenderProfile, hasGpu, totalMemoryGb };
