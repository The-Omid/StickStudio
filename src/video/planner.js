'use strict';

const util = require('./util');
const i18n = require('./i18n');
const timing = require('./timing');
const storyLib = require('./story');
const templates = require('./registry/templates');
const propsReg = require('./registry/props');
const coverage = require('./context/coverage');
const normalize = require('./context/normalize');
const compile = require('./scene/compile');
const validate = require('./validate');
const direction = require('./review/direction');
const sanitize = require('./review/sanitize-text');
const modes = require('./modes');
const composer = require('./composer');
const narration = require('./narration');
const locations = require('./locations');
const storyShapes = require('./story-shapes');
const castLib = require('./rig/cast');
const moodsLib = require('./moods');

const W = 1920;
const H = 1080;
const GROUND = 760;

function L(locale, en, fa) {
  return i18n.normalizeLocale(locale) === 'fa' ? fa : en;
}

function shortTopic(topic) {
  const words = String(topic || '').replace(/[.?!:؛،]/g, ' ').split(/\s+/).filter(Boolean);
  const out = words.slice(0, 7).join(' ');
  return out || (words[0] || 'the idea');
}

function shortExcerpt(text, max) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const limit = max || 48;
  if (clean.length <= limit) return clean;
  return clean.slice(0, limit - 1).replace(/\s+\S*$/, '') + '…';
}

