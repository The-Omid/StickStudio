'use strict';

const fs = require('fs');
const path = require('path');
const { fork } = require('child_process');
const themeLib = require('../theme');
const frame = require('./frame');
const ffmpeg = require('./ffmpeg');
const verify = require('./verify');
const cacheLib = require('./cache');
const fonts = require('./fonts');
const format = require('../format');
const hardware = require('./hardware');

function createRenderer(options) {
  const opts = options || {};
  return {
    name: 'node-canvas',
    renderFilm: (args) => renderProject(args),
    renderSegment: (args) => renderSegment(args),
    renderFrame: (args) => renderFrameToPng(args),
    benchmark: (args) => benchmark(args)
  };
}

function getCanvas(width, height) {
  fonts.ensureFonts();
  const canvas = require('@napi-rs/canvas');
  return canvas.createCanvas(width, height);
}

let imageCache = new Map();

function clearImageCache() { imageCache = new Map(); }

function resolveAssetFile(compiled, asset) {
  const rel = asset.file || asset.src;
  if (!rel || /^[a-z]+:/i.test(rel)) return null;
  const base = compiled.assetsBase || compiled.projectDir || process.cwd();
  return path.resolve(base, rel);
}

async function loadSceneImages(compiled) {
  const images = {};
  if (!compiled || !Array.isArray(compiled.assets) || !compiled.assets.length) return images;
  const canvasLib = require('@napi-rs/canvas');
  for (const asset of compiled.assets) {
    const file = resolveAssetFile(compiled, asset);
    if (!file || !fs.existsSync(file)) continue;
    let stat;
    try { stat = fs.statSync(file); } catch (e) { continue; }
    const key = file + '|' + stat.mtimeMs + '|' + stat.size;
    let img = imageCache.get(key);
    if (!img) {
      try {
        const buffer = fs.readFileSync(file);
        img = await canvasLib.loadImage(buffer);
        imageCache.set(key, img);
      } catch (e) { continue; }
    }
    images[asset.id] = img;
    images[asset.file] = img;
    if (asset.src) images[asset.src] = img;
  }
  return images;
}

async function preloadSceneImages(compiledScenes) {
  const map = new Map();
  for (const c of compiledScenes || []) {
    map.set(c.sceneId, await loadSceneImages(c));
  }
  return map;
}

function prepareSceneCache(compiled, themeInput, width, height, images) {
  fonts.ensureFonts();
  const baseTheme = format.themeFor(themeLib.get(themeInput), { width, height });
  const theme = frame.resolveRenderTheme(baseTheme, compiled, { width, height });
  const bgCanvas = getCanvas(width, height);
  const bgCtx = bgCanvas.getContext('2d');
  const effTime = theme._moodTime === 'night' ? 'night' : (compiled.timeOfDay || null);
  frame.drawStaticBackdrop(bgCtx, theme, compiled.setting || 'stage', { width, height }, compiled.seed || 11, effTime);
  let bgImageData;
  try { bgImageData = bgCtx.getImageData(0, 0, width, height); } catch (e) { bgImageData = null; }
  return { textLayouts: new Map(), bgCanvas, bgImageData, bgWidth: width, bgHeight: height, bgSetting: compiled.setting || 'stage', bgTheme: theme.id, bgTime: effTime, theme, images: images || {} };
}

async function prepareSceneCacheAsync(compiled, themeInput, width, height) {
  const images = await loadSceneImages(compiled);
  return prepareSceneCache(compiled, themeInput, width, height, images);
}

function renderFrameToCanvas(ctx, compiled, t, theme, locale, cache, dims, extra) {
  frame.renderSceneFrame(ctx, compiled, t, theme, locale, Object.assign({ width: dims.width, height: dims.height, cache }, dims, extra || {}));
}

async function renderFrameToCanvasWithSsaa(compiled, t, theme, locale, cache, dims, options) {
  const o = options || {};
  const ssaa = Math.max(1, Math.min(3, Number(o.ssaa) || 1));
  const transparent = Boolean(o.transparent);
  if (ssaa === 1) {
    const canvas = getCanvas(dims.width, dims.height);
    const ctx = canvas.getContext('2d');
    if (transparent && cache) delete cache.bgImageData;
    renderFrameToCanvas(ctx, compiled, t, cache.theme, locale, cache, dims, { transparent });
    return canvas;
  }
  const hi = getCanvas(dims.width * ssaa, dims.height * ssaa);
  const hiCtx = hi.getContext('2d');
  if (cache) { delete cache.bgImageData; delete cache.bgCanvas; }
  renderFrameToCanvas(hiCtx, compiled, t, cache.theme, locale, cache, dims, { transparent, pixelRatio: ssaa });
  const out = getCanvas(dims.width, dims.height);
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(hi, 0, 0, dims.width, dims.height);
  return out;
}

