#!/usr/bin/env node
'use strict';

// Measurement harness: render a project (or one scene) to video and individual
// key frames; compare two individual images with a side-by-side diff and a
// visual-regression report.
//
// Usage:
//   node scripts/harness.js render <projectId> [--scene s01] [--seconds 20]
//        [--fps 30] [--ssaa 1] [--draft] [--out dir] [--no-video]
//   node scripts/harness.js compare <before.png> <after.png> [--out diff.png]
//   node scripts/harness.js lint <projectId>

const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const projectLib = require(path.join(root, 'src/video/project'));
const compile = require(path.join(root, 'src/video/scene', 'compile'));
const nodeRenderer = require(path.join(root, 'src/video/render', 'node'));
const lintLib = require(path.join(root, 'src/video/lint'));
const ffmpeg = require(path.join(root, 'src/video/render', 'ffmpeg'));
const hardware = require(path.join(root, 'src/video/render', 'hardware'));
const { createCanvas, loadImage } = require('@napi-rs/canvas');

function parseArgs(argv) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) { flags[key] = next; i++; }
      else flags[key] = true;
    } else pos.push(a);
  }
  return { flags, pos };
}

function ensureFonts() { nodeRenderer.ensureFonts(); }

function frameTimes(scene, count) {
  const d = scene.duration || 1;
  const times = [];
  const n = Math.max(1, count);
  for (let i = 0; i < n; i++) {
    const t = Math.min(d - 0.04, Math.max(0, (i + 0.5) * (d / n)));
    times.push(Math.round(t * 100) / 100);
  }
  // make sure beat midpoints are represented
  for (const b of scene.beats || []) {
    const t = Math.min(d - 0.04, (b.at || 0) + (b.dur || 0.5) * 0.55);
    if (t >= 0) times.push(Math.round(t * 100) / 100);
  }
  return Array.from(new Set(times)).sort((a, b) => a - b).slice(0, Math.max(count, 12));
}