function cleanLabel(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function mirrorRect(locale, rect) {
  if (i18n.normalizeLocale(locale) !== 'fa') return Object.assign({}, rect);
  return Object.assign({}, rect, { x: W - rect.x - rect.w });
}

function cleanLabel(text) {
  return String(text || '').replace(/\*\*/g, '').replace(/[—–]/g, '-').replace(/\s+/g, ' ').trim();
}

function pickSub(text, locale) {
  const raw = cleanLabel(text);
  if (i18n.normalizeLocale(locale) === 'fa') {
    const parts = String(text || '').split(/\s+[—–-]\s+|\s*:\s*/);
    const faPart = parts.find((part) => /[\u0600-\u06FF]/.test(part));
    if (faPart) return cleanLabel(faPart);
  }
  return splitSubLabel(raw).title || raw;
}

function splitSubLabel(text) {
  const raw = cleanLabel(text);
  const parts = raw.split(/\s+[-–—]\s+|\s*:\s*/);
  if (parts.length >= 2) return { title: parts[0].trim(), body: parts.slice(1).join(' - ').trim() };
  return { title: raw, body: '' };
}

function createScheduler() {
  const intervals = {};
  return {
    tryAdd(beat, margin) {
      const aid = beat.actor || beat.actorId;
      if (!aid) return beat;
      const m = margin === undefined ? 0.12 : margin;
      const arr = intervals[aid] || [];
      const start = beat.at;
      const end = beat.at + (beat.dur || 1);
      if (arr.some((i) => start < i.end + m && end > i.start - m)) return null;
      arr.push({ start, end });
      intervals[aid] = arr;
      return beat;
    },
    busy(aid, at, dur) {
      const arr = intervals[aid] || [];
      return arr.some((i) => at < i.end + 0.1 && at + (dur || 1) > i.start - 0.1);
    }
  };
}

function collectIslands(scene) {
  const intervals = [];
  const dur = scene.duration;
  for (const b of scene.beats || []) {
    if (b.kind === 'camera' || b.kind === 'pause' || b.action === 'pause') continue;
    if (b.kind === 'effect') intervals.push({ start: b.at, end: Math.min(dur, b.at + (b.dur || 1)) });
    else if (b.kind === 'text') intervals.push({ start: b.at, end: Math.min(dur, b.at + 0.7) });
    else intervals.push({ start: b.at, end: Math.min(dur, b.at + Math.max(0.4, b.dur || 0.8)) });
  }
  for (const item of scene.presentation || []) {
    const rev = Math.min(0.7, item.revealDur || 0.65);
    intervals.push({ start: item.at, end: Math.min(dur, item.at + rev + 0.05) });
    for (const sub of item.items || []) {
      if (sub && sub.at !== undefined) intervals.push({ start: item.at + sub.at, end: Math.min(dur, item.at + sub.at + 0.55) });
    }
  }
  return intervals.sort((a, b) => a.start - b.start);
}

function findGaps(scene, maxGap) {
  const gaps = [];
  let cursor = 0;
  for (const iv of collectIslands(scene)) {
    const start = Math.max(0, iv.start);
    const end = Math.min(scene.duration, iv.end);
    if (start - cursor > maxGap) gaps.push({ from: cursor, to: start, length: start - cursor });
    cursor = Math.max(cursor, end);
  }
  if (scene.duration - cursor > maxGap) gaps.push({ from: cursor, to: scene.duration, length: scene.duration - cursor });
  return gaps;
}

function addMotionFillers(scene, options) {
  const opts = options || {};
  const maxGap = 2.15;
  const locale = opts.locale || 'en';
  const fxTypes = ['particles', 'glow', 'impact', 'speedLines'];
  let count = 0;
  for (let iter = 0; iter < 6; iter++) {
    const gaps = findGaps(scene, maxGap);
    if (!gaps.length) break;
    for (let g = 0; g < gaps.length; g++) {
      const gap = gaps[g];
      const at = util.clamp((gap.from + gap.to) / 2, 0.25, scene.duration - 1.2);
      const dur = Math.min(1.0, Math.max(0.4, scene.duration - at - 0.05));
      const type = fxTypes[count % fxTypes.length];
      const x = i18n.isRtl(locale) ? 1400 : 520;
      const params = type === 'speedLines' ? { amount: 0.6, x: x, y: 450 } : (type === 'impact' ? { x: x + 60, y: 430 } : (type === 'glow' ? { x: x + 60, y: 420 } : { x: x + 60, y: 420, count: 14 }));
      scene.beats.push({
        id: scene.id + '-fx-' + (++count),
        at: Math.round(at * 1000) / 1000,
        dur: Math.round(dur * 1000) / 1000,
        kind: 'effect',
        action: type,
        params,
        description: 'Sustaining visual accent keeps the picture in motion.'
      });
    }
  }
  return scene;
}

function addTextBeats(scene, cues, prefix) {
  let n = 0;
  for (const cue of cues) {
    const at = Math.round(Math.max(0.15, Math.min(cue.start, scene.duration - 0.85)) * 1000) / 1000;
    scene.beats.push({
      id: prefix + '-txt-' + (++n),
      at,
      dur: 0.6,
      kind: 'text',
      action: 'showText',
      params: { text: cue.text.slice(0, 120) },
      description: 'Caption reveal: ' + shortExcerpt(cue.text, 36)
    });
  }
}

function fitChunks(joined, locale, duration) {
  const loc = i18n.getLocale(locale);
  const rate = loc.wordsPerMinute / 60;
  const maxWords = loc.code === 'fa' ? 7 : 8;
  let chunks = timing.splitChunks(joined, locale, { maxWords });
  const wordLimit = Math.max(18, Math.round(duration * rate * 1.12));
  const totalWords = () => chunks.reduce((n, c) => n + i18n.wordCount(c), 0);
  while (chunks.length > 4 && (totalWords() > wordLimit || chunks.length > 12)) chunks.pop();
  while (chunks.length > 3 && timing.holdForText(chunks[chunks.length - 1], locale) > 3.2) chunks.pop();
  return chunks;
}

function scheduleCuesLocalized(text, locale, duration, prefix, lines) {
  let chunks;
  if (lines && lines.length) {
    chunks = [];
    for (const line of lines) {
      const clean = sanitize.sanitizeText(String(line || '').replace(/\s+/g, ' ').trim()).text;
      if (!clean) continue;
      if (i18n.wordCount(clean) <= 16) chunks.push(clean);
      else chunks.push(...timing.splitChunks(clean, locale, { maxWords: 11 }));
    }
    if (!chunks.length) chunks = fitChunks(text, locale, duration);
  } else {
    chunks = fitChunks(text, locale, duration);
  }
  const scheduled = timing.scheduleCues(chunks, { locale, start: 0.55, end: Math.max(2.2, duration - 0.45), gap: 0.22 });
  return scheduled.map((cue, i) => ({
    id: prefix + (i + 1),
    lang: locale,
    text: sanitize.sanitizeText(cue.text).text || cue.text,
    role: 'explanation',
    start: Math.round(cue.start * 1000) / 1000,
    end: Math.round(cue.end * 1000) / 1000,
    emphasis: locale === 'fa' ? ['حلقه', 'نشانه', 'رفتار', 'پاداش', 'سیستم', 'انتخاب'] : ['loop', 'cue', 'routine', 'reward', 'system', 'choice', 'design', 'rule'],
    layout: 'auto'
  }));
}

const BP_PROPS = {
  'habit-loop': ['clock', 'plant', 'target'],
  'diagnostic-ladder': ['target', 'lightbulb', 'chart'],
  'system-autopsy': ['box', 'chart', 'key'],
  'parable-reset': ['book', 'heart', 'lightbulb'],
  'scale-ladder': ['brain', 'target', 'chart'],
  'business-machine': ['chart', 'box', 'target']
};

const PHASE_NAMES = {
  en: ['Notice the Pattern', 'How It Works', 'The Turn', 'What Stays With You'],
  fa: ['دیدن الگو', 'چگونه کار می‌کند', 'نقطه چرخش', 'آنچه می‌ماند']
};

function atTime(value, duration) {
  return Math.round(util.clamp(value, 0.25, Math.max(0.4, duration - 1.1)) * 1000) / 1000;
}

function buildPromptScene(cfg) {
  const locale = i18n.normalizeLocale(cfg.locale);
  const fa = locale === 'fa';
  const mirror = fa;
  const facing = mirror ? -1 : 1;
  const duration = cfg.duration;
  const topic = cfg.topic;
  const content = cfg.content;
  const phase = cfg.phase;
  const chapterLabel = cfg.chapterTitle;
  const actorX = mirror ? 1380 : 520;
  const partnerX = mirror ? 1000 : 920;
  const propX = mirror ? 1130 : 790;
  const HGT = 360;
  const id = cfg.id;
  const providerKind = cfg.propKind || (BP_PROPS[cfg.bpId] || ['lightbulb'])[(cfg.chapterIndex + cfg.sceneIndex + phase) % 3];
  const scheduler = createScheduler();
  const beats = [];
  let beatSeq = 0;

  const lines = cfg.lines && cfg.lines.length ? cfg.lines : storyLib.generateSceneLines(content, phase, chapterLabel, topic, locale);
  const joined = lines.join(' ');
  const cues = scheduleCuesLocalized(joined, locale, duration, 't', lines);

  const actor = {
    id: 'alex', castId: 'alex', role: 'lead',
    start: { x: actorX, y: GROUND, facing, pose: 'stand', expression: 'calm', height: HGT, scale: 1, z: 5, visible: false },
    accessories: { scarf: false, hair: true, bag: false }
  };
  const actors = [actor];
  const withPartner = phase === 2 && !cfg.noPartner;
  if (withPartner) {
    actors.push({
      id: 'sam', castId: 'sam', role: 'support',
      start: { x: partnerX, y: GROUND, facing: -facing, pose: 'stand', expression: 'calm', height: 350, scale: 1, z: 4, visible: false },
      accessories: { scarf: false, hair: true, bag: false }
    });
  }

  const props = [{ id: 'prop1', kind: providerKind, x: propX, y: 650, scale: 0.9, z: 4, at: 1.2 }];

  const addBeat = (beat) => { beat.id = beat.id || (id + '-b' + (++beatSeq)); beats.push(beat); return beat; };
  const addActor = (actorId, at, dur, action, params, description) => {
    const beat = { at: atTime(at, duration), dur, kind: 'action', actor: actorId, action, params: params || {}, description: description || (actorId + ' ' + action) };
    return scheduler.tryAdd(beat) ? addBeat(beat) : null;
  };

  addActor('alex', 0.1, 1.4, 'enter', { from: mirror ? 'right' : 'left', x: actorX, y: GROUND }, 'Alex enters the stage and arrives at the mark.');
  if (withPartner) addActor('sam', 0.45, 1.3, 'enter', { from: mirror ? 'left' : 'right', x: partnerX, y: GROUND }, 'A second character enters to share the moment.');

  const propId = props[0].id;
  const early = Math.min(duration * 0.18 + 0.8, duration - 2.2);
  if (phase === 0) {
    addActor('alex', early, 1.4, 'lookAt', { target: propId }, 'Alex looks at the object that anchors the idea.');
    addActor('alex', early + 3.0, 1.6, 'gesture', { style: 'open' }, 'Alex opens the idea with an open gesture.');
  } else if (phase === 1) {
    addActor('alex', early, 1.6, 'point', { target: propId }, 'Alex points at the first part of the mechanism.');
    addActor('alex', early + 3.2, 1.6, 'gesture', { style: 'explain' }, 'Alex explains how the parts connect.');
    addActor('alex', early + 6.4, 1.4, 'think', {}, 'Alex pauses to consider the consequence.');
  } else if (phase === 2) {
    addActor('alex', early, 1.4, 'react', { expression: 'curious' }, 'Alex reacts to the hidden cost.');
    if (withPartner) addActor('sam', early + 0.8, 1.4, 'react', { expression: 'surprised' }, 'The second character reacts to the turn.');
    addActor('alex', early + 3.4, 1.6, 'gesture', { style: 'offer' }, 'Alex offers the alternative.');
    if (withPartner) addActor('sam', early + 5.0, 1.0, 'nod', { times: 1 }, 'The second character agrees.');
    addActor('alex', early + 6.4, 1.4, 'react', { expression: 'focused' }, 'Alex settles into the design choice.');
  } else {
    addActor('alex', early, 1.6, 'reflect', {}, 'Alex reflects on the takeaway.');
    addActor('alex', early + 3.0, 1.6, 'gesture', { style: 'explain' }, 'Alex restates the useful rule.');
    addActor('alex', Math.max(early + 5.6, duration - 5.4), 1.4, 'nod', { times: 1 }, 'Alex confirms the final point.');
  }

  // prop beat
  addBeat({
    id: id + '-bprop', at: atTime(duration * 0.55, duration), dur: 0.8, kind: 'prop', target: propId,
    action: 'pulse', params: { amount: 0.12 }, description: 'The anchoring prop pulses as the idea lands.'
  });

  // Motion grid
  const cycle = ['gesture', 'point', 'lookAt', 'nod', 'react', 'think', 'shrug', 'wave', 'reflect', 'celebrate'];
  const styles = ['explain', 'consider', 'offer', 'open'];
  const exprs = ['curious', 'focused', 'happy', 'surprised', 'calm'];
  let lastAction = 'enter';
  let last2 = 'enter';
  let k = 0;
  for (let t = 2.7; t <= duration - 2.0; t += 2.45) {
    let action = cycle[k % cycle.length];
    let guard = 0;
    while ((action === lastAction || action === last2) && guard < cycle.length) { k++; action = cycle[k % cycle.length]; guard++; }
    k++;
    const params = {};
    if (action === 'gesture') params.style = styles[k % styles.length];
    else if (action === 'point') params.target = propId;
    else if (action === 'lookAt') params.target = propId;
    else if (action === 'react') params.expression = exprs[k % exprs.length];
    const added = addActor('alex', t, 1.4, action, params, 'Alex ' + action + 's while the idea develops.');
    if (added) { last2 = lastAction; lastAction = action; }
  }
  if (withPartner) {
    addActor('sam', Math.min(duration * 0.45, duration - 3), 1.2, 'gesture', { style: 'consider' }, 'The second character considers the idea.');
    addActor('sam', Math.min(duration * 0.72, duration - 2.4), 1.2, 'lookAt', { target: 'alex' }, 'The second character looks to Alex.');
  }

  addTextBeats({ id, duration, beats }, cues, id);

  const pres = [];
  const right = (base) => mirrorRect(locale, base);
  if (cfg.isFirstSceneOfChapter) {
    pres.push({
      id: id + '-p-chapter', type: 'chapterCard', at: 0.12, dur: Math.min(2.6, duration * 0.2),
      x: 200, y: 86, w: 1520, h: 300,
      number: cfg.chapterNumber, title: chapterLabel,
      subtitle: L(locale, 'Chapter ' + cfg.chapterNumber, 'فصل ' + i18n.toLocaleDigits(cfg.chapterNumber, 'fa'))
    });
  }
  if (phase === 0) {
    const r = right({ x: 1050, y: 140, w: 740, h: 340 });
    pres.push({
      id: id + '-p-card', type: 'card', at: atTime(cfg.isFirstSceneOfChapter ? 2.75 : 0.8, duration),
      x: r.x, y: r.y, w: r.w, h: r.h,
      title: chapterLabel,
      body: L(locale, 'Notice the cue before you judge the routine.', 'پیش از قضاوت رفتار، نشانه را ببین.'),
      icon: providerKind,
      badge: cfg.isFirstSceneOfChapter ? L(locale, 'START HERE', 'شروع') : null
    });
  } else if (phase === 1) {
    const r = right({ x: 1040, y: 130, w: 750, h: 420 });
    pres.push({
      id: id + '-p-diagram', type: 'diagram', at: 0.8,
      x: r.x, y: r.y, w: r.w, h: r.h,
      items: [
        { id: 'cue', label: L(locale, 'Cue', 'نشانه'), icon: 'lightbulb', x: 0.5, y: 0.1 },
        { id: 'routine', label: L(locale, 'Routine', 'رفتار'), icon: 'clock', x: 0.15, y: 0.84 },
        { id: 'reward', label: L(locale, 'Reward', 'پاداش'), icon: 'star', x: 0.85, y: 0.84 }
      ],
      edges: [{ from: 'cue', to: 'routine', at: 0.4 }, { from: 'routine', to: 'reward', at: 0.8 }, { from: 'reward', to: 'cue', at: 1.2 }]
    });
    const c = right({ x: 1060, y: 590, w: 720, h: 112 });
    pres.push({
      id: id + '-p-callout', type: 'callout', at: atTime(duration * 0.5, duration),
      x: c.x, y: c.y, w: c.w, h: c.h, icon: providerKind,
      title: L(locale, 'The loop in one line', 'حلقه در یک نگاه'),
      body: shortExcerpt(content.key || chapterLabel, 56)
    });
  } else if (phase === 2) {
    const r = right({ x: 1040, y: 140, w: 750, h: 360 });
    pres.push({
      id: id + '-p-split', type: 'split', at: 0.8,
      x: r.x, y: r.y, w: r.w, h: r.h,
      items: [
        { icon: 'target', title: L(locale, 'More force', 'فشار بیشتر'), body: L(locale, 'Same setup, same result.', 'همان شرایط، همان نتیجه.') },
        { icon: 'lightbulb', title: L(locale, 'Better design', 'طراحی بهتر'), body: L(locale, 'Change the cue, ease the step.', 'نشانه را عوض کن، قدم را آسان کن.') }
      ]
    });
    const b = right({ x: 1060, y: 555, w: 720, h: 150 });
    pres.push({
      id: id + '-p-bar', type: 'bar', at: atTime(duration * 0.48, duration),
      x: b.x, y: b.y, w: b.w, h: b.h, title: L(locale, 'Effort in the same setup', 'تلاش در همان شرایط'), value: 0.32,
      caption: L(locale, 'Willpower alone, illustrated', 'تنها با اراده')
    });
  } else {
    const r = right({ x: 1040, y: 130, w: 750, h: 370 });
    pres.push({
      id: id + '-p-quote', type: 'quote', at: 0.9,
      x: r.x, y: r.y, w: r.w, h: r.h,
      text: content.payoff || lines[2] || chapterLabel,
      attribution: chapterLabel
    });
    const t = right({ x: 1040, y: 570, w: 750, h: 132 });
    pres.push({
      id: id + '-p-takeaway', type: 'takeawayStrip', at: atTime(duration - 5.6, duration),
      x: t.x, y: t.y, w: t.w, h: t.h,
      text: L(locale, 'Make the loop easier to repeat.', 'حلقه را برای تکرار آسان‌تر کن.')
    });
  }

  const scene = {
    schemaVersion: 1,
    id,
    chapterId: cfg.chapterId,
    chapterNumber: cfg.chapterNumber,
    chapterTitle: chapterLabel,
    title: chapterLabel + ' - ' + ((PHASE_NAMES[locale] || PHASE_NAMES.en)[phase] || 'Scene'),
    duration,
    summary: shortExcerpt(lines[0] + ' ' + (lines[1] || ''), 240),
    setting: phase === 0 ? 'stage' : (phase === 1 ? 'room' : (withPartner ? 'stage' : 'timeline')),
    mood: cfg.mood || 'calm',
    archetype: phase === 1 ? 'diagram-build' : (phase === 2 ? 'split-screen' : 'character-stage'),
    seed: util.seedFrom(id, cfg.topic, cfg.chapterIndex, phase),
    locked: Boolean(cfg.locked),
    camera: {
      start: { x: W / 2, y: H / 2, zoom: 1 },
      keyframes: [
        { at: 0, x: W / 2, y: H / 2, zoom: 1, ease: 'linear' },
        { at: duration, x: W / 2, y: H / 2, zoom: phase === 3 ? 1.03 : 1.045, ease: 'easeInOutSine' }
      ]
    },
    actors,
    props,
    beats,
    text: cues,
    presentation: pres,
    effects: [],
    transitionIn: { type: 'fade', dur: cfg.isFirstSceneOfChapter ? 0.5 : 0.35 },
    transitionOut: { type: 'fade', dur: 0.3 },
    continuity: {},
    motif: cfg.motif || null
  };
  addMotionFillers(scene, { locale });
  return scene;
}

function planPrompt(brief, options) {
  const opts = options || {};
  const locale = i18n.normalizeLocale(brief.locale);
  const topic = shortTopic(brief.topic || (brief.rawPrompt || brief.title || 'the idea'));
  const bpId = templates.chooseBlueprint(topic + ' ' + (brief.rawPrompt || ''));
  const bp = templates.getBlueprint(bpId);
  const durPlan = storyLib.planDuration(brief.durationSec);
  const chapters = [];
  const scenes = [];
  let sceneCounter = 0;
  const propKinds = new Set();
  const locations = new Set();

  for (let ci = 0; ci < durPlan.chapters; ci++) {
    const content = storyLib.getChapterContent(bpId, ci, locale);
    const chapterLabel = storyLib.chapterTitle(content, ci, locale);
    const chapterId = 'ch' + String(ci + 1).padStart(2, '0');
    const chapterNumber = ci + 1;
    const chapterDur = durPlan.chapterDurations[ci];
    const sceneDurs = storyLib.planScenesForChapter(chapterDur);
    const count = sceneDurs.length;
    const phaseMap = count <= 3 ? [0, 2, 3] : count === 4 ? [0, 1, 2, 3] : count === 5 ? [0, 1, 1, 2, 3] : [0, 1, 1, 2, 2, 3];
    const sceneIds = [];
    const allLines = [];
    let chapterSummary = '';
    for (let si = 0; si < count; si++) {
      const phase = phaseMap[si] === undefined ? 3 : phaseMap[si];
      const duration = sceneDurs[si];
      const sceneId = 's' + String(++sceneCounter).padStart(2, '0');
      const contentLines = storyLib.generateSceneLines(content, phase, chapterLabel, topic, locale);
      const scene = buildPromptScene({
        id: sceneId, chapterId, chapterNumber, chapterTitle: chapterLabel, chapterIndex: ci, sceneIndex: si,
        bpId, topic, locale, phase, duration, content, propKind: (BP_PROPS[bpId] || ['lightbulb'])[(ci + si) % 3],
        isFirstSceneOfChapter: si === 0, isLastSceneOfChapter: si === count - 1, motif: (bp.name || 'loop').split(' ')[0].toLowerCase()
      });
      scenes.push(scene);
      sceneIds.push(sceneId);
      allLines.push(contentLines[0] + ' ' + contentLines[1]);
      if (si === 0) chapterSummary = shortExcerpt(contentLines.join(' '), 220);
      propKinds.add(scene.props[0].kind);
      locations.add(scene.setting);
    }
    const generated = storyLib.generateSceneLines(content, 0, chapterLabel, topic, locale);
    chapters.push({
      id: chapterId, title: chapterLabel, hook: generated[1] || generated[0], summary: chapterSummary,
      beats: generated.slice(0, 4), payoff: content.payoff, transitionOut: 'fade',
      sceneIds, durationSec: chapterDur, guideSceneId: null
    });
  }

  const n = chapters.length;
  const a1 = Math.max(1, Math.floor(n / 3));
  const a2 = Math.max(1, Math.floor((n - a1) / 2));
  const actSlices = [chapters.slice(0, a1), chapters.slice(a1, a1 + a2), chapters.slice(a1 + a2)];
  const actTitles = [
    L(locale, 'Act I - The Setup', 'پرده اول - آغاز'),
    L(locale, 'Act II - The Mechanism', 'پرده دوم - سازوکار'),
    L(locale, 'Act III - The Payoff', 'پرده سوم - نتیجه')
  ];
  const acts = actSlices.map((list, i) => ({
    id: 'act' + (i + 1), title: actTitles[i],
    goal: i === 0 ? L(locale, 'Open the question and establish the pattern.', 'پرسش را باز کن و الگو را نشان بده.') : i === 1 ? L(locale, 'Reveal the mechanism and turn the assumption.', 'سازوکار را نشان بده و فرض اولیه را برگردان.') : L(locale, 'Land the practical rule and resolved image.', 'قاعده عملی و تصویر پایانی را بنشان.'),
    durationSec: list.reduce((s, c) => s + c.durationSec, 0),
    chapters: list
  })).filter((a) => a.chapters.length);

  const outline = opts.outline || null;
  const faLocale = locale === 'fa';
  const shapePrompt = storyShapes.choose(topic + ' ' + (brief.rawPrompt || '') + ' ' + (brief.title || ''), { shape: brief.storyShape });
  const story = {
    schemaVersion: 1,
    storyShape: shapePrompt.id,
    title: (outline && outline.title) || brief.title || L(locale, 'The Hidden Loop', 'حلقه پنهان'),
    thesis: (outline && outline.thesis) || (faLocale ? 'یک ایده روشن وقتی مفید می‌شود که یک انتخاب کوچک را در روز عوض کند؛ موضوع این فیلم: ' + topic + '.' : (bp.thesis || 'A clear idea becomes useful when it changes one small decision.').replace(/\{topic\}/g, topic)),
    hook: (outline && outline.hook) || chapters[0].hook,
    throughline: (outline && outline.throughline) || (faLocale ? 'یک الگوی واحد از پرسش آغازین تا یک قاعده عملی شکل می‌گیرد.' : (bp.throughline || 'A single pattern develops from question to practical rule.').replace(/\{topic\}/g, topic)),
    motifs: (outline && outline.motifs) || [L(locale, 'the loop', 'حلقه'), L(locale, 'one smaller step', 'یک قدم کوچک‌تر'), L(locale, 'the return', 'بازگشت')],
    characters: [{ id: 'alex', castId: 'alex', name: 'Alex', role: 'lead', height: 360, accessories: { scarf: false, hair: true, bag: false } }],
    acts,
    castStatePlan: [{ castId: 'alex', height: 360, accessories: { scarf: false, hair: true, bag: false } }],
    props: Array.from(propKinds),
    locations: Array.from(locations),
    continuityNotes: [L(locale, 'Alex keeps the same height and hair tuft across every scene.', 'الکس در همه صحنه‌ها قد و موی یکسان دارد.')],
    reconciliation: null,
    blueprint: bpId
  };

  const selected = applyDirections(scenes, { seed: util.seedFrom(brief.id || brief.title, topic) });
  let result = finalizePlan(brief, story, selected.scenes, { guide: null, strictCoverage: false, directionMemory: selected.memory });
  result.directions = selected.choices;
  if (!result.validation.ok) {
    const plain = scenes.map((s) => Object.assign(util.clone(s), { locked: true }));
    const fallback = finalizePlan(brief, story, plain, { guide: null, strictCoverage: false });
    if (fallback.validation.errors.length <= result.validation.errors.length) {
      fallback.directions = selected.choices.map((c) => Object.assign({}, c, { fallback: true }));
      result = fallback;
    }
  }
  return result;
}

function applyDirections(scenes, options) {
  const opts = options || {};
  let memory = [];
  const out = [];
  const choices = [];
  for (const scene of scenes) {
    const res = direction.selectDirection(scene, { memory, seed: opts.seed, renderSample: opts.renderSample, threshold: 0.12 });
    memory = res.memory;
    const next = res.scene || scene;
    next.directionChoice = { id: res.chosen.id, label: res.chosen.label, reason: res.chosen.reason, score: res.chosen.score, frameHash: res.chosen.frameHash, candidates: res.candidates, locked: Boolean(res.locked) };
    out.push(next);
    choices.push({ sceneId: scene.id, chosen: res.chosen.id, reason: res.chosen.reason, score: res.chosen.score, candidates: res.candidates });
  }
  return { scenes: out, memory, choices };
}

function finalizePlan(brief, story, scenes, extra) {
  const ex = extra || {};
  const compiled = compile.compileScenes(scenes, { fps: brief.fps, width: brief.resolution.width, height: brief.resolution.height, assetsBase: ex.assetsBase || optsProjectDir(extra) });
  const projectLike = { brief, theme: brief.theme, story, contextGuide: ex.guide || null };
  const report = validate.validateProject(projectLike, compiled, {
    theme: brief.theme,
    locales: [brief.locale, brief.secondaryLocale].filter(Boolean),
    strictCoverage: Boolean(ex.strictCoverage),
    maxStaticGap: 2.5
  });
  return { brief, story, scenes, compiled, validation: report, guide: ex.guide || null, directionMemory: ex.directionMemory || [], narration: ex.narration || null, director: ex.director || null };
}

function optsProjectDir(extra) {
  return (extra && (extra.assetsBase || extra.projectDir)) || '';
}

// ---------- Context guide planning ----------

const SKIP_PROPS = new Set(['brain', 'library', 'timeline', 'hardDrive', 'memoryBar', 'heart', 'clock', 'target', 'chart', 'puzzle']);

const GUIDE_SCENE_NAMES_FA = {
  'hook': 'قلاب',
  'story development': 'گسترش داستان',
  'scientific explanation': 'توضیح علمی',
  'rehook + evidence': 'قلاب دوباره و شواهد',
  'emotional + curiosity': 'احساس و کنجکاوی',
  'final reveal': 'افشای نهایی',
  'resolution + ending': 'گشایش و پایان'
};

function localizedGuideSceneName(name, locale) {
  if (i18n.normalizeLocale(locale) !== 'fa') return name;
  const key = String(name || '').toLowerCase().trim();
  if (GUIDE_SCENE_NAMES_FA[key]) return GUIDE_SCENE_NAMES_FA[key];
  const pairs = [['hook', 'قلاب'], ['story', 'داستان'], ['scientific', 'توضیح علمی'], ['evidence', 'شواهد'], ['emotional', 'احساس'], ['reveal', 'افشا'], ['resolution', 'گشایش'], ['ending', 'پایان']];
  for (const [en, fa] of pairs) if (key.includes(en)) return fa;
  return name;
}

const PHASE_ACTION_RE = [
  [/press|button|push.*button/i, 'press'],
  [/walk|walks|walking|toward|enters|step/i, 'walkTo'],
  [/look|looks|looking|observes/i, 'lookAt'],
  [/sits?|sitting/i, 'sit'],
  [/stands?|standing|beside|side by side/i, 'stand'],
  [/turns?/i, 'turn'],
  [/learns?|thinks?|wonders?|remembers?/i, 'think'],
  [/reacts?|surprise|fades|notices?/i, 'react'],
  [/reflects?|feels?|quiet|pause/i, 'reflect'],
  [/wave|waves/i, 'wave'],
  [/celebrate|celebrates/i, 'celebrate'],
  [/shrug/i, 'shrug'],
  [/points?|highlights?/i, 'point']
];

function allocateInts(total, weights, minEach) {
  const n = weights.length;
  if (!n) return [];
  const min = minEach || 0;
  const out = new Array(n).fill(min);
  let remaining = total - min * n;
  if (remaining < 0) {
    // scale below min if impossible
    const base = Math.floor(total / n);
    const rem = total - base * n;
    return out.map((_, i) => base + (i < rem ? 1 : 0));
  }
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  const exact = weights.map((w) => (remaining * w) / sumW);
  const floors = exact.map((v) => Math.floor(v));
  let used = floors.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < n && used < remaining; k++) { floors[order[k % n].i] += 1; used++; }
  return out.map((v, i) => v + floors[i]);
}

