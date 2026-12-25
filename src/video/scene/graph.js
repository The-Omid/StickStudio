'use strict';

const util = require('../util');

const TRACK_NAMES = ['Scenes', 'Characters', 'Objects', 'Backgrounds', 'Animations', 'Camera', 'Lighting', 'VFX', 'Transitions', 'Text', 'Presentation'];

function ensureUnique(ids, errors) {
  const seen = new Set();
  for (const id of ids) {
    if (!id) errors.push({ code: 'missing_id', message: 'track entry missing id' });
    else if (seen.has(id)) errors.push({ code: 'duplicate_id', message: 'duplicate id ' + id, id });
    seen.add(id);
  }
}

function buildGraph(scene) {
  const errors = [];
  const sid = scene.id || 'scene';
  const actors = (scene.actors || []).map((a, i) => ({
    id: 'char:' + (a.id || i), actorId: a.id, castId: a.castId, role: a.role || 'lead', state: a.start || {}
  }));
  const objects = (scene.props || []).map((p, i) => ({ id: 'obj:' + (p.id || i), propId: p.id, kind: p.kind, x: p.x, y: p.y, at: p.at, end: p.end }));
  const animations = (scene.beats || []).map((b, i) => ({
    id: 'anim:' + (b.id || i), beatId: b.id, kind: b.kind, at: b.at, dur: b.dur, action: b.action || null,
    actor: b.actor || b.actorId || null, target: b.target || null, protected: Boolean(b.protected)
  }));
  const camera = [];
  for (const k of (scene.camera && (scene.camera.keyframes || scene.camera.keys)) || []) camera.push({ id: 'cam:' + camera.length, at: k.at, x: k.x, y: k.y, zoom: k.zoom });
  for (const b of scene.beats || []) {
    if (b.kind === 'camera' || (b.kind === 'stage' && ['cameraTo', 'focusOn'].includes(b.action))) {
      camera.push({ id: 'cambeat:' + (b.id || camera.length), at: b.at, action: b.action, x: b.params && b.params.x, y: b.params && b.params.y, zoom: b.params && b.params.zoom });
    }
  }
  const text = (scene.text || []).map((t, i) => ({ id: 'txt:' + (t.id || i), cueId: t.id, lang: t.lang, role: t.role, start: t.start, end: t.end, text: t.text }));
  const presentation = (scene.presentation || []).map((p, i) => ({ id: 'pres:' + (p.id || i), itemId: p.id, type: p.type, at: p.at, dur: p.dur }));
  const vfx = (scene.effects || []).map((e, i) => ({ id: 'vfx:' + (e.id || i), type: e.type || e.action, at: e.at || 0, dur: e.dur || 1 }));
  for (const b of scene.beats || []) {
    if (b.kind === 'effect' || (b.kind === 'action' && ['particles', 'speedLines', 'impact', 'glow', 'drawStroke'].includes(b.action))) {
      vfx.push({ id: 'vfxbeat:' + (b.id || vfx.length), beatId: b.id, type: b.action, at: b.at, dur: b.dur });
    }
  }
  const transitions = [];
  if (scene.transitionIn) transitions.push({ id: 'tr:in', direction: 'in', type: scene.transitionIn.type || 'fade', dur: scene.transitionIn.dur || 0.4 });
  if (scene.transitionOut) transitions.push({ id: 'tr:out', direction: 'out', type: scene.transitionOut.type || 'fade', dur: scene.transitionOut.dur || 0.3 });
  const graph = {
    schemaVersion: 1,
    sceneId: sid,
    duration: scene.duration || 0,
    tracks: {
      Scenes: [{ id: 'scene:' + sid, title: scene.title || '', setting: scene.setting || 'stage', start: 0, dur: scene.duration || 0 }],
      Characters: actors,
      Objects: objects,
      Backgrounds: [{ id: 'bg:' + sid, setting: scene.setting || 'stage', layers: ['static', 'dynamic'] }],
      Animations: animations,
      Camera: camera,
      Lighting: [{ id: 'light:' + sid, mood: scene.mood || 'calm', intensity: 1 }],
      VFX: vfx,
      Transitions: transitions,
      Text: text,
      Presentation: presentation
    }
  };
  for (const name of TRACK_NAMES) ensureUnique(graph.tracks[name].map((x) => x.id), errors);
  graph.errors = errors;
  return graph;
}

function recomputeTimes(graph) {
  const g = util.clone(graph);
  let maxEnd = 0;
  const consider = (v) => { if (typeof v === 'number' && v > maxEnd) maxEnd = v; };
  for (const t of g.tracks.Text || []) consider(t.end);
  for (const a of g.tracks.Animations || []) consider((a.at || 0) + (a.dur || 0));
  for (const p of g.tracks.Presentation || []) {
    const end = p.end !== undefined ? p.end : (p.dur !== undefined ? (p.at || 0) + p.dur : undefined);
    consider(end);
  }
  for (const c of g.tracks.Camera || []) consider(c.at || 0);
  for (const tr of g.tracks.Transitions || []) consider(tr.dur || 0);
  const scene = g.tracks.Scenes[0];
  if (scene && scene.dur !== undefined) maxEnd = Math.max(maxEnd, scene.dur);
  g.duration = Math.round(maxEnd * 1000) / 1000;
  if (scene) scene.dur = g.duration;
  return g;
}

function syncRegistries(graph, options) {
  const opts = options || {};
  const props = require('../registry/props');
  const themes = require('../theme');
  const missing = [];
  for (const tr of graph.tracks.Transitions || []) {
    if (!['cut', 'fade', 'wipe', 'pushMatch', 'carry'].includes(tr.type)) missing.push({ registry: 'transitions', id: tr.type, track: 'Transitions' });
  }
  for (const obj of graph.tracks.Objects || []) {
    if (obj.kind && props.resolveKind(obj.kind) === 'orb' && obj.kind !== 'orb' && !opts.allowGenericProps) {
      // generic orb fallback is allowed by design; record as noticed not missing
    }
  }
  if (opts.theme && !themes.has(opts.theme)) missing.push({ registry: 'themes', id: opts.theme });
  const synced = {
    registryVersion: 1,
    objectsResolved: (graph.tracks.Objects || []).map((o) => ({ id: o.id, kind: o.kind, resolved: props.resolveKind(o.kind) })),
    missing
  };
  graph.sync = synced;
  return synced;
}

function migrateGraph(graph) {
  const g = util.clone(graph);
  if (!g.schemaVersion || g.schemaVersion < 1) {
    g.schemaVersion = 1;
    if (!g.tracks) g.tracks = {};
    const legacy = g.tracks;
    if (legacy.Dialogue && !legacy.Text) legacy.Text = legacy.Dialogue;
    if (legacy.Narration && legacy.Text) legacy.Text = legacy.Text.concat(legacy.Narration);
    for (const old of ['Dialogue', 'Narration', 'Music', 'SFX']) delete legacy[old];
    if (!legacy.Presentation) legacy.Presentation = [];
  }
  return g;
}

function roundtrip(graph) {
  const json = JSON.stringify(graph);
  const copy = JSON.parse(json);
  copy.errors = graph.errors || [];
  copy.sync = graph.sync;
  return copy;
}

module.exports = { TRACK_NAMES, buildGraph, recomputeTimes, syncRegistries, migrateGraph, roundtrip };