async function renderFrameToPng(args) {
  const { compiled, t, theme, locale, outPath, width, height, ssaa, transparent } = args;
  const w = width || compiled.width || 1920;
  const h = height || compiled.height || 1080;
  const cache = await prepareSceneCacheAsync(compiled, theme, w, h);
  const canvas = await renderFrameToCanvasWithSsaa(compiled, t, cache.theme, locale || 'en', cache, { width: w, height: h }, { ssaa: ssaa || 1, transparent: Boolean(transparent) });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, canvas.toBuffer('image/png'));
  return { ok: true, path: outPath };
}

async function renderPngSequence(args) {
  const a = args || {};
  const fps = a.fps || 30;
  const width = a.width || 1920;
  const height = a.height || 1080;
  const outDir = a.outDir;
  if (!a.compiled || !outDir) throw new Error('renderPngSequence: compiled and outDir required');
  const frameCount = a.frameCount || Math.max(1, Math.round((a.compiled.duration || 1) * fps));
  const startFrame = a.startFrame || 0;
  fs.mkdirSync(outDir, { recursive: true });
  const cache = await prepareSceneCacheAsync(a.compiled, a.theme, width, height);
  const t0 = Date.now();
  for (let i = 0; i < frameCount; i++) {
    const t = (startFrame + i) / fps;
    const canvas = await renderFrameToCanvasWithSsaa(a.compiled, t, cache.theme, a.locale || 'en', cache, { width, height }, { ssaa: a.ssaa || 1, transparent: Boolean(a.transparent) });
    fs.writeFileSync(path.join(outDir, 'frame-' + String(startFrame + i).padStart(5, '0') + '.png'), canvas.toBuffer('image/png'));
  }
  return { ok: true, outDir, frames: frameCount, elapsedMs: Date.now() - t0 };
}

async function renderSegment(args) {
  const a = args || {};
  const fps = a.fps || 30;
  const width = a.width || 1920;
  const height = a.height || 1080;
  const frameCount = a.frameCount;
  const startFrame = a.startFrame || 0;
  if (!a.compiled || !a.outPath || !frameCount || frameCount < 1) throw new Error('renderSegment: compiled, outPath and frameCount are required');
  fs.mkdirSync(path.dirname(a.outPath), { recursive: true });
  const cache = await prepareSceneCacheAsync(a.compiled, a.theme, width, height);
  const ssaa = Math.max(1, Math.min(3, Number(a.ssaa) || 1));
  const transparent = Boolean(a.transparent);
  const canvas = getCanvas(width, height);
  const hiCanvas = ssaa > 1 ? getCanvas(width * ssaa, height * ssaa) : null;
  const ctx = ssaa > 1 ? hiCanvas.getContext('2d') : canvas.getContext('2d');
  const outCtx = canvas.getContext('2d');
  const start = Date.now();
  let lastProgress = 0;
  const codec = a.codec || (transparent ? (/\.webm$/i.test(a.outPath) ? 'vp9' : 'prores') : 'h264');
  await ffmpeg.encodeRawFrames({ outPath: a.outPath, width, height, fps, frameCount, crf: a.crf === undefined ? 19 : a.crf, preset: a.draft ? 'ultrafast' : (a.preset || 'medium'), codec }, async (i) => {
    const t = (startFrame + i) / fps;
    if (ssaa > 1) {
      if (cache) { delete cache.bgImageData; delete cache.bgCanvas; }
      renderFrameToCanvas(ctx, a.compiled, t, cache.theme, a.locale || 'en', cache, { width, height }, { transparent, pixelRatio: ssaa });
      outCtx.imageSmoothingEnabled = true;
      outCtx.imageSmoothingQuality = 'high';
      outCtx.clearRect(0, 0, width, height);
      outCtx.drawImage(hiCanvas, 0, 0, width, height);
    } else {
      if (transparent && cache) delete cache.bgImageData;
      renderFrameToCanvas(ctx, a.compiled, t, cache.theme, a.locale || 'en', cache, { width, height }, { transparent });
    }
    if (typeof a.onProgress === 'function' && (i % 30 === 0 || i === frameCount - 1)) {
      const now = Date.now();
      if (now - lastProgress > 400) {
        lastProgress = now;
        a.onProgress({ frame: i + 1, frameCount, elapsedMs: now - start });
      }
    }
    return canvas.data();
  });
  const elapsedMs = Date.now() - start;
  return { ok: true, outPath: a.outPath, frames: frameCount, elapsedMs, fps: Math.round((frameCount / Math.max(1, elapsedMs)) * 1000 * 10) / 10 };
}