function guidePresentationRects(locale) {
  const R = (r) => mirrorRect(locale, r);
  return {
    icon: R({ x: 1180, y: 120, w: 470, h: 400 }),
    brain: R({ x: 1140, y: 130, w: 560, h: 420 }),
    timeline: R({ x: 1010, y: 150, w: 800, h: 330 }),
    photo: R({ x: 1080, y: 150, w: 720, h: 420 }),
    memory: R({ x: 1030, y: 300, w: 780, h: 280 }),
    mirror: R({ x: 1120, y: 150, w: 600, h: 420 }),
    puzzle: R({ x: 1030, y: 160, w: 780, h: 440 }),
    split: R({ x: 1030, y: 160, w: 780, h: 380 }),
    callout: R({ x: 1060, y: 220, w: 720, h: 120 }),
    takeaway: R({ x: 1040, y: 570, w: 750, h: 132 })
  };
}

function localizedPuzzlePieces(subitems, locale) {
  const defaults = [
    { label: L(locale, 'Brain Development', 'رشد مغز'), icon: 'brain' },
    { label: L(locale, 'Memory Organization', 'سازمان‌دهی حافظه'), icon: 'puzzle' },
    { label: L(locale, 'Language', 'زبان'), icon: 'key' },
    { label: L(locale, 'Sense of Self', 'احساس خود'), icon: 'mirror' }
  ];
  if (subitems && subitems.length >= 4) {
    const icons = ['brain', 'puzzle', 'key', 'mirror'];
    return subitems.slice(0, 4).map((s, i) => ({ label: pickSub(s, locale), icon: icons[i % icons.length] }));
  }
  return defaults;
}

function timelineNodes(locale) {
  return [
    { label: L(locale, 'First year', 'سال اول'), icon: 'star' },
    { label: L(locale, 'Second year', 'سال دوم'), icon: 'star' },
    { label: L(locale, 'Third year', 'سال سوم'), icon: 'star', highlight: true }
  ];
}