async function cmdRender(pos, flags) {
  const id = pos[0];
  if (!id) throw new Error('harness render requires a project id');
  const bundle = projectLib.loadBundle(id);
  if (!bundle) throw new Error('project not found: ' + id);
  const project = bundle.project;
  const brief = bundle.brief;
  const locale = flags.locale || flags.lang || project.activeLocale || brief.locale || 'en';
  const theme = project.theme || brief.theme || 'midnight-glass';
  const fps = Number(flags.fps) || project.render.fps || 30;
  let width = Number(flags.width) || project.render.width || 1920;
  let height = Number(flags.height) || project.render.height || 1080;
  if (flags['4k']) { if (height > width) { width = 2160; height = 3840; } else { width = 3840; height = 2160; } }
  const outDir = path.resolve(process.cwd(), flags.out || path.join(root, 'temp', 'harness', id));
  fs.mkdirSync(outDir, { recursive: true });
  const sceneFilter = flags.scene ? String(flags.scene) : null;
  const scenes = sceneFilter ? bundle.scenes.filter((s) => s.id === sceneFilter) : bundle.scenes;
  if (!scenes.length) throw new Error('no scenes matched');
  const compiled = compile.compileScenes(scenes, { fps, width, height, assetsBase: bundle.paths.root });
  const lint = lintLib.lintProject(project, scenes, { theme, dims: { width, height }, locale });
  fs.writeFileSync(path.join(outDir, 'lint.json'), JSON.stringify(lint, null, 2));
  const seconds = flags.seconds ? Number(flags.seconds) : (sceneFilter ? undefined : 20);
  const imagesMap = await nodeRenderer.preloadSceneImages(compiled);
  const keyFrameTimes = {};
  const framePaths = [];
  const labels = [];
  for (const c of compiled) {
    const local = scenes.find((s) => s.id === c.sceneId);
    const sceneDur = c.duration;
    const count = Math.min(8, Math.max(3, Math.round(sceneDur / 2)));
    const times = frameTimes(local, count).map((t) => Math.min(t, sceneDur - 0.04));
    keyFrameTimes[c.sceneId] = times;
    const cache = nodeRenderer.prepareSceneCache(c, theme, width, height, imagesMap.get(c.sceneId));
    for (const t of times) {
      const p = path.join(outDir, 'keyframes', c.sceneId + '-' + t.toFixed(2).replace('.', '_') + '.png');
      const canvas = await renderFrameWithSsaa(c, t, cache.theme, locale, cache, width, height, Number(flags.ssaa) || 1, Boolean(flags.transparent));
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, canvas.toBuffer('image/png'));
      framePaths.push(p);
      labels.push(c.sceneId + ' @ ' + t.toFixed(2) + 's');
    }
  }
  const manifest = {
    generatedAt: new Date().toISOString(),
    projectId: id,
    sceneFilter,
    locale,
    theme,
    width,
    height,
    fps,
    seconds: seconds || null,
    ssaa: Number(flags.ssaa) || 1,
    draft: Boolean(flags.draft),
    hardware: hardware.detect(),
    lint: { ok: lint.ok, errors: lint.errors, warnings: lint.warnings },
    keyframes: framePaths.map((p, i) => ({ path: p, label: labels[i] }))
  };
  if (!flags['no-video']) {
    const videoPath = path.join(outDir, (sceneFilter || id) + '.mp4');
    const t0 = Date.now();
    const render = await nodeRenderer.renderProject({
      compiledScenes: compiled, theme, locale, outPath: videoPath,
      fps, width, height, previewSeconds: seconds, workers: Number(flags.workers) || Math.min(2, hardware.detect().recommended.workers),
      crf: flags.crf ? Number(flags.crf) : 23, preset: flags.preset || (flags.draft ? 'ultrafast' : 'veryfast'),
      ssaa: Number(flags.ssaa) || 1, draft: Boolean(flags.draft), transparent: Boolean(flags.transparent),
      cacheDir: path.join(outDir, 'cache'), reuseCache: false, audio: false
    });
    manifest.video = {
      path: videoPath, renderMs: Date.now() - t0, frames: render.expected.frameCount,
      seconds: render.durationSec, verification: { ok: render.verification.ok, info: render.verification.info }
    };
  }
  const manifestPath = path.join(outDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log('Harness render: ' + path.relative(root, outDir));
  console.log('  keyframes: ' + framePaths.length + ' in ' + path.relative(root, path.join(outDir, 'keyframes')));
  if (manifest.video) console.log('  video: ' + path.relative(root, manifest.video.path) + ' (' + manifest.video.seconds + 's, ' + manifest.video.renderMs + ' ms, verified=' + manifest.video.verification.ok + ')');
  console.log('  lint: ' + (lint.ok ? 'PASS' : 'FAIL') + ' · errors ' + lint.errors + ' · warnings ' + lint.warnings);
  return lint.ok ? 0 : 0;
}

async function renderFrameWithSsaa(compiled, t, theme, locale, cache, width, height, ssaa, transparent) {
  if (ssaa <= 1) {
    const canvas = nodeRenderer.getCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (transparent) delete cache.bgImageData;
    nodeRenderer.renderFrameToCanvas(ctx, compiled, t, theme, locale, cache, { width, height }, { transparent });
    return canvas;
  }
  const hi = nodeRenderer.getCanvas(width * ssaa, height * ssaa);
  const hctx = hi.getContext('2d');
  delete cache.bgImageData; delete cache.bgCanvas;
  nodeRenderer.renderFrameToCanvas(hctx, compiled, t, theme, locale, cache, { width, height }, { transparent, pixelRatio: ssaa });
  const out = nodeRenderer.getCanvas(width, height);
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(hi, 0, 0, width, height);
  return out;
}