function buildTasks(args) {
  const { compiledScenes, theme, locale, fps, width, height, previewSeconds, cacheDir, crf, ssaa, draft, transparent, codec } = args;
  const extraHash = { ssaa: ssaa || 1, draft: Boolean(draft), transparent: Boolean(transparent), codec: codec || 'h264' };
  const tasks = [];
  if (previewSeconds) {
    const targetFrames = Math.max(1, Math.ceil(previewSeconds * fps));
    let remaining = targetFrames;
    for (let i = 0; i < compiledScenes.length && remaining > 0; i++) {
      const c = compiledScenes[i];
      const totalFrames = c.frames || Math.max(1, Math.round(c.duration * fps));
      const frameCount = Math.min(totalFrames, remaining);
      const hash = cacheLib.segmentHash(c, Object.assign({ theme, locale, fps, width, height, startFrame: 0, frameCount, crf }, extraHash));
      tasks.push({ index: tasks.length, sceneIndex: i, sceneId: c.sceneId, startFrame: 0, frameCount, hash, cachePath: cacheLib.segmentCachePath(cacheDir, hash), expected: { width, height, fps, frameCount }, compiled: c });
      remaining -= frameCount;
    }
  } else {
    for (let i = 0; i < compiledScenes.length; i++) {
      const c = compiledScenes[i];
      const frameCount = c.frames || Math.max(1, Math.round(c.duration * fps));
      const hash = cacheLib.segmentHash(c, Object.assign({ theme, locale, fps, width, height, startFrame: 0, frameCount, crf }, extraHash));
      tasks.push({ index: tasks.length, sceneIndex: i, sceneId: c.sceneId, startFrame: 0, frameCount, hash, cachePath: cacheLib.segmentCachePath(cacheDir, hash), expected: { width, height, fps, frameCount }, compiled: c });
    }
  }
  return tasks;
}

