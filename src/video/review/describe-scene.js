'use strict';

// Text description of what a rendered moment shows, computed from the engine
// state (geometry, expressions, held props, text). Used by the LLM/agent and
// by automated review so a scene can be checked without viewing images.

const actorLib = require('../rig/actor');
const attachments = require('../attachments');
const format = require('../format');

function zoneOf(x, width) {
  const u = width ? x / width : 0.5;
  if (u < 0.34) return 'left';
  if (u > 0.66) return 'right';
  return 'center';
}

function activeTextAt(compiled, t, locale) {
  const out = [];
  for (const cue of compiled.text || []) {
    if (cue.lang && cue.lang !== 'both' && cue.lang !== locale) continue;
    if (t < cue.start || t > cue.end) continue;
    if (Array.isArray(cue.wordTimings) && cue.wordTimings.length) {
      const upTo = cue.wordTimings.filter((w) => w.start <= t + 1e-6).length;
      const words = String(cue.text || '').split(/\s+/);
      const shown = (cue.wordReveal || cue.reveal === 'word') ? words.slice(0, Math.max(1, upTo)).join(' ') : cue.text;
      out.push({ kind: 'caption', role: cue.role || 'caption', text: shown, full: cue.text, wordReveal: Boolean(cue.wordReveal || cue.reveal === 'word'), revealedWords: upTo, totalWords: words.length });
    } else {
      out.push({ kind: 'caption', role: cue.role || 'caption', text: cue.text });
    }
  }
  for (const item of compiled.presentation || []) {
    const at = item.at || 0;
    const end = item.end !== undefined ? item.end : (item.dur !== undefined ? at + item.dur : compiled.duration);
    if (t < at || t > end) continue;
    const label = item.title || item.text || item.label || item.caption || item.body || null;
    if (label) out.push({ kind: 'presentation', type: item.type || 'card', text: String(label) });
  }
  for (const d of compiled.dialogue || []) {
    if (d.lang && d.lang !== 'both' && d.lang !== locale) continue;
    const start = d.at === undefined ? 0 : d.at;
    const end = d.end === undefined ? start + (d.dur || 3) : d.end;
    if (t >= start && t <= end) out.push({ kind: 'dialogue', actor: d.actor, text: d.text });
  }
  return out;
}

function describeMoment(compiled, t, locale) {
  const width = compiled.width || 1920;
  const states = (compiled.actors || []).map((a) => actorLib.evaluateActor(a, t));
  const visible = states.filter((s) => s.visible !== false);
  const actors = visible.map((st) => {
    const propHeld = (compiled.props || []).filter((p) => p.heldBy === st.id && attachments.isHeldAt(p, t)).map((p) => p.kind);
    const active = st.activeAction;
    const touchedProp = active && active.params && active.params.target && (compiled.props || []).some((p) => p.id === active.params.target) ? active.params.target : null;
    const cast = st.cast || {};
    return {
      id: st.id, castId: st.castId || st.id, name: st.name || cast.name || st.id,
      x: Math.round(st.x), y: Math.round(st.y), zone: zoneOf(st.x, width),
      facing: st.facing === -1 ? 'left' : 'right', height: Math.round(st.height),
      expression: st.expression, pose: st.poseName || 'stand',
      action: active ? active.action : null, hands: { front: st.handFShape, back: st.handBShape },
      holding: propHeld, touchingProp: touchedProp,
      gaze: { x: Math.round((st.gazeX || 0) * 100) / 100, y: Math.round((st.gazeY || 0) * 100) / 100 }
    };
  });
  const visibleProps = (compiled.props || []).filter((p) => {
    if (p.environment || p.background) return false;
    if (attachments.isHeldAt(p, t)) return true;
    if (p.at !== undefined && t < p.at) return false;
    return true;
  }).map((p) => ({ id: p.id, kind: p.kind, x: Math.round(p.x), y: Math.round(p.y), heldBy: p.heldBy || null }));
  return {
    t: Math.round(t * 100) / 100,
    setting: compiled.setting || 'stage',
    mood: compiled.mood || null,
    timeOfDay: compiled.timeOfDay || null,
    storyShape: compiled.storyShape || null,
    symbol: compiled.symbol || null,
    actors, props: visibleProps,
    text: activeTextAt(compiled, t, locale || 'en')
  };
}

function keyTimesFor(compiled) {
  const duration = compiled.duration || 1;
  const times = new Set([0.5, Math.round(duration * 0.25 * 100) / 100, Math.round(duration * 0.5 * 100) / 100, Math.round(duration * 0.75 * 100) / 100, Math.max(0.3, duration - 0.5)]);
  for (const b of compiled.beats || []) {
    if (b.kind === 'camera') continue;
    const t = Math.min(duration - 0.1, (b.at || 0) + Math.min(0.6, (b.dur || 0.8) * 0.5));
    if (t > 0.15 && t < duration - 0.1) times.add(Math.round(t * 100) / 100);
  }
  for (const d of compiled.dialogue || []) {
    const t = Math.min(duration - 0.1, (d.at || 0) + Math.min(1, (d.dur || 2) * 0.5));
    if (t > 0.15) times.add(Math.round(t * 100) / 100);
  }
  return Array.from(times).sort((a, b) => a - b).slice(0, 12);
}

function describeCompiledScene(compiled, options) {
  const opts = options || {};
  const locale = opts.locale || 'en';
  const times = Array.isArray(opts.times) ? opts.times : keyTimesFor(compiled);
  const moments = times.map((t) => describeMoment(compiled, t, locale));
  return { sceneId: compiled.sceneId || compiled.id, title: compiled.title || null, duration: compiled.duration, locale, moments };
}

function describeMomentText(moment) {
  const actorBits = moment.actors.map((a) => {
    const where = a.zone + ' (' + a.x + ')';
    const doing = a.action ? a.action : a.pose;
    const touch = a.touchingProp ? ', touching ' + a.touchingProp : '';
    const hold = a.holding && a.holding.length ? ', holding ' + a.holding.join('+') : '';
    return a.id + ' [' + a.castId + '] ' + where + ' facing ' + a.facing + ', ' + a.expression + ', ' + doing + touch + hold;
  });
  const textBits = moment.text.map((x) => x.kind + (x.type ? ':' + x.type : '') + ' "' + x.text + '"');
  return 't=' + moment.t.toFixed(2) + 's · ' + moment.setting + (moment.mood ? ' · mood ' + moment.mood : '') +
    ' · actors: ' + (actorBits.length ? actorBits.join('; ') : 'none') +
    ' · props: ' + (moment.props.length ? moment.props.map((p) => p.kind + (p.heldBy ? '@' + p.heldBy : '')).join(', ') : 'none') +
    ' · text: ' + (textBits.length ? textBits.join('; ') : 'none');
}

function describeCompiledSceneText(compiled, options) {
  const d = describeCompiledScene(compiled, options);
  return ['Scene ' + d.sceneId + ' "' + (d.title || '') + '" (' + d.duration + 's, ' + d.locale + ')'].concat(d.moments.map(describeMomentText)).join('\n');
}

function describeProject(compiledScenes, options) {
  const opts = options || {};
  const locale = opts.locale || 'en';
  return compiledScenes.map((c) => describeCompiledScene(c, { locale }));
}

module.exports = { describeMoment, describeCompiledScene, describeCompiledSceneText, describeProject, describeMomentText, keyTimesFor };