async function cmdCompare(pos, flags) {
  const beforePath = pos[0];
  const afterPath = pos[1];
  if (!beforePath || !afterPath) throw new Error('compare requires <before.png> <after.png>');
  ensureFonts();
  const a = await loadImage(beforePath);
  const b = await loadImage(afterPath);
  const cellW = Number(flags.cellW) || 960;
  const cellH = Math.round(cellW * (Math.min(a.height, b.height) / Math.max(a.width, b.width)));
  const pad = 20, labelH = 34;
  const canvas = createCanvas(cellW * 2 + pad * 3, cellH + labelH + pad * 3 + 40);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c1420';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#e8eef7';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Before / after (single frame comparison)', pad, 30);
  const drawFit = (img, x, y, label) => {
    ctx.fillStyle = '#101a2a';
    ctx.fillRect(x, y, cellW, cellH);
    const s = Math.min(cellW / img.width, cellH / img.height);
    const dw = img.width * s, dh = img.height * s;
    ctx.drawImage(img, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
    ctx.fillStyle = '#9fb3cc';
    ctx.font = '15px sans-serif';
    ctx.fillText(label, x, y + cellH + 22);
  };
  drawFit(a, pad, 46 + labelH, 'Before: ' + path.basename(beforePath));
  drawFit(b, pad * 2 + cellW, 46 + labelH, 'After: ' + path.basename(afterPath));
  // pixel difference on a shared small grid
  const gridW = 160, gridH = Math.max(1, Math.round(gridW * cellH / cellW));
  const c1 = createCanvas(gridW, gridH), c2 = createCanvas(gridW, gridH);
  const x1 = c1.getContext('2d'), x2 = c2.getContext('2d');
  x1.drawImage(a, 0, 0, gridW, gridH);
  x2.drawImage(b, 0, 0, gridW, gridH);
  const d1 = x1.getImageData(0, 0, gridW, gridH).data;
  const d2 = x2.getImageData(0, 0, gridW, gridH).data;
  let changed = 0;
  let totalDiff = 0;
  for (let i = 0; i < d1.length; i += 4) {
    const diff = (Math.abs(d1[i] - d2[i]) + Math.abs(d1[i + 1] - d2[i + 1]) + Math.abs(d1[i + 2] - d2[i + 2])) / 3;
    totalDiff += diff;
    if (diff > 24) changed++;
  }
  const pixels = gridW * gridH;
  const report = {
    generatedAt: new Date().toISOString(),
    before: { path: beforePath, width: a.width, height: a.height },
    after: { path: afterPath, width: b.width, height: b.height },
    changedRatio: Math.round((changed / pixels) * 10000) / 10000,
    meanAbsDiff: Math.round((totalDiff / pixels) * 100) / 100,
    regressionThreshold: 0.02,
    visualRegression: (changed / pixels) > (Number(flags.threshold) || 0.02)
  };
  const outPath = path.resolve(process.cwd(), flags.out || beforePath.replace(/\.[^.]+$/, '') + '-vs-' + path.basename(afterPath));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, canvas.toBuffer('image/png'));
  const jsonPath = outPath.replace(/\.[^.]+$/, '.json');
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  console.log('Compare: ' + outPath);
  console.log('  changed ' + (report.changedRatio * 100).toFixed(2) + '% · mean abs diff ' + report.meanAbsDiff + ' · regression=' + report.visualRegression);
  console.log('  report: ' + jsonPath);
  return 0;
}

async function cmdLint(pos, flags) {
  const id = pos[0];
  if (!id) throw new Error('harness lint requires a project id');
  const bundle = projectLib.loadBundle(id);
  if (!bundle) throw new Error('project not found: ' + id);
  const dims = { width: bundle.project.render.width || 1920, height: bundle.project.render.height || 1080 };
  const report = lintLib.lintProject(bundle.project, bundle.scenes, { theme: bundle.project.theme || bundle.brief.theme, dims, locale: bundle.project.activeLocale || bundle.brief.locale || 'en' });
  console.log(JSON.stringify(report, null, 2));
  return report.ok ? 0 : 1;
}

async function main() {
  const { flags, pos } = parseArgs(process.argv.slice(2));
  const cmd = pos[0];
  if (cmd === 'render') return cmdRender(pos.slice(1), flags);
  if (cmd === 'compare') return cmdCompare(pos.slice(1), flags);
  if (cmd === 'lint') return cmdLint(pos.slice(1), flags);
  console.error('Usage: node scripts/harness.js render <projectId> | compare <before.png> <after.png> | lint <projectId>');
  return 2;
}

if (require.main === module) {
  main().then((code) => { process.exitCode = code || 0; }).catch((err) => { console.error(err && err.stack || err); process.exitCode = 1; });
}

module.exports = { frameTimes, cmdCompare };
