'use strict';

const util = require('../util');
const i18n = require('../i18n');

function stripBold(text) {
  return String(text || '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').trim();
}

function parseGlobal(section, guide) {
  const g = guide.global;
  const lines = section.split('\n');
  for (let line of lines) {
    const raw = line.trim();
    if (!raw.startsWith('-') && !raw.startsWith('*')) continue;
    let body = raw.replace(/^[-*]\s+/, '').replace(/\*\*/g, '');
    const colon = body.indexOf(':');
    if (colon === -1) continue;
    const key = stripBold(body.slice(0, colon)).toLowerCase().trim();
    const value = stripBold(body.slice(colon + 1));
    g.raw[key] = value;
    if (/title|عنوان/.test(key)) {
      g.title = value;
      guide.title = value.split('/')[0].trim() || value;
    } else if (/total duration|duration|مدت/.test(key)) {
      const sec = util.parseTime(value.match(/\d{1,2}:\d{2}(?::\d{2})?/)?.[0] || value);
      g.durationSec = isFinite(sec) ? sec : null;
      if (isFinite(sec)) guide.durationSec = sec;
    } else if (/format|فرمت/.test(key)) {
      const fmt = { ratio: '16:9', width: 1920, height: 1080, fps: 30, silent: true };
      if (/\b9:16\b/.test(value)) fmt.ratio = '9:16';
      if (/1920\s*[×x]\s*1080/.test(value)) { fmt.width = 1920; fmt.height = 1080; }
      const fps = value.match(/(\d+)\s*fps/i);
      if (fps) fmt.fps = Number(fps[1]);
      fmt.silent = /silent|بی\s*صدا/i.test(value) || true;
      g.format = fmt;
    } else if (/languages?|زبان/.test(key)) {
      const locales = [];
      if (/english|انگلیسی/i.test(value)) locales.push('en');
      if (/persian|farsi|فارسی/i.test(value)) locales.push('fa');
      g.languages = locales.length ? locales : ['en'];
      guide.locales = g.languages;
    } else if (/visual throughline|throughline|خط بصری/.test(key)) {
      g.visualThroughline = value;
    } else if (/lead character|character|شخصیت/.test(key)) {
      g.leadCharacter = value;
    } else if (/recurring motifs|motifs|موتیف/.test(key)) {
      g.motifs = value.split(/[,،]/).map((s) => s.trim()).filter(Boolean);
    } else if (/design tone|tone|لحن/.test(key)) {
      g.designTone = value;
    }
  }
}

function parseDirectionBlock(section) {
  const directions = [];
  let current = null;
  let inNested = false;
  for (const line of section.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^[-*]\s+/.test(trimmed) && !/^\s{2,}/.test(line)) {
      current = { id: 'd' + (directions.length + 1), text: stripBold(trimmed.replace(/^[-*]\s+/, '')), subitems: [] };
      directions.push(current);
      inNested = false;
    } else if (/^\s{2,}[-*]\s+/.test(line) || /^\s{2,}\d+\.\s+/.test(line)) {
      const item = stripBold(trimmed.replace(/^([-*]|\d+\.)\s+/, ''));
      if (current) current.subitems.push(item);
      inNested = true;
    } else if (current) {
      current.text += ' ' + stripBold(trimmed);
      if (inNested && current.subitems.length) current.subitems[current.subitems.length - 1] += ' ' + stripBold(trimmed);
    }
  }
  return directions;
}

