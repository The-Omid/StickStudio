'use strict';

const util = require('../util');
const themeLib = require('../theme');
const propsReg = require('../registry/props');
const frameMetrics = require('./frame-metrics');

function metadataCritique(compiled, options) {
  const opts = options || {};
  const theme = themeLib.get(opts.theme || 'midnight-glass');
  const W = compiled.width || 1920;
  const H = compiled.height || 1080;
  const issues = [];
  const notices = [];
  const actors = compiled.actors || [];
  for (const a of actors) {
    const s = a.start || {};
    if (s.x < 40 || s.x > W - 40) issues.push({ code: 'actor_start_off_stage', actorId: a.id });
    if (s.y < H * 0.45 || s.y > H) issues.push({ code: 'actor_ground_unusual', actorId: a.id, y: s.y });
  }
  for (const p of compiled.props || []) {
    const def = propsReg.get(p.kind);
    const bounds = { x: p.x - (p.w || def.w) / 2, y: p.y - (p.h || def.h) / 2, w: p.w || def.w, h: p.h || def.h };
    if (bounds.x < -80 || bounds.x + bounds.w > W + 80 || bounds.y + bounds.h > H + 120) {
      issues.push({ code: 'prop_out_of_bounds', propId: p.id, kind: p.kind });
    }
    if (p.vector) {
      const v = require('../draw/vector').validateVector(p.vector);
      if (!v.ok) issues.push({ code: 'vector_invalid', propId: p.id, message: v.errors[0].message });
    }
  }
  // Entity overlap check at scene start (non-contact)
  for (let i = 0; i < actors.length; i++) {
    for (let j = i + 1; j < actors.length; j++) {
      const a = actors[i], b = actors[j];
      if (a.start.contactWith === b.id || b.start.contactWith === a.id) continue;
      const d = Math.abs(a.start.x - b.start.x);
      if (d < (a.start.height + b.start.height) * 0.047) issues.push({ code: 'actor_collision_metadata', a: a.id, b: b.id, distance: d });
    }
  }
  const textCount = (compiled.text || []).length;
  const presCount = (compiled.presentation || []).length;
  if (textCount === 0 && presCount === 0) notices.push('text_free_scene');
  return {
    evaluation_mode: 'metadata_only',
    ok: issues.length === 0,
    issues,
    notices,
    entityCounts: { actors: actors.length, props: (compiled.props || []).length, text: textCount, presentation: presCount },
    note: 'Metadata critique validates geometry and asset safety only; it is not a visual approval. Rendered frame analysis is reported separately as metadata_and_frames.'
  };
}

function criticCompiledScene(compiled, options) {
  const opts = options || {};
  if (opts.frames && opts.frames.length) {
    const frames = frameMetrics.evaluateFrames(opts.frames, opts);
    return {
      evaluation_mode: 'metadata_and_frames',
      ok: frames.ok,
      frameMetrics: frames,
      metadata: metadataCritique(compiled, opts),
      issues: frames.issues.map((x) => Object.assign({ code: x.issue }, x))
    };
  }
  return metadataCritique(compiled, opts);
}

function combineCritic(sceneCritics, frames) {
  const hasFrames = frames && frames.length > 0;
  return {
    evaluation_mode: hasFrames ? 'metadata_and_frames' : 'metadata_only',
    frames: hasFrames ? frames : [],
    scenes: sceneCritics,
    honest_note: hasFrames
      ? 'Frame metrics are deterministic pixel statistics on rendered samples; they do not replace human visual review.'
      : 'No frames were sampled, so no visual/frame claims are made. Only schema, geometry, and metadata were checked.'
  };
}

function contrastAudit(theme) {
  const pal = theme.palette;
  const pairs = [
    ['ink/bg', pal.ink, pal.bg], ['body/bg', pal.body, pal.bg], ['accent1/bg', pal.accent1, pal.bg],
    ['accent2/bg', pal.accent2, pal.bg], ['accent1/surface', pal.accent1, pal.surface], ['caption ink/bg', theme.caption.ink, theme.caption.background]
  ];
  return pairs.map(([name, a, b]) => ({ name, ratio: Math.round(util.contrastRatio(a, b) * 100) / 100 }));
}

module.exports = { metadataCritique, criticCompiledScene, combineCritic, contrastAudit };
