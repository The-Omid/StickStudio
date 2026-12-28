'use strict';

const util = require('./util');

// One-of-a-kind elements that must come from exactly one source per scene.
// The backdrop owns the sky (sun/moon/clouds/stars) so scenes never also spawn
// a second sky object; repeated environment elements (trees, clouds) are allowed.
const SINGLETON_KINDS = new Set(['sun', 'moon']);
const GROUNDED_KINDS = new Set([
  'tree', 'bench', 'lampPost', 'streetLamp', 'table', 'chair', 'sofa', 'bed', 'desk', 'car', 'house', 'door',
  'shoppingCart', 'cart', 'freezer', 'freezerDoor', 'checkoutCounter', 'shelf', 'tv', 'boxStack', 'boxes',
  'trafficLight', 'can', 'basket', 'calendar', 'slidingDoor', 'glassDoor', 'streetLamp', 'building',
  'shelf', 'checkoutCounter', 'tv', 'shoppingCart', 'freezerDoor'
]);
const OUTDOOR_DAY_SETTINGS = new Set(['park', 'beach', 'forest', 'mountain', 'street']);
const OUTDOOR_NIGHT_SETTINGS = new Set(['park', 'beach', 'forest', 'mountain', 'street', 'field', 'city']);
const SKY_SUN_SETTINGS = new Set(['park', 'beach', 'mountain', 'forest', 'street']);

function normalizeKind(kind) {
  const k = String(kind || '').toLowerCase();
  if (k === 'sun' || k === 'sunlight') return 'sun';
  if (k === 'moon' || k === 'moonlight' || k === 'crescent') return 'moon';
  return k;
}

function backdropSupplies(setting, timeOfDay) {
  const loc = String(setting || 'stage');
  const night = timeOfDay === 'night';
  const out = [];
  if (loc === 'space') { out.push('moon'); out.push('stars'); }
  else if (SKY_SUN_SETTINGS.has(loc)) {
    if (night) { out.push('moon'); out.push('stars'); }
    else out.push('sun');
  }
  return out;
}

function isPropVisibleAt(prop, t) {
  if (!prop) return false;
  if (prop.visible === false) return false;
  if (prop.at !== undefined && t < prop.at) return false;
  if (prop.end !== undefined && t > prop.end) return false;
  for (const a of prop.actions || []) {
    if (t < a.at) continue;
    const u = util.clamp01((t - a.at) / Math.max(0.001, a.dur || 1));
    if (a.action === 'hide' && u >= 1) return false;
    if (a.action === 'show') return true;
  }
  return true;
}

function resolveSceneElements(scene, options) {
  const opts = options || {};
  const s = util.clone(scene);
  const fixes = [];
  const supplied = new Set(backdropSupplies(s.setting, s.timeOfDay));
  const seen = new Set();
  const kept = [];
  for (const prop of s.props || []) {
    const kind = normalizeKind(prop.kind);
    const singleton = SINGLETON_KINDS.has(kind) || (prop.environment === true && kind === 'sun' || prop.environment === true && kind === 'moon');
    if (singleton) {
      const key = SINGLETON_KINDS.has(kind) ? kind : kind;
      if (supplied.has(key) || seen.has(key)) {
        fixes.push({ code: 'duplicate_element_removed', kind, propId: prop.id, reason: supplied.has(key) ? 'backdrop already supplies ' + key : 'one-of-a-kind element already present' });
        // Drop related beats targeting only this prop so timeline stays valid.
        s.beats = (s.beats || []).filter((b) => !((b.target === prop.id || (b.params && b.params.target === prop.id)) && (b.kind === 'prop' || b.kind === 'action')));
        continue;
      }
      seen.add(key);
    }
    kept.push(prop);
  }
  s.props = kept;
  if (fixes.length && opts.warnings) opts.warnings.push(...fixes);
  return { scene: s, fixes };
}

function propScreenRect(prop, state, cam, dims) {
  const propsReg = require('./registry/props');
  const def = propsReg.get(prop.kind);
  const scale = state.scale === undefined ? 1 : state.scale;
  const w = ((prop.w || def.w) * scale) * (cam.zoom || 1);
  const h = ((prop.h || def.h) * scale) * (cam.zoom || 1);
  const x = ((state.x - cam.x) * (cam.zoom || 1)) + dims.width / 2 - w / 2;
  const y = ((state.y - cam.y) * (cam.zoom || 1)) + dims.height / 2 - h / 2;
  return { x, y, w, h };
}