function parseSceneBody(body, meta) {
  const scene = {
    id: 's' + String(meta.number).padStart(2, '0'),
    number: meta.number,
    name: meta.name,
    startSec: meta.startSec,
    endSec: meta.endSec,
    goal: '',
    textByLocale: {},
    directions: [],
    pacingNotes: [],
    patternInterrupt: null,
    raw: ''
  };
  const goalMatch = body.match(/\*\*Narrative goal:\*\*\s*(.+)/i);
  if (goalMatch) scene.goal = stripBold(goalMatch[1]);

  const blockRe = /###\s+(English|Persian)\s*\n([\s\S]*?)(?=\n###\s|\n\*\*Pacing|\n\*\*Pattern|\n##\s|$)/gi;
  let m;
  while ((m = blockRe.exec(body))) {
    const langKey = m[1].toLowerCase() === 'persian' ? 'fa' : 'en';
    let block = m[2];
    const fence = block.match(/```[a-zA-Z]*\n([\s\S]*?)```/);
    const text = (fence ? fence[1] : block).replace(/\r/g, '').trim();
    scene.textByLocale[langKey] = text;
  }

  const dirMatch = body.match(/###\s+Animation direction\s*\n([\s\S]*?)(?=\n###\s|\n\*\*Pacing|\n\*\*Pattern|\n##\s|$)/i);
  if (dirMatch) scene.directions = parseDirectionBlock(dirMatch[1]);

  const pacingMatch = body.match(/\*\*Pacing\/emotion notes:\*\*\s*([\s\S]*?)(?=\n\*\*|\n##\s|\n###\s|$)/i);
  if (pacingMatch) {
    const notes = pacingMatch[1].split('\n').map((l) => stripBold(l.trim())).filter(Boolean);
    if (notes.length) scene.pacingNotes = notes;
  }
  const patternMatch = body.match(/\*\*Pattern interrupt:\*\*\s*([\s\S]*?)(?=\n\*\*|\n##\s|\n###\s|$)/i);
  if (patternMatch) scene.patternInterrupt = stripBold(patternMatch[1].replace(/\n+/g, ' '));

  scene.raw = body.trim();
  return scene;
}

function parseContextGuide(markdown, options) {
  const opts = options || {};
  const source = String(markdown || '').replace(/\r\n?/g, '\n');
  const warnings = [];
  const h1 = source.match(/^#\s+(.+)$/m);
  const guide = {
    schemaVersion: 1,
    title: h1 ? h1[1].replace(/\s+[—-]\s+Context Guide.*$/i, '').trim() : 'Untitled Context Guide',
    durationSec: null,
    locales: [],
    global: { raw: {} },
    scenes: [],
    sourceMeta: { hasGlobal: false, hasTimings: true }
  };

  const parts = source.split(/^##\s+/m);
  for (let idx = 1; idx < parts.length; idx++) {
    const section = parts[idx];
    const nl = section.indexOf('\n');
    const heading = (nl === -1 ? section : section.slice(0, nl)).trim();
    const body = nl === -1 ? '' : section.slice(nl + 1);
    if (/^Global\b/i.test(heading)) {
      guide.sourceMeta.hasGlobal = true;
      parseGlobal(body, guide);
      continue;
    }
    if (/^Production takeaway/i.test(heading)) {
      guide.productionTakeaway = body.trim();
      continue;
    }
    const timeMatch = heading.match(/^(\d+)\.\s+(.+?)\s+[—–-]\s+(\d{1,2}:\d{2}(?::\d{2})?)\s*[–—-]\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*$/);
    if (timeMatch) {
      const number = Number(timeMatch[1]);
      const name = timeMatch[2].trim();
      const startSec = util.parseTime(timeMatch[3]);
      const endSec = util.parseTime(timeMatch[4]);
      guide.scenes.push(parseSceneBody(body, { number, name, startSec, endSec }));
    } else {
      const loose = heading.match(/^(\d+)\.\s+(.+)$/);
      if (loose) {
        guide.sourceMeta.hasTimings = false;
        guide.scenes.push(parseSceneBody(body, { number: Number(loose[1]), name: loose[2].trim(), startSec: null, endSec: null }));
      }
    }
  }

  if (!guide.locales.length) {
    const hasEn = guide.scenes.some((s) => s.textByLocale.en);
    const hasFa = guide.scenes.some((s) => s.textByLocale.fa);
    if (hasEn) guide.locales.push('en');
    if (hasFa) guide.locales.push('fa');
    if (!guide.locales.length) guide.locales.push((opts.defaultLocale || 'en'));
  }
  if (guide.durationSec === null || guide.durationSec === undefined) {
    const last = guide.scenes[guide.scenes.length - 1];
    guide.durationSec = last && last.endSec !== null ? last.endSec : null;
  }
  if (!guide.global.languages) guide.global.languages = guide.locales.slice();

  // normalize direction ids per scene
  for (const s of guide.scenes) {
    s.directions = s.directions.map((d, i) => ({ id: s.id + '-d' + (i + 1), text: d.text, subitems: d.subitems }));
  }
  const validation = validateContextGuide(guide, { partial: !guide.sourceMeta.hasTimings });
  guide.warnings = validation.warnings.concat(warnings);
  guide.validation = validation;
  return guide;
}

function validateContextGuide(guide, options) {
  const opts = options || {};
  const errors = [];
  const warnings = [];
  if (!guide || typeof guide !== 'object') return { ok: false, errors: [{ code: 'guide_missing', message: 'guide is required' }], warnings };
  if (!guide.scenes || !guide.scenes.length) errors.push({ code: 'guide_no_scenes', message: 'context guide has no scenes' });
  if (!guide.locales || !guide.locales.length) errors.push({ code: 'guide_no_locales', message: 'no languages found' });
  if (guide.scenes && guide.scenes.length) {
    for (const s of guide.scenes) {
      if (!s.goal) errors.push({ code: 'guide_goal', message: 'scene missing narrative goal', sceneId: s.id });
      if (!s.directions || !s.directions.length) errors.push({ code: 'guide_directions', message: 'scene missing animation directions', sceneId: s.id });
      const hasText = guide.locales.some((l) => s.textByLocale[l] && s.textByLocale[l].trim());
      if (!hasText) errors.push({ code: 'guide_text', message: 'scene missing text for any locale', sceneId: s.id });
      if (!opts.partial && s.startSec !== null && s.endSec !== null) {
        if (s.startSec < 0 || s.endSec <= s.startSec) errors.push({ code: 'guide_time_invalid', message: 'invalid scene time range', sceneId: s.id });
        if (guide.locales.length > 1) {
          for (const l of guide.locales) {
            if (!s.textByLocale[l]) warnings.push({ code: 'guide_locale_missing', message: 'scene missing ' + l + ' text', sceneId: s.id });
          }
        }
      }
    }
    const timed = guide.scenes.filter((s) => s.startSec !== null && s.endSec !== null);
    if (timed.length === guide.scenes.length && timed.length > 1) {
      for (let i = 1; i < timed.length; i++) {
        const gap = timed[i].startSec - timed[i - 1].endSec;
        if (Math.abs(gap) > 1.0) errors.push({ code: 'guide_time_gap', message: 'scene timing ' + (gap > 0 ? 'gap' : 'overlap'), from: timed[i - 1].id, to: timed[i].id, delta: gap });
      }
      const last = timed[timed.length - 1];
      if (guide.durationSec !== null && Math.abs(last.endSec - guide.durationSec) > 1.0) {
        errors.push({ code: 'guide_duration_mismatch', message: 'last scene end differs from total duration', end: last.endSec, total: guide.durationSec });
      }
      if (timed[0].startSec > 1.0) warningPush(warnings, 'guide_start_offset', 'first scene does not start at 0');
    } else if (!opts.partial) {
      warnings.push({ code: 'guide_untimed', message: 'guide has no time ranges; planner will allocate durations' });
    }
  }
  const raw = JSON.stringify(guide.global || {});
  if (/"audio"\s*:\s*true|"voice_over"\s*:\s*true/.test(raw)) errors.push({ code: 'guide_audio_flag', message: 'audio flags are not allowed' });
  return { ok: errors.length === 0, errors, warnings };
}

function warningPush(list, code, message) {
  list.push({ code, message });
}

function guideSummary(guide) {
  const bullets = guide.scenes.reduce((n, s) => n + s.directions.length, 0);
  const subitems = guide.scenes.reduce((n, s) => n + s.directions.reduce((k, d) => k + (d.subitems ? d.subitems.length : 0), 0), 0);
  return {
    title: guide.title,
    scenes: guide.scenes.length,
    durationSec: guide.durationSec,
    locales: guide.locales,
    topLevelDirections: bullets,
    subitems,
    scenesWithDirections: guide.scenes.filter((s) => s.directions.length > 0).length
  };
}

module.exports = { parseContextGuide, validateContextGuide, guideSummary, parseDirectionBlock, parseGlobal };
