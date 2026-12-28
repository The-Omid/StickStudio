'use strict';

const registry = require('./registry');
const locations = require('../locations');

const AMBIENCE_BY_SETTING = {
  park: 'wind', beach: 'waves', forest: 'wind', mountain: 'wind', street: 'city', city: 'city',
  office: 'room', cafe: 'room', home: 'room', bedroom: 'room', classroom: 'room', library: 'room',
  kitchen: 'room', hospital: 'room', transit: 'city', gym: 'room', studio: 'room', room: 'room',
  supermarket: 'supermarket', freezer: 'freezer', space: 'horrorDrone', stage: 'room', void: 'room'
};

function moodMusic(mood, setting, theme) {
  const m = String(mood || '').toLowerCase();
  if (/horror|dread|terrifying/.test(m)) return 'horror';
  if (/tense|tension|scared|fear|anxious|suspense|thriller|panic/.test(m)) return 'tension';
  if (/mystery|mysterious|suspicious|curious|puzzle/.test(m)) return 'mystery';
  if (/eerie|uncanny|strange/.test(m)) return 'eerie';
  if (/funny|comic|playful|silly/.test(m)) return 'funny';
  if (/happy|hopeful|joy|upbeat|relieved|proud|celebrat|excited/.test(m)) return 'upbeat';
  if (/sad|grief|melancholy|lonely|tragic/.test(m)) return 'sad';
  if (/chase|action|urgent|fast/.test(m)) return 'chase';
  if (/epic|heroic|dramatic/.test(m)) return 'epic';
  if (/triumph|resolution|victory/.test(m)) return 'triumph';
  if (String(setting) === 'space') return 'eerie';
  void theme;
  return 'calm';
}

function stepCuesForAction(action, params, at, dur) {
  const out = [];
  const p = params || {};
  const push = (name, t, gain, extra) => out.push(Object.assign({ name, at: Math.round(t * 1000) / 1000, dur: undefined, gain: gain === undefined ? 0.55 : gain }, extra || {}));
  if (action === 'enter' || action === 'walkTo' || action === 'sneakTo' || action === 'exit' || action === 'stepBack') {
    const count = Math.max(1, Math.min(5, Math.round(dur / 0.38)));
    const gain = action === 'sneakTo' ? 0.22 : 0.42;
    for (let i = 0; i < count; i++) push('footstep', at + (i / count) * dur + 0.05, gain, { variation: i + 1 });
  } else if (action === 'runTo') {
    const count = Math.max(2, Math.min(7, Math.round(dur / 0.24)));
    for (let i = 0; i < count; i++) push('footstep', at + (i / count) * dur + 0.04, 0.5, { variation: i + 3, pitch: 1.12 });
  } else if (action === 'jump') push('whoosh', at, 0.45, { params: { dur: 0.35 } });
  else if (action === 'land' || action === 'fall') push('thud', at + Math.max(0, dur - 0.12), 0.5);
  else if (action === 'open') push('doorOpen', at, 0.5, { params: { dur: Math.min(0.7, dur + 0.2) } });
  else if (action === 'close') push('doorClose', at, 0.55);
  else if (action === 'press') push('click', at + dur * 0.35, 0.6);
  else if (action === 'grab' || action === 'place') push('thud', at + dur * 0.5, 0.32);
  else if (action === 'pull' || action === 'push') push('whoosh', at, 0.25, { params: { dur: 0.35 } });
  return out;
}