function buildGuideScene(cfg) {
  const seed = cfg.seed;
  const id = cfg.id || seed.id;
  const locale = i18n.normalizeLocale(cfg.locale);
  const secondary = cfg.secondary ? i18n.normalizeLocale(cfg.secondary) : null;
  const fa = locale === 'fa';
  const mirror = fa;
  const facing = mirror ? -1 : 1;
  const duration = cfg.duration || seed.duration;
  const dirs = seed.directions || [];
  const dirTextAll = dirs.map((d) => d.text + ' ' + (d.subitems || []).join(' ')).join(' ');
  const enText = cfg.allText || seed.textByLocale.en || '';
  const combined = dirTextAll + ' ' + enText;
  const isBaby = /baby stickman|baby alex|baby\b/i.test(combined) && !/adult alex|adult\b/i.test(combined);
  const leadCast = isBaby ? 'alex-young' : 'alex';
  const HGT = isBaby ? 300 : 360;
  const actorX = mirror ? 1380 : 540;
  const gy = GROUND;
  const hasYoung = !isBaby && /child|baby|young|kid/i.test(combined) && /adult|older|grown|stand beside|two ages|reflection changes|child self|side by side/i.test(combined);
  const youngX = mirror ? 1100 : 820;
  const pr = guidePresentationRects(locale);
  const propContactX = actorX + facing * 108;

  const scheduler = createScheduler();
  const beats = [];
  let beatSeq = 0;
  let presSeq = 0;
  let propSeq = 0;
  const pres = [];
  const props = [];
  const text = [];
  const presCache = {};
  const propMap = {};
  const contextDirs = [];
  let actorPos = actorX;
  let youngPos = youngX;
  let genericCount = 0;

  const addBeat = (beat) => { beat.id = beat.id || (id + '-b' + (++beatSeq)); beats.push(beat); return beat; };
  const addActor = (actorId, at, dur, action, params, description, margin) => {
    const safeAt = Math.round(util.clamp(at, 0.12, Math.max(0.3, duration - 0.7)) * 1000) / 1000;
    const safeDur = Math.min(dur, Math.max(0.3, duration - safeAt - 0.05));
    const beat = { at: safeAt, dur: safeDur, kind: 'action', actor: actorId, action, params: params || {}, description: description || (actorId + ' ' + action) };
    return scheduler.tryAdd(beat, margin) ? addBeat(beat) : null;
  };
  const ensurePres = (key, factory) => {
    if (!presCache[key]) {
      const item = factory();
      if (item) {
        item.id = item.id || (id + '-pres-' + (++presSeq));
        pres.push(item);
        presCache[key] = item;
      }
    }
    return presCache[key];
  };
  const target = (type, item) => ({ type, id: item.id || item });
  const pushTarget = (targets, t) => { if (t && t.id) targets.push({ type: t.type || 'beat', id: t.id }); };

  const actors = [{
    id: 'alex', castId: leadCast, role: 'lead',
    start: { x: actorX, y: gy, facing, pose: 'stand', expression: 'calm', height: HGT, scale: 1, z: 5, visible: true },
    accessories: { scarf: false, hair: true, bag: false }
  }];
  if (hasYoung) {
    actors.push({
      id: 'young', castId: 'alex-young', role: 'support',
      start: { x: youngX, y: gy, facing: -facing, pose: 'stand', expression: 'calm', height: 300, scale: 1, z: 4, visible: true },
      accessories: { scarf: false, hair: true, bag: false }
    });
  }

  // Cues per available locale
  const cueMap = {};
  const langs = [locale];
  if (secondary) langs.push(secondary);
  for (const lang of langs) {
    const raw = seed.textByLocale[lang];
    if (!raw || !raw.trim()) continue;
    const cues = timing.planSceneCues(raw, {
      locale: lang, start: 0.55, end: Math.max(2.5, duration - 0.45),
      idPrefix: 't-' + lang + '-'
    });
    for (const cue of cues) {
      const clean = sanitize.sanitizeText(cue.text).text || cue.text;
      text.push({
        id: cue.id, lang, text: clean, role: 'explanation',
        start: Math.round(cue.start * 1000) / 1000, end: Math.round(cue.end * 1000) / 1000,
        emphasis: lang === 'fa' ? ['حافظه', 'مغز', 'خاطره', 'تجربه', 'زبان', 'کودک', 'آینه', 'پازل'] : ['memory', 'brain', 'hippocampus', 'experience', 'language', 'child', 'mirror', 'photo', 'missing', 'learned', 'story'],
        layout: 'auto'
      });
    }
    cueMap[lang] = cues;
  }
  const activeLang = cueMap[locale] && cueMap[locale].length ? locale : (secondary && cueMap[secondary] ? secondary : null);
  const activeCues = activeLang ? cueMap[activeLang] : [];

  // Props from deterministic signals
  const kinds = (seed.signals && seed.signals.propKinds) || [];
  const propKinds = [];
  for (const k of kinds) {
    if (SKIP_PROPS.has(k) || propKinds.includes(k)) continue;
    propKinds.push(k);
    if (propKinds.length >= 2) break;
  }
  const actions = (seed.signals && seed.signals.actions) || [];
  const contactAction = actions.find((a) => ['press', 'open'].includes(a));
  const needsBox = /press|button/i.test(dirTextAll);
  if (needsBox && !propKinds.includes('box')) propKinds.unshift('box');
  if (propKinds.length > 2) propKinds.length = 2;
  for (let i = 0; i < propKinds.length; i++) {
    const kind = propKinds[i];
    const isContact = kind === 'box' || (i === 0 && contactAction && needsBox);
    const pid = 'prop-' + kind + (propSeq++ === 0 ? '' : '-' + propSeq);
    const scale = isContact ? 0.66 : (kind === 'tree' ? 0.72 : 0.82);
    const x = isContact ? propContactX : (i === 0 ? (mirror ? 1160 : 760) : (mirror ? 600 : 1320));
    const y = isContact ? gy - HGT * 0.56 : (i === 0 ? 650 : 658);
    props.push({ id: pid, kind, x, y, scale, z: i === 0 ? 4 : 3, at: 1.0 + i * 0.5 });
    propMap[kind] = pid;
  }
  const boxProp = propMap.box || (needsBox ? propMap.button : null);

  // Actor entrances
  const enterAlex = addActor('alex', 0.18, 1.2, 'gesture', { style: 'open' }, 'Alex opens the scene with a clear gesture.');
  if (hasYoung) {
    addActor('young', 0.45, 1.1, 'lookAt', { target: 'alex' }, 'A younger Alex looks up at the older self.');
  }

  const dirTime = (j) => {
    const n = Math.max(1, dirs.length);
    if (activeCues.length) {
      const idx = Math.round((j * (activeCues.length - 1)) / Math.max(1, n - 1));
      return util.clamp(activeCues[idx].start, 0.85, Math.max(0.9, duration - 1.8));
    }
    return util.clamp(0.9 + j * ((duration - 2.8) / n), 0.85, Math.max(0.9, duration - 1.8));
  };

  for (let j = 0; j < dirs.length; j++) {
    const d = dirs[j];
    const rawText = d.text || '';
    const sub = d.subitems || [];
    const lower = (rawText + ' ' + sub.join(' ')).toLowerCase();
    const t = dirTime(j);
    const targets = [];

    // Camera direction
    if (/camera|zoom|push .*toward|close-up|closer/.test(lower)) {
      const camBeat = addBeat({
        at: Math.round(t * 1000) / 1000, dur: 1.2, kind: 'camera', action: 'cameraTo',
        params: { x: actorX, y: gy - HGT * 0.8, zoom: 1.32, ease: 'easeInOutCubic' },
        description: 'Camera pushes toward the character to match: ' + shortExcerpt(rawText, 50)
      });
      pushTarget(targets, { type: 'beat', id: camBeat.id });
    }

    // Actor action
    let action = null;
    let actionParams = {};
    let actionDesc = rawText;
    let actionActor = 'alex';
    if (/press|button/.test(lower) && boxProp) { action = 'press'; actionParams = { target: boxProp }; actionDesc = 'Alex presses the button on the box.'; }
    else if (/both characters walk|walk toward the light/.test(lower)) {
      action = 'walkTo';
      const toX = util.clamp(actorPos + facing * 90, 220, W - 220);
      actionParams = { x: toX };
      actorPos = toX;
      actionDesc = 'Alex walks toward the light.';
      if (hasYoung) {
        const yTo = util.clamp(youngPos + facing * 70, 220, W - 220);
        const yb = addActor('young', t, 1.8, 'walkTo', { x: yTo }, 'Young Alex walks beside adult Alex.');
        pushTarget(targets, yb);
        youngPos = yTo;
      }
    } else if (/takes? a parent's hand|takes? a hand|learns? to walk/.test(lower)) { action = 'reach'; actionParams = propMap.hand ? { target: propMap.hand } : {}; actionDesc = 'Alex reaches for the parent\'s hand.'; }
    else if (/walk|enters|walks/.test(lower)) {
      action = 'walkTo';
      const toX = util.clamp(actorPos + facing * 70, 220, W - 220);
      actionParams = { x: toX };
      actorPos = toX;
      actionDesc = 'Alex walks a few steps.';
    } else if (/looks? at|looking|look at his child/.test(lower)) {
      action = 'lookAt';
      if (hasYoung) actionParams = { target: 'young' };
      else if (propKinds[0]) actionParams = { target: propMap[propKinds[0]] };
      actionDesc = 'Alex looks toward the focus of the shot.';
    } else if (/press/.test(lower)) { action = 'press'; actionParams = {}; actionDesc = 'Alex presses down.'; }
    else if (/sits?|sitting/.test(lower)) action = 'sit';
    else if (/stands?|standing|beside|side by side/.test(lower)) { action = 'stand'; actionDesc = 'Alex holds a clear standing pose.'; }
    else if (/turns?/.test(lower)) action = 'turn';
    else if (/learns?|thinks?|wonders?|remembers?/.test(lower)) action = 'think';
    else if (/reacts?|notices?|fades?|surprise/.test(lower)) { action = 'react'; actionParams = { expression: 'curious' }; }
    else if (/points?|highlights?/.test(lower)) { action = 'point'; if (propKinds[0]) actionParams = { target: propMap[propKinds[0]] }; }
    else if (/reflects?|quiet|pause/.test(lower)) action = 'reflect';
    else if (/celebrates?|bright|colorful/.test(lower)) action = 'celebrate';
    else if (/waves?/.test(lower)) action = 'wave';
    else if (/shrug/.test(lower)) action = 'shrug';

    if (action) {
      const beat = addActor(actionActor, t, action === 'walkTo' ? 1.8 : 1.5, action, actionParams, actionDesc + (actionParams.target ? '' : ''));
      if (beat) pushTarget(targets, { type: 'beat', id: beat.id });
    }

    // Visual / presentation mapping
    const R = pr;
    if (/cake|birthday/.test(lower)) {
      const item = ensurePres('cake', () => ({ type: 'icon', at: t, x: R.icon.x, y: R.icon.y, w: R.icon.w, h: R.icon.h, kind: 'cake', sublabel: L(locale, 'Birthday cake', 'کیک تولد') }));
      pushTarget(targets, target('presentation', item));
      if (propMap.cake) pushTarget(targets, { type: 'prop', id: propMap.cake });
    }
    if (/photos?|photograph|pictures?/.test(lower)) {
      if (/moves? aside|appear/.test(lower) || !presCache.photos) {
        const item = ensurePres('photos', () => ({ type: 'photoStrip', at: t, x: R.photo.x, y: R.photo.y, w: R.photo.w, h: R.photo.h, moveAsideAt: 1.4, items: [{ icon: 'photo' }, { icon: 'photo' }, { icon: 'photo' }] }));
        pushTarget(targets, target('presentation', item));
      }
      if (propMap.photos) pushTarget(targets, { type: 'prop', id: propMap.photos });
    }
    if (/timeline|first three years|first years|years appear|original timeline|dynamic.*timeline/.test(lower)) {
      const item = ensurePres('timeline', () => ({ type: 'timeline', at: t, x: R.timeline.x, y: R.timeline.y, w: R.timeline.w, h: R.timeline.h, items: timelineNodes(locale), highlightLast: true }));
      pushTarget(targets, target('presentation', item));
    }
    if (/hard drive|hard-drive|hdd/.test(lower)) {
      const item = ensurePres('hardDrive', () => ({ type: 'icon', at: t, x: R.icon.x, y: R.icon.y, w: R.icon.w, h: R.icon.h, kind: 'hardDrive', crossed: true, sublabel: L(locale, 'Not a simple wipe', 'پاک‌شدن ساده نیست') }));
      pushTarget(targets, target('presentation', item));
    }
    if (/brain|hippocampus/.test(lower) || /transform .*library/.test(lower) || (!presCache.library && /library/.test(lower))) {
      if (/library/.test(lower) && !presCache.brain && presCache.library) {
        pushTarget(targets, target('presentation', presCache.library));
      } else {
        const item = ensurePres('brain', () => ({ type: 'brain', at: t, x: R.brain.x, y: R.brain.y, w: R.brain.w, h: R.brain.h, hippocampus: /hippocampus/.test(lower), label: L(locale, 'Memory and the brain', 'حافظه و مغز') }));
        if (/hippocampus/.test(lower)) item.hippocampus = true;
        if (/library|transform/.test(lower)) { item.to = 'library'; item.books = item.books || [{ icon: 'book' }, { icon: 'book' }, { icon: 'book' }]; }
        pushTarget(targets, target('presentation', item));
      }
    }
    if (/library|shelves|cataloguing|catalog|books? enter/.test(lower)) {
      if (presCache.brain) {
        presCache.brain.to = 'library';
        presCache.brain.books = presCache.brain.books || [{ icon: 'book' }, { icon: 'book' }, { icon: 'book' }];
        pushTarget(targets, target('presentation', presCache.brain));
      } else {
        const item = ensurePres('library', () => ({ type: 'library', at: t, x: R.brain.x, y: R.brain.y, w: R.brain.w, h: R.brain.h, label: L(locale, 'The memory library', 'کتابخانه حافظه') }));
        pushTarget(targets, target('presentation', item));
      }
    }
    if (/one book leaves|book leaves|returns/.test(lower)) {
      const item = ensurePres('bookReturn', () => ({ type: 'callout', at: t, x: R.callout.x, y: 590, w: R.callout.w, h: R.callout.h, icon: 'book', title: L(locale, 'A memory can be found and lost again', 'خاطره پیدامی‌شود و باز گم می‌شود'), body: L(locale, 'Retrieval is not the same as formation.', 'بازیابی همان شکل‌گیری نیست.') }));
      pushTarget(targets, target('presentation', item));
    }
    if (/memory bar|four icons|face recognition|personal experience/.test(lower)) {
      const item = ensurePres('memoryBar', () => ({
        type: 'memoryBar', at: t, x: R.memory.x, y: R.memory.y, w: R.memory.w, h: R.memory.h,
        title: L(locale, 'Memory is not one system', 'حافظه یک سیستم واحد نیست'),
        values: [1, 1, 1, 0.24],
        labels: [L(locale, 'Face Recognition', 'تشخیص چهره'), L(locale, 'Skills', 'مهارت‌ها'), L(locale, 'Facts', 'واقعیت‌ها'), L(locale, 'Personal Experiences', 'تجربیات شخصی')]
      }));
      pushTarget(targets, target('presentation', item));
    }
    if (/park|tree|bird|father's hand|three icons/.test(lower)) {
      const item = ensurePres('park', () => ({
        type: 'diagram', at: t, x: R.brain.x, y: 140, w: R.brain.w, h: R.brain.h,
        items: [
          { id: 'tree', label: L(locale, 'Tree', 'درخت'), icon: 'tree', x: 0.5, y: 0.1 },
          { id: 'bird', label: L(locale, 'Bird sound', 'صدای پرنده'), icon: 'bird', x: 0.16, y: 0.84 },
          { id: 'hand', label: L(locale, "Father's hand", 'دست پدر'), icon: 'hand', x: 0.84, y: 0.84 }
        ],
        edges: [{ from: 'tree', to: 'bird', at: 0.4 }, { from: 'tree', to: 'hand', at: 0.8 }]
      }));
      pushTarget(targets, target('presentation', item));
    }
    if (/speech bubble|keywords in sequence|names|time|stories|scattered images|picture story/.test(lower)) {
      const subs = sub.filter((s) => !/related|different|processes/i.test(s));
      if (subs.length >= 2) {
        const item = ensurePres('keywords', () => ({
          type: 'timeline', at: t, x: R.timeline.x, y: 200, w: R.timeline.w, h: 300,
          items: subs.slice(0, 4).map((s, i) => ({ label: pickSub(s, locale), icon: ['star', 'clock', 'book', 'lightbulb'][i % 4] }))
        }));
        pushTarget(targets, target('presentation', item));
      } else {
        const item = ensurePres('speech', () => ({
          type: 'callout', at: t, x: R.callout.x, y: 590, w: R.callout.w, h: R.callout.h, icon: 'key',
          title: L(locale, 'Language organizes experience', 'زبان تجربه را سازمان می‌دهد'),
          body: L(locale, 'Words connect one event to another.', 'واژه‌ها رویدادها را به هم وصل می‌کنند.')
        }));
        pushTarget(targets, target('presentation', item));
      }
    }
    if (/cross appears|language = everything|not the only factor|not a magic switch/.test(lower)) {
      const item = ensurePres('languageCross', () => ({
        type: 'callout', at: t, x: R.callout.x, y: 590, w: R.callout.w, h: R.callout.h, icon: 'cross',
        title: L(locale, 'Language is not everything', 'زبان همه‌چیز نیست'),
        body: L(locale, 'It is one part of a larger change.', 'بخشی از یک تغییر بزرگ‌تر است.')
      }));
      pushTarget(targets, target('presentation', item));
    }
    if (/mirror|reflection/.test(lower)) {
      const item = ensurePres('mirror', () => ({
        type: 'mirror', at: t, x: R.mirror.x, y: R.mirror.y, w: R.mirror.w, h: R.mirror.h,
        items: [{ icon: 'star', label: L(locale, 'Child', 'کودک') }, { icon: 'mirror', label: L(locale, 'Adult', 'بزرگسال') }],
        label: L(locale, 'Reflection', 'بازتاب')
      }));
      pushTarget(targets, target('presentation', item));
    }
    if (/original experience|reconstructed memory|turns into a moving scene|only saw the photo/.test(lower)) {
      const item = ensurePres('reconstructed', () => ({
        type: 'split', at: t, x: R.split.x, y: R.split.y, w: R.split.w, h: R.split.h,
        items: [
          { title: L(locale, 'Original Experience', 'تجربه اصلی'), icon: 'photo', body: L(locale, 'What actually happened.', 'آنچه واقعاً رخ داد.') },
          { title: L(locale, 'Reconstructed Memory', 'خاطره بازسازی‌شده'), icon: 'brain', body: L(locale, 'Shaped by later stories.', 'شکل‌گرفته از روایت‌های بعدی.') }
        ]
      }));
      pushTarget(targets, target('presentation', item));
    }
    if (/four puzzle pieces|puzzle pieces|pieces connect|complete brain/.test(lower)) {
      const item = ensurePres('puzzle', () => ({ type: 'puzzle', at: t, x: R.puzzle.x, y: R.puzzle.y, w: R.puzzle.w, h: R.puzzle.h, items: localizedPuzzlePieces(sub, locale) }));
      pushTarget(targets, target('presentation', item));
      const brainItem = ensurePres('finalBrain', () => ({ type: 'icon', at: Math.min(duration - 2, t + 1.4), x: R.icon.x + 60, y: R.icon.y + 30, w: 320, h: 320, kind: 'brain', glow: true }));
      if (/complete brain|pieces connect/.test(lower)) pushTarget(targets, target('presentation', brainItem));
    }
    if (/explicit-memory video strip|video strip|empty sections/.test(lower)) {
      const item = ensurePres('videoStrip', () => ({ type: 'callout', at: t, x: R.callout.x, y: 590, w: R.callout.w, h: R.callout.h, icon: 'photo', title: L(locale, 'Explicit memory has gaps', 'خاطره آشکار شکاف دارد'), body: L(locale, 'The story is not a full recording.', 'داستان یک ضبط کامل نیست.') }));
      pushTarget(targets, target('presentation', item));
    }
    if (/skills|knowledge|emotional associations|light up|survives|what remains/.test(lower)) {
      const item = ensurePres('survives', () => ({ type: 'callout', at: t, x: R.callout.x, y: 590, w: R.callout.w, h: R.callout.h, icon: 'heart', title: L(locale, 'What survives', 'آنچه می‌ماند'), body: L(locale, 'Skills, knowledge, emotional associations.', 'مهارت‌ها، دانش و پیوندهای احساسی.') }));
      pushTarget(targets, target('presentation', item));
    }
    if (/two concepts|related, but different/.test(lower) && sub.length) {
      const clean = sub.filter((s) => !/related|different|processes/i.test(s));
      const item = ensurePres('concepts', () => ({
        type: 'split', at: t, x: R.split.x, y: R.split.y, w: R.split.w, h: R.split.h,
        items: clean.slice(0, 2).map((s, i) => { const p = splitSubLabel(s); return { title: pickSub(s, locale), body: p.body, icon: i === 0 ? 'brain' : 'key' }; })
      }));
      pushTarget(targets, target('presentation', item));
    }
    if (/final typography|first memories may be missing|first experiences were not/.test(lower) || (/final typography/.test(lower) && sub.length)) {
      const item = ensurePres('finalTypo', () => ({ type: 'takeawayStrip', at: Math.max(0.8, duration - 5.2), x: R.takeaway.x, y: R.takeaway.y, w: R.takeaway.w, h: R.takeaway.h, text: sub.length ? sub.map((x) => pickSub(x, locale)).join('   ·   ') : L(locale, 'Your first memories may be missing. Your first experiences were not.', 'نخستین خاطراتت شاید گم شده باشند؛ نخستین تجربه‌هایت نه.') }));
      pushTarget(targets, target('presentation', item));
    }
    if (/toward the light|walk toward the light/.test(lower)) {
      const item = ensurePres('light', () => ({ type: 'icon', at: t, x: R.icon.x, y: R.icon.y, w: R.icon.w, h: R.icon.h, kind: 'lightbulb', sublabel: L(locale, 'Toward the light', 'به سوی نور') }));
      pushTarget(targets, target('presentation', item));
    }
    if (/child.*adult|adult.*child|beside his child|child self|two ages|older alex/.test(lower) && hasYoung) {
      const yb = addActor('young', t, 1.2, 'stand', {}, 'Young Alex stands beside the adult self.');
      pushTarget(targets, yb);
      const ab = addActor('alex', t, 1.2, 'lookAt', { target: 'young' }, 'Adult Alex looks at his child self.');
      pushTarget(targets, ab);
    }
    if (/faded images|bright and colorful/.test(lower)) {
      const item = ensurePres('photos', () => ({ type: 'photoStrip', at: t, x: R.photo.x, y: R.photo.y, w: R.photo.w, h: R.photo.h, moveAsideAt: 9, items: [{ icon: 'photo' }, { icon: 'photo' }, { icon: 'photo' }] }));
      pushTarget(targets, target('presentation', item));
      const tl = ensurePres('timeline', () => ({ type: 'timeline', at: t, x: R.timeline.x, y: R.timeline.y, w: R.timeline.w, h: R.timeline.h, items: timelineNodes(locale), highlightLast: true }));
      pushTarget(targets, target('presentation', tl));
    }
    if (/rainbow|colorful|bright/.test(lower) && text.some((c) => /first experiences/i.test(c.text))) {
      /* handled by final takeaway */
    }

    if (!targets.length) {
      const item = ensurePres('generic-' + j, () => ({
        type: 'callout', at: t,
        x: R.callout.x, y: 140 + (genericCount % 3) * 145, w: R.callout.w, h: 124,
        icon: propsReg.semanticEmblem(lower),
        title: shortExcerpt(cleanLabel(rawText), 44),
        body: sub.length ? shortExcerpt(sub.map((x) => pickSub(x, locale)).join(' • '), 88) : L(locale, 'Visual beat from the context guide.', 'ضربه بصری از راهنمای متن.')
      }));
      genericCount++;
      pushTarget(targets, target('presentation', item));
    }
    contextDirs.push({ id: d.id, text: d.text, subitems: sub, targets });
  }

  // If this scene has explicit box press, add prop open beat
  if (needsBox && boxProp) {
    const openAt = util.clamp((activeCues[Math.min(2, activeCues.length - 1)] || { start: duration * 0.3 }).start + 0.6, 0.8, duration - 1.2);
    addBeat({ at: Math.round(openAt * 1000) / 1000, dur: 0.6, kind: 'prop', target: boxProp, action: 'open', params: {}, description: 'The box lights up after the button press.' });
    addBeat({ at: Math.round(Math.min(duration - 1, openAt + 1.5) * 1000) / 1000, dur: 0.7, kind: 'prop', target: boxProp, action: 'pulse', params: { amount: 0.14 }, description: 'The lit box glows in response.' });
  }

  // Text beats from active cues, then motion fillers
  addTextBeats({ id, duration, beats }, activeCues.map((c) => Object.assign({}, c, { start: c.start })), id);
  const scene = {
    schemaVersion: 1,
    id,
    chapterId: cfg.chapterId,
    chapterNumber: cfg.number,
    chapterTitle: cfg.chapterTitle || localizedGuideSceneName(seed.name, locale),
    title: localizedGuideSceneName(seed.name, locale),
    duration,
    summary: shortExcerpt(seed.goal, 260),
    setting: cfg.setting,
    mood: seed.signals && seed.signals.mood ? seed.signals.mood : 'calm',
    archetype: (seed.signals && seed.signals.suggestedArchetype) || 'character-stage',
    seed: util.seedFrom(id, seed.name, seed.goal),
    locked: true,
    camera: {
      start: { x: W / 2, y: H / 2, zoom: 1 },
      keyframes: [
        { at: 0, x: W / 2, y: H / 2, zoom: 1, ease: 'linear' },
        { at: duration, x: W / 2, y: H / 2, zoom: 1.028, ease: 'easeInOutSine' }
      ]
    },
    actors,
    props,
    beats,
    text,
    presentation: pres,
    effects: [],
    transitionIn: { type: cfg.isFirst ? 'fade' : 'fade', dur: cfg.isFirst ? 0.5 : 0.35 },
    transitionOut: { type: 'fade', dur: 0.3 },
    continuity: {},
    motif: cfg.motif || null,
    context: {
      guideSceneId: seed.id,
      goal: seed.goal,
      directions: contextDirs,
      pacingNotes: seed.pacingNotes || [],
      patternInterrupt: seed.patternInterrupt || null,
      pacingMap: (seed.pacingNotes || []).map((note) => ({ note, implementation: /pause|stops|quiet|slow/i.test(note) ? 'hold' : 'energy' })),
      strictCoverage: true,
      added: Boolean(cfg.added)
    }
  };
  // Clamp presentation timings into scene duration. Guide items without an
  // explicit duration occupy the slot until the next presentation moment; if
  // several items share the same start and their boxes overlap, split that
  // window between them so nothing piles on top of another element.
  for (const item of scene.presentation) {
    item.at = Math.max(0.15, Math.min(item.at, Math.max(0.3, duration - 0.9)));
    if (item.dur !== undefined) item.dur = Math.min(item.dur, Math.max(0.5, duration - item.at));
  }
  const rectOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const presNoTiming = scene.presentation.filter((p) => p.dur === undefined && p.end === undefined);
  const starts = Array.from(new Set(presNoTiming.map((p) => Math.round(p.at * 1000) / 1000))).sort((a, b) => a - b);
  for (let si = 0; si < starts.length; si++) {
    const at = starts[si];
    const group = presNoTiming.filter((p) => Math.round(p.at * 1000) / 1000 === at);
    const nextAt = si + 1 < starts.length ? starts[si + 1] : null;
    const windowEnd = nextAt === null ? duration : Math.min(duration, nextAt - 0.1);
    const windowLen = Math.max(0.6, windowEnd - at);
    let overlaps = false;
    for (let i = 0; i < group.length && !overlaps; i++) for (let j = i + 1; j < group.length; j++) {
      const a = { x: group[i].x || 0, y: group[i].y || 0, w: group[i].w || 0, h: group[i].h || 0 };
      const b = { x: group[j].x || 0, y: group[j].y || 0, w: group[j].w || 0, h: group[j].h || 0 };
      if (rectOverlap(a, b)) { overlaps = true; break; }
    }
    const slots = overlaps ? group.length : 1;
    group.forEach((item, idx) => {
      if (slots === 1) {
        item.dur = Math.max(0.6, Math.round(windowLen * 1000) / 1000);
      } else {
        const slotLen = Math.max(0.5, Math.round((windowLen / slots - 0.08) * 1000) / 1000);
        item.at = Math.round((at + idx * (windowLen / slots)) * 1000) / 1000;
        item.dur = slotLen;
      }
    });
  }
  // Drop presentation elements that would still overlap simultaneously at the same slot
  // by nudging them via layout resolution at compile time; validation verifies the result.
  addMotionFillers(scene, { locale });
  scene.context.coverage = coverage.computeCoverage(scene);
  return scene;
}