function runWorkerPool(tasks, args) {
  const workers = Math.max(1, Math.min(args.workers || 1, tasks.length));
  if (workers <= 1) {
    return (async () => {
      const out = [];
      for (const task of tasks) {
        if (args.reuseCache && await verify.isSegmentValid(task.cachePath, task.expected)) {
          out[task.index] = { ok: true, outPath: task.cachePath, cached: true, frames: task.frameCount };
          continue;
        }
        const ext = args && args.codec && args.codec !== 'h264' ? (args.codec === 'vp9' ? '.webm' : '.mov') : '.mp4';
        const tmp = task.cachePath + '.tmp-' + process.pid + ext;
        const res = await renderSegment({ compiled: task.compiled, theme: args.theme, locale: args.locale, width: task.expected.width, height: task.expected.height, fps: task.expected.fps, startFrame: task.startFrame, frameCount: task.frameCount, outPath: tmp, crf: args.crf, preset: args.preset, ssaa: args.ssaa, draft: args.draft, transparent: args.transparent, codec: args.codec, onProgress: args.onProgress });
        const verified = await verify.verifyVideo(tmp, task.expected);
        if (!verified.ok) {
          try { fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
          throw new Error('segment verification failed for ' + task.sceneId + ': ' + verified.errors.map((e) => e.code).join(','));
        }
        fs.mkdirSync(path.dirname(task.cachePath), { recursive: true });
        fs.renameSync(tmp, task.cachePath);
        out[task.index] = { ok: true, outPath: task.cachePath, frames: task.frameCount, elapsedMs: res.elapsedMs };
      }
      return out;
    })();
  }
  const workerScript = path.join(__dirname, '..', '..', '..', 'scripts', 'render-worker.js');
  if (!fs.existsSync(workerScript)) return runWorkerPool(tasks, Object.assign({}, args, { workers: 1 }));
  return new Promise((resolve, reject) => {
    const queue = tasks.slice();
    const results = new Array(tasks.length);
    let completed = 0;
    let failed = null;
    const children = [];
    for (let w = 0; w < workers; w++) {
      const child = fork(workerScript, [], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
      children.push(child);
      let current = null;
      const assignNext = () => {
        if (failed) return;
        const next = queue.shift();
        if (!next) {
          child.send({ type: 'shutdown' });
          return;
        }
        current = next;
        child.send({
          type: 'task',
          task: {
            hash: next.hash, cachePath: next.cachePath, startFrame: next.startFrame, frameCount: next.frameCount,
            sceneId: next.sceneId, compiled: next.compiled, theme: args.theme, locale: args.locale,
            width: next.expected.width, height: next.expected.height, fps: next.expected.fps,
            crf: args.crf, preset: args.preset, ssaa: args.ssaa, draft: args.draft, transparent: args.transparent, codec: args.codec, reuseCache: Boolean(args.reuseCache)
          }
        });
      };
      child.on('message', (msg) => {
        if (!msg || msg.type !== 'result') return;
        if (msg.ok) {
          results[current.index] = msg.result;
          completed++;
          if (typeof args.onProgress === 'function') args.onProgress({ task: current.index + 1, tasks: tasks.length, sceneId: current.sceneId, cached: msg.result.cached });
          if (completed === tasks.length) {
            for (const c of children) { try { c.send({ type: 'shutdown' }); } catch (e) { /* ignore */ } }
            resolve(results);
          } else assignNext();
        } else {
          failed = new Error('worker failed for ' + current.sceneId + ': ' + msg.error);
          for (const c of children) { try { c.kill('SIGKILL'); } catch (e) { /* ignore */ } }
          reject(failed);
        }
      });
      child.on('error', (err) => { failed = err; reject(err); });
      child.on('exit', (code) => {
        if (failed) return;
        if (completed < tasks.length && code !== 0) {
          // If a worker died while queue remained and no one else is active
          const alive = children.filter((c) => c.exitCode === null);
          if (!alive.length && completed < tasks.length) { failed = new Error('worker exited with code ' + code); reject(failed); }
        }
      });
      assignNext();
    }
  });
}

async function renderProject(rawArgs) {
  const a = hardware.applyRenderProfile(rawArgs);
  const fps = a.fps || 30;
  const width = a.width || 1920;
  const height = a.height || 1080;
  const transparent = Boolean(a.transparent);
  const codec = transparent ? a.codec || (/\.webm$/i.test(a.outPath) ? 'vp9' : 'prores') : 'h264';
  const themeId = typeof a.theme === 'string' ? a.theme : (a.theme && a.theme.id) || 'midnight-glass';
  const locale = a.locale || 'en';
  const outPath = a.outPath;
  if (!outPath) throw new Error('renderProject: outPath required');
  if (!a.compiledScenes || !a.compiledScenes.length) throw new Error('renderProject: compiledScenes required');
  const cacheDir = a.cacheDir || path.join(a.projectDir || path.dirname(outPath), 'cache');
  const tasks = buildTasks({ compiledScenes: a.compiledScenes, theme: themeId, locale, fps, width, height, previewSeconds: a.previewSeconds, cacheDir, crf: a.crf, ssaa: a.ssaa, draft: a.draft, transparent, codec });
  const totalFrames = tasks.reduce((s, t) => s + t.frameCount, 0);
  if (a.draft) { for (const t of tasks) t.hash = cacheLib.segmentHash(t.compiled, { theme: themeId, locale, fps, width, height, startFrame: 0, frameCount: t.frameCount, crf: a.draft ? 26 : a.crf, draft: true }); }
  const results = await runWorkerPool(tasks, { workers: a.workers || 1, theme: themeId, locale, crf: a.crf, preset: a.preset, ssaa: a.ssaa, draft: a.draft, transparent, codec, reuseCache: a.reuseCache !== false && !a.draft, onProgress: a.onProgress });
  const segmentPaths = results.map((r, i) => r.outPath || tasks[i].cachePath);
  const tmpVideo = outPath.replace(/\.[^.]+$/, '') + '.video-' + process.pid + '-' + Date.now() + '.mp4';
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const outExt = transparent ? (/\.webm$/i.test(outPath) ? '.webm' : '.mov') : '.mp4';
  const tmpVideoBase = outPath.replace(/\.[^.]+$/, '') + '.video-' + process.pid + '-' + Date.now() + outExt;
  await ffmpeg.concatWithFallback(segmentPaths, transparent ? tmpVideoBase : tmpVideo, { fps, crf: a.crf, preset: a.preset, codec });
  const durationSec = Math.round((totalFrames / fps) * 1000) / 1000;
  let tmpPath = transparent ? tmpVideoBase : tmpVideo;
  let audioResult = null;
  const sound = Object.assign({ enabled: true, music: true, sfx: true, ambience: true, musicVolume: 0.8, sfxVolume: 0.9, ambienceVolume: 0.75 }, a.sound || {});
  const wantedAudio = !transparent && a.audio !== false && (a.audio === true || (a.audioPlan && a.audioPlan.enabled !== false && (a.audioPlan.cues || []).length > 0));
  if (wantedAudio) {
    const audioPlanLib = require('../audio/plan');
    const mix = require('../audio/mix');
    let plan = a.audioPlan;
    if (!plan) plan = audioPlanLib.buildAudioPlan(a.compiledScenes, { sound, previewSeconds: a.previewSeconds, enabled: sound.enabled !== false, globalAudio: a.globalAudio });
    if (plan.enabled !== false && (plan.cues || []).length > 0) {
      const workDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'stickstudio-audio-'));
      try {
        const built = await mix.buildAudioTrack(plan, { workDir, targetLufs: a.targetLufs, truePeak: a.truePeak });
        const muxed = await mix.muxAudio(tmpVideo, built.wavPath, outPath + '.mux-' + process.pid + '-' + Date.now() + '.mp4');
        tmpPath = muxed;
        audioResult = { enabled: true, lufs: built.integratedLufs, truePeakDb: built.truePeakDbfs, wavBytes: built.bytes, planSummary: plan.summary || null };
      } finally {
        try { fs.rmSync(workDir, { recursive: true, force: true }); } catch (e) { /* ignore */ }
      }
    }
  }
  const expected = { width, height, fps, frameCount: totalFrames, audio: Boolean(audioResult), sampleRate: 48000, channels: 2 };
  if (transparent) { expected.codec = codec === 'vp9' ? 'vp9' : 'prores'; expected.pixFmt = codec === 'vp9' ? ['yuva420p'] : ['yuva444p10le']; }
  if (audioResult) expected.loudness = { targetLufs: a.targetLufs === undefined ? -14 : a.targetLufs, truePeak: a.truePeak === undefined ? -1 : a.truePeak, lufsTolerance: a.lufsTolerance === undefined ? 1.6 : a.lufsTolerance };
  const verification = await verify.verifyAndReplace(tmpPath, outPath, expected);
  if (!verification.ok) {
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (e) { /* ignore */ }
    try { if (fs.existsSync(tmpVideo) && tmpVideo !== tmpPath) fs.unlinkSync(tmpVideo); } catch (e) { /* ignore */ }
    const err = new Error('final verification failed: ' + verification.errors.map((e) => e.code + ':' + e.message).join('; '));
    err.verification = verification;
    throw err;
  }
  if (tmpVideo !== tmpPath && tmpVideo !== outPath) { try { if (fs.existsSync(tmpVideo)) fs.unlinkSync(tmpVideo); } catch (e) { /* ignore */ } }
  return {
    ok: true,
    output: outPath,
    expected,
    verification,
    audio: audioResult,
    tasks: tasks.map((t, i) => ({ sceneId: t.sceneId, frameCount: t.frameCount, hash: t.hash, cached: Boolean(results[i] && results[i].cached), cachePath: t.cachePath })),
    segments: segmentPaths,
    renderer: 'node-canvas',
    theme: themeId,
    locale,
    previewSeconds: a.previewSeconds || null,
    durationSec
  };
}