function autoSceneAudio(compiled, scene) {
  const duration = compiled.duration || scene.duration || 8;
  const setting = locations.normalizeLocation(compiled.setting || scene.setting || 'stage');
  const amb = [];
  const night = compiled.timeOfDay === 'night';
  if (compiled.weather === 'rain') amb.push({ name: 'rain', at: 0, dur: duration, gain: 0.75, fadeIn: 0.4, fadeOut: 0.5 });
  const ambType = AMBIENCE_BY_SETTING[setting] || 'room';
  if (ambType && ambType !== 'silence') {
    const nType = night && (ambType === 'wind' || ambType === 'city') ? 'night' : ambType;
    amb.push({ name: nType, at: 0, dur: duration, gain: 0.62, fadeIn: 0.45, fadeOut: 0.55 });
  }
  const mood = scene.mood || compiled.mood || 'calm';
  const musicName = moodMusic(mood, setting, null);
  const music = musicName === 'silence' ? [] : [{ name: musicName, at: 0, dur: duration, gain: 0.55, fadeIn: 0.35, fadeOut: 0.5, params: { intensity: /tense|horror|chase|epic/.test(String(mood)) ? 1.12 : 0.95 } }];
  const sfx = [];
  const seenActions = new Set();
  for (const actor of compiled.actors || []) {
    for (const a of actor.actions || []) {
      const key = a.at + '|' + a.action + '|' + Math.round((a.params && a.params.x) || 0);
      if (seenActions.has(key)) continue;
      seenActions.add(key);
      sfx.push(...stepCuesForAction(a.action, a.params, a.at, a.dur || 0.8));
    }
  }
  for (const prop of compiled.props || []) {
    const kind = String(prop.kind || '');
    for (const a of prop.actions || []) {
      if (kind === 'phone' && (a.action === 'pulse' || a.action === 'highlight' || a.action === 'show')) sfx.push({ name: 'phoneBuzz', at: a.at, gain: 0.45 });
      else if (a.action === 'pulse' && /door|freezer|glass|knock/i.test(kind)) sfx.push({ name: 'glassKnock', at: a.at, gain: 0.45 });
      else if (a.action === 'open' && /door|freezer/i.test(kind)) sfx.push({ name: 'doorOpen', at: a.at, gain: 0.45 });
      else if (a.action === 'close' && /door|freezer/i.test(kind)) sfx.push({ name: 'doorClose', at: a.at, gain: 0.5 });
    }
  }
  return { enabled: true, music, ambience: amb, sfx };
}

function cueKey(c) { return [c.layer, c.name, c.sceneIndex, c.at, c.dur, c.gain, JSON.stringify(c.params || {})].join('|'); }