function guideSettingFor(seed, index) {
  const txt = ((seed.textByLocale && seed.textByLocale.en) || '') + ' ' + (seed.directions || []).map((d) => d.text).join(' ');
  if (/library/i.test(txt)) return 'library';
  if (/park|tree/i.test(txt)) return 'park';
  if (/mirror/i.test(txt)) return 'mirror';
  if (/room/i.test(txt)) return 'room';
  if (index === 0) return 'void';
  return 'stage';
}

function buildExpansionLines(guide, seed, locale, index) {
  const takeaway = guide.productionTakeaway || '';
  const motifs = (guide.global && guide.global.motifs) || [];
  const sentences = takeaway.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 20);
  if (i18n.normalizeLocale(locale) === 'fa') {
    const motif = motifs[index % Math.max(1, motifs.length)] || 'تصویر';
    return [
      'یک قدم عقب برو و الگوی کلی را دوباره ببین.',
      'این بخش، همان ایده اصلی را از زاویه‌ای تازه روشن می‌کند.',
      `موتیف «${motif}» دوباره برمی‌گردد و تصویر را کامل می‌کند.`,
      'آنچه در آغاز پرسش بود، حالا به یک تصویر روشن تبدیل شده است.',
      'تفاوت میان نداشتن خاطره و داشتن تجربه، همان نقطه کلیدی است.',
      'این نگاه تازه، معنای سال‌های ابتدایی را عوض می‌کند.',
      'یک تصویر ساده می‌تواند همراه همیشگی این ایده باشد.'
    ];
  }
  const motif = motifs[index % Math.max(1, motifs.length)] || 'the central image';
  const base = [
    'Step back and look at the whole pattern again.',
    'This part opens the same idea from a different angle.',
    `The motif of ${motif} returns to complete the picture.`,
    sentences[index % Math.max(1, sentences.length)] || 'What began as a question now has a clearer shape.',
    'The contrast between missing memories and real experiences still holds.',
    'That distinction changes how the early years make sense.',
    'A simple image can carry the idea long after the film ends.'
  ];
  return base;
}

