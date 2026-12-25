'use strict';

const util = require('../util');
const frameMetrics = require('./frame-metrics');

function metadataBits(scene) {
  const W = 1920, H = 1080;
  const grid = new Array(64).fill(0);
  const mark = (x, y, weight) => {
    const bx = util.clamp(Math.floor((x / W) * 8), 0, 7);
    const by = util.clamp(Math.floor((y / H) * 8), 0, 7);
    grid[by * 8 + bx] += weight || 1;
  };
  for (const a of scene.actors || []) {
    const s = a.start || {};
    const x = s.x === undefined ? 640 : s.x;
    const y = s.y === undefined ? 884 : s.y;
    const h = s.height || 360;
    mark(x, y, 3);
    mark(x, y - h * 0.5, 3);
    mark(x, y - h, 2);
  }
  for (const p of scene.props || []) {
    if (p.x === undefined || p.y === undefined) continue;
    mark(p.x, p.y, 2);
    mark(p.x + 50, p.y + 50, 1);
  }
  for (const pr of scene.presentation || []) {
    const rect = require('../draw/presentation').resolveRect(pr, require('../theme').get('midnight-glass'), pr.type || 'card', scene.duration || 20);
    mark(rect.x + rect.w / 2, rect.y + rect.h / 2, 2);
    mark(rect.x + rect.w * 0.25, rect.y + rect.h * 0.25, 1);
    mark(rect.x + rect.w * 0.75, rect.y + rect.h * 0.75, 1);
  }
  const max = Math.max(1, ...grid);
  const bits = grid.map((v) => (v >= max * 0.28 && v > 0 ? '1' : '0')).join('');
  return { bits, grid };
}

function metadataFingerprint(scene) {
  const mb = metadataBits(scene);
  let hex = '';
  for (let i = 0; i < 64; i += 4) hex += parseInt(mb.bits.slice(i, i + 4), 2).toString(16);
  const key = JSON.stringify({
    a: (scene.actors || []).map((x) => Math.round((x.start.x || 0) / 80)),
    p: (scene.presentation || []).map((x) => [x.type, Math.round((x.x || 0) / 80), Math.round((x.y || 0) / 80)]),
    c: scene.camera && scene.camera.keyframes ? scene.camera.keyframes.map((k) => Math.round((k.zoom || 1) * 100)) : [],
    s: scene.setting
  });
  return { fingerprint: mb.bits, frameHash: util.hashString(key).toString(16).padStart(8, '0'), grid: mb.grid };
}

function distanceFp(a, b) {
  if (!a || !b) return 1;
  return frameMetrics.fingerprintDistance(a, b);
}

function generateCandidates(scene, options) {
  const opts = options || {};
  const W = opts.width || 1920;
  const seed = opts.seed === undefined ? (scene.seed || util.hashString(scene.id || scene.title || 'scene')) : opts.seed;
  if (scene.locked) {
    return [{ id: 'locked', label: 'Locked direction', scene: util.clone(scene), changes: [] }];
  }
  const shifts = [
    { id: 'balanced-left', label: 'Lead on left third, presentation right', dx: -140, flipPresentation: false, zoom: 1.03 },
    { id: 'balanced-right', label: 'Lead on right third, presentation left', dx: 700, flipPresentation: true, zoom: 1.045 },
    { id: 'centered-wide', label: 'Centered wide composition', dx: 0, flipPresentation: false, zoom: 1.015 }
  ];
  const candidates = [];
  for (const variant of shifts) {
    const s = util.clone(scene);
    for (const actor of s.actors || []) {
      const st = actor.start || {};
      st.x = util.clamp((st.x === undefined ? 640 : st.x) + variant.dx, 170, W - 170);
      actor.start = st;
    }
    for (const prop of s.props || []) {
      if (prop.x === undefined) continue;
      prop.x = util.clamp(prop.x + variant.dx, 90, W - 90);
    }
    if (variant.flipPresentation) {
      for (const pr of s.presentation || []) {
        if (pr.x !== undefined && pr.w !== undefined && ['card', 'callout', 'counter', 'bar', 'icon', 'diagram', 'memoryBar', 'brain', 'library', 'mirror'].includes(pr.type)) {
          pr.x = Math.round(W - pr.x - pr.w);
        }
      }
    }
    // camera variance
    s.camera = s.camera || {};
    const start = Object.assign({ x: W / 2, y: 540, zoom: 1 }, s.camera.start || {});
    const keys = (s.camera.keyframes || []).slice();
    if (!keys.length) {
      keys.push({ at: 0, x: start.x, y: start.y, zoom: start.zoom, ease: 'linear' });
    }
    keys.push({ at: s.duration || 20, x: start.x, y: start.y, zoom: start.zoom * variant.zoom, ease: 'easeInOutSine' });
    s.camera.keyframes = keys;
    candidates.push({ id: variant.id, label: variant.label, scene: s, changes: [variant.id] });
  }
  // deterministic ordering jitter from seed so ties vary between projects
  const r = util.rng(seed);
  candidates.sort((a, b) => (a.id === 'centered-wide' ? 0 : 1) - (b.id === 'centered-wide' ? 0 : 1));
  if (r() < 0.35) candidates.reverse();
  return candidates;
}