function boxOverlap(a, b, pad) {
  const p = pad || 0;
  return a.x < b.x + b.w + p && a.x + a.w + p > b.x && a.y < b.y + b.h + p && a.y + a.h + p > b.y;
}

function overlapRatio(a, b) {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const inter = x * y;
  return inter / Math.max(1, Math.min(a.w * a.h, b.w * b.h));
}

function sampleTimes(compiled) {
  const dur = compiled.duration || 1;
  const times = new Set([0, dur]);
  const step = Math.max(0.2, Math.min(1.0, dur / 24));
  for (let t = 0; t <= dur + 1e-6; t += step) times.add(Math.round(Math.min(dur, t) * 100) / 100);
  for (const p of compiled.props || []) {
    if (p.at !== undefined) times.add(util.clamp(p.at, 0, dur));
    for (const a of p.actions || []) {
      times.add(util.clamp(a.at, 0, dur));
      times.add(util.clamp(a.at + (a.dur || 1), 0, dur));
      times.add(util.clamp(a.at + (a.dur || 1) / 2, 0, dur));
    }
  }
  for (const item of compiled.presentation || []) {
    if (item.at !== undefined) times.add(util.clamp(item.at + 0.3, 0, dur));
    if (item.end !== undefined) times.add(util.clamp(item.end - 0.1, 0, dur));
  }
  return Array.from(times).sort((a, b) => a - b);
}