async function benchmark(args) {
  const a = args || {};
  const compiled = a.compiled;
  if (!compiled) throw new Error('benchmark: compiled scene required');
  const width = a.width || 1920;
  const height = a.height || 1080;
  const fps = a.fps || 30;
  const frames = a.frames || 90;
  const outPath = a.outPath || path.join(require('os').tmpdir(), 'stickstudio-bench-' + process.pid + '.mp4');
  const res = await renderSegment({ compiled, theme: a.theme || 'midnight-glass', locale: a.locale || 'en', width, height, fps, frameCount: frames, outPath, crf: 22, preset: 'veryfast', onProgress: a.onProgress });
  const effectiveFps = frames / (res.elapsedMs / 1000);
  try { fs.unlinkSync(outPath); } catch (e) { /* ignore */ }
  return { frames, elapsedMs: res.elapsedMs, msPerFrame: Math.round((res.elapsedMs / frames) * 100) / 100, effectiveFps: Math.round(effectiveFps * 10) / 10, width, height };
}

module.exports = { createRenderer, getCanvas, ensureFonts: fonts.ensureFonts, prepareSceneCache, prepareSceneCacheAsync, loadSceneImages, preloadSceneImages, clearImageCache, renderFrameToCanvas, renderFrameToPng, renderPngSequence, renderSegment, renderProject, buildTasks, benchmark, hardware };