function scoreCandidate(candidate, context) {
  const scene = candidate.scene;
  const mem = (context && context.memory) || [];
  let semantic = 0;
  if ((scene.beats || []).some((b) => ['action', 'contact'].includes(b.kind))) semantic += 0.4;
  if ((scene.actors || []).length) semantic += 0.2;
  if ((scene.text || []).length) semantic += 0.2;
  if ((scene.presentation || []).length) semantic += 0.2;
  const meta = metadataFingerprint(scene);
  let minDist = 1;
  for (const m of mem) {
    const d = distanceFp(meta, m);
    if (d < minDist) minDist = d;
  }
  const layoutBalance = 0.2 * (minDist >= 0.12 ? 1 : minDist / 0.12);
  const duplicate = mem.length > 0 && minDist < (context.threshold === undefined ? 0.12 : context.threshold);
  return {
    score: Math.round((semantic + layoutBalance - (duplicate ? 0.5 : 0)) * 1000) / 1000,
    semantic: Math.round(semantic * 1000) / 1000,
    minMemoryDistance: Math.round(minDist * 1000) / 1000,
    duplicate,
    metadata: meta
  };
}

function selectDirection(scene, options) {
  const opts = options || {};
  const memory = (opts.memory || []).slice();
  const threshold = opts.threshold === undefined ? 0.12 : opts.threshold;
  const candidates = generateCandidates(scene, opts);
  if (candidates.length === 1 && candidates[0].id === 'locked') {
    const fp = metadataFingerprint(scene);
    return { chosen: { id: 'locked', reason: 'scene locked by author', score: 1, fingerprint: fp.fingerprint, frameHash: fp.frameHash }, candidates: [{ id: 'locked', label: 'Locked', score: 1, duplicate: false }], scene: util.clone(scene), memory: memory.concat([fp]), locked: true, duplicateRejected: [] };
  }
  const sampleTimes = opts.sampleTimes || [0.2, 0.5, 0.8];
  const scored = [];
  for (const cand of candidates) {
    const scoring = scoreCandidate(cand, { memory, threshold });
    const candidateRecord = { id: cand.id, label: cand.label, changes: cand.changes, score: scoring.score, semantic: scoring.semantic, minMemoryDistance: scoring.minMemoryDistance, duplicate: scoring.duplicate, metadata: scoring.metadata, samples: null };
    if (typeof opts.renderSample === 'function') {
      try {
        const samples = [];
        const fps = sampleTimes.map((f) => ({ t: Math.round((cand.scene.duration || 20) * f * 100) / 100 }));
        let fpsList = [];
        for (const smp of fps) {
          const frame = opts.renderSample(cand.scene, smp.t);
          if (frame && (frame.pixels || frame.data)) {
            const m = frameMetrics.analyzeFramePixels(frame.pixels || frame.data, frame.width, frame.height, { step: 6 });
            samples.push({ t: smp.t, frameHash: m.frameHash, fingerprint: m.fingerprint, issues: m.issues });
            fpsList.push(m.frameHash);
            const dist = distanceFp(m, memory.length ? memory[memory.length - 1] : null);
            if (memory.length && dist < threshold) candidateRecord.duplicate = true;
          } else if (frame && frame.frameHash) {
            samples.push({ t: smp.t, frameHash: frame.frameHash, fingerprint: frame.fingerprint || null });
            fpsList.push(frame.frameHash);
          }
        }
        candidateRecord.samples = samples;
        if (samples.length) {
          candidateRecord.frameHashes = fpsList;
          candidateRecord.fingerprint = samples.map((s) => s.fingerprint).join('');
          if (memory.some((m) => m.frameHash && fpsList.includes(m.frameHash) && m.sceneId && m.sceneId !== scene.id)) candidateRecord.duplicate = true;
        }
      } catch (error) {
        candidateRecord.sampleError = error.message;
      }
    }
    scored.push({ cand, record: candidateRecord });
  }
  scored.sort((a, b) => b.record.score - a.record.score || (a.cand.id < b.cand.id ? -1 : 1));
  let chosen = scored[0];
  const duplicates = scored.filter((s) => s.record.duplicate);
  if (chosen.record.duplicate && scored.length > 1) {
    const nonDup = scored.find((s) => !s.record.duplicate);
    if (nonDup) chosen = nonDup;
  }
  const fpChosen = chosen.record.fingerprint ? { fingerprint: chosen.record.fingerprint, frameHash: (chosen.record.frameHashes || [chosen.record.metadata.frameHash])[0], sceneId: scene.id } : Object.assign({ sceneId: scene.id }, chosen.record.metadata);
  const updatedMemory = memory.concat([fpChosen]).slice(-24);
  const reason = chosen.record.duplicate
    ? 'all candidates near-duplicate of visual memory; selected least similar (' + chosen.cand.id + ')'
    : 'selected ' + chosen.cand.id + ' with score ' + chosen.record.score + ' and memory distance ' + chosen.record.minMemoryDistance + (chosen.record.samples ? ' using rendered frame samples' : ' from metadata fingerprint');
  return {
    chosen: { id: chosen.cand.id, label: chosen.cand.label, reason, score: chosen.record.score, fingerprint: chosen.record.fingerprint || chosen.record.metadata.fingerprint, frameHash: chosen.record.frameHash || (chosen.record.frameHashes && chosen.record.frameHashes[0]) || chosen.record.metadata.frameHash, samples: chosen.record.samples },
    candidates: scored.map((s) => ({ id: s.cand.id, label: s.cand.label, score: s.record.score, duplicate: s.record.duplicate, minMemoryDistance: s.record.minMemoryDistance, samples: s.record.samples ? s.record.samples.length : 0 })),
    scene: chosen.cand.scene,
    memory: updatedMemory,
    locked: false,
    duplicateRejected: duplicates.map((s) => s.record.id)
  };
}

function createMemory(entries) {
  return (entries || []).slice();
}

function recordMemory(memory, entry) {
  const next = memory.slice();
  next.push(entry);
  return next.slice(-24);
}

function memoryStats(memory) {
  return { entries: memory.length, hashes: memory.map((m) => m.frameHash) };
}

module.exports = { metadataFingerprint, metadataBits, distanceFp, generateCandidates, scoreCandidate, selectDirection, createMemory, recordMemory, memoryStats };