// Whole-timeline composition audit: duplicates, stacks, out-of-frame elements,
// elements hidden under platform UI controls and unexplained floating props.
function compositionIssues(compiled, options) {
  const opts = options || {};
  const themeLib = require('./theme');
  const format = require('./format');
  const camPlan = require('./camera-plan');
  const camLib = require('./draw/camera');
  const actorLib = require('./rig/actor');
  const frame = require('./render/frame');
  const layout = require('./layout');
  const propsReg = require('./registry/props');
  const dims = { width: compiled.width || 1920, height: compiled.height || 1080 };
  const theme = format.themeFor(themeLib.get(opts.theme || 'midnight-glass'), dims);
  const L = theme.layout || {};
  const portrait = dims.height > dims.width * 1.05;
  const issues = [];
  const seen = new Set();
  const add = (code, severity, detail) => {
    const key = code + '|' + (detail.kind || '') + '|' + (detail.a || '') + '|' + (detail.b || '');
    if (seen.has(key)) return;
    seen.add(key);
    issues.push(Object.assign({ code, severity: severity || 'error' }, detail));
  };
  const supplied = backdropSupplies(compiled.setting, compiled.timeOfDay);
  if (supplied.length) {
    for (const kind of supplied) {
      const matching = (compiled.props || []).filter((p) => normalizeKind(p.kind) === kind);
      if (matching.length) add('duplicate_element', 'error', { kind, a: kind, b: matching.map((p) => p.id).join(','), message: 'one-of-a-kind ' + kind + ' is supplied by both backdrop and props' });
    }
  }
  for (const kind of SINGLETON_KINDS) {
    const matching = (compiled.props || []).filter((p) => normalizeKind(p.kind) === kind);
    if (matching.length > 1) add('duplicate_element', 'error', { kind, a: kind, b: matching.map((p) => p.id).join(','), message: 'duplicate one-of-a-kind element: ' + kind });
  }
  // ground reference (world y of the stage floor)
  const groundY = (compiled.camera && compiled.camera.start && compiled.camera.start.groundY) || L.groundY || (portrait ? Math.round(dims.height * 0.65) : 760);
  const contactProps = new Set();
  for (const b of compiled.beats || []) {
    if (b.kind === 'prop' && (b.target || b.propId)) contactProps.add(b.target || b.propId);
    if (b.params && b.params.target) contactProps.add(b.params.target);
  }
  const propActions = (p) => p.actions || [];
  const hasHeldOrMoved = (p) => propActions(p).some((a) => ['moveTo', 'fall', 'drop', 'attachTo', 'show', 'hide'].includes(a.action)) || contactProps.has(p.id) || p.attachedTo;
  const times = sampleTimes(compiled);
  const camCache = new Map();
  const actorCache = new Map();
  for (const t of times) {
    const actorStates = (compiled.actors || []).map((a) => actorLib.evaluateActor(a, t));
    const key = Math.round(t * 1000);
    actorCache.set(key, actorStates);
    const actorsAt = (time) => {
      const k = Math.round(time * 1000);
      if (!actorCache.has(k)) actorCache.set(k, (compiled.actors || []).map((a) => actorLib.evaluateActor(a, time)));
      return actorCache.get(k);
    };
    const cam = camLib.evaluateCamera(compiled.camera, t, { width: dims.width, height: dims.height, duration: compiled.duration, actorStates, actorsAt });
    const identity = Math.abs(cam.zoom - 1) < 0.02;
    const live = [];
    const att = require('./attachments');
    for (const prop of compiled.props || []) {
      if (!isPropVisibleAt(prop, t)) continue;
      if (att.isHeldAt(prop, t)) continue;
      let st;
      try { st = frame.evaluateProp(prop, t); } catch (e) { continue; }
      if (!st.visible) continue;
      const rect = propScreenRect(prop, st, cam, dims);
      live.push({ prop, st, rect });
    }
    // Stacked / overlapping one-of-a-kind or identical grounded elements.
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const A = live[i], B = live[j];
        if (A.prop.environment && B.prop.environment) continue;
        const kindA = normalizeKind(A.prop.kind), kindB = normalizeKind(B.prop.kind);
        if (!boxOverlap(A.rect, B.rect, 4)) continue;
        const ratio = overlapRatio(A.rect, B.rect);
        if ((SINGLETON_KINDS.has(kindA) && kindA === kindB) || (kindA === kindB && ratio > 0.6 && !A.prop.allowOverlap && !B.prop.allowOverlap)) {
          add('element_overlap', 'error', { t, kind: kindA, a: A.prop.id, b: B.prop.id, ratio: Math.round(ratio * 100) / 100 });
        }
      }
    }
    // Props completely outside the frame at identity camera (excluding background cutouts / hidden items).
    if (identity) {
      for (const item of live) {
        const p = item.prop;
        if (p.environment || p.background || p.allowOverlap || ['particles', 'lightBeam', 'skyGlow'].includes(p.kind)) continue;
        const r = item.rect;
        const off = r.x + r.w < -6 || r.x > dims.width + 6 || r.y + r.h < -6 || r.y > dims.height + 6;
        if (off && p.at !== undefined) add('element_out_of_frame', 'error', { t, kind: p.kind, a: p.id });
      }
    }
    // Support check: every visible prop rests on the floor, a shelf, a wall, a
    // hand or another prop. Held props are attached to the hand, not floating.
    {
      const att = require('./attachments');
      const tol = Math.max(26, (dims.height > dims.width ? 70 : 36));
      for (const item of live) {
        const p = item.prop;
        if (att.isHeldAt(p, t)) continue;
        const def = propsReg.get(p.kind);
        const issue = att.supportIssue(p, def, groundY, tol);
        if (issue) add(issue.code, issue.severity || 'error', { t, kind: p.kind, a: p.id, bottom: issue.bottom, groundY: issue.groundY, message: issue.message });
      }
    }
  }
  // Text / pop-ups inside platform UI safe bands (portrait especially).
  if (portrait && L.safeTop) {
    for (const item of compiled.presentation || []) {
      const rect = require('./draw/presentation').resolveRect(item, theme, item.type || 'card', compiled.duration, dims);
      if (item.type === 'progress' || item.type === 'spotlight' || item.type === 'connector') continue;
      const top = rect.y, bottom = rect.y + rect.h;
      if (top < L.safeTop - 1 || bottom > dims.height - L.safeBottom + 1) {
        add('element_under_controls', 'warning', { kind: 'presentation', a: item.id, top: Math.round(top), bottom: Math.round(bottom) });
      }
    }
  }
  return issues;
}

module.exports = { SINGLETON_KINDS, GROUNDED_KINDS, backdropSupplies, resolveSceneElements, compositionIssues, normalizeKind };
