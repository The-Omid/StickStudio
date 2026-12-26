'use strict';

const util = require('./util');
const i18n = require('./i18n');
const timing = require('./timing');
const modes = require('./modes');
const sanitize = require('./review/sanitize-text');
const locations = require('./locations');
const { SceneBuilder } = require('./composer');

const KEYWORDS = {
  verbs: [
    [/walk|walks|walking|stroll|پیاده|راه می‌روم|راه رفتم|قدم می‌زنم/i, 'walkTo'],
    [/run|running|دوید|می‌دوم/i, 'runTo'],
    [/read|reading|book|کتاب|مطالعه/i, 'read'],
    [/writ|writing|note|نوشت|یادداشت/i, 'write'],
    [/think|thinking|wonder|فکر|پنداشتم/i, 'think'],
    [/smil|happy|joy|خندید|لبخند|شاد/i, 'smile'],
    [/sad|grief|tear|cry|غم|ناراحت|گریه/i, 'grieve'],
    [/excit|cheer|yay|هیجان|ذوق/i, 'cheer'],
    [/afraid|scared|fear|ترس|می‌ترسم/i, 'tremble'],
    [/angry|annoyed|عصبانی|کلافه/i, 'react'],
    [/coffee|tea|drink|قهوه|چای|نوشید/i, 'drink'],
    [/eat|lunch|dinner|breakfast|غذا|ناهار|صبحانه/i, 'eat'],
    [/listen|hear|گوش|شنید/i, 'listen'],
    [/search|look for|find|جستجو|پیدا/i, 'search'],
    [/celebrate|party|جشن|جشن گرفت/i, 'celebrate'],
    [/wave|hello|hi\b|سلام/i, 'wave'],
    [/point|اشاره/i, 'point'],
    [/type|typing|keyboard|تایپ|کیبورد/i, 'type'],
    [/dance|رقص/i, 'dance'],
    [/stretch|کشش/i, 'stretch'],
    [/clap|تشویق/i, 'clap'],
    [/reflect|pause|آرام|تأمل/i, 'reflect'],
    [/pace|back and forth|رفت و برگشت/i, 'pace'],
    [/sleep|tired|خواب|خسته/i, 'sleep'],
    [/wake|بیدار/i, 'wake'],
    [/jump|پرید|پرش/i, 'jump'],
    [/shrug|شانه/i, 'shrug'],
    [/look|see|watch|نگاه|دیدم/i, 'lookAt']
  ],
  settings: [
    [/park|bench|tree|grass|پارک|نیمکت|درخت|چمن/i, 'park'],
    [/office|computer|desk|monitor|workstation|دفتر کار|دفترکار|کامپیوتر|میز کار|مانیتور/i, 'office'],
    [/caf[eé]|coffee shop|کافه|قهوه‌خانه/i, 'cafe'],
    [/bedroom|bed\b|sleep|اتاق خواب|تخت/i, 'bedroom'],
    [/classroom|class\b|school|درس|کلاس|مدرسه|معلم/i, 'classroom'],
    [/library|bookshelf|کتابخانه/i, 'library'],
    [/kitchen|cook|آشپزخانه|آشپزی/i, 'kitchen'],
    [/gym|workout|exercise|باشگاه|ورزش/i, 'gym'],
    [/beach|sea|ocean|ساحل|دریا/i, 'beach'],
    [/forest|woods|جنگل/i, 'forest'],
    [/mountain|hike|کوه/i, 'mountain'],
    [/street|city|road|خیابان|شهر|کوچه/i, 'street'],
    [/space|stars|planet|فضا|ستاره|سیاره/i, 'space'],
    [/home|house|room|خانه|اتاق/i, 'home']
  ],
  weather: [[/rain|باران|بارانی/i, 'rain'], [/snow|برف/i, 'snow'], [/night|شب/i, 'night']]
};