function buildGuideStory(brief, guide, records, reconciliation, normalized) {
  const locale = brief.locale;
  const chapters = records.map((rec, i) => {
    const seed = rec.seed;
    const dirs = seed.directions || [];
    const scene = rec.scene;
    return {
      id: rec.chapterId,
      title: seed.name,
      hook: dirs[0] ? dirs[0].text : (seed.goal || scene.summary),
      summary: seed.goal || scene.summary,
      beats: dirs.map((d) => d.text).slice(0, 6),
      payoff: dirs.length ? dirs[dirs.length - 1].text : seed.goal,
      transitionOut: 'fade',
      sceneIds: [scene.id],
      durationSec: scene.duration,
      guideSceneId: seed.id
    };
  });
  const n = chapters.length;
  const cut1 = Math.max(1, Math.round(n / 3));
  const cut2 = Math.max(cut1 + 1, Math.round((2 * n) / 3));
  const slices = [chapters.slice(0, cut1), chapters.slice(cut1, cut2), chapters.slice(cut2)].filter((s) => s.length);
  const titles = ['Act I - The Question', 'Act II - The Evidence', 'Act III - The Answer'];
  const acts = slices.map((list, i) => ({
    id: 'act' + (i + 1),
    title: titles[i] || ('Act ' + (i + 1)),
    goal: guide.global && guide.global.visualThroughline ? guide.global.visualThroughline : (brief.logline || 'Follow the guide arc.'),
    durationSec: list.reduce((s, c) => s + c.durationSec, 0),
    chapters: list
  }));
  const propKinds = Array.from(new Set(records.flatMap((r) => (r.scene.props || []).map((p) => p.kind))));
  const locations = Array.from(new Set(records.map((r) => r.scene.setting)));
  const chars = [
    { id: 'alex', castId: 'alex', name: 'Alex', role: 'lead', height: 360, accessories: { scarf: false, hair: true, bag: false } },
    { id: 'young', castId: 'alex-young', name: 'Young Alex', role: 'support', height: 300, accessories: { scarf: false, hair: true, bag: false } }
  ];
  if (chapters.some((c) => (c.beats || []).some((b) => /sam|second character|partner/i.test(b)))) {
    chars.push({ id: 'sam', castId: 'sam', name: 'Sam', role: 'support', height: 350, accessories: { scarf: false, hair: true, bag: false } });
  }
  return {
    schemaVersion: 1,
    title: brief.title,
    thesis: brief.logline,
    hook: chapters[0].hook,
    throughline: (guide.global && guide.global.visualThroughline) || brief.logline,
    motifs: (guide.global && guide.global.motifs) || [],
    characters: chars,
    acts,
    castStatePlan: chars.map((c) => ({ castId: c.castId, height: c.height, accessories: c.accessories })),
    props: propKinds,
    locations,
    continuityNotes: [L(locale, 'The guide\'s scene goals and direction bullets are preserved as anchors.', 'اهداف صحنه‌ها و جهت‌های انیمیشن راهنما به‌عنوان لنگر حفظ شده‌اند.')],
    reconciliation: reconciliation || null,
    blueprint: 'context-guide'
  };
}

function planContextGuide(brief, normalized, options) {
  const opts = options || {};
  const guide = util.clone(normalized.guide);
  const locale = i18n.normalizeLocale(brief.locale);
  const secondary = brief.secondaryLocale ? i18n.normalizeLocale(brief.secondaryLocale) : null;
  const guideDur = guide.durationSec || normalized.sceneSeeds.reduce((s, x) => s + x.duration, 0);
  const targetDur = Math.round(brief.durationSec || guideDur);
  let seeds = normalized.sceneSeeds.map((s) => util.clone(s));
  const originalDur = seeds.reduce((sum, s) => sum + s.duration, 0);
  const reconciliation = { guideDurationSec: originalDur, requestedDurationSec: targetDur, action: 'honor', mapping: [], added: false };
  const extraScenes = [];
  let cursor = 0;

  if (targetDur !== originalDur) {
    if (targetDur > originalDur) {
      const extra = targetDur - originalDur;
      const count = Math.max(1, Math.min(8, Math.floor(extra / 6) || 1, Math.max(1, Math.round(extra / 22))));
      const n = Math.max(1, Math.min(count, Math.floor(extra / 6) || 1));
      const durs = allocateInts(extra, new Array(n).fill(1), 6);
      reconciliation.action = 'expand';
      reconciliation.added = true;
      reconciliation.mapping = seeds.map((s, i) => ({ guideSceneId: s.id, projectSceneId: s.id, status: 'preserved', durationSec: s.duration }));
      for (let i = 0; i < n; i++) {
        const sid = 's' + String(seeds.length + extraScenes.length + 1).padStart(2, '0');
        const lines = buildExpansionLines(guide, seeds[i % seeds.length], locale, i);
        const content = {
          title: L(locale, 'Going Deeper ' + (i + 1), 'نگاهی عمیق‌تر ' + i18n.toLocaleDigits(i + 1, 'fa')),
          hook: lines[0], key: (guide.global && guide.global.recurringMotifs) || 'the central contrast',
          payoff: lines[Math.min(3, lines.length - 1)]
        };
        const chapterId = 'ch-exp-' + (i + 1);
        const chapterTitle = L(locale, 'Deep Dive ' + (i + 1), 'نگاهی عمیق‌تر ' + i18n.toLocaleDigits(i + 1, 'fa'));
        const scene = buildPromptScene({
          id: sid, chapterId, chapterNumber: seeds.length + i + 1, chapterTitle, chapterIndex: seeds.length + i, sceneIndex: i,
          bpId: 'hash', topic: brief.title, locale, phase: 3, duration: durs[i], content, lines,
          propKind: 'lightbulb', isFirstSceneOfChapter: false, isLastSceneOfChapter: true,
          locked: false, noise: i, noPartner: true
        });
        scene.context = { guideSceneId: null, goal: chapterTitle, directions: [], pacingNotes: [], added: true, strictCoverage: false, coverage: { total: 0, covered: 0, unmapped: 0, ok: true, map: [] } };
        scene.locked = true;
        extraScenes.push({ seed: { id: sid, name: chapterTitle, goal: chapterTitle, directions: [], textByLocale: {}, duration: durs[i], signals: { propKinds: [], actions: [] } }, scene, chapterId, added: true });
        reconciliation.mapping.push({ guideSceneId: null, projectSceneId: sid, status: 'added', durationSec: durs[i], purpose: 'structured expansion scene with new causal beats' });
      }
    } else {
      const weights = seeds.map((s) => s.duration);
      const durs = allocateInts(targetDur, weights, 3);
      reconciliation.action = 'compress';
      seeds = seeds.map((s, i) => Object.assign({}, s, { duration: durs[i] }));
      reconciliation.mapping = seeds.map((s, i) => ({ guideSceneId: s.id, projectSceneId: s.id, status: 'compressed', originalDurationSec: normalized.sceneSeeds[i].duration, durationSec: s.duration }));
    }
  } else {
    reconciliation.mapping = seeds.map((s) => ({ guideSceneId: s.id, projectSceneId: s.id, status: 'preserved', durationSec: s.duration }));
  }

  const records = [];
  let sceneIndex = 0;
  cursor = 0;
  for (let i = 0; i < seeds.length; i++) {
    const seed = seeds[i];
    const sceneId = seed.id;
    const chapterId = 'ch' + String(i + 1).padStart(2, '0');
    const allText = Object.values(seed.textByLocale || {}).join(' ');
    const scene = buildGuideScene({
      seed, id: sceneId, chapterId, number: seed.number || i + 1, chapterTitle: seed.name,
      duration: seed.duration, locale, secondary, allText, setting: guideSettingFor(seed, i),
      isFirst: i === 0, motif: ((guide.global && guide.global.motifs) || [])[i % Math.max(1, ((guide.global && guide.global.motifs) || []).length || 1)] || null
    });
    records.push({ seed, scene, chapterId });
    reconciliation.mapping = reconciliation.mapping.map((m) => m.projectSceneId === sceneId ? Object.assign({}, m, { startSec: cursor, endSec: cursor + scene.duration }) : m);
    cursor += scene.duration;
  }
  for (const rec of extraScenes) {
    rec.scene.chapterNumber = records.length + 1;
    records.push(rec);
    reconciliation.mapping = reconciliation.mapping.map((m) => m.projectSceneId === rec.scene.id ? Object.assign({}, m, { startSec: cursor, endSec: cursor + rec.scene.duration }) : m);
    cursor += rec.scene.duration;
  }
  guide.reconciliation = reconciliation;
  guide.strictCoverage = true;
  const story = buildGuideStory(brief, guide, records, reconciliation, normalized);
  // Chapters for extra scenes are already embedded in their own chapter records -> flatten
  story.acts = story.acts;
  const scenes = records.map((r) => r.scene);
  // Lock all guide scenes and preserve order
  for (const s of scenes) s.locked = true;
  const result = finalizePlan(brief, story, scenes, { guide, strictCoverage: true });
  result.reconciliation = reconciliation;
  result.directions = scenes.map((s) => ({ sceneId: s.id, chosen: 'locked', reason: s.context && s.context.added ? 'added expansion scene' : 'context-guide anchor locked' }));
  return result;
}

async function planProject(project, options) {
  const opts = options || {};
  const brief = project.brief;
  const llm = require('./wizard/llm');
  let provider;
  try {
    provider = llm.providerFromEnv({ mock: opts.mock || brief.provider === 'mock', provider: opts.provider, model: opts.model, baseUrl: opts.baseUrl, apiKey: opts.apiKey });
  } catch (error) {
    provider = require('./wizard/mock-provider').create({});
  }
  const mode = modes.normalizeMode(brief.mode || modes.inferModeFromPrompt(brief.rawPrompt || brief.prompt || brief.topic || ''), 'explainer');
  const features = modes.resolveFeatures(mode, brief.features || {});
  const briefWithMode = Object.assign({}, brief, { mode, features });
  let result;
  let llmInfo = null;

  const directorScript = project.directorScript || opts.director || null;
  const narrationText = project.narration || opts.narration || null;
  const timing = project.narrationTiming || opts.timing || null;

  if (directorScript) {
    result = planDirectorProject(briefWithMode, directorScript, opts);
  } else if (narrationText) {
    result = planNarrationProject(briefWithMode, narrationText, Object.assign({}, opts, { timing }));
  } else if (project.contextGuide && project.contextGuide.scenes) {
    const normalized = normalize.normalizeContext(project.contextGuide, {
      auto: true, locale: brief.locale, stylePack: brief.stylePack, durationSec: brief.durationSec
    });
    if (brief.secondaryLocale && !normalized.guide.locales.includes(brief.secondaryLocale)) {
      normalized.guide.locales.push(brief.secondaryLocale);
    }
    result = planContextGuide(briefWithMode, normalized, opts);
  } else {
    if (mode === 'presentation') {
      // Legacy presentation planner: pop-ups and captions are expected in this mode.
      if (provider && provider.name !== 'mock' && provider.configured && !opts.mock) {
        try {
          const prompts = require('./wizard/prompts');
          const messages = prompts.buildMessages('storyArchitect', { brief: JSON.stringify(briefWithMode, null, 2) });
          const response = await provider.complete({ system: prompts.getPrompt('system'), messages: [{ role: 'user', content: messages[1].content }], temperature: 0.2, maxTokens: 3000 });
          if (response.ok && response.json && response.validated !== false) {
            const outline = response.json;
            llmInfo = { model: response.model, usage: response.usage, prompt: 'story-architect', attempts: response.attempts };
            result = planPrompt(briefWithMode, Object.assign({}, opts, { outline }));
          }
        } catch (error) {
          llmInfo = { error: String(error.message || error).slice(0, 200), fallback: 'deterministic-mock' };
        }
      }
      if (!result) result = planPrompt(briefWithMode, opts);
    } else if (provider && provider.name !== 'mock' && provider.configured && !opts.mock) {
      // Agentic director pass: the LLM composes scenes using the documented tools.
      try {
        const prompts = require('./wizard/prompts');
        const messages = prompts.buildMessages('director', {
          brief: JSON.stringify(briefWithMode, null, 2),
          tools: JSON.stringify(composer.describeTools(), null, 2),
          featureSummary: modes.modeSummary(mode, features),
          mode, locale: brief.locale
        });
        const response = await provider.complete({ system: prompts.getPrompt('system'), messages: [{ role: 'user', content: messages[1].content }], temperature: 0.35, maxTokens: 6000 });
        if (response.ok && response.json && response.json.scenes && response.json.scenes.length) {
          const script = Object.assign({ locale: brief.locale, mode, features, title: brief.title, logline: brief.logline, topic: brief.topic }, response.json);
          const compiledResult = planDirectorProject(briefWithMode, script, opts);
          if (compiledResult.validation && compiledResult.validation.ok) {
            result = compiledResult;
            llmInfo = { model: response.model, usage: response.usage, prompt: 'director', attempts: response.attempts };
          } else {
            llmInfo = { model: response.model, usage: response.usage, prompt: 'director', attempts: response.attempts, fallback: 'validation-failed' };
          }
        }
      } catch (error) {
        llmInfo = { error: String(error.message || error).slice(0, 200), fallback: 'deterministic' };
      }
    }
    if (!result) {
      if (mode === 'dialogue') result = planDialoguePrompt(briefWithMode, opts);
      else result = planVisualPrompt(briefWithMode, opts);
    }
    if (llmInfo) result.llm = llmInfo;
  }
  result.provider = { name: provider.name, model: provider.model, stats: provider.stats, mock: provider.name === 'mock' };
  if (result.story && !result.story.storyShape) {
    const sh = storyShapes.choose([brief.title, brief.topic, brief.rawPrompt, brief.logline].filter(Boolean).join(' '), { shape: brief.storyShape });
    result.story.storyShape = sh.id;
  }
  if (result.brief && result.story && result.story.storyShape) result.brief.storyShape = result.brief.storyShape || result.story.storyShape;
  return result;
}

