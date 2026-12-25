'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const RENDERER_VERSION = 'stickstudio-renderer-1';

function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
}

function hashContent(value) {
  return crypto.createHash('sha256').update(typeof value === 'string' ? value : canonical(value)).digest('hex');
}

function segmentHash(compiled, options) {
  const o = options || {};
  const payload = {
    rendererVersion: RENDERER_VERSION,
    scene: compiled,
    theme: o.theme,
    locale: o.locale,
    fps: o.fps,
    width: o.width,
    height: o.height,
    startFrame: o.startFrame || 0,
    frameCount: o.frameCount,
    codec: 'h264-yuv420p-crf' + (o.crf === undefined ? 19 : o.crf),
    textVersion: 'SS-TEXT-2'
  };
  return hashContent(payload);
}

function fileHash(file) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(file));
  return h.digest('hex');
}

function hashObject(obj) {
  return hashContent(obj);
}

function segmentCachePath(cacheDir, hash) {
  return path.join(cacheDir, 'segments', hash.slice(0, 2), hash + '.mp4');
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

function loadCheckpoint(projectDir) {
  return readJson(path.join(projectDir, 'checkpoint.json'), { schemaVersion: 1, stages: {}, segments: {}, updatedAt: null });
}

function saveCheckpoint(projectDir, checkpoint) {
  const cp = Object.assign({ schemaVersion: 1, stages: {}, segments: {} }, checkpoint);
  cp.updatedAt = new Date().toISOString();
  writeJson(path.join(projectDir, 'checkpoint.json'), cp);
  return cp;
}

function mergeCheckpointSection(projectDir, section, patch) {
  const cp = loadCheckpoint(projectDir);
  cp[section] = Object.assign({}, cp[section] || {}, patch);
  return saveCheckpoint(projectDir, cp);
}

function cacheStats(dir) {
  let files = 0;
  let bytes = 0;
  function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) walk(p);
      else { files++; bytes += fs.statSync(p).size; }
    }
  }
  walk(dir);
  return { files, bytes, mb: Math.round(bytes / 1048576 * 10) / 10 };
}

module.exports = { RENDERER_VERSION, canonical, hashContent, segmentHash, fileHash, hashObject, segmentCachePath, readJson, writeJson, loadCheckpoint, saveCheckpoint, mergeCheckpointSection, cacheStats };