function buildAudioPlan(compiledScenes, options) {
  const opts = options || {};
  const sound = Object.assign({ enabled: true, music: true, sfx: true, ambience: true, musicVolume: 0.8, sfxVolume: 0.9, ambienceVolume: 0.75 }, opts.sound || {});
  const enabled = opts.enabled !== false && sound.enabled !== false && sound.music !== false || (opts.enabled !== false && sound.enabled !== false && (sound.sfx || sound.ambience));
  const totalFull = (compiledScenes || []).reduce((n, c) => n + (c.duration || 0), 0);
  const previewSeconds = opts.previewSeconds ? Math.max(0.2, Number(opts.previewSeconds)) : null;
  const total = previewSeconds ? Math.min(previewSeconds, totalFull) : totalFull;
  const plan = { enabled: enabled !== false && total > 0, durationSec: total, cues: [], layers: sound, fullDurationSec: totalFull };
  if (!plan.enabled) return plan;
  let offset = 0;
  const autoMusicMerge = [];
  let globalIndex = 0;
  for (let si = 0; si < (compiledScenes || []).length; si++) {
    const compiled = compiledScenes[si];
    const dur = compiled.duration || 0;
    if (offset >= total - 0.001 && !previewSeconds) { offset += dur; continue; }
    let spec = compiled.audio;
    let auto = false;
    if (spec === undefined || spec === null) { auto = true; spec = autoSceneAudio(compiled, compiled); }
    else if (spec.auto === true) {
      const generated = autoSceneAudio(compiled, compiled);
      spec = { enabled: spec.enabled !== false, music: spec.music || generated.music, ambience: spec.ambience || generated.ambience, sfx: spec.sfx || generated.sfx };
    }
    const check = registry.normalizeAudioSpec(spec, dur);
    if (!check.ok) {
      // Invalid audio should be caught by validation; fall back to auto so renders stay safe.
      auto = true;
      spec = autoSceneAudio(compiled, compiled);
    }
    const normalized = registry.normalizeAudioSpec(spec, dur).audio;
    if (!normalized || normalized.enabled === false) { offset += dur; continue; }
    for (const layer of ['music', 'ambience', 'sfx']) {
      if (sound[layer] === false) continue;
      const layerVol = layer === 'music' ? sound.musicVolume : layer === 'sfx' ? sound.sfxVolume : sound.ambienceVolume;
      const volume = layerVol === undefined ? 1 : Number(layerVol);
      const cues = normalized[layer] || [];
      for (let ci = 0; ci < cues.length; ci++) {
        const cue = cues[ci];
        const absAt = offset + cue.at;
        if (absAt >= total - 0.001) continue;
        let useDur = cue.dur;
        if (layer !== 'sfx') useDur = Math.min(useDur, Math.max(0.05, dur - cue.at));
        useDur = Math.min(useDur, Math.max(0.05, total - absAt));
        const item = {
          layer, name: cue.name, at: Math.round(absAt * 1000) / 1000, dur: Math.round(useDur * 1000) / 1000,
          gain: Math.round(((cue.gain === undefined ? 1 : cue.gain) * (cue.volume === undefined ? 1 : cue.volume) * volume) * 1000) / 1000,
          fadeIn: cue.fadeIn === undefined ? (layer === 'sfx' ? 0 : 0.35) : cue.fadeIn,
          fadeOut: cue.fadeOut === undefined ? (layer === 'sfx' ? 0 : 0.5) : cue.fadeOut,
          params: cue.params || {}, sceneIndex: si, index: ci
        };
        if (cue.pan !== undefined) item.pan = cue.pan;
        if (cue.pitch !== undefined) item.pitch = cue.pitch;
        if (cue.intensity !== undefined) item.intensity = cue.intensity;
        if (cue.variation !== undefined) item.pan = Math.sin((si * 7 + ci * 3 + cue.variation) * 1.7) * 0.25;
        if (auto && layer === 'music') {
          const prev = autoMusicMerge[autoMusicMerge.length - 1];
          if (prev && prev.name === item.name && Math.abs((prev.at + prev.dur) - item.at) < 0.06 && prev.sceneIndex === si - 1 && !previewSeconds) {
            prev.dur = Math.round((item.at + item.dur - prev.at) * 1000) / 1000;
            prev.sceneIndex = si;
            prev.fadeOut = item.fadeOut;
            continue;
          }
        }
        plan.cues.push(item);
        if (auto && layer === 'music') autoMusicMerge.push(item);
        globalIndex++;
      }
    }
    offset += dur;
  }
  // Optional explicit global cues (absolute time), e.g. script.audio.
  const globals = opts.globalAudio;
  if (globals && typeof globals === 'object' && globals.enabled !== false) {
    for (const layer of ['music', 'ambience', 'sfx']) {
      if (sound[layer] === false) continue;
      let list = globals[layer];
      if (!list) continue;
      if (!Array.isArray(list)) list = [list];
      for (const entry of list) {
        const cue = typeof entry === 'string' ? { name: entry } : Object.assign({}, entry || {});
        const check = registry.validateCueName(layer, cue.name || cue.type);
        if (!check.ok) continue;
        const at = Number(cue.at) || 0;
        if (at >= total - 0.001) continue;
        const durRaw = cue.dur === undefined ? (layer === 'sfx' ? (registry.SFX[check.name].dur || 0.6) : total - at) : Number(cue.dur);
        const dur2 = Math.min(durRaw, Math.max(0.05, total - at));
        const layerVol = layer === 'music' ? sound.musicVolume : layer === 'sfx' ? sound.sfxVolume : sound.ambienceVolume;
        plan.cues.push({
          layer, name: check.name, at, dur: Math.round(dur2 * 1000) / 1000,
          gain: Math.round((cue.gain === undefined ? 1 : Number(cue.gain)) * (layerVol === undefined ? 1 : Number(layerVol)) * 1000) / 1000,
          fadeIn: cue.fadeIn === undefined ? (layer === 'sfx' ? 0 : 0.35) : Number(cue.fadeIn),
          fadeOut: cue.fadeOut === undefined ? (layer === 'sfx' ? 0 : 0.5) : Number(cue.fadeOut),
          params: cue.params || {}, sceneIndex: -1, index: globalIndex++, global: true
        });
      }
    }
  }
  plan.cues.sort((a, b) => a.at - b.at);
  plan.summary = {
    total: plan.cues.length,
    music: plan.cues.filter((c) => c.layer === 'music').length,
    sfx: plan.cues.filter((c) => c.layer === 'sfx').length,
    ambience: plan.cues.filter((c) => c.layer === 'ambience').length
  };
  return plan;
}

module.exports = { buildAudioPlan, autoSceneAudio, moodMusic, AMBIENCE_BY_SETTING, stepCuesForAction };