function parseGuidance(input, options) {
  return normalize.normalizeContext(input, options || {});
}

// ---------- Content-policy prompt planners (no invented text/pop-ups) ----------

const PROMPT_SETTING_HINTS = [
  [/park|bench|tree|grass|پارک|نیمکت|درخت/i, 'park'],
  [/computer|office|desk|monitor|laptop|دفتر|کامپیوتر|میز کار/i, 'office'],
  [/caf[eé]|coffee|کافه|قهوه/i, 'cafe'],
  [/bedroom|bed\b|sleep|اتاق خواب|خواب/i, 'bedroom'],
  [/classroom|school|class|کلاس|مدرسه|درس/i, 'classroom'],
  [/library|book|کتابخانه|کتاب/i, 'library'],
  [/gym|workout|exercise|باشگاه|ورزش/i, 'gym'],
  [/beach|sea|ساحل|دریا/i, 'beach'],
  [/forest|woods|جنگل/i, 'forest'],
  [/mountain|کوه/i, 'mountain'],
  [/space|stars|فضا|ستاره/i, 'space'],
  [/street|city|road|خیابان|شهر/i, 'street'],
  [/home|house|room|خانه|اتاق/i, 'home'],
  [/kitchen|cook|آشپزخانه/i, 'kitchen']
];

const PROMPT_ACTION_HINTS = [
  [/walk|walking|پیاده|راه/i, 'walkTo'],
  [/run|running|دوید/i, 'runTo'],
  [/think|focus|habit|فکر|تمرکز|عادت/i, 'think'],
  [/sad|grief|غم|ناراحت/i, 'grieve'],
  [/happy|joy|celebrat|خوشحال|شاد|جشن/i, 'cheer'],
  [/angry|fight|عصبانی/i, 'react'],
  [/scared|fear|ترس/i, 'tremble'],
  [/read|book|مطالعه|کتاب/i, 'read'],
  [/computer|type|code|کامپیوتر|تایپ/i, 'type'],
  [/talk|speak|say|گفت|صحبت/i, 'gesture'],
  [/dance|رقص/i, 'dance'],
  [/search|find|جستجو/i, 'search'],
  [/listen|hear|گوش/i, 'listen']
];

function hintSetting(text, fallback) {
  for (const [re, setting] of PROMPT_SETTING_HINTS) if (re.test(String(text || ''))) return setting;
  return fallback || 'stage';
}

function hintActions(text) {
  const out = [];
  for (const [re, action] of PROMPT_ACTION_HINTS) if (re.test(String(text || '')) && !out.includes(action)) out.push(action);
  return out;
}

function sceneChapterTitle(locale, index, topic) {
  const clean = shortTopic(topic);
  return i18n.normalizeLocale(locale) === 'fa' ? ('صحنه ' + i18n.toLocaleDigits(index + 1, 'fa') + (clean ? ' — ' + clean : '')) : ('Scene ' + (index + 1) + (clean ? ' — ' + clean : ''));
}

function sceneMoodFor(shapeId, index, timeOfDay) {
  if (timeOfDay === 'night') return 'night';
  const map = {
    mystery: ['warm-evening', 'night', 'night'],
    'problem-solution': ['bright', 'clean', 'clean'],
    comparison: ['clean', 'clean', 'bright'],
    'myth-fact': ['clean', 'bright', 'clean'],
    journey: ['bright', 'warm-evening', 'bright'],
    adventure: ['bright', 'bright', 'warm-evening'],
    'day-in-life': ['bright', 'warm-evening', 'warm-evening'],
    'slice-of-life': ['bright', 'warm-evening', 'warm-evening'],
    dramatic: ['dramatic', 'dramatic', 'dramatic']
  };
  const arr = map[shapeId] || ['bright', 'warm-evening', 'bright'];
  return arr[index % arr.length];
}

function planVisualPrompt(brief, options) {
  const opts = options || {};
  const locale = i18n.normalizeLocale(brief.locale);
  const mode = modes.normalizeMode(brief.mode || 'explainer');
  const features = modes.resolveFeatures(mode, brief.features || {});
  const topic = brief.topic || brief.rawPrompt || brief.title || '';
  const raw = String(brief.rawPrompt || topic);
  const targetDuration = Math.max(4, Math.round(Number(brief.durationSec) || 30));
  const sceneCount = Math.max(1, Math.min(12, Math.round(targetDuration / 20) || 1));
  const durs = allocateInts(targetDuration, new Array(sceneCount).fill(1), 3);
  const baseSetting = hintSetting(raw + ' ' + (brief.title || ''), 'stage');
  const hints = hintActions(raw + ' ' + (brief.title || ''));
  const secondary = /(we|together|friend|دوست|با هم|همکار|گفتگو|dialogue)/i.test(raw);
  const weatherMatch = /rain|باران/i.test(raw) ? 'rain' : (/snow|برف/i.test(raw) ? 'snow' : null);
  const night = /night|شب/i.test(raw) ? 'night' : null;
  const propKind = propsReg.semanticEmblem(raw + ' ' + (brief.title || ''));
  const shape = storyShapes.choose(raw + ' ' + (brief.title || '') + ' ' + (brief.topic || ''), { shape: brief.storyShape });
  const castPick = narration.pickCastForText(raw + ' ' + (brief.title || '') + ' ' + (brief.topic || ''));
  const scenes = [];
  const chapters = [];
  const sentences = (raw.match(/[^.!?؟\n]+[.!?؟]?/g) || []).map((x) => x.trim()).filter((x) => x.length > 2);
  for (let i = 0; i < sceneCount; i++) {
    const id = 's' + String(i + 1).padStart(2, '0');
    const chapterTitle = sceneChapterTitle(locale, i, brief.title || topic);
    const builder = new composer.SceneBuilder({
      id, index: i, number: i + 1, chapterId: 'ch' + String(i + 1).padStart(2, '0'), chapterNumber: i + 1, chapterTitle,
      title: chapterTitle, summary: cleanLabel(brief.logline || brief.title || topic).slice(0, 220),
      duration: durs[i], locale, mode, features, topic,
      setting: baseSetting, weather: weatherMatch, timeOfDay: night,
      mood: sceneMoodFor(shape.id, i, night),
      storyShape: shape.id,
      environment: true, chrome: false, textless: !features.captions && !features.popups && !features.text,
      isFirst: i === 0,
      camera: { zoom: 1, push: 1.035 }
    });
    const leadName = locale === 'fa' ? castPick.leadNameFa : castPick.leadName;
    const lead = builder.addActor({ id: 'alex', castId: castPick.lead, name: leadName, role: 'lead', x: locale === 'fa' ? 1360 : 540, facing: locale === 'fa' ? -1 : 1, enter: false, height: castPick.leadHeight, expression: i === 0 ? 'calm' : 'focused' });
    let partner = null;
    if (secondary || (sceneCount > 1 && i % 2 === 1)) {
      partner = builder.addActor({ id: 'sam', castId: castPick.support, name: locale === 'fa' ? castPick.supportNameFa : castPick.supportName, role: 'support', x: locale === 'fa' ? 1000 : 940, facing: locale === 'fa' ? 1 : -1, height: castPick.supportHeight, enter: false });
    }
    if (propKind && propKind !== 'orb' && !['park', 'office', 'cafe', 'home'].includes(baseSetting)) {
      builder.addProp({ kind: propKind, scale: 0.85, z: 4 });
    }
    builder.act(lead.id, 'gesture', { at: 0.22, dur: 1.05, params: { style: 'open' }, description: (lead.name || lead.id) + ' opens the scene with a calm gesture.' });
    if (partner) builder.act(partner.id, 'lookAt', { at: 0.35, dur: 1.0, params: { target: lead.id }, description: (partner.name || partner.id) + ' turns toward ' + (lead.name || lead.id) + '.' });
    // Schedule varied causal actions across the scene without any invented on-screen text.
    const cycle = hints.length ? hints.concat(['gesture', 'lookAt', 'react', 'think', 'smile', 'reflect', 'nod', 'shrug', 'celebrate', 'pace']) : ['gesture', 'lookAt', 'react', 'think', 'smile', 'reflect', 'walkTo', 'shrug', 'pace', 'celebrate'];
    const styles = ['explain', 'open', 'consider', 'offer'];
    const exprs = ['curious', 'focused', 'happy', 'thinking', 'determined', 'surprised', 'relieved'];
    let last = 'enter';
    let last2 = 'enter';
    let t = 1.5;
    let ci = i * 3;
    while (t < durs[i] - 0.7) {
      let action = cycle[ci % cycle.length];
      let guard = 0;
      while ((action === last || action === last2) && guard < cycle.length) { ci++; action = cycle[ci % cycle.length]; guard++; }
      const actor = partner && ci % 4 === 3 ? partner : lead;
      let params = {};
      if (action === 'gesture') params.style = styles[ci % styles.length];
      else if (action === 'react') params.expression = exprs[ci % exprs.length];
      else if (action === 'lookAt' || action === 'point') {
        if (partner && actor === lead) params.target = partner.id;
        else if (partner) params.target = lead.id;
        else params.x = lead.start.x + (lead.start.facing || 1) * 150, params.y = 480;
      } else if (action === 'walkTo' || action === 'runTo') {
        const base = actor === lead ? lead.start.x : partner.start.x;
        params.x = util.clamp(base + (actor.start.facing || 1) * (ci % 2 ? -80 : 80), 220, 1700);
      } else if (action === 'pace') {
        params = { distance: 100, direction: ci % 2 ? -1 : 1 };
      }
      builder.act(actor.id, action, { at: t, dur: 1.25, params, description: (actor.name || actor.id) + ' ' + action + 's to carry the visual story.' });
      last2 = last; last = action;
      t += 2.05;
      ci++;
    }
    // Requested text only: use the user's own prompt sentences, never invented copy.
    if (features.captions || features.text) {
      const line = sentences.length ? sentences[Math.min(i, sentences.length - 1)] : raw.slice(0, 120);
      const clean = sanitize.sanitizeText(line).text || line;
      if (clean) {
        const pop = mode === 'animation';
        builder.textCue(clean, {
          role: pop ? 'keyword' : 'explanation', layout: pop ? 'pop' : 'auto',
          start: 0.55, end: Math.max(1.8, durs[i] - 0.35)
        });
      }
    }
    if (features.popups && i === 0 && sentences.length) {
      const clean = sanitize.sanitizeText(shortTopic(sentences[0])).text || shortTopic(sentences[0]);
      if (clean) builder.popText(clean, { at: 0.3, dur: Math.min(2.6, durs[i] * 0.35) });
    }
    const scene = builder.build();
    scene.duration = durs[i];
    scene.textless = !scene.text.length && !scene.dialogue.length && !scene.presentation.some((p) => p.type === 'popText' || p.title || p.body || p.text);
    scenes.push(scene);
    chapters.push({
      id: scene.chapterId, title: chapterTitle, hook: cleanLabel(brief.logline || brief.title || topic).slice(0, 180),
      summary: chapterTitle, beats: [chapterTitle], payoff: cleanLabel(brief.topic || topic).slice(0, 180),
      transitionOut: 'fade', sceneIds: [id], durationSec: durs[i], guideSceneId: null
    });
  }
  const story = {
    schemaVersion: 1,
    title: brief.title || L(locale, 'Silent Visual Story', 'روایت بصری بی‌صدا'),
    thesis: brief.logline || '', hook: chapters[0].hook, throughline: brief.logline || '', motifs: [],
    characters: [{ id: 'alex', castId: castPick.lead, name: locale === 'fa' ? castPick.leadNameFa : castPick.leadName, role: 'lead', height: castPick.leadHeight, accessories: { scarf: false, hair: true, bag: false } }],
    acts: [{ id: 'act1', title: L(locale, 'Act I', 'پرده اول'), goal: brief.logline || '', durationSec: targetDuration, chapters }],
    castStatePlan: [{ castId: castPick.lead, height: castPick.leadHeight, accessories: { scarf: false, hair: true, bag: false } }],
    props: [], locations: [baseSetting], continuityNotes: [], reconciliation: null, blueprint: 'visual-prompt', storyShape: shape.id, moodProfile: sceneMoodFor(shape.id, 0, night)
  };
  return finalizePlan(brief, story, scenes, { assetsBase: opts.assetsBase, projectDir: opts.projectDir });
}

