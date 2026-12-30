'use strict';

const util = require('./util');
const i18n = require('./i18n');
const timing = require('./timing');
const modes = require('./modes');
const sanitize = require('./review/sanitize-text');
const locations = require('./locations');
const { SceneBuilder } = require('./composer');
const storyShapes = require('./story-shapes');
const castLib = require('./rig/cast');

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


function wordTimingsFor(text, start, end) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const span = Math.max(0.2, end - start);
  const weights = words.map((w) => Math.max(1, w.replace(/[\u200c\-.,،؛;:!?؟"'«»()]/g, '').length + 0.6));
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  let cursor = start;
  return words.map((word, i) => {
    const dur = span * (weights[i] / total);
    const s0 = Math.round(cursor * 1000) / 1000;
    const e0 = Math.round(Math.min(end, cursor + dur) * 1000) / 1000;
    cursor += dur;
    return { start: s0, end: e0, text: word };
  });
}

function parseTimingInput(timing) {
  if (!timing) return null;
  let data = timing;
  if (typeof data === 'string') {
    try { data = JSON.parse(data); } catch (e) { return null; }
  }
  if (Array.isArray(data)) return { cues: data };
  if (data && Array.isArray(data.cues)) return data;
  if (data && Array.isArray(data.words)) return { cues: [{ words: data.words }] };
  return null;
}

// Align cues with a creator's own recorded human voice timing (global seconds)
// or a supplied per-cue word timing track. Converts global times to scene-local
// cue times and rescales scene actions/presentation to the new duration.
function applyExternalTiming(scenes, timingInput, locale) {
  const data = parseTimingInput(timingInput);
  if (!data) return { applied: 0, wordTimings: 0 };
  const cues = scenes.flatMap((sc) => (sc.text || []).filter((c) => !c.lang || c.lang === locale || c.lang === 'both').map((cue) => ({ scene: sc, cue })));
  let applied = 0;
  let wordTimings = 0;
  const entries = data.cues || [];
  let sceneGlobalStart = 0;
  for (let si = 0; si < scenes.length; si++) {
    const sc = scenes[si];
    const sceneCues = (sc.text || []).filter((c) => !c.lang || c.lang === locale || c.lang === 'both');
    if (!sceneCues.length) continue;
    let localCursor = 0.55;
    const firstEntryIndex = cues.findIndex((x) => x.cue === sceneCues[0]);
    const firstEntry = firstEntryIndex >= 0 ? entries[firstEntryIndex] : null;
    if (firstEntry && typeof firstEntry.start === 'number') localCursor = 0.55;
    const oldDur = sc.duration;
    let newEnd = 0.55;
    for (const cue of sceneCues) {
      const gi = cues.findIndex((x) => x.cue === cue);
      const entry = gi >= 0 ? entries[gi] : null;
      if (entry && typeof entry.start === 'number' && typeof entry.end === 'number' && entry.end > entry.start) {
        const cueStart = Math.max(0.1, entry.start);
        const cueEnd = Math.max(cueStart + 0.35, entry.end);
        // Global timing is normalized to scene-local by subtracting scene's first global start.
        const baseGlobal = (entries[cues.findIndex((x) => x.scene === sc)] || {}).start;
        const shift = typeof baseGlobal === 'number' ? baseGlobal - 0.55 : 0;
        const ls = Math.max(0.1, cueStart - shift);
        const le = Math.max(ls + 0.35, cueEnd - shift);
        cue.start = Math.round(ls * 1000) / 1000;
        cue.end = Math.round(le * 1000) / 1000;
        if (Array.isArray(entry.words) && entry.words.length) {
          const wt = entry.words.map((w) => ({ start: Math.max(cue.start, Number(w.start) - shift), end: Math.max(cue.start + 0.05, Number(w.end) - shift), text: w.text ? String(w.text) : undefined })).filter((w) => Number.isFinite(w.start) && Number.isFinite(w.end));
          if (wt.length) { cue.wordTimings = wt; cue.wordReveal = true; wordTimings++; }
        } else if (cue.wordReveal) {
          cue.wordTimings = wordTimingsFor(cue.text, cue.start, cue.end);
          wordTimings++;
        }
        newEnd = Math.max(newEnd, cue.end);
        applied++;
      } else if (cue.wordReveal) {
        cue.wordTimings = wordTimingsFor(cue.text, cue.start, cue.end);
        wordTimings++;
      }
    }
    const nextDur = Math.max(oldDur, Math.round((newEnd + 0.5) * 100) / 100);
    if (nextDur > oldDur) {
      const ratio = oldDur > 0 ? nextDur / oldDur : 1;
      for (const b of sc.beats || []) { if (b.at * ratio + b.dur <= nextDur) { b.at = Math.round(b.at * ratio * 1000) / 1000; } else { b.at = Math.min(b.at, Math.max(0, nextDur - 0.2)); b.dur = Math.min(b.dur, Math.max(0.2, nextDur - b.at - 0.05)); } }
      for (const p of sc.presentation || []) { if (p.at !== undefined) p.at = Math.round(p.at * ratio * 1000) / 1000; }
      sc.duration = nextDur;
      const cam = sc.camera && sc.camera.keyframes ? sc.camera.keyframes[sc.camera.keyframes.length - 1] : null;
      if (cam) cam.at = nextDur;
    }
    sceneGlobalStart += newEnd;
  }
  void sceneGlobalStart;
  return { applied, wordTimings };
}

function pickCastForText(text) {
  const t = String(text || '');
  const fa = /[\u0600-\u06FF]/.test(t);
  const hasGirl = /\bgirl\b|schoolgirl|دختر|دختربچه/i.test(t);
  const hasBoy = /\bboy\b|schoolboy|پسر|پسربچه/i.test(t);
  const hasChild = /child|kid|school|کودک|بچه|مدرسه|بازی/i.test(t) || hasGirl || hasBoy;
  const hasElder = /grand|elder|old man|old woman|retire|پدربزرگ|مادربزرگ|پیر|سالمند|بازنشسته/i.test(t);
  const hasWoman = /woman|mother|mom|\bshe\b|\bher\b|زن|مادر|خانم/i.test(t) && !hasGirl;
  const hasMan = /\bman\b|father|dad|\bhe\b|\bhis\b|مرد|پدر|آقا/i.test(t) && !hasBoy;
  let lead = 'dara';
  if (hasElder) lead = hasWoman || /grandmother|مادربزرگ|old woman|زنان سالمند/i.test(t) ? 'parvin' : 'hossein';
  else if (hasChild) lead = hasGirl ? 'setareh' : (hasBoy ? 'kian' : (hasWoman ? 'setareh' : 'kian'));
  else if (hasWoman) lead = fa ? 'niloofar' : 'mira';
  else if (hasMan) lead = fa ? 'omid' : 'dara';
  const leadFemale = lead === 'mira' || lead === 'niloofar' || lead === 'setareh' || lead === 'parvin';
  let support = leadFemale ? (hasChild ? 'kian' : 'dara') : (hasChild ? 'setareh' : 'mira');
  if (hasChild && hasElder) support = lead === 'kian' || lead === 'setareh' ? (hasWoman ? 'parvin' : 'hossein') : (/girl|دختر/i.test(t) ? 'setareh' : 'kian');
  if (lead === 'kian' && /girl|دختر/i.test(t)) { lead = 'setareh'; support = 'kian'; }
  const C = require('./rig/cast');
  const L = (id, faName, enName) => {
    const c = C.get(id) || C.resolve(id);
    return { name: c.label && c.label.en || c.name, nameFa: c.label && c.label.fa || c.name, height: c.height || 360 };
  };
  const a = L(lead), b = L(support);
  return { lead, leadName: a.name, leadNameFa: a.nameFa, leadHeight: a.height, support, supportName: b.name, supportNameFa: b.nameFa, supportHeight: b.height };
}

function buildNarrationScenes(brief, sourceText, options) {
  const opts = options || {};
  const locale = i18n.normalizeLocale(opts.locale || (brief && brief.locale) || 'en');
  const mode = 'explainer';
  const features = modes.resolveFeatures(mode, Object.assign({}, { captions: true, wordReveal: true }, opts.features || (brief && brief.features) || {}));
  const wordRevealOn = opts.wordReveal !== false && features.wordReveal !== false;
  // narration-first always displays the narration as captions unless explicitly disabled
  if (opts.captions === false || (brief && brief.features && brief.features.captions === false)) features.captions = false;
  const sections = parseSource(sourceText);
  if (!sections.length) throw new Error('narration: no readable source text');
  const allSource = sections.map((sec) => (sec.heading || '') + ' ' + sec.paragraphs.join(' ')).join(' ');
  const shape = storyShapes.choose((brief && brief.title ? brief.title + ' ' : '') + allSource, { shape: opts.shape || (brief && brief.storyShape) });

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
      mood: weather.timeOfDay === 'night' ? 'night' : (shape.id === 'mystery' ? 'night' : (shape.id === 'adventure' ? 'bright' : (pi % 3 === 1 ? 'warm-evening' : 'bright'))),
      storyShape: shape.id,
      environment: true, chrome: false, textless: false,
      isFirst: pi === 0
    });
    builder.setSetting(setting, { weather: weather.weather, timeOfDay: weather.timeOfDay });
    const castPick = pickCastForText(plan.heading + ' ' + sceneText);
    const lead = builder.addActor({ id: 'alex', castId: castPick.lead, name: locale === 'fa' ? castPick.leadNameFa : castPick.leadName, role: 'lead', x: locale === 'fa' ? 1360 : 560, facing: locale === 'fa' ? -1 : 1, enter: false, height: castPick.leadHeight });
    let support = null;
    if (second) {
      support = builder.addActor({ id: 'sam', castId: castPick.support, name: locale === 'fa' ? castPick.supportNameFa : castPick.supportName, role: 'support', x: locale === 'fa' ? 1000 : 960, facing: locale === 'fa' ? 1 : -1, height: castPick.supportHeight, enter: false });
    }
    // Build cue timing. Lead time 0.55s, cue-to-cue gap 0.18s.
    let cursor = 0.55;
    const cueEnds = [];
    if (features.captions) {
      for (const unit of plan.cues) {
        const start = Math.round(cursor * 1000) / 1000;
        const end = Math.round((start + unit.hold) * 1000) / 1000;
        const cueOpts = {
          id: sceneId + '-cue-' + (cueEnds.length + 1), role: 'explanation', layout: 'auto',
          start, end, emphasis: opts.emphasis || []
        };
        if (wordRevealOn) {
          cueOpts.wordReveal = true;
          cueOpts.wordTimings = wordTimingsFor(unit.text, start, end);
          cueOpts.timingSource = opts.timing ? 'external' : 'estimated';
        }
        builder.textCue(unit.text, cueOpts);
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
  let timingMeta = null;
  if (opts.timing) {
    timingMeta = applyExternalTiming(scenes, opts.timing, locale);
    total = scenes.reduce((n, sc) => n + sc.duration, 0);
    for (let i = 0; i < scenes.length && i < storyChapters.length; i++) storyChapters[i].durationSec = scenes[i].duration;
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
  const firstLead = scenes[0] && scenes[0].actors.find((a) => a.id === 'alex');
  const firstSupport = scenes[0] && scenes[0].actors.find((a) => a.id === 'sam');
  const chars = [{ id: 'alex', castId: firstLead ? firstLead.castId : 'dara', name: locale === 'fa' ? 'الکس' : 'Alex', role: 'lead', height: firstLead ? firstLead.start.height : 360, accessories: { scarf: false, hair: true, bag: false } }];
  if (scenes.some((s) => s.actors.some((a) => a.id === 'sam'))) chars.push({ id: 'sam', castId: firstSupport ? firstSupport.castId : 'mira', name: locale === 'fa' ? 'سارا' : 'Sam', role: 'support', height: firstSupport ? firstSupport.start.height : 345, accessories: { scarf: false, hair: true, bag: false } });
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
    storyShape: shape.id,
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
      wordReveal: wordRevealOn,
      timing: timingMeta,
      exactTextPreserved: true,
      note: 'Narration-first: captions come verbatim from the supplied material, in order; no content was added or rewritten.'
    }
  };
}

module.exports = { buildNarrationScenes, parseSource, sentenceSplit, chunkText, cueHold, detectSetting, stripMarkdown, wordTimingsFor, applyExternalTiming, parseTimingInput, pickCastForText };
