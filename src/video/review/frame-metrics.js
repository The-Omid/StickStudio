'use strict';

const util = require('../util');

function lumaOf(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function analyzeFramePixels(pixels, width, height, options) {
  const opts = options || {};
  const step = opts.step || 4;
  const data = pixels && pixels.data ? pixels.data : pixels;
  if (!data || !width || !height) {
    return { ok: false, error: 'no_pixels', issues: ['no_pixels'], evaluation_mode: 'metadata_only' };
  }
  let count = 0;
  let sum = 0;
  let sumSq = 0;
  let centerSum = 0;
  let centerSq = 0;
  let centerCount = 0;
  let activity = 0;
  let bottomActive = 0;
  let bottomCount = 0;
  let edgeActive = 0;
  let edgeCount = 0;
  const bins = new Array(64).fill(0).map(() => ({ sum: 0, n: 0 }));
  const bgIdx = (Math.floor(height * 0.02) * width + Math.floor(width * 0.02)) * 4;
  const bg = [data[bgIdx], data[bgIdx + 1], data[bgIdx + 2]];
  const cx0 = width * 0.3, cx1 = width * 0.7, cy0 = height * 0.25, cy1 = height * 0.75;

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const l = lumaOf(r, g, b);
      sum += l;
      sumSq += l * l;
      count++;
      const diff = Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]);
      const active = diff > 42;
      if (active) activity++;
      if (x >= cx0 && x <= cx1 && y >= cy0 && y <= cy1) {
        centerSum += l;
        centerSq += l * l;
        centerCount++;
      }
      if (y >= height * 0.86) {
        bottomCount++;
        if (active) bottomActive++;
      }
      if (x < width * 0.04 || x > width * 0.96 || y < height * 0.04 || y > height * 0.96) {
        edgeCount++;
        if (active) edgeActive++;
      }
      const bx = Math.min(7, Math.floor((x / width) * 8));
      const by = Math.min(7, Math.floor((y / height) * 8));
      const bin = bins[by * 8 + bx];
      bin.sum += l;
      bin.n++;
    }
  }
  const meanLuma = sum / Math.max(1, count);
  const contrastStd = Math.sqrt(Math.max(0, sumSq / Math.max(1, count) - meanLuma * meanLuma));
  const centerMean = centerSum / Math.max(1, centerCount);
  const centerStd = Math.sqrt(Math.max(0, centerSq / Math.max(1, centerCount) - centerMean * centerMean));
  const activityRatio = activity / Math.max(1, count);
  const bottomRatio = bottomActive / Math.max(1, bottomCount);
  const edgeRatio = edgeActive / Math.max(1, edgeCount);
  const issues = [];
  if (contrastStd < 4.5) issues.push('flat_or_empty_frame');
  if (activityRatio < 0.015) issues.push('empty_canvas');
  if (meanLuma < 10) issues.push('underexposed');
  if (meanLuma > 248) issues.push('overexposed');
  if (contrastStd >= 4.5 && contrastStd < 11 && centerStd < 9) issues.push('excessive_empty_space');
  if (bottomRatio > 0.82) issues.push('bottom_safe_area_crowding');
  if (edgeRatio > 0.7) issues.push('edge_crowding');

  const binMeans = bins.map((b) => b.n ? b.sum / b.n : 0);
  const bits = binMeans.map((v) => (v > meanLuma ? '1' : '0')).join('');
  let hex = '';
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  const hashInput = binMeans.map((v) => Math.round(v / 8)).join(',') + '|' + Math.round(activityRatio * 100);
  return {
    ok: true,
    meanLuma: Math.round(meanLuma * 100) / 100,
    contrastStd: Math.round(contrastStd * 100) / 100,
    centerMean: Math.round(centerMean * 100) / 100,
    centerStd: Math.round(centerStd * 100) / 100,
    activityRatio: Math.round(activityRatio * 1000) / 1000,
    bottomSafeRatio: Math.round(bottomRatio * 1000) / 1000,
    edgeRatio: Math.round(edgeRatio * 1000) / 1000,
    issues,
    fingerprint: bits,
    frameHash: util.hashString(hashInput).toString(16).padStart(8, '0') + hex,
    grid: binMeans.map((v) => Math.round(v)),
    evaluation_mode: 'metadata_and_frames'
  };
}

function analyzeCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const image = ctx.getImageData(0, 0, w, h);
  return analyzeFramePixels(image, w, h);
}

function evaluateFrames(frames, options) {
  const opts = options || {};
  const list = frames || [];
  if (!list.length) {
    return { evaluation_mode: 'metadata_only', ok: true, frames: [], issues: [], note: 'no rendered frames supplied; frame claims are omitted' };
  }
  const analyzed = list.map((f) => {
    const m = f.metrics || analyzeFramePixels(f.pixels || f.data, f.width, f.height, opts);
    return Object.assign({ t: f.t }, m);
  });
  const issues = [];
  for (const f of analyzed) for (const issue of f.issues || []) issues.push({ t: f.t, issue });
  const avg = (key) => analyzed.reduce((s, f) => s + (f[key] || 0), 0) / analyzed.length;
  const uniqueHashes = new Set(analyzed.map((f) => f.frameHash)).size;
  return {
    evaluation_mode: 'metadata_and_frames',
    ok: issues.length === 0,
    frames: analyzed,
    issues,
    summary: {
      frameCount: analyzed.length,
      meanLuma: Math.round(avg('meanLuma') * 100) / 100,
      meanContrast: Math.round(avg('contrastStd') * 100) / 100,
      meanActivity: Math.round(avg('activityRatio') * 1000) / 1000,
      distinctFrameHashes: uniqueHashes
    }
  };
}

function fingerprintDistance(a, b) {
  if (!a || !b) return 1;
  const sa = a.fingerprint || a;
  const sb = b.fingerprint || b;
  if (typeof sa === 'string' && typeof sb === 'string' && sa.length === sb.length) {
    let diff = 0;
    for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) diff++;
    return diff / sa.length;
  }
  return 1;
}

module.exports = { lumaOf, analyzeFramePixels, analyzeCanvas, evaluateFrames, fingerprintDistance };