function extractDialogueLines(rawPrompt) {
  const raw = String(rawPrompt || '').trim();
  const lines = [];
  const quoteRe = /[«“"]([^«»“”"]{2,220})[»”"]/g;
  let m;
  while ((m = quoteRe.exec(raw))) lines.push({ text: m[1].trim() });
  if (lines.length) return lines;
  const nameRe = /(^|[\n\r]|[.!?؟]\s+|\s{2,})(?![\u0660-\u0669\u06F0-\u06F9])([A-Za-z\u0600-\u06FF][A-Za-z\u0600-\u06FF _.-]{0,23}?)\s*[:：](?:\s+|$)/g;
  const marks = [];
  let nm;
  while ((nm = nameRe.exec(raw))) {
    marks.push({ start: nm.index + nm[1].length, nameEnd: nm.index + nm[0].length, speaker: nm[2].trim() });
  }
  const named = [];
  for (let i = 0; i < marks.length; i++) {
    const nextStart = i + 1 < marks.length ? marks[i + 1].start : raw.length;
    const text = raw.slice(marks[i].nameEnd, nextStart).trim().replace(/\s+$/, '');
    if (text) named.push({ speaker: marks[i].speaker, text });
  }
  if (named.length) return named;
  const sentences = (raw.match(/[^.!?؟\n]+[.!?؟]?/g) || []).map((s) => s.trim()).filter((s) => s.length > 1);
  if (sentences.length) return sentences.map((t) => ({ text: t }));
  return [{ text: raw || '…' }];
}

function planDialoguePrompt(brief, options) {
  const opts = options || {};
  const locale = i18n.normalizeLocale(brief.locale);
  const mode = 'dialogue';
  const features = modes.resolveFeatures(mode, brief.features || {});
  const raw = String(brief.rawPrompt || brief.prompt || brief.topic || '');
  const lines = extractDialogueLines(raw);
  const setting = hintSetting(raw, 'stage');
  const shape = storyShapes.choose(raw + ' ' + (brief.title || ''), { shape: brief.storyShape });
  const castPick = narration.pickCastForText(raw + ' ' + (brief.title || ''));
  const speakerNames = [];
  for (const l of lines) if (l.speaker && !speakerNames.includes(l.speaker)) speakerNames.push(l.speaker);
  const actorDefs = [
    { id: 'alex', castId: castPick.lead, name: speakerNames[0] || (locale === 'fa' ? castPick.leadNameFa : castPick.leadName), role: 'lead', x: locale === 'fa' ? 1360 : 540, facing: locale === 'fa' ? -1 : 1, height: castPick.leadHeight },
    { id: 'sam', castId: castPick.support, name: speakerNames[1] || (locale === 'fa' ? castPick.supportNameFa : castPick.supportName), role: 'support', x: locale === 'fa' ? 980 : 960, facing: locale === 'fa' ? 1 : -1, height: castPick.supportHeight }
  ];
  const scenes = [];
  const chapters = [];
  const groups = [];
  let g = [];
  let gDur = 0;
  for (const l of lines) {
    const hold = timing.holdForText(sanitize.sanitizeText(l.text).text || l.text, locale, { pause: 0.15, speedFactor: 1.02 });
    if (g.length && (gDur + hold > 26 || g.length >= 6)) { groups.push(g); g = []; gDur = 0; }
    g.push(l); gDur += hold + 0.24;
  }
  if (g.length) groups.push(g);
  let total = 0;
  for (let si = 0; si < groups.length; si++) {
    const group = groups[si];
    const id = 's' + String(si + 1).padStart(2, '0');
    const chapterTitle = sceneChapterTitle(locale, si, brief.title || '');
    const builder = new composer.SceneBuilder({
      id, index: si, number: si + 1, chapterId: 'ch' + String(si + 1).padStart(2, '0'), chapterNumber: si + 1, chapterTitle,
      title: chapterTitle, summary: group[0].text.slice(0, 180), locale, mode, features, topic: brief.topic || '',
      setting, mood: sceneMoodFor(shape.id, si, brief.timeOfDay || null), storyShape: shape.id, environment: true, chrome: false, textless: false, isFirst: si === 0, camera: { zoom: 1, push: 1.032 }
    });
    const actors = actorDefs.slice(0, group.length > 1 ? 2 : 1).map((a) => builder.addActor(Object.assign({}, a, { enter: false })));
    actors.forEach((a, ai) => builder.act(a.id, ai === 0 ? 'gesture' : 'lookAt', { at: 0.18 + ai * 0.25, dur: 1.0, params: ai === 0 ? { style: 'open' } : { target: actors[0].id }, description: (a.name || a.id) + ' settles into the conversation.' }));
    let cursor = 1.25;
    const nameToId = {};
    actorDefs.forEach((a) => { nameToId[a.name] = a.id; });
    for (let li = 0; li < group.length; li++) {
      const line = group[li];
      const clean = sanitize.sanitizeText(line.text).text || line.text;
      const speaker = line.speaker ? (nameToId[line.speaker] || (li % 2 === 0 ? actors[0].id : actors[Math.min(1, actors.length - 1)].id)) : (li % 2 === 0 ? actors[0].id : actors[Math.min(1, actors.length - 1)].id);
      const hold = timing.holdForText(clean, locale, { pause: 0.15, speedFactor: 1.02 });
      const bubble = builder.say(speaker, clean, { at: cursor, dur: hold, style: 'box' });
      const other = actors.find((a) => a.id !== speaker);
      builder.act(speaker, li % 3 === 0 ? 'gesture' : (li % 3 === 1 ? 'point' : 'reflect'), { at: cursor + 0.12, dur: Math.min(1.4, hold), params: li % 3 === 0 ? { style: li % 2 ? 'open' : 'explain' } : {}, description: (speaker || 'Speaker') + ' speaks.' });
      if (other) builder.act(other.id, li % 2 === 0 ? 'nod' : 'react', { at: cursor + Math.min(hold * 0.55, 1.0), dur: 0.9, params: li % 2 === 0 ? { times: 1 } : { expression: li % 3 === 0 ? 'curious' : 'happy' }, description: (other.id || 'Listener') + ' reacts to the line.' });
      if (features.captions) builder.textCue(clean, { start: cursor, end: cursor + hold, role: 'explanation', layout: 'auto' });
      cursor += hold + 0.24;
    }
    const duration = Math.max(3, Math.ceil((cursor + 0.55) * 10) / 10);
    const scene = builder.build();
    scene.duration = duration;
    for (const c of scene.camera.keyframes || []) if (c.at > duration) c.at = duration;
    scenes.push(scene);
    total += duration;
    chapters.push({ id: scene.chapterId, title: chapterTitle, hook: group[0].text.slice(0, 180), summary: chapterTitle, beats: group.map((x) => x.text.slice(0, 80)), payoff: group[group.length - 1].text.slice(0, 180), transitionOut: 'fade', sceneIds: [id], durationSec: duration, guideSceneId: null });
  }
  const totalInt = Math.max(1, Math.ceil(total));
  const diff = Math.max(0, Math.round((totalInt - total) * 100) / 100);
  if (diff > 0 && scenes.length) {
    const last = scenes[scenes.length - 1];
    last.duration = Math.round((last.duration + diff) * 100) / 100;
    for (const c of last.camera.keyframes || []) if (c.at > last.duration - diff + 0.001) c.at = last.duration;
    chapters[chapters.length - 1].durationSec = last.duration;
  }
  const story = {
    schemaVersion: 1,
    storyShape: shape.id,
    title: brief.title || L(locale, 'A Conversation', 'یک گفتگو'),
    thesis: brief.logline || '', hook: chapters[0] ? chapters[0].hook : '', throughline: brief.logline || '', motifs: [],
    characters: actorsMeta(actorDefs, locale),
    acts: [{ id: 'act1', title: L(locale, 'Act I', 'پرده اول'), goal: brief.logline || '', durationSec: totalInt, chapters }],
    castStatePlan: actorsMeta(actorDefs, locale).map((c) => ({ castId: c.castId, height: c.height, accessories: c.accessories })),
    props: [], locations: [setting], continuityNotes: [], reconciliation: null, blueprint: 'dialogue-prompt', mode, features
  };
  const nextBrief = Object.assign({}, brief, { durationSec: totalInt, mode, features });
  const fin = finalizePlan(nextBrief, story, scenes, { assetsBase: opts.assetsBase, projectDir: opts.projectDir });
  fin.brief = nextBrief;
  return fin;
}

function actorsMeta(defs, locale) {
  return defs.map((a) => ({ id: a.id, castId: a.id, name: a.name, role: a.role, height: a.height || 360, accessories: { scarf: false, hair: true, bag: false } }));
}

function planDirectorProject(brief, script, options) {
  const opts = options || {};
  const result = composer.compileDirector(script, { locale: brief.locale, mode: brief.mode || (script && script.mode), features: brief.features, theme: brief.theme || opts.theme, format: script.format || script.ratio || script.resolution || (brief.resolution && brief.resolution.width && brief.resolution.height ? brief.resolution : null) });
  const duration = result.scenes.reduce((n, s) => n + s.duration, 0);
  const sceneFormat = result.format || (brief.resolution && brief.resolution.width && brief.resolution.height ? brief.resolution : null);
  const nextBrief = Object.assign({}, brief, {
    durationSec: Math.max(1, Math.round(duration)),
    ratio: sceneFormat ? (sceneFormat.ratio || brief.ratio) : brief.ratio,
    resolution: sceneFormat ? { width: sceneFormat.width, height: sceneFormat.height } : brief.resolution,
    title: brief.title || result.title,
    topic: brief.topic || result.topic,
    locale: result.locale,
    mode: result.mode,
    features: result.features,
    theme: result.theme || brief.theme,
    stylePack: result.theme || brief.stylePack
  });
  const fin = finalizePlan(nextBrief, result.story, result.scenes, { assetsBase: opts.assetsBase || opts.projectDir, projectDir: opts.projectDir, director: { script: result.script, warnings: result.warnings } });
  fin.brief = nextBrief;
  fin.director = { warnings: result.warnings, mode: result.mode, features: result.features };
  return fin;
}

function planNarrationProject(brief, sourceText, options) {
  const opts = options || {};
  const built = narration.buildNarrationScenes(brief, sourceText, { locale: brief.locale, features: brief.features, captions: opts.captions, emphasis: opts.emphasis, wordReveal: opts.wordReveal, timing: opts.timing });
  const nextBrief = Object.assign({}, brief, {
    durationSec: built.narration.estimatedDurationSec,
    locale: built.locale,
    mode: brief.mode || 'explainer',
    features: built.features,
    narration: built.narration
  });
  const fin = finalizePlan(nextBrief, built.story, built.scenes, { assetsBase: opts.assetsBase || opts.projectDir, projectDir: opts.projectDir, narration: built.narration });
  fin.brief = nextBrief;
  fin.narration = built.narration;
  return fin;
}

module.exports = {
  planProject, planPrompt, planVisualPrompt, planDialoguePrompt, planDirectorProject, planNarrationProject, planContextGuide,
  planGuidance: planPrompt, parseGuidance,
  buildPromptScene, buildGuideScene, buildExpansionLines, finalizePlan, applyDirections,
  guidePresentationRects, localizedPuzzlePieces, allocateInts, addMotionFillers, fitChunks, scheduleCuesLocalized, pickSub, localizedGuideSceneName
};