function stripMarkdown(text) {
  let out = String(text || '').replace(/\r\n?/g, '\n');
  out = out.replace(/```[\s\S]*?```/g, (m) => m.replace(/```[a-z]*\n?/gi, '').replace(/```/g, ''));
  out = out.replace(/^\s{0,3}#{1,6}\s+/, '');
  out = out.replace(/^\s*[-*•]\s+/, '');
  out = out.replace(/^\s*\d+[.)]\s+/, '');
  out = out.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/__([^_]+)__/g, '$1');
  out = out.replace(/`([^`]+)`/g, '$1');
  out = out.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  return out.replace(/[ \t]+/g, ' ').trim();
}

function parseSource(text) {
  const rawLines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const sections = [];
  let current = { heading: '', paragraphs: [] };
  let buffer = [];
  const flushPara = () => {
    const p = buffer.join(' ').replace(/\s+/g, ' ').trim();
    if (p) current.paragraphs.push(p);
    buffer = [];
  };
  const flushSection = () => {
    flushPara();
    if (current.heading || current.paragraphs.length) sections.push(current);
    current = { heading: '', paragraphs: [] };
  };
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const hm = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (hm) {
      flushSection();
      current = { heading: stripMarkdown(hm[2]), paragraphs: [] };
      continue;
    }
    const trimmed = line.trim();
    if (!trimmed) { if (buffer.length) flushPara(); continue; }
    const isList = /^\s*(?:[-*•]|\d+[.)])\s+/.test(line);
    if (isList) { if (buffer.length) flushPara(); buffer.push(stripMarkdown(line)); }
    else buffer.push(stripMarkdown(line));
  }
  flushSection();
  if (!sections.length) {
    const paras = String(text || '').split(/\n\s*\n+/).map((p) => stripMarkdown(p)).filter(Boolean);
    if (paras.length) sections.push({ heading: '', paragraphs: paras });
  }
  return sections;
}

function sentenceSplit(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const out = [];
  let cur = '';
  for (let i = 0; i < clean.length; i++) {
    cur += clean[i];
    const ch = clean[i];
    if (/[.!?؟…]/.test(ch)) {
      let j = i + 1;
      while (j < clean.length && /[.!?؟…"'»)\]]/.test(clean[j])) { cur += clean[j]; j++; i = j - 1; }
      const next = clean[j];
      if (!next || /\s/.test(next)) { out.push(cur.trim()); cur = ''; }
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}

function clausePieces(sentence) {
  // Split at clause punctuation while keeping every character.
  const out = [];
  let cur = '';
  for (let i = 0; i < sentence.length; i++) {
    cur += sentence[i];
    if (/[،,؛;:—–]/.test(sentence[i])) {
      const next = sentence[i + 1];
      if (!next || /\s/.test(next)) { out.push(cur.trim()); cur = ''; }
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}

function chunkText(text, locale) {
  const loc = i18n.getLocale(locale);
  const maxWords = loc.code === 'fa' ? 14 : 16;
  const sentences = sentenceSplit(text);
  const chunks = [];
  let buf = '';
  const pushBuf = () => { if (buf.trim()) chunks.push(buf.trim()); buf = ''; };
  const addSentence = (sentence) => {
    const candidate = buf ? buf + ' ' + sentence : sentence;
    if (!buf || i18n.wordCount(candidate) <= maxWords) buf = candidate;
    else { pushBuf(); buf = sentence; }
  };
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/).filter(Boolean);
    if (words.length <= maxWords) { addSentence(sentence); continue; }
    pushBuf();
    const pieces = clausePieces(sentence);
    if (pieces.length > 1) {
      let group = '';
      for (const piece of pieces) {
        const pw = piece.split(/\s+/).filter(Boolean).length;
        const cand = group ? group + ' ' + piece : piece;
        if (pw <= maxWords && i18n.wordCount(cand) <= maxWords) { group = cand; }
        else {
          if (group) chunks.push(group.trim());
          group = '';
          if (pw <= maxWords) group = piece;
          else {
            const ws = piece.split(/\s+/).filter(Boolean);
            for (let i = 0; i < ws.length; i += maxWords) chunks.push(ws.slice(i, i + maxWords).join(' '));
          }
        }
      }
      if (group) chunks.push(group.trim());
    } else {
      for (let i = 0; i < words.length; i += maxWords) chunks.push(words.slice(i, i + maxWords).join(' '));
    }
  }
  pushBuf();
  return chunks;
}

function cueHold(text, locale) {
  const loc = i18n.getLocale(locale);
  const rate = loc.wordsPerMinute / 60;
  const words = Math.max(1, i18n.wordCount(text));
  const base = words / rate * 1.12 + 0.55;
  return util.clamp(base, loc.code === 'fa' ? 1.9 : 1.7, 8.5);
}

function detectSetting(text) {
  let best = null;
  let score = 0;
  for (const [re, setting] of KEYWORDS.settings) {
    const hits = (String(text || '').match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')) || []).length;
    if (hits > score) { score = hits; best = setting; }
  }
  return best || 'stage';
}

function detectWeather(text) {
  let weather = null;
  let timeOfDay = null;
  for (const [re, w] of KEYWORDS.weather) {
    if (re.test(text)) { if (w === 'rain' || w === 'snow') weather = w; else timeOfDay = w; }
  }
  return { weather, timeOfDay };
}

function detectAction(text, lastAction) {
  for (const [re, action] of KEYWORDS.verbs) {
    if (re.test(text)) {
      if (action === lastAction) continue;
      return action;
    }
  }
  const fallback = ['gesture', 'lookAt', 'reflect', 'nod', 'smile', 'shrug', 'think', 'gesture', 'lookAt', 'react'];
  for (const action of fallback) if (action !== lastAction) return action;
  return 'gesture';
}

function hasSecondCharacter(text) {
  return /\b(we|us|our|friend|friends|together|colleague|partner|brother|sister|mother|father|two of us|they)\b|ما |دوست|با هم|همکار|برادر|خواهر|مادر|پدر|آن‌ها|آنها/i.test(String(text || ''));
}

function buildNarrationScenes(brief, sourceText, options) {
  const opts = options || {};
  const locale = i18n.normalizeLocale(opts.locale || (brief && brief.locale) || 'en');
  const mode = 'explainer';
  const features = modes.resolveFeatures(mode, Object.assign({}, { captions: true }, opts.features || (brief && brief.features) || {}));
  // narration-first always displays the narration as captions unless explicitly disabled
  if (opts.captions === false || (brief && brief.features && brief.features.captions === false)) features.captions = false;
  const sections = parseSource(sourceText);
  if (!sections.length) throw new Error('narration: no readable source text');

  // Build continuous cue stream with section boundaries preserved.
  const cueUnits = [];
  for (const sec of sections) {
    const sectionText = sec.paragraphs.join(' ');
    const chunks = chunkText(sectionText, locale);
    for (const chunk of chunks) {
      const clean = sanitize.sanitizeText(chunk).text || chunk;
      cueUnits.push({ text: clean, section: sec, sectionText, hold: cueHold(clean, locale) });
    }
  }
  if (!cueUnits.length) throw new Error('narration: no readable sentences');

  // Group cues into scenes. Never reorder and never drop text.
  const scenesPlan = [];
  let cur = null;
  const newScene = (sec) => {
    cur = { heading: sec.heading || '', sectionText: sec.paragraphs.join(' '), cues: [], setting: detectSetting(sec.heading + ' ' + sec.paragraphs.join(' ')) };
    scenesPlan.push(cur);
  };
  for (let i = 0; i < cueUnits.length; i++) {
    const unit = cueUnits[i];
    const newSection = !cur || (unit.section !== cur.sectionRef && unit.section.heading) || (unit.section !== cur.sectionRef && cur.cues.length);
    const shouldSplit = !cur || (unit.section !== cur.sectionRef) || (cur.cues.reduce((n, c) => n + c.hold, 0) > 26 && cur.cues.length >= 2);
    if (shouldSplit) {
      newScene(unit.section);
      cur.sectionRef = unit.section;
    }
    cur.cues.push(unit);
  }
  // Drop empty scenes
  const plans = scenesPlan.filter((p) => p.cues.length);
  let sceneIndex = 0;
  const scenes = [];
  const storyChapters = [];
  let total = 0;
  for (let pi = 0; pi < plans.length; pi++) {
    const plan = plans[pi];
    const firstUnit = plan.cues[0];
    const sceneText = plan.cues.map((c) => c.text).join(' ');
    const setting = detectSetting((plan.heading || '') + ' ' + sceneText + ' ' + plan.sectionText);
    const second = hasSecondCharacter(sceneText + ' ' + (plan.heading || ''));
    const weather = detectWeather(sceneText + ' ' + (plan.heading || ''));
    const sceneId = 's' + String(pi + 1).padStart(2, '0');
    const headingTitle = plan.heading || (locale === 'fa' ? 'بخش ' + i18n.toLocaleDigits(pi + 1, 'fa') : 'Part ' + (pi + 1));
    const builder = new SceneBuilder({
      id: sceneId, index: pi, number: pi + 1,
      chapterId: 'ch' + String(pi + 1).padStart(2, '0'),
      chapterNumber: pi + 1, chapterTitle: plan.heading || headingTitle,
      title: headingTitle,
      summary: plan.heading ? plan.heading : firstUnit.text.slice(0, 160),
      locale, mode, features: Object.assign({}, features, { captions: features.captions }),
      thread: true,
      setting, weather: weather.weather, timeOfDay: weather.timeOfDay,
      environment: true, chrome: false, textless: false,
      isFirst: pi === 0
    });
    builder.setSetting(setting, { weather: weather.weather, timeOfDay: weather.timeOfDay });
    const lead = builder.addActor({ id: 'alex', name: locale === 'fa' ? 'الکس' : 'Alex', role: 'lead', x: locale === 'fa' ? 1360 : 560, facing: locale === 'fa' ? -1 : 1, enter: false });
    let support = null;
    if (second) {
      support = builder.addActor({ id: 'sam', name: locale === 'fa' ? 'سارا' : 'Sam', role: 'support', x: locale === 'fa' ? 1000 : 960, facing: locale === 'fa' ? 1 : -1, height: 345, enter: false });
    }
    // Build cue timing. Lead time 0.55s, cue-to-cue gap 0.18s.
    let cursor = 0.55;
    const cueEnds = [];
    if (features.captions) {
      for (const unit of plan.cues) {
        const start = Math.round(cursor * 1000) / 1000;
        const end = Math.round((start + unit.hold) * 1000) / 1000;
        builder.textCue(unit.text, {
          id: sceneId + '-cue-' + (cueEnds.length + 1), role: 'explanation', layout: 'auto',
          start, end, emphasis: opts.emphasis || []
        });
        cueEnds.push({ start, end, text: unit.text });
        cursor = end + 0.18;
      }
    } else {
      // captions disabled: still derive timing from the narration content (visual pacing only)
      for (const unit of plan.cues) {
        const start = cursor;
        const end = start + unit.hold;
        cueEnds.push({ start, end, text: unit.text });
        cursor = end + 0.18;
      }
    }
    const contentEnd = Math.max(1.2, cursor - 0.18 + 0.5);
    const duration = Math.round(contentEnd * 100) / 100;
    // Actor entrance + keyword actions across the timeline (light, readable visuals)
    builder.act(lead.id, 'gesture', {
      at: 0.2, dur: 1.1, params: { style: 'open' },
      description: (lead.name || lead.id) + ' opens the scene with a gentle gesture.'
    });
    if (support) {
      builder.act(support.id, 'lookAt', {
        at: 0.35, dur: 1.0, params: { target: lead.id },
        description: (support.name || support.id) + ' looks toward ' + (lead.name || lead.id) + '.'
      });
    }
    let lastAction = 'gesture';
    const fillers = ['lookAt', 'reflect', 'nod', 'gesture', 'think', 'smile', 'shrug', 'listen'];
    let fillIdx = 0;
    for (let ci = 0; ci < cueEnds.length; ci++) {
      const cue = cueEnds[ci];
      const keywordAction = detectAction(cue.text, lastAction);
      const useAction = keywordAction === 'runTo' ? 'runTo' : (keywordAction === 'walkTo' ? 'walkTo' : keywordAction);
      const actor = support && ci % 3 === 2 ? support.id : lead.id;
      let tCursor = Math.max(0.9, cue.start + 0.15);
      let first = true;
      while (tCursor < cue.end - 0.35) {
        let action = useAction;
        if (!first) {
          action = fillers[fillIdx++ % fillers.length];
          if (action === lastAction) action = fillers[fillIdx++ % fillers.length];
        }
        first = false;
        const params = {};
        if (action === 'walkTo' || action === 'runTo') {
          const curX = actor === lead.id ? lead.start.x : support.start.x;
          const dir = (ci % 2 === 0 ? 1 : -1) * (lead.start.facing || 1);
          params.x = util.clamp(curX + dir * 90, 220, 1700);
        } else if (action === 'react') params.expression = /angry|عصبانی/i.test(cue.text) ? 'angry' : 'surprised';
        else if (action === 'gesture') params.style = first ? (ci % 2 ? 'explain' : 'open') : 'consider';
        else if (action === 'lookAt') {
          if (support && actor === lead.id) params.target = support.id;
          else if (support) params.target = lead.id;
          else { params.x = lead.start.x + (lead.start.facing || 1) * 150; params.y = 480; }
        } else if (action === 'react') params.expression = /angry|عصبانی/i.test(cue.text) ? 'angry' : 'curious';
        const dur = Math.min(1.6, Math.max(0.75, cue.end - tCursor - 0.15));
        const beat = builder.act(actor, action, { at: tCursor, dur, params, description: 'Visual beat for: ' + cue.text.slice(0, 70) });
        if (beat) lastAction = beat.action;
        tCursor += 2.0;
      }
      if (ci === cueEnds.length - 1 && tCursor < cue.end - 0.1) {
        const beat = builder.act(lead.id, 'reflect', { at: tCursor, dur: 0.9, description: 'The lead settles with the thought.' });
        if (beat) lastAction = beat.action;
      }
    }
    // pop-ups only when explicitly requested: use source heading verbatim (never invent text)
    if (features.popups && plan.heading) {
      builder.popText(plan.heading, { at: 0.35, dur: Math.min(2.6, Math.max(1.5, duration * 0.25)), align: locale === 'fa' ? 'right' : 'left', role: undefined });
    }
    // Light cinematic shot grammar: open wide/medium, then move closer to the
    // lead's face/expression for the heart of the section. All overlays stay
    // in screen space and the layout/validation gates check every move.
    const shotAt = Math.min(Math.max(2.2, duration - 2.4), Math.max(2.0, duration * 0.45));
    if (duration >= 6.5) {
      const opening = support ? { shot: 'twoShot', at: 0.08, move: 0.8 } : { shot: 'medium', target: lead.id, at: 0.08, move: 0.8 };
      const closer = { shot: support ? 'medium' : 'mediumCloseUp', target: lead.id, at: Math.round(shotAt * 100) / 100, move: 1.15 };
      builder.camera({ shots: [opening, closer] });
    } else {
      builder.camera({ zoom: 1.0, push: 1.03 });
    }
    const scene = builder.build();
    scene.duration = duration;
    if (scene.camera && scene.camera.keyframes && scene.camera.keyframes.length) {
      scene.camera.keyframes[scene.camera.keyframes.length - 1].at = duration;
    }
    // Keep cues and actions clamped to exact planned duration
    for (const b of scene.beats) {
      b.at = util.clamp(b.at, 0, Math.max(0, duration - 0.25));
      b.dur = Math.min(b.dur, Math.max(0.2, duration - b.at - 0.04));
    }
    for (const c of scene.text) { c.start = util.clamp(c.start, 0, Math.max(0, duration - 0.55)); c.end = util.clamp(c.end, c.start + 0.45, duration - 0.05); }
    for (const p of scene.presentation) { p.at = util.clamp(p.at, 0, Math.max(0, duration - 0.6)); if (p.dur !== undefined) p.dur = Math.min(p.dur, Math.max(0.5, duration - p.at - 0.05)); }
    scenes.push(scene);
    storyChapters.push({
      id: scene.chapterId, title: plan.heading || headingTitle,
      hook: firstUnit.text.slice(0, 180), summary: plan.heading || firstUnit.text.slice(0, 200),
      beats: cueEnds.slice(0, 4).map((c) => c.text.slice(0, 90)),
      payoff: (cueEnds[cueEnds.length - 1] || firstUnit).text.slice(0, 180),
      transitionOut: 'fade', sceneIds: [scene.id], durationSec: duration, guideSceneId: null
    });
    total += duration;
    sceneIndex++;
  }
  // Round total to the next whole second by extending the last scene tail.
  const target = Math.max(2, Math.ceil(total));
  const diff = Math.max(0, Math.round((target - total) * 100) / 100);
  if (diff > 0 && scenes.length) {
    const lastScene = scenes[scenes.length - 1];
    const old = lastScene.duration;
    const nextDur = Math.round((old + diff) * 100) / 100;
    const cam = lastScene.camera && lastScene.camera.keyframes ? lastScene.camera.keyframes[lastScene.camera.keyframes.length - 1] : null;
    if (cam) cam.at = nextDur;
    const fx = lastScene.effects || [];
    for (const e of fx) e.dur = Math.min(e.dur, Math.max(0.2, nextDur - e.at));
    lastScene.duration = nextDur;
    storyChapters[storyChapters.length - 1].durationSec = nextDur;
    total = target;
  }
  const chars = [{ id: 'alex', castId: 'alex', name: locale === 'fa' ? 'الکس' : 'Alex', role: 'lead', height: 360, accessories: { scarf: false, hair: true, bag: false } }];
  if (scenes.some((s) => s.actors.some((a) => a.id === 'sam'))) chars.push({ id: 'sam', castId: 'sam', name: locale === 'fa' ? 'سارا' : 'Sam', role: 'support', height: 345, accessories: { scarf: false, hair: true, bag: false } });
  const story = {
    schemaVersion: 1,
    title: (brief && brief.title) || (sections[0] && sections[0].heading) || (locale === 'fa' ? 'روایت' : 'Narration'),
    thesis: (brief && brief.logline) || (sections[0] && sections[0].heading) || '',
    hook: (storyChapters[0] && storyChapters[0].hook) || '',
    throughline: (brief && brief.logline) || '',
    motifs: [],
    characters: chars,
    acts: [{
      id: 'act1', title: locale === 'fa' ? 'پرده اول' : 'Act I', goal: (brief && brief.logline) || '',
      durationSec: total, chapters: storyChapters
    }],
    castStatePlan: chars.map((c) => ({ castId: c.castId, height: c.height, accessories: c.accessories })),
    props: Array.from(new Set(scenes.flatMap((s) => s.props.filter((p) => !p.environment).map((p) => p.kind)))),
    locations: Array.from(new Set(scenes.map((s) => s.setting))),
    continuityNotes: [],
    reconciliation: null,
    blueprint: 'narration',
    mode,
    features
  };
  return {
    scenes, story, locale, mode, features,
    narration: {
      source: 'narration',
      sections: sections.length,
      cues: cueUnits.length,
      words: i18n.wordCount(cueUnits.map((u) => u.text).join(' ')),
      estimatedDurationSec: total,
      exactTextPreserved: true,
      note: 'Narration-first: captions come verbatim from the supplied material, in order; no content was added or rewritten.'
    }
  };
}

module.exports = { buildNarrationScenes, parseSource, sentenceSplit, chunkText, cueHold, detectSetting, stripMarkdown };
