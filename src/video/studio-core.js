'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const util = require('./util');
const timing = require('./timing');
const i18n = require('./i18n');
const questionsLib = require('./wizard/questions');
const contextParse = require('./context/parse');
const contextNormalize = require('./context/normalize');
const planner = require('./planner');
const compile = require('./scene/compile');
const validate = require('./validate');
const lintLib = require('./lint');
const projectLib = require('./project');
const cacheLib = require('./render/cache');
const nodeRenderer = require('./render/node');
const verify = require('./render/verify');
const artifacts = require('./review/artifacts');
const direction = require('./review/direction');
const themeLib = require('./theme');
const modes = require('./modes');
const composer = require('./composer');
const narrationLib = require('./narration');
const layoutLib = require('./layout');
const dsl = require('./scene/dsl');
const sanitizeLib = require('./review/sanitize-text');
const actionsReg = require('./registry/actions');
const formatLib = require('./format');
const iconsLib = require('./icons');

function nowIso() { return new Date().toISOString(); }

function parseDurationOption(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'number') return value;
  const raw = String(value).trim().toLowerCase();
  if (/^\d+(\.\d+)?m$/.test(raw)) return Math.round(parseFloat(raw) * 60);
  if (/^\d+(\.\d+)?\s*(min|mins|minute|minutes|دقیقه|دقیقه‌ای)$/.test(raw)) return Math.round(parseFloat(raw) * 60);
  if (/^\d+:\d+(:\d+)?$/.test(raw)) return Math.round(util.parseTime(raw));
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const n = parseFloat(raw);
    return n <= 30 ? Math.round(n * 60) : Math.round(n);
  }
  return null;
}

function capTitle(text) {
  const t = String(text || '').trim();
  if (!t) return 'Untitled Film';
  return t.charAt(0).toUpperCase() + t.slice(1);
}


function applyContribution(brief, src, prefix) {
  const o = src || {};
  const c = Object.assign({}, brief.contribution || {});
  const get = (k) => (o[prefix ? prefix + k.charAt(0).toUpperCase() + k.slice(1) : k] !== undefined ? (prefix ? o[prefix + k.charAt(0).toUpperCase() + k.slice(1)] : o[k]) : o[k]);
  const val = (k) => get(k);
  if (val('angle') !== undefined && val('angle') !== true) c.angle = String(val('angle'));
  if (val('perspective') !== undefined && val('perspective') !== true) c.personalPerspective = String(val('perspective'));
  if (val('research') !== undefined && val('research') !== true) c.research = Array.isArray(val('research')) ? val('research').map(String) : [String(val('research'))];
  if (val('sources') !== undefined && val('sources') !== true) c.sources = Array.isArray(val('sources')) ? val('sources').map(String) : [String(val('sources'))];
  if (val('sourceNote') !== undefined && val('sourceNote') !== true) c.sources = (c.sources || []).concat(String(val('sourceNote')));
  if (val('editorial') !== undefined && val('editorial') !== true) c.editorialDecisions = Array.isArray(val('editorial')) ? val('editorial').map(String) : [String(val('editorial'))];
  if (val('editorialDecisions') !== undefined && val('editorialDecisions') !== true) c.editorialDecisions = Array.isArray(val('editorialDecisions')) ? val('editorialDecisions').map(String) : [String(val('editorialDecisions'))];
  if (Object.keys(c).length) brief.contribution = c;
  return brief;
}

function addAssumption(brief, field, value, why, confidence) {
  brief.assumptions = brief.assumptions || [];
  if (brief.assumptions.some((a) => a.field === field)) return;
  brief.assumptions.push({ field, value, why, confidence: confidence === undefined ? 0.7 : confidence });
}

function questionDefaults(qlist) {
  const out = {};
  for (const q of qlist) {
    if (q.id === 'duration') out.duration = '12m';
    else if (q.id === 'language') out.language = q.default || 'en';
    else if (q.id === 'style') out.style = q.default || 'midnight-glass';
    else if (q.id === 'audience') out.audience = q.default || 'Curious general audience';
    else if (q.id === 'focus') out.focus = q.default || 'auto';
  }
  return out;
}

function buildContextGuideQuestions(guide, opts) {
  const qs = [];
  if (!guide.durationSec && !opts.durationSec && !opts.duration) {
    qs.push(questionsLib.questionDef('duration', 'How long should the film be?', 'choice', [
      { value: '10m', label: '10 min' }, { value: '12m', label: '12 min', recommended: true },
      { value: '15m', label: '15 min' }, { value: '20m', label: '20 min' }, { value: 'auto', label: 'Auto' }
    ], '12m', 'The context guide has no total duration; choose a target and the planner will reconcile explicitly.', { allowAuto: true }));
  }
  return qs;
}

function featureInputFromOptions(opts) {
  const o = opts || {};
  const input = {};
  const map = [
    ['captions', 'captions'], ['popups', 'popups'], ['bubbles', 'bubbles'], ['text', 'text'], ['chrome', 'chrome'],
    ['noCaptions', 'captions'], ['noPopups', 'popups'], ['noBubbles', 'bubbles'], ['noText', 'text']
  ];
  for (const [flag, key] of map) {
    if (o[flag] === undefined) continue;
    let val = o[flag];
    if (flag.startsWith('no')) val = !Boolean(val);
    input[key] = Boolean(val);
  }
  if (o.features && typeof o.features === 'object') input.features = o.features;
  if (o.mode) input.mode = o.mode;
  return input;
}

async function prepareDirectorAssets(projectDir, scriptInput, opts) {
  const script = typeof scriptInput === 'string' ? JSON.parse(scriptInput) : util.clone(scriptInput);
  const warnings = [];
  if (!script || !Array.isArray(script.scenes)) return { script, warnings };
  const assetsLib = require('./assets');
  const assetsDir = path.join(projectDir, 'assets');
  const imported = {};
  const allAssets = [];
  const collect = (s) => {
    for (const a of s.assets || []) if (a && !allAssets.some((x) => x.id === a.id && x.file === a.file)) allAssets.push(a);
  };
  for (const sc of script.scenes) collect(sc);
  for (const a of script.assets || []) if (!allAssets.some((x) => x.id === a.id && x.file === a.file)) allAssets.push(a);
  for (const asset of allAssets) {
    if (!asset || !asset.id) continue;
    const name = asset.id;
    const rel = String(asset.file || '').replace(/\\/g, '/');
    if (rel && /^assets\//.test(rel) && fs.existsSync(path.join(projectDir, rel))) {
      imported[asset.id] = asset;
      continue;
    }
    let result = null;
    if (asset.url || (!rel && asset.src && /^https?:/i.test(String(asset.src)))) {
      if (opts && opts.allowNetwork === false) { warnings.push('network asset skipped: ' + asset.id); continue; }
      result = await assetsLib.importAsset({ projectDir, url: asset.url || asset.src, name, id: asset.id, alt: asset.alt, source: asset.source, license: asset.license, creator: asset.creator, timeoutMs: (opts && opts.timeoutMs) || 15000 });
    } else if (rel || asset.src) {
      const localHint = asset.path || asset.file || asset.src;
      const candidates = [path.resolve(String(localHint)), path.resolve(process.cwd(), String(localHint)), path.join(projectDir, String(localHint))];
      const found = candidates.find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
      if (found) result = await assetsLib.importAsset({ projectDir, file: found, name, id: asset.id, alt: asset.alt, source: asset.source || ('local:' + path.basename(found)), license: asset.license, creator: asset.creator });
      else result = { ok: false, error: 'file_not_found' };
    }
    if (result && result.ok) {
      imported[asset.id] = Object.assign({}, asset, result.asset);
    } else {
      warnings.push('asset import failed: ' + asset.id + ' (' + ((result && result.error) || 'no source') + ')');
      imported[asset.id] = null;
    }
  }
  const missing = new Set(Object.keys(imported).filter((k) => !imported[k]));
  for (const sc of script.scenes) {
    if (sc.assets) sc.assets = sc.assets.map((a) => imported[a.id] || a).filter(Boolean);
    const extraAssets = Object.keys(imported).filter((k) => imported[k]).map((k) => imported[k]);
    const ids = new Set((sc.assets || []).map((a) => a.id));
    sc.assets = (sc.assets || []).concat(extraAssets.filter((a) => !ids.has(a.id)));
    if (sc.presentation) {
      sc.presentation = sc.presentation.map((item) => {
        if (item.type === 'image' && item.asset && missing.has(item.asset)) return null;
        return item;
      }).filter(Boolean);
    }
  }
  script.assets = Object.keys(imported).filter((k) => imported[k]).map((k) => imported[k]);
  return { script, warnings, assets: script.assets };
}

async function create(options) {
  const opts = options || {};
  const auto = Boolean(opts.auto);
  const approve = auto || Boolean(opts.approve);
  const isContext = Boolean(opts.contextPath || opts.context);
  let guide = null;
  let normalized = null;
  let sourceText = '';
  let brief;
  let questions = [];
  let info = null;
  const requestedDuration = parseDurationOption(opts.durationSec !== undefined ? opts.durationSec : opts.duration);
  let directorRaw = null;
  if (opts.directorPath || opts.scriptPath || opts.directorFile) {
    const file = opts.directorPath || opts.scriptPath || opts.directorFile;
    directorRaw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } else if (opts.director) {
    directorRaw = typeof opts.director === 'string' ? JSON.parse(opts.director) : util.clone(opts.director);
  } else if (opts.script && typeof opts.script === 'object') {
    directorRaw = util.clone(opts.script);
  }
  let directorScript = directorRaw && Array.isArray(directorRaw.scenes) ? directorRaw : null;
  const scriptFmtInput = directorScript ? (directorScript.format || directorScript.ratio || directorScript.resolution || (directorScript.width && directorScript.height ? { width: directorScript.width, height: directorScript.height } : null)) : null;
  const requestedFormat = formatLib.formatFrom(opts.format || opts.ratio || opts.orientation || (opts.width && opts.height ? { width: opts.width, height: opts.height } : null) || scriptFmtInput || null);
  const audioRequested = !(opts.audio === false || opts.audio === 'false' || opts.noAudio === true || opts.noAudio === 'true' || opts.silent === true || opts.silent === 'true');
  const soundConfig = Object.assign({ enabled: audioRequested, music: true, sfx: true, ambience: true, musicVolume: 0.8, sfxVolume: 0.9, ambienceVolume: 0.75, targetLufs: -14 }, opts.sound || {});
  soundConfig.enabled = audioRequested && soundConfig.enabled !== false;
  let timingInput = null;
  if (opts.timingPath) { try { timingInput = JSON.parse(fs.readFileSync(opts.timingPath, 'utf8')); } catch (e) { timingInput = null; } }
  else if (opts.timing) timingInput = opts.timing;
  let narrationText = null;
  if (opts.narrationPath) narrationText = fs.readFileSync(opts.narrationPath, 'utf8');
  else if (opts.narration && typeof opts.narration === 'string') narrationText = opts.narration;
  else if (opts.sourcePath) narrationText = fs.readFileSync(opts.sourcePath, 'utf8');
  else if (opts.source && typeof opts.source === 'string') narrationText = opts.source;
  let autoNarration = false;
  if (!isContext && !directorScript && !narrationText && opts.prompt) {
    const ptxt = String(opts.prompt).trim();
    const words = ptxt.split(/\s+/).filter(Boolean);
    const sentenceCount = (ptxt.match(/[.!?؟…](\s|$)/g) || []).length;
    if (opts.mode === undefined && words.length >= 70 && sentenceCount >= 4 && !opts.features && opts.captions !== false) {
      narrationText = ptxt;
      autoNarration = true;
    }
  }
  const featureInput = featureInputFromOptions(opts);

  if (isContext && !directorScript && !narrationText) {
    if (opts.contextPath) sourceText = fs.readFileSync(opts.contextPath, 'utf8');
    else sourceText = String(opts.context);
    normalized = contextNormalize.normalizeContext(sourceText, {
      auto,
      locale: opts.locale || opts.lang,
      durationSec: requestedDuration,
      stylePack: opts.stylePack || opts.theme || opts.style,
      audience: opts.audience,
      tone: opts.tone,
      id: opts.id,
      contextPath: opts.contextPath || null,
      rawPrompt: opts.prompt || ('Context guide: ' + (sourceText.match(/^#\s+(.+)$/m) || ['', ''])[1]),
      approve
    });
    guide = normalized.guide;
    brief = normalized.briefSeed;
    brief.wizard = { answers: {}, openQuestions: [], questionsAsked: 0, questionsOffered: [] };
    const qs = buildContextGuideQuestions(guide, { durationSec: requestedDuration, duration: opts.duration });
    brief.wizard.questionsOffered = qs;
    const pending = qs.slice(0, 4);
    brief.wizard.openQuestions = pending;
    if (auto) {
      for (const q of pending) {
        const ans = questionDefaults([q]);
        brief = questionsLib.applyAnswers(brief, ans);
        addAssumption(brief, 'durationSec', brief.durationSec, 'Context guide lacked a duration; 12-minute guided default used.', 0.65);
        brief.wizard.answers = Object.assign(brief.wizard.answers, ans);
      }
      brief.approved = true;
      brief.approvedAt = nowIso();
    }
    if (opts.title) brief.title = opts.title;
    if (opts.audience) brief.audience = opts.audience;
    if (opts.tone) brief.tone = opts.tone;
    if (opts.stylePack || opts.theme || opts.style) {
      const st = opts.stylePack || opts.theme || opts.style;
      brief.stylePack = st === 'ink' ? 'ink-paper' : (st === 'signal' ? 'signal-pop' : st);
      brief.theme = brief.stylePack;
    }
    brief.rawPrompt = opts.prompt || brief.rawPrompt;
    brief.sourceFacts = guide.productionTakeaway ? [guide.productionTakeaway] : [];
    brief.fromContextGuide = true;
    brief.autoMode = auto;
    const guideMode = modes.normalizeMode(opts.mode || 'presentation', 'presentation');
    brief.mode = guideMode;
    brief.features = modes.resolveFeatures(guideMode, featureInput);
    brief.inputType = 'context-guide';
    if (!brief.contextGuidePath && opts.contextPath) brief.contextGuidePath = opts.contextPath;
    questions = auto ? [] : pending;
    if (auto && pending.length) {
      // already resolved defaults above
    }
  } else if (directorScript) {
    const locale = i18n.normalizeLocale(directorScript.locale || opts.locale || opts.lang || 'en');
    const mode = modes.normalizeMode(directorScript.mode || opts.mode || 'explainer');
    const features = modes.resolveFeatures(mode, Object.assign({}, directorScript.features || {}, featureInput));
    const title = opts.title || directorScript.title || (locale === 'fa' ? 'فیلم بی‌صدا' : 'Silent Film');
    const topic = directorScript.topic || directorScript.logline || title;
    const sceneDur = (directorScript.scenes || []).reduce((n, sc) => n + (Number(sc.duration) || 8), 0);
    const style = opts.stylePack || opts.theme || opts.style || directorScript.theme || directorScript.style || directorScript.stylePack || 'storybook-bright';
    brief = {
      schemaVersion: 1, id: opts.id || null, createdAt: nowIso(),
      rawPrompt: opts.prompt || directorScript.logline || title, locale,
      secondaryLocale: opts.secondaryLocale ? i18n.normalizeLocale(opts.secondaryLocale) : null,
      title, logline: directorScript.logline || (locale === 'fa' ? 'روایتی بصری و بی‌صدا.' : 'A silent visual story.'), topic,
      durationSec: requestedDuration || Math.max(4, Math.round(sceneDur) || 30),
      ratio: '16:9', resolution: { width: 1920, height: 1080 }, fps: opts.fps === 60 ? 60 : 30,
      audience: opts.audience || 'Curious general audience',
      purpose: 'Composed by the director/agent tools.', tone: opts.tone || 'expressive, visual',
      stylePack: style, theme: style, audio: false, voice_over: false,
      mode, features, inputType: 'director',
      chaptersHint: undefined, mustInclude: opts.mustInclude || [], mustAvoid: opts.mustAvoid || [], keyTakeaways: opts.keyTakeaways || [],
      wizard: { answers: {}, openQuestions: [], questionsAsked: 0, questionsOffered: [] },
      assumptions: [{ field: 'inputType', value: 'director', why: 'Scene composition supplied as a DirectorScript.', confidence: 1 }],
      approved: auto, approvedAt: auto ? nowIso() : null, revision: 0, contextGuidePath: null, sourceFacts: [], fromContextGuide: false, autoMode: auto
    };
    questions = [];
    if (opts.title) brief.title = opts.title;
  } else if (narrationText) {
    const locale = i18n.normalizeLocale(opts.locale || opts.lang || 'en');
    const mode = 'explainer';
    const features = modes.resolveFeatures(mode, Object.assign({}, { captions: true, wordReveal: true }, featureInput));
    if (opts.captions === false || opts.noCaptions === true) features.captions = false;
    const sections = narrationLib.parseSource(narrationText);
    const heading = sections.find((sec) => sec.heading);
    const firstText = (sections[0] && (sections[0].heading || (sections[0].paragraphs[0] || '').split(/(?<=[.!?؟])\s/)[0])) || '';
    const title = opts.title || (heading && heading.heading) || firstText.slice(0, 60) || (locale === 'fa' ? 'روایت من' : 'My Narration');
    const style = opts.stylePack || opts.theme || opts.style || 'storybook-bright';
    brief = {
      schemaVersion: 1, id: opts.id || null, createdAt: nowIso(),
      rawPrompt: opts.prompt || narrationText.slice(0, 400), locale,
      secondaryLocale: opts.secondaryLocale ? i18n.normalizeLocale(opts.secondaryLocale) : null,
      title, logline: locale === 'fa' ? 'روایت اول‌شخص با تصاویر سبک و بی‌صدا.' : 'Narration-first story with light silent visuals.', topic: opts.prompt || title,
      durationSec: requestedDuration || 0,
      ratio: '16:9', resolution: { width: 1920, height: 1080 }, fps: opts.fps === 60 ? 60 : 30,
      audience: opts.audience || 'Curious general audience',
      purpose: 'Narration-first: follow the supplied material verbatim.', tone: opts.tone || 'clear, engaging',
      stylePack: style, theme: style, audio: false, voice_over: false,
      mode, features, inputType: 'narration',
      chaptersHint: undefined, mustInclude: opts.mustInclude || [], mustAvoid: opts.mustAvoid || [], keyTakeaways: opts.keyTakeaways || [],
      wizard: { answers: {}, openQuestions: [], questionsAsked: 0, questionsOffered: [] },
      assumptions: [
        { field: 'inputType', value: 'narration', why: 'Complete narration/source text supplied; captions stay verbatim and in order.', confidence: 1 },
        { field: 'durationSec', value: 'estimated', why: 'Duration is estimated from the supplied material (no padding).', confidence: 0.9 }
      ],
      approved: auto, approvedAt: auto ? nowIso() : null, revision: 0, contextGuidePath: null, sourceFacts: [], fromContextGuide: false, autoMode: auto
    };
    questions = [];
    if (autoNarration) brief.assumptions.push({ field: 'promptAutoDetected', value: 'narration', why: 'Long multi-sentence prompt treated as complete narration material.', confidence: 0.75 });
    if (opts.title) brief.title = opts.title;
  } else {
    const prompt = String(opts.prompt || '').trim();
    if (!prompt) {
      const err = new Error('A prompt, --context guide, --narration file, or --director file is required');
      err.code = 'missing_prompt';
      throw err;
    }
    info = questionsLib.parsePrompt(prompt);
    const provided = Object.assign({}, opts.answers || {});
    if (requestedDuration) provided.duration = requestedDuration;
    if (opts.locale || opts.lang) provided.language = opts.locale || opts.lang;
    if (opts.stylePack || opts.theme || opts.style) provided.style = opts.stylePack || opts.theme || opts.style;
    if (opts.audience !== undefined) provided.audience = opts.audience;
    if (opts.tone !== undefined) provided.tone = opts.tone;
    if (opts.focus !== undefined) provided.focus = opts.focus;
    const known = {
      rawPrompt: prompt,
      locale: provided.language ? i18n.normalizeLocale(provided.language) : info.locale,
      durationSec: provided.duration !== undefined ? questionsLib.resolveAnswer({ id: 'duration' }, provided.duration) : info.durationSec,
      stylePack: provided.style ? (provided.style === 'ink' ? 'ink-paper' : provided.style === 'signal' ? 'signal-pop' : provided.style) : info.stylePack,
      audience: provided.audience !== undefined ? provided.audience : info.audience,
      tone: provided.tone !== undefined ? provided.tone : info.tone,
      fromContextGuide: false
    };
    const qlist = questionsLib.buildQuestions(known, { cap: 4 });
    brief = {
      schemaVersion: 1,
      id: opts.id || null,
      createdAt: nowIso(),
      rawPrompt: prompt,
      locale: known.locale || 'en',
      secondaryLocale: opts.secondaryLocale ? i18n.normalizeLocale(opts.secondaryLocale) : null,
      title: capTitle(info.topic),
      logline: '',
      topic: info.topic,
      durationSec: known.durationSec,
      ratio: '16:9',
      resolution: { width: 1920, height: 1080 },
      fps: opts.fps === 60 ? 60 : 30,
      audience: known.audience || null,
      purpose: 'Explain the idea through a visual story with a clear takeaway.',
      tone: known.tone || null,
      stylePack: known.stylePack || null,
      theme: known.stylePack || null,
      audio: false,
      voice_over: false,
      chaptersHint: undefined,
      mustInclude: opts.mustInclude || [],
      mustAvoid: opts.mustAvoid || [],
      keyTakeaways: opts.keyTakeaways || [],
      wizard: { answers: {}, openQuestions: [], questionsAsked: 0, questionsOffered: qlist },
      assumptions: [],
      approved: false,
      approvedAt: null,
      revision: 0,
      contextGuidePath: null,
      sourceFacts: [],
      fromContextGuide: false,
      autoMode: auto
    };
    const promptMode = modes.normalizeMode(opts.mode || modes.inferModeFromPrompt(prompt), 'explainer');
    const promptFeatures = modes.resolveFeatures(promptMode, featureInput);
    brief.mode = promptMode;
    brief.features = promptFeatures;
    brief.inputType = 'prompt';
    const answerKeys = Object.keys(provided);
    if (answerKeys.length) {
      brief = questionsLib.applyAnswers(brief, provided);
      brief.wizard.answers = Object.assign(brief.wizard.answers, provided);
      brief.wizard.questionsAsked += answerKeys.length;
    }
    if (auto) {
      const defaults = questionDefaults(qlist);
      const filled = {};
      for (const q of qlist) {
        if (provided[q.id] !== undefined) continue;
        if (q.id === 'duration' && known.durationSec) continue;
        if (q.id === 'language' && known.locale) continue;
        if (q.id === 'style' && known.stylePack) continue;
        if (q.id === 'audience' && known.audience) continue;
        filled[q.id] = defaults[q.id];
        const why = q.id === 'duration' ? 'No duration in the prompt; guided default 12 minutes.' : q.why;
        addAssumption(brief, q.id === 'duration' ? 'durationSec' : q.id === 'language' ? 'locale' : q.id === 'style' ? 'stylePack' : q.id, q.id === 'duration' ? 720 : defaults[q.id], why, 0.65);
        // resolve after apply below
      }
      brief = questionsLib.applyAnswers(brief, filled);
      brief.wizard.answers = Object.assign(brief.wizard.answers, filled);
      brief.approved = true;
      brief.approvedAt = nowIso();
      questions = [];
      brief.wizard.openQuestions = [];
    } else {
      questions = qlist.filter((q) => provided[q.id] === undefined && !(q.id === 'duration' && known.durationSec) && !(q.id === 'language' && known.locale) && !(q.id === 'style' && known.stylePack) && !(q.id === 'audience' && known.audience));
      brief.wizard.openQuestions = questions;
    }
    // ensure defaults for any remaining missing core fields (non-auto: still keep nulls/ask)
    if (!brief.locale) brief.locale = 'en';
    if (!brief.logline) {
      brief.logline = brief.locale === 'fa' ? ('یک مقاله تصویری بی‌صدا درباره ' + brief.topic + '.') : ('A silent visual essay about ' + brief.topic + '.');
    }
    if (!brief.tone) brief.tone = brief.locale === 'fa' ? 'آرام، روشنگر، داستانی' : 'calm, wry, explanatory';
    if (!brief.stylePack) brief.stylePack = 'storybook-bright';
    if (!brief.theme) brief.theme = brief.stylePack;
    if (!brief.audience) brief.audience = 'Curious general audience';
    if (!brief.durationSec) brief.durationSec = 720;
  }

  applyContribution(brief, opts);
  if (directorScript) applyContribution(brief, directorScript);
  const shapeFromInput = opts.shape || opts.storyShape || (directorScript && (directorScript.storyShape || (directorScript.story && directorScript.story.storyShape))) || (normalized && normalized.briefSeed && normalized.briefSeed.storyShape);
  if (shapeFromInput) brief.storyShape = String(shapeFromInput);
  if (brief.contribution && brief.contribution.sources && brief.contribution.sources.length && !(brief.sourceFacts && brief.sourceFacts.length)) brief.sourceFacts = brief.contribution.sources.slice();
  brief.ratio = requestedFormat.ratio;
  brief.resolution = { width: requestedFormat.width, height: requestedFormat.height };
  brief.audio = audioRequested;
  brief.voice_over = false;
  brief.sound = soundConfig;
  if (!brief.id) {
    brief.id = opts.id || projectLib.newProjectId(brief.title || brief.topic || 'film');
  }
  if (!brief.createdAt) brief.createdAt = nowIso();
  brief.autoMode = auto;
  if (auto) { brief.approved = true; if (!brief.approvedAt) brief.approvedAt = nowIso(); }
  brief.revision = brief.revision || 0;
  if (!brief.logline) brief.logline = 'A silent visual essay about ' + (brief.topic || brief.title) + '.';
  if (!brief.tone) brief.tone = 'calm, explanatory';
  if (!brief.audience) brief.audience = 'Curious general audience';
  if (!brief.stylePack) brief.stylePack = 'storybook-bright';
  if (!brief.theme) brief.theme = brief.stylePack;
  if (!brief.durationSec) brief.durationSec = 720;

  const project = projectLib.buildProject({ id: brief.id, brief, autoMode: auto, contextGuide: guide });
  project.render.width = requestedFormat.width;
  project.render.height = requestedFormat.height;
  project.render.ratio = requestedFormat.ratio;
  project.render.audio = brief.audio !== false;
  project.render.sound = soundConfig;
  project.render.voice_over = false;
  project.render.ffmpeg_audio_flag = project.render.audio ? '-c:a aac' : '-an';
  project.format = requestedFormat;
  const projectDir = projectLib.projectPaths(project.id).root;
  if (directorScript) {
    const prepared = await prepareDirectorAssets(projectDir, directorScript, { allowNetwork: opts.allowNetwork, timeoutMs: opts.timeoutMs });
    directorScript = prepared.script;
    const iconPass = iconsLib.expandScriptIcons(directorScript, { theme: require('./theme').get(project.theme || brief.theme) });
    if (iconPass.errors && iconPass.errors.length) {
      const first = iconPass.errors[0];
      const hint = first.suggestions && first.suggestions.length ? ' — try: ' + first.suggestions.join(', ') : '';
      throw new Error('Icon resolution failed for ' + (first.propId || 'prop') + ' on scene ' + (first.sceneId || '?') + ': ' + first.error + hint);
    }
    directorScript = iconPass.script;
    project.attributions = iconPass.attributions || [];
    project.directorScript = directorScript;
    project.directorWarnings = prepared.warnings || [];
    project.assets = prepared.assets || [];
    if (prepared.warnings && prepared.warnings.length) brief.assumptions.push({ field: 'assets', value: prepared.warnings, why: 'Some director assets could not be imported; those image items were skipped.', confidence: 1 });
  }
  if (narrationText) project.narration = narrationText;
  if (timingInput) project.narrationTiming = timingInput;
  project.mode = brief.mode || null;
  project.features = brief.features || null;
  project.inputType = brief.inputType || null;
  project.pipeline.stage = auto ? 'brief' : (questions.length ? 'asking' : 'brief_ready');
  const bundle = { project, brief, story: null, scenes: null, questions: { questions, offered: brief.wizard.questionsOffered, answers: brief.wizard.answers }, guide };
  projectLib.saveBundle(bundle, { cleanScenes: false });
  const checkpoint = cacheLib.loadCheckpoint(projectLib.projectPaths(project.id).root);
  checkpoint.stages.brief = { completedAt: nowIso(), questions: questions.length, approved: brief.approved, auto };
  cacheLib.saveCheckpoint(projectLib.projectPaths(project.id).root, checkpoint);

  const result = {
    ok: true,
    projectId: project.id,
    projectDir: projectLib.projectPaths(project.id).root,
    brief,
    questions: auto ? [] : questions,
    needsAnswers: !auto && questions.length > 0,
    needsConfirmation: !auto,
    guided: Boolean(auto),
    mode: brief.mode || null,
    features: brief.features || null,
    inputType: brief.inputType || null,
    contextGuideSummary: normalized ? normalized.summary : null
  };
  if (auto) {
    const plan = await planProject(project.id, { auto: true, mock: opts.mock, provider: opts.provider, model: opts.model, allowNetwork: opts.allowNetwork });
    const refreshed = projectLib.loadBundle(project.id);
    if (refreshed && refreshed.brief) {
      result.brief = refreshed.brief;
      result.mode = refreshed.brief.mode || result.mode;
      result.features = refreshed.brief.features || result.features;
    }
    result.plan = { ok: plan.ok, scenes: plan.scenesCount, durationSec: plan.durationSec, errors: plan.validation ? plan.validation.errors.length : null, validationOk: plan.ok };
    result.needsAnswers = false;
    result.ok = plan.ok;
    result.durationSec = plan.durationSec;
    if (!plan.ok) result.validation = plan.validation;
  }
  return result;
}

async function answer(id, answers, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const { project, brief } = bundle;
  const qs = (bundle.questions && bundle.questions.questions) || [];
  const given = Object.assign({}, answers || {});
  const auto = Boolean(given.auto || opts.auto);
  delete given.auto;
  let remaining = qs.filter((q) => given[q.id] === undefined);
  if (auto) {
    const defaults = questionDefaults(remaining);
    Object.assign(given, defaults);
    remaining = [];
  }
  brief.wizard = brief.wizard || { answers: {}, openQuestions: [], questionsAsked: 0 };
  const before = Object.keys(given).filter((k) => given[k] !== undefined && given[k] !== 'auto');
  // record assumptions for auto answers
  for (const q of qs) {
    if (given[q.id] === undefined) continue;
    if (given[q.id] === 'auto' || auto) {
      const val = q.id === 'duration' ? 720 : (q.default || questionDefaults([q])[q.id]);
      addAssumption(brief, q.id === 'duration' ? 'durationSec' : q.id === 'style' ? 'stylePack' : q.id, val, q.why, 0.65);
    }
  }
  let next = questionsLib.applyAnswers(brief, given);
  next.wizard = brief.wizard;
  next.wizard.answers = Object.assign({}, brief.wizard.answers, given);
  next.wizard.questionsAsked = (brief.wizard.questionsAsked || 0) + (auto ? remaining.length : Object.keys(given).length);
  next.wizard.openQuestions = remaining;
  if (given.title) next.title = given.title;
  if (given.logline) next.logline = given.logline;
  if (auto) { next.approved = true; next.approvedAt = nowIso(); }
  else { next.approved = false; next.approvedAt = null; }
  project.brief = next;
  project.pipeline.stage = remaining.length ? 'asking' : (next.approved ? 'brief' : 'brief_ready');
  projectLib.saveBundle({ project, brief: next, story: bundle.story, scenes: bundle.scenes, questions: { questions: remaining, offered: (bundle.questions && bundle.questions.offered) || qs, answers: next.wizard.answers }, guide: bundle.guide }, { cleanScenes: false });
  const out = { ok: true, projectId: id, brief: next, questions: remaining, needsAnswers: remaining.length > 0, needsConfirmation: !next.approved && remaining.length === 0, approved: next.approved };
  if (auto) {
    const plan = await planProject(id, { auto: true, mock: opts.mock, provider: opts.provider });
    out.plan = { ok: plan.ok, scenes: plan.scenesCount, validationOk: plan.ok };
    out.ok = plan.ok;
  }
  return out;
}

async function confirmBrief(id, edits, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const { project } = bundle;
  let brief = Object.assign({}, bundle.brief);
  const e = edits || {};
  if (e.title) brief.title = e.title;
  if (e.logline) brief.logline = e.logline;
  if (e.topic) brief.topic = e.topic;
  if (e.duration !== undefined || e.durationSec !== undefined) {
    const val = e.durationSec !== undefined ? Number(e.durationSec) : parseDurationOption(e.duration);
    if (!val || val < 10) throw new Error('Invalid duration: ' + (e.duration || e.durationSec));
    brief.durationSec = val;
  }
  if (e.locale || e.lang || e.language) brief.locale = i18n.normalizeLocale(e.locale || e.lang || e.language);
  if (e.audience) brief.audience = e.audience;
  if (e.tone) brief.tone = e.tone;
  if (e.stylePack || e.theme || e.style) {
    const st = e.stylePack || e.theme || e.style;
    brief.stylePack = st === 'ink' ? 'ink-paper' : st === 'signal' ? 'signal-pop' : st;
    brief.theme = brief.stylePack;
    if (!themeLib.has(brief.stylePack)) throw new Error('Unknown theme: ' + brief.stylePack);
  }
  if (e.audio !== undefined || e.silent !== undefined || e.noAudio !== undefined) {
    const on = e.silent === true || e.noAudio === true || e.audio === false || e.audio === 'false' ? false : true;
    brief.audio = on;
    brief.sound = Object.assign({ enabled: on }, brief.sound || {}, { enabled: on });
    project.render.audio = on;
    project.render.sound = brief.sound;
    project.render.ffmpeg_audio_flag = on ? '-c:a aac' : '-an';
  }
  if (e.sound && typeof e.sound === 'object') {
    brief.sound = Object.assign({}, brief.sound || {}, e.sound);
    if (brief.sound.enabled === false) brief.audio = false;
    project.render.audio = brief.audio !== false;
    project.render.sound = brief.sound;
    project.render.ffmpeg_audio_flag = project.render.audio ? '-c:a aac' : '-an';
  }
  if (e.format || e.ratio || e.orientation || e.resolution || (e.width && e.height)) {
    const f = formatLib.formatFrom(e.format || e.ratio || e.orientation || e.resolution || { width: e.width, height: e.height });
    brief.ratio = f.ratio;
    brief.resolution = { width: f.width, height: f.height };
    project.render.width = f.width; project.render.height = f.height; project.render.ratio = f.ratio;
    project.format = f;
  }
  if (e.keyTakeaways) brief.keyTakeaways = e.keyTakeaways;
  if (e.mustInclude) brief.mustInclude = e.mustInclude;
  if (e.mustAvoid) brief.mustAvoid = e.mustAvoid;
  if (e.shape || e.storyShape) brief.storyShape = String(e.shape || e.storyShape);
  applyContribution(brief, e);
  brief.approved = true;
  brief.approvedAt = nowIso();
  brief.revision = (brief.revision || 0) + 1;
  brief.autoMode = Boolean(brief.autoMode || opts.auto);
  project.brief = brief;
  project.theme = brief.theme || brief.stylePack;
  project.pipeline.stage = 'brief';
  projectLib.saveBundle({ project, brief, story: bundle.story, scenes: bundle.scenes, questions: bundle.questions, guide: bundle.guide }, { cleanScenes: false });
  return { ok: true, projectId: id, brief, briefSummary: briefSummary(brief) };
}

function briefSummary(brief) {
  return {
    title: brief.title,
    logline: brief.logline,
    language: brief.locale + (brief.secondaryLocale ? ' + ' + brief.secondaryLocale : ''),
    durationSec: brief.durationSec,
    duration: util.formatClock(brief.durationSec),
    audience: brief.audience,
    tone: brief.tone,
    style: brief.stylePack,
    theme: brief.theme,
    ratio: brief.ratio,
    resolution: brief.resolution || null,
    fps: brief.fps,
    audio: brief.audio !== false,
    silent: brief.audio === false,
    sound: brief.sound || null,
    voice_over: false,
    assumptions: brief.assumptions || [],
    approved: brief.approved,
    fromContextGuide: Boolean(brief.fromContextGuide),
    mode: brief.mode || null,
    features: brief.features || null,
    inputType: brief.inputType || null,
    storyShape: brief.storyShape || null,
    contribution: brief.contribution || null
  };
}

async function planProject(id, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const { project } = bundle;
  let brief = bundle.brief;
  if (!brief.approved) {
    if (opts.auto || opts.yes || opts.force) {
      brief = Object.assign({}, brief, { approved: true, approvedAt: nowIso(), autoMode: true });
      project.brief = brief;
      project.pipeline.autoMode = true;
    } else {
      const err = new Error('Brief is not approved yet. Run "confirm" / pass --auto.');
      err.code = 'brief_not_approved';
      throw err;
    }
  }
  project.pipeline.lastError = null;
  let result;
  try {
    result = await planner.planProject({
      brief, contextGuide: project.contextGuide || bundle.guide,
      directorScript: project.directorScript || null, narration: project.narration || null, timing: project.narrationTiming || null
    }, {
      mock: opts.mock, provider: opts.provider, model: opts.model, baseUrl: opts.baseUrl, apiKey: opts.apiKey, seed: opts.seed,
      assetsBase: bundle.paths.root, projectDir: bundle.paths.root, allowNetwork: opts.allowNetwork
    });
  } catch (error) {
    project.pipeline.lastError = String(error.message || error);
    projectLib.saveBundle({ project, brief, story: bundle.story, scenes: bundle.scenes, questions: bundle.questions, guide: bundle.guide }, { cleanScenes: false });
    throw error;
  }
  if (result.brief) {
    brief = Object.assign({}, brief, result.brief);
    project.brief = brief;
    if (brief.theme) { project.theme = brief.theme; project.stylePack = brief.stylePack || brief.theme; }
    project.mode = brief.mode || project.mode || null;
    project.features = brief.features || project.features || null;
  }
  if (result.story && result.story.storyShape && !brief.storyShape) { brief.storyShape = result.story.storyShape; project.brief = brief; }
  if (result.narration) project.narrationMeta = result.narration;
  if (result.director) project.directorWarnings = result.director.warnings || project.directorWarnings || [];
  const guide = result.guide || project.contextGuide || bundle.guide || null;
  if (guide && result.reconciliation) guide.reconciliation = result.reconciliation;
  project.story = result.story;
  project.contextGuide = guide;
  project.directions = result.directions || [];
  project.provider = result.provider || null;
  project.pipeline.stage = 'planned';
  project.pipeline.preview = null;
  project.pipeline.film = null;
  project.pipeline.autoMode = project.pipeline.autoMode || Boolean(brief.autoMode);
  project.hashes = Object.assign({}, project.hashes || {}, {
    story: cacheLib.hashContent(result.story),
    scenes: cacheLib.hashContent(result.scenes),
    validation: cacheLib.hashContent(result.validation.summary)
  });
  const saved = projectLib.saveBundle({ project, brief, story: result.story, scenes: result.scenes, questions: bundle.questions, guide }, { validation: result.validation, cleanScenes: true });
  const storyboardPath = artifacts.writeStoryboardHtml({ project: saved.project, brief, story: result.story, scenes: result.scenes }, { validation: result.validation, outPath: saved.paths.storyboard });
  const checkpoint = cacheLib.loadCheckpoint(saved.paths.root);
  checkpoint.stages.plan = {
    completedAt: nowIso(), scenes: result.scenes.length, durationSec: result.compiled.reduce((s, c) => s + c.duration, 0),
    validationOk: result.validation.ok, errors: result.validation.errors.length, warnings: result.validation.warnings.length,
    provider: result.provider, directionMemory: (result.directionMemory || []).length
  };
  cacheLib.saveCheckpoint(saved.paths.root, checkpoint);
  return {
    ok: result.validation.ok,
    projectId: id,
    scenesCount: result.scenes.length,
    durationSec: result.compiled.reduce((s, c) => s + c.duration, 0),
    validation: result.validation,
    story: result.story,
    scenes: result.scenes,
    compiled: result.compiled,
    provider: result.provider,
    storyboardPath,
    project: saved.project
  };
}

function checkLocaleReady(scenes, locale) {
  if (!scenes || !scenes.length) return false;
  const hasCue = scenes.some((s) => (s.text || []).some((c) => (!c.lang || c.lang === locale || c.lang === 'both')));
  const hasDialogue = scenes.some((s) => (s.dialogue || []).some((d) => !d.lang || d.lang === locale || d.lang === 'both'));
  if (hasCue || hasDialogue) return true;
  const anyText = scenes.some((s) => (s.text || []).length > 0 || (s.dialogue || []).length > 0 || (s.presentation || []).some((p) => p.type === 'popText' || p.title || p.body || p.text));
  const allTextless = scenes.every((s) => s.textless === true);
  if (!anyText) return true;
  return allTextless;
}

function projectAudioSettings(project, brief, opts) {
  const o = opts || {};
  const sound = Object.assign({ enabled: true, music: true, sfx: true, ambience: true, musicVolume: 0.8, sfxVolume: 0.9, ambienceVolume: 0.75, targetLufs: -14 }, brief.sound || {}, (project.render && project.render.sound) || {}, o.sound || {});
  const enabled = o.audio !== false && o.noAudio !== true && o.silent !== true && brief.audio !== false && project.render.audio !== false && sound.enabled !== false;
  sound.enabled = enabled;
  return {
    audio: enabled,
    sound,
    targetLufs: o.targetLufs !== undefined ? Number(o.targetLufs) : (sound.targetLufs === undefined ? -14 : Number(sound.targetLufs)),
    truePeak: o.truePeak !== undefined ? Number(o.truePeak) : -1,
    globalAudio: (project.directorScript && project.directorScript.audio) || null
  };
}

function renderFormatFor(project, brief, opts) {
  const o = opts || {};
  const primary = formatLib.formatFrom({ width: project.render.width || 1920, height: project.render.height || 1080, ratio: project.render.ratio || project.render.ratio });
  if (o.width && o.height) {
    const target = formatLib.normalizeFormat({ width: Number(o.width), height: Number(o.height) });
    return { format: target, primary, reframed: target.width !== primary.width || target.height !== primary.height };
  }
  if (o['4k'] || o.fourK || o.resolution === '4k') {
    const portrait = primary.height > primary.width;
    const target = formatLib.normalizeFormat(portrait ? { width: 2160, height: 3840 } : { width: 3840, height: 2160 });
    return { format: target, primary, reframed: true };
  }
  if (!o.format && !o.ratio && !o.orientation) return { format: primary, reframed: false };
  const target = formatLib.formatFrom(o.format || o.ratio || o.orientation);
  const reframed = target.width !== primary.width || target.height !== primary.height;
  return { format: target, primary, reframed };
}

function scenesForFormat(scenes, project, formatInfo) {
  if (!formatInfo.reframed) return scenes;
  const from = { width: project.render.width || 1920, height: project.render.height || 1080 };
  return scenes.map((sc) => formatLib.reframeScene(sc, from, formatInfo.format));
}

async function preview(id, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const { project, brief, scenes } = bundle;
  if (!scenes || !scenes.length) {
    if (brief.approved) {
      await planProject(id, { auto: true, mock: opts.mock, provider: opts.provider });
      return preview(id, options);
    }
    const err = new Error('Project has no planned scenes yet.');
    err.code = 'not_planned';
    throw err;
  }
  const locale = i18n.normalizeLocale(opts.locale || project.activeLocale || brief.locale);
  if (!checkLocaleReady(scenes, locale)) {
    return { ok: false, stage: 'locale', code: 'missing_locale_text', message: 'No text cues exist for locale ' + locale + '. Create the film in that language or add a bilingual context guide.', locale };
  }
  const theme = project.theme || brief.theme || 'midnight-glass';
  const fps = Number(opts.fps) || project.render.fps || 30;
  const fmtInfo = renderFormatFor(project, brief, opts);
  const width = fmtInfo.format.width;
  const height = fmtInfo.format.height;
  const renderScenes = scenesForFormat(scenes, project, fmtInfo);
  const compiled = compile.compileScenes(renderScenes, { fps, width, height, assetsBase: bundle.paths.root });
  const validation = validate.validateProject({ brief, theme, story: bundle.story, contextGuide: project.contextGuide || bundle.guide }, compiled, { theme, locales: [locale], strictCoverage: false });
  if (!validation.ok && opts.force !== true) {
    project.pipeline.lastError = 'validation_failed';
    projectLib.saveBundle({ project, brief, story: bundle.story, scenes, questions: bundle.questions, guide: bundle.guide }, { validation, cleanScenes: false });
    return { ok: false, stage: 'validation', errors: validation.errors, warnings: validation.warnings, validation };
  }
  const lintReport = lintLib.lintProject(project, renderScenes, { theme, dims: { width, height }, locale });
  if (!lintReport.ok && opts.force !== true) {
    const lintErrors = lintReport.scenes.flatMap((sc) => sc.errors.map((e) => Object.assign({ sceneId: sc.sceneId }, e)));
    project.pipeline.lastError = 'lint_failed';
    return { ok: false, stage: 'lint', errors: lintErrors, warnings: lintReport.warnings, lint: lintReport };
  }
  const previewSeconds = Math.max(1, Number(opts.seconds || opts.previewSeconds || 20));
  const fmtSuffix = fmtInfo.reframed ? '-' + fmtInfo.format.ratio.replace(':', 'x') : '';
  const outName = (locale === brief.locale ? 'preview' : 'preview-' + locale) + fmtSuffix + '.mp4';
  const outPath = opts.outputPath || path.join(bundle.paths.outputDir, outName);
  const workers = opts.workers === undefined ? 1 : opts.workers;
  const audioArgs = projectAudioSettings(project, brief, opts);
  const render = await nodeRenderer.renderProject({
    compiledScenes: compiled, theme, locale, outPath, previewSeconds,
    projectDir: bundle.paths.root, cacheDir: bundle.paths.cacheDir,
    fps, width, height, workers, crf: opts.crf || 19, preset: opts.preset || 'medium', ssaa: opts.ssaa, draft: Boolean(opts.draft), transparent: Boolean(opts.transparent),
    reuseCache: opts.reuseCache !== false && !opts.draft,
    audio: audioArgs.audio, sound: audioArgs.sound, targetLufs: audioArgs.targetLufs, truePeak: audioArgs.truePeak, globalAudio: audioArgs.globalAudio
  });
  const imagesMap = await nodeRenderer.preloadSceneImages(compiled);
  const review = artifacts.buildReviewPacket({
    project, brief, story: bundle.story, scenes: renderScenes, compiledScenes: compiled,
    locale, theme, outputPath: outPath, reviewDir: bundle.paths.reviewDir, previewSeconds, mode: 'preview',
    artifactPrefix: locale === brief.locale ? 'preview' : 'preview-' + locale, renderResult: render, validation, images: imagesMap
  });
  let prepublishPath = null;
  try {
    const prepub = require('./review/prepublish');
    const rep = prepub.buildPrepublishReport(id, {});
    const paths = prepub.writePrepublishReport(rep, bundle.paths.reviewDir);
    prepublishPath = paths.jsonPath;
  } catch (err) { prepublishPath = null; }
  const accepted = Boolean(opts.accept || opts.auto || project.pipeline.autoMode || brief.autoMode);
  project.activeLocale = locale;
  project.pipeline.stage = 'previewed';
  project.pipeline.preview = {
    output: outPath, locale, seconds: previewSeconds, durationSec: render.durationSec, frames: render.expected.frameCount,
    verified: render.verification.ok, packetCount: render.verification.info.packetCount, renderedAt: nowIso(),
    accepted, acceptedAt: accepted ? nowIso() : null, reviewHtml: review.reviewHtml, reviewJson: review.reviewJson,
    evaluation_mode: 'metadata_and_frames'
  };
  project.hashes = Object.assign({}, project.hashes || {}, { preview: cacheLib.hashContent({ file: outPath, bytes: render.verification.bytes, frames: render.expected.frameCount }) });
  project.validation = { ok: validation.ok, errors: validation.errors.length, warnings: validation.warnings.length, summary: validation.summary, checks: validation.checks };
  projectLib.saveBundle({ project, brief, story: bundle.story, scenes, questions: bundle.questions, guide: bundle.guide }, { validation, cleanScenes: false });
  const checkpoint = cacheLib.loadCheckpoint(bundle.paths.root);
  checkpoint.stages.preview = { completedAt: nowIso(), output: outPath, locale, frames: render.expected.frameCount, verified: render.verification.ok, accepted };
  cacheLib.saveCheckpoint(bundle.paths.root, checkpoint);
  return {
    ok: true, stage: 'previewed', projectId: id, output: outPath, durationSec: render.durationSec, frames: render.expected.frameCount,
    verification: render.verification, audio: render.audio || null, review: { html: review.reviewHtml, json: review.reviewJson, frames: review.review.frames.summary }, prepublish: prepublishPath,
    validation, preview: project.pipeline.preview
  };
}

async function render(id, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  let { project } = bundle;
  const brief = bundle.brief;
  const scenes = bundle.scenes;
  if (!scenes || !scenes.length) {
    if (brief.approved) {
      await planProject(id, { auto: true, mock: opts.mock, provider: opts.provider });
      return render(id, options);
    }
    throw new Error('Project has no planned scenes.');
  }
  const wantAuto = Boolean(opts.auto || opts.yes || project.pipeline.autoMode);
  if (!project.pipeline.preview) {
    if (wantAuto || opts.autoPreview) {
      const pv = await preview(id, Object.assign({}, opts, { accept: true, auto: true, workers: opts.previewWorkers || 1, seconds: opts.previewSeconds || 20 }));
      if (!pv.ok) return pv;
      project = projectLib.loadBundle(id).project;
    } else {
      return { ok: false, stage: 'preview_gate', code: 'preview_required', message: 'Render a preview first and accept it (use --accept), or use --auto.' };
    }
  }
  if (!project.pipeline.preview.accepted && !wantAuto && !opts.accept) {
    return { ok: false, stage: 'preview_gate', code: 'preview_not_accepted', message: 'Preview has not been accepted. Run preview --accept or render --auto.' };
  }
  if (wantAuto && !project.pipeline.preview.accepted) {
    project.pipeline.preview.accepted = true;
    project.pipeline.preview.acceptedAt = nowIso();
    project.pipeline.autoMode = true;
  }
  const locale = i18n.normalizeLocale(opts.locale || project.pipeline.preview.locale || project.activeLocale || brief.locale);
  if (!checkLocaleReady(scenes, locale)) return { ok: false, stage: 'locale', code: 'missing_locale_text', message: 'No text cues for locale ' + locale + '.', locale };
  const theme = project.theme || brief.theme;
  const fps = Number(opts.fps) || project.render.fps || 30;
  const fmtInfo = renderFormatFor(project, brief, opts);
  const width = fmtInfo.format.width;
  const height = fmtInfo.format.height;
  const renderScenes = scenesForFormat(scenes, project, fmtInfo);
  const compiled = compile.compileScenes(renderScenes, { fps, width, height, assetsBase: bundle.paths.root });
  const validation = validate.validateProject({ brief, theme, story: bundle.story, contextGuide: project.contextGuide || bundle.guide }, compiled, { theme, locales: [locale], strictCoverage: false });
  if (!validation.ok && opts.force !== true) {
    project.pipeline.lastError = 'validation_failed';
    projectLib.saveBundle({ project, brief, story: bundle.story, scenes, questions: bundle.questions, guide: bundle.guide }, { validation, cleanScenes: false });
    return { ok: false, stage: 'validation', errors: validation.errors, warnings: validation.warnings, validation };
  }
  const renderLint = lintLib.lintProject(project, renderScenes, { theme, dims: { width, height }, locale });
  if (!renderLint.ok && opts.force !== true) {
    const lintErrors = renderLint.scenes.flatMap((sc) => sc.errors.map((e) => Object.assign({ sceneId: sc.sceneId }, e)));
    project.pipeline.lastError = 'lint_failed';
    return { ok: false, stage: 'lint', errors: lintErrors, warnings: renderLint.warnings, lint: renderLint };
  }
  const fmtSuffix = fmtInfo.reframed ? '-' + fmtInfo.format.ratio.replace(':', 'x') : '';
  const ext = opts.transparent ? (/webm/i.test(String(opts.outputName || '')) ? '.webm' : '.mov') : '.mp4';
  const outName = opts.outputName || ((locale === brief.locale ? 'film' : 'film-' + locale) + fmtSuffix + ext);
  const outPath = opts.outputPath || path.join(bundle.paths.outputDir, outName);
  const workers = opts.workers === undefined ? Math.min(4, Math.max(1, os.cpus().length)) : Math.max(1, opts.workers);
  const renderStart = Date.now();
  const audioArgs = projectAudioSettings(project, brief, opts);
  const renderResult = await nodeRenderer.renderProject({
    compiledScenes: compiled, theme, locale, outPath,
    projectDir: bundle.paths.root, cacheDir: bundle.paths.cacheDir,
    fps, width, height, workers, crf: opts.crf || 19, preset: opts.preset || 'medium', ssaa: opts.ssaa, draft: Boolean(opts.draft), transparent: Boolean(opts.transparent), reuseCache: opts.reuseCache !== false && !opts.draft,
    audio: audioArgs.audio, sound: audioArgs.sound, targetLufs: audioArgs.targetLufs, truePeak: audioArgs.truePeak, globalAudio: audioArgs.globalAudio
  });
  const renderMs = Date.now() - renderStart;
  validation.checks.ffprobe = {
    ok: renderResult.verification.ok,
    packetCount: renderResult.verification.info.packetCount,
    expectedFrames: renderResult.expected.frameCount,
    durationSec: renderResult.verification.info.duration,
    width: renderResult.verification.info.width,
    height: renderResult.verification.info.height,
    fps: renderResult.verification.info.fps,
    codec: renderResult.verification.info.codec,
    pixFmt: renderResult.verification.info.pixFmt,
    audioStreams: renderResult.verification.info.audioStreams,
    audioCodec: renderResult.verification.info.audioCodec || null,
    loudness: renderResult.verification.info.loudness || null,
    audioSync: renderResult.verification.info.audioDuration || null
  };
  validation.checks.hashes = { ok: true, fileHash: cacheLib.fileHash(outPath) };
  validation.checks.evaluation_mode = 'metadata_and_frames';
  const imagesMap = await nodeRenderer.preloadSceneImages(compiled);
  const review = artifacts.buildReviewPacket({
    project, brief, story: bundle.story, scenes: renderScenes, compiledScenes: compiled,
    locale, theme, outputPath: outPath, reviewDir: bundle.paths.reviewDir, mode: 'film',
    artifactPrefix: locale === brief.locale ? 'film' : 'film-' + locale, renderResult, validation, images: imagesMap
  });
  let prepublishPath = null;
  try {
    const prepub = require('./review/prepublish');
    const rep = prepub.buildPrepublishReport(id, {});
    const paths = prepub.writePrepublishReport(rep, bundle.paths.reviewDir);
    prepublishPath = paths.jsonPath;
  } catch (err) { prepublishPath = null; }
  project.activeLocale = locale;
  project.pipeline.stage = 'rendered';
  project.pipeline.film = {
    output: outPath, locale, bytes: renderResult.verification.bytes, durationSec: renderResult.durationSec, frames: renderResult.expected.frameCount,
    verified: renderResult.verification.ok, packetCount: renderResult.verification.info.packetCount, renderMs, renderedAt: nowIso(),
    workers, reviewHtml: review.reviewHtml, reviewJson: review.reviewJson,
    evaluation_mode: 'metadata_and_frames'
  };
  project.hashes = Object.assign({}, project.hashes || {}, { film: validation.checks.hashes.fileHash, filmMeta: cacheLib.hashContent({ output: outPath, frames: renderResult.expected.frameCount, locale, theme }) });
  project.validation = { ok: validation.ok, errors: validation.errors.length, warnings: validation.warnings.length, summary: validation.summary, checks: validation.checks };
  project.setup = undefined;
  projectLib.saveBundle({ project, brief, story: bundle.story, scenes, questions: bundle.questions, guide: bundle.guide }, { validation, cleanScenes: false });
  if (!project.pipeline.localizations) project.pipeline.localizations = {};
  project.pipeline.localizations[locale] = { film: outPath, preview: project.pipeline.preview ? project.pipeline.preview.output : null };
  projectLib.saveBundle({ project, brief, story: bundle.story, scenes, questions: bundle.questions, guide: bundle.guide }, { validation, cleanScenes: false });
  const checkpoint = cacheLib.loadCheckpoint(bundle.paths.root);
  checkpoint.stages.render = { completedAt: nowIso(), output: outPath, frames: renderResult.expected.frameCount, verified: renderResult.verification.ok, renderMs, workers, locale };
  cacheLib.saveCheckpoint(bundle.paths.root, checkpoint);
  return {
    ok: true, stage: 'rendered', projectId: id, output: outPath, durationSec: renderResult.durationSec, frames: renderResult.expected.frameCount,
    bytes: renderResult.verification.bytes, renderMs, workers, verification: renderResult.verification, audio: renderResult.audio || null,
    review: { html: review.reviewHtml, json: review.reviewJson, frames: review.review.frames.summary }, prepublish: prepublishPath,
    validation, film: project.pipeline.film
  };
}

async function renderScene(id, sceneId, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const scene = bundle.scenes.find((s) => s.id === sceneId);
  if (!scene) return { ok: false, code: 'scene_not_found', message: 'Scene not found: ' + sceneId };
  const theme = opts.theme || bundle.project.theme || bundle.brief.theme;
  const locale = i18n.normalizeLocale(opts.locale || bundle.project.activeLocale || bundle.brief.locale);
  const compiled = compile.compileScene(scene, { fps: bundle.project.render.fps, width: bundle.project.render.width, height: bundle.project.render.height, theme, locale, assetsBase: bundle.paths.root });
  const local = validate.validateCompiledScene(compiled, { theme, locales: [locale] });
  if (!local.ok && !opts.force) return { ok: false, stage: 'validation', errors: local.errors };
  const outPath = opts.outputPath || path.join(bundle.paths.outputDir, 'scene-' + sceneId + '-' + locale + '.mp4');
  const audioArgs = projectAudioSettings(bundle.project, bundle.brief, opts);
  const res = await nodeRenderer.renderProject({
    compiledScenes: [compiled], theme, locale, outPath, projectDir: bundle.paths.root, cacheDir: bundle.paths.cacheDir,
    fps: bundle.project.render.fps, width: bundle.project.render.width, height: bundle.project.render.height,
    workers: 1, crf: opts.crf || 19, preset: opts.preset || 'medium', ssaa: opts.ssaa, draft: Boolean(opts.draft), transparent: Boolean(opts.transparent), reuseCache: opts.reuseCache !== false && !opts.draft,
    audio: audioArgs.audio, sound: audioArgs.sound, targetLufs: audioArgs.targetLufs, truePeak: audioArgs.truePeak
  });
  return { ok: true, sceneId, output: outPath, verification: res.verification, durationSec: res.durationSec, frames: res.expected.frameCount };
}

async function saveSceneRevision(id, sceneId, nextSceneInput, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const { project, brief, scenes, story } = bundle;
  const idx = scenes.findIndex((s) => s.id === sceneId);
  if (idx === -1) return { ok: false, code: 'scene_not_found', message: 'Scene not found: ' + sceneId };
  const theme = project.theme || brief.theme;
  const locale = brief.locale || 'en';
  let nextScene;
  try {
    nextScene = dsl.normalizeScene(util.clone(nextSceneInput));
  } catch (e) {
    return { ok: false, code: 'scene_invalid', message: String(e.message || e) };
  }
  if (nextScene.id !== sceneId) nextScene.id = sceneId;
  // ---- Human-edit repair: keep small studio edits saveable and previewable.
  const oldDuration = Number(scenes[idx].duration) || 0;
  const sanitizeErr = [];
  for (const cue of nextScene.text || []) {
    if (typeof cue.text !== 'string') cue.text = String(cue.text || '');
    const clean = sanitizeLib.sanitizeText(cue.text);
    if (!clean.ok) sanitizeErr.push({ code: 'text_rejected', cueId: cue.id, message: 'Text rejected: ' + (clean.reason || 'unsafe content') });
    else cue.text = clean.text;
    cue.role = dsl.TEXT_ROLES.has(cue.role) ? cue.role : 'explanation';
    cue.layout = dsl.TEXT_LAYOUTS.has(cue.layout) ? cue.layout : 'auto';
    cue.start = Number(cue.start) || 0;
    cue.end = Number(cue.end) || cue.start + 2;
    if (cue.end <= cue.start + 0.2) cue.end = cue.start + 1.2;
    const hold = timing.holdForText(cue.text, cue.lang || locale, { pause: 0.1 });
    const wpm = cue.end > cue.start ? (i18n.wordCount(cue.text) / (cue.end - cue.start)) * 60 : 9999;
    const maxWpm = i18n.getLocale(cue.lang || locale).wordsPerMinute * 1.5;
    if (wpm > maxWpm || cue.end - cue.start < 0.6) cue.end = cue.start + Math.max(1.2, hold * 0.82);
    cue.start = Math.max(0, Math.round(cue.start * 100) / 100);
    cue.end = Math.max(cue.start + 0.4, Math.round(cue.end * 100) / 100);
  }
  for (const d of nextScene.dialogue || []) {
    if (typeof d.text !== 'string') d.text = String(d.text || '');
    const clean = sanitizeLib.sanitizeText(d.text);
    if (!clean.ok) sanitizeErr.push({ code: 'dialogue_rejected', dialogueId: d.id, message: 'Dialogue text rejected: ' + (clean.reason || 'unsafe content') });
    else d.text = clean.text;
    d.style = d.style || 'box';
    d.at = Math.max(0, Number(d.at) || 0);
    d.end = Number(d.end) || d.at + 2;
    const hold = timing.holdForText(d.text, d.lang || locale, { pause: 0.1 });
    const wpm = d.end > d.at ? (i18n.wordCount(d.text) / (d.end - d.at)) * 60 : 9999;
    const maxWpm = i18n.getLocale(d.lang || locale).wordsPerMinute * 1.5;
    if (wpm > maxWpm || d.end - d.at < 0.8) d.end = d.at + Math.max(1.4, hold * 0.85);
    d.at = Math.round(d.at * 100) / 100;
    d.end = Math.round(d.end * 100) / 100;
  }
  if (sanitizeErr.length && !opts.force) return { ok: false, stage: 'validation', errors: sanitizeErr, sceneId };
  // Deleting all text makes a scene textless automatically (no empty-scene failure).
  const presText = (nextScene.presentation || []).some((p) => p && (p.type === 'popText' || typeof p.title === 'string' || typeof p.body === 'string' || typeof p.text === 'string'));
  if (!(nextScene.text || []).length && !(nextScene.dialogue || []).length && !presText) {
    nextScene.textless = true;
    nextScene.chrome = false;
  } else if (nextScene.textless === true && ((nextScene.text || []).length || (nextScene.dialogue || []).length)) {
    nextScene.textless = false;
  }
  // Ensure at least one causal action remains after deleting beats/actors.
  const ownActions = (nextScene.actors || []).flatMap((a) => (a.actions || []).map((b) => Object.assign({ actor: a.id }, b)));
  const allBeats = (nextScene.beats || []).concat(ownActions).filter((b) => (b.kind === 'action' || b.kind === 'contact' || b.action) && b.action && !['pause', 'nod', 'shakeHead'].includes(b.action));
  if (!allBeats.length && (nextScene.actors || []).length) {
    const lead = nextScene.actors[0].id;
    nextScene.beats = (nextScene.beats || []).concat([{ id: nextScene.id + '-auto-open', at: 0.25, dur: 1.1, kind: 'action', actor: lead, action: 'gesture', params: { style: 'open' }, description: 'The lead opens the scene with a calm gesture.' }]);
  }
  // Extend duration if edited text/dialogue now needs more room.
  if (nextScene.actors) for (const a of nextScene.actors) {
    for (const b of a.actions || []) if (b.at === undefined) b.at = 0;
    for (const b of nextScene.beats || []) if (b.actor === a.id && b.at === undefined) b.at = 0;
  }
  let maxEnd = nextScene.duration;
  for (const c of nextScene.text || []) maxEnd = Math.max(maxEnd, c.end);
  for (const d of nextScene.dialogue || []) maxEnd = Math.max(maxEnd, d.end);
  for (const b of nextScene.beats || []) maxEnd = Math.max(maxEnd, (Number(b.at) || 0) + (Number(b.dur) || 0));
  if (maxEnd > nextScene.duration + 0.03) {
    const newDuration = Math.min(600, Math.max(1, Math.ceil((maxEnd + 0.35) * 10) / 10));
    nextScene.duration = newDuration;
    if (nextScene.camera && Array.isArray(nextScene.camera.keyframes) && nextScene.camera.keyframes.length) {
      const last = nextScene.camera.keyframes[nextScene.camera.keyframes.length - 1];
      last.at = newDuration;
    }
  }
  const durationDelta = Math.round((Number(nextScene.duration) - oldDuration) * 1000) / 1000;
  if (durationDelta !== 0 && story) {
    for (const act of story.acts || []) {
      act.durationSec = Math.max(1, (Number(act.durationSec) || 0) + durationDelta);
      for (const ch of act.chapters || []) if ((ch.sceneIds || []).includes(sceneId)) ch.durationSec = Math.max(0.5, (Number(ch.durationSec) || 0) + durationDelta);
    }
    brief.durationSec = Math.max(1, Math.round((Number(brief.durationSec) || 0) + durationDelta));
    project.brief = brief;
  }
  // Resolve layout conflicts (including manually nudged/locked items) automatically.
  const applyLayout = () => {
    try {
      const laid = layoutLib.resolveSceneLayout(nextScene, { theme, width: project.render.width, height: project.render.height, resolveLocked: true });
      nextScene = laid.scene;
    } catch (e) { /* validation below reports layout errors */ }
  };
  applyLayout();
  let compiledSingle;
  let local;
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      compiledSingle = compile.compileScene(nextScene, { fps: project.render.fps, width: project.render.width, height: project.render.height, theme, locale, assetsBase: bundle.paths.root });
      local = validate.validateCompiledScene(compiledSingle, { theme, locales: [brief.locale, brief.secondaryLocale].filter(Boolean), strictCoverage: false });
      if (local.ok) break;
      // If a pop-up/image collides with a speech box and has no free spatial slot,
      // move it into a dialogue-free time window instead of failing the save.
      const camFast = (local.errors || []).some((e) => e.code === 'camera_too_fast' || e.code === 'camera_invalid');
      if (camFast && nextScene.camera && Array.isArray(nextScene.camera.shots)) {
        let camChanged = false;
        for (const sh of nextScene.camera.shots) {
          const curMove = Number(sh.move) || 1.35;
          if (curMove < 2.8) { sh.move = Math.round(Math.max(1.35, curMove * 1.45) * 100) / 100; camChanged = true; }
        }
        if (camChanged) continue;
      }
      const conflictIds = new Set((local.errors || []).filter((e) => e.code === 'layout_overlap' && e.kind === 'presentation-bubble').map((e) => e.a));
      if (!conflictIds.size) break;
      const dlg = (nextScene.dialogue || []).slice().map((d) => ({ a: Number(d.at) || 0, b: Number(d.end) || ((Number(d.at) || 0) + (Number(d.dur) || 3)) })).sort((x, y) => x.a - y.a);
      const merged = [];
      for (const iv of dlg) { const last = merged[merged.length - 1]; if (last && iv.a <= last.b + 0.12) last.b = Math.max(last.b, iv.b); else merged.push({ a: iv.a, b: iv.b }); }
      const gaps = [];
      let cursor = 0.12;
      for (const iv of merged) { if (iv.a - cursor >= 0.95) gaps.push({ a: cursor, b: iv.a - 0.06 }); cursor = Math.max(cursor, iv.b + 0.06); }
      if (nextScene.duration - cursor >= 0.95) gaps.push({ a: cursor, b: nextScene.duration - 0.08 });
      let changed = false;
      for (const item of nextScene.presentation || []) {
        if (!item || !conflictIds.has(item.id)) continue;
        if (!gaps.length) continue;
        const origAt = Number(item.at) || 0;
        gaps.sort((g1, g2) => Math.abs((g1.a + g1.b) / 2 - origAt) - Math.abs((g2.a + g2.b) / 2 - origAt));
        const gap = gaps[0];
        const gapLen = gap.b - gap.a;
        const dur = Math.max(0.7, Math.min(Number(item.dur) || 2.0, gapLen));
        item.at = Math.round((gap.a + 0.03) * 100) / 100;
        item.dur = Math.round(Math.min(gapLen - 0.02, dur) * 100) / 100;
        if (item.end !== undefined) item.end = Math.round((item.at + item.dur) * 100) / 100;
        changed = true;
      }
      if (!changed) break;
      applyLayout();
    }
  } catch (e) {
    return { ok: false, stage: 'validation', message: String(e.message || e), errors: (e.errors || [{ code: 'compile_error', message: String(e.message || e) }]), sceneId };
  }
  if (!local.ok && !opts.force) return { ok: false, stage: 'validation', errors: local.errors, sceneId };
  const nextScenes = scenes.slice();
  nextScenes[idx] = nextScene;
  const compiled = compile.compileScenes(nextScenes, { fps: project.render.fps, width: project.render.width, height: project.render.height, assetsBase: bundle.paths.root });
  const validation = validate.validateProject({ brief, theme, story: bundle.story, contextGuide: project.contextGuide || bundle.guide }, compiled, { theme, locales: [brief.locale, brief.secondaryLocale].filter(Boolean), strictCoverage: false });
  if (!validation.ok && !opts.force) return { ok: false, stage: 'project_validation', errors: validation.errors, sceneId };
  project.pipeline.stage = 'planned';
  project.pipeline.preview = null;
  project.pipeline.film = null;
  project.hashes = Object.assign({}, project.hashes || {}, { scenes: cacheLib.hashContent(nextScenes) });
  const saved = projectLib.saveBundle({ project, brief, story: bundle.story, scenes: nextScenes, questions: bundle.questions, guide: bundle.guide }, { validation, cleanScenes: false });
  artifacts.writeStoryboardHtml({ project: saved.project, brief, story: bundle.story, scenes: nextScenes }, { validation, outPath: saved.paths.storyboard });
  return { ok: true, sceneId, scene: nextScene, validation };
}

async function reviseScene(id, sceneId, patch) {
  const bundle = projectLib.loadBundle(id);
  const scene = bundle.scenes.find((s) => s.id === sceneId);
  if (!scene) return { ok: false, code: 'scene_not_found', message: 'Scene not found: ' + sceneId };
  const next = Object.assign({}, scene, patch || {});
  if (patch && patch.camera && typeof patch.camera === 'object') next.camera = Object.assign({}, scene.camera || {}, patch.camera);
  if (patch && patch.context && typeof patch.context === 'object') next.context = Object.assign({}, scene.context || {}, patch.context);
  next.id = scene.id;
  next.duration = patch && patch.duration !== undefined ? Number(patch.duration) : scene.duration;
  return saveSceneRevision(id, sceneId, next, {});
}

async function regenerateScene(id, sceneId, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const scene = bundle.scenes.find((s) => s.id === sceneId);
  if (!scene) return { ok: false, code: 'scene_not_found', message: 'Scene not found: ' + sceneId };
  let next;
  if (opts.scene) {
    next = util.clone(opts.scene);
    next.id = sceneId;
  } else if (scene.context && scene.context.guideSceneId && bundle.guide) {
    const normalized = contextNormalize.normalizeContext(bundle.guide, { auto: true, locale: bundle.brief.locale, durationSec: bundle.brief.durationSec });
    const seed = normalized.sceneSeeds.find((s) => s.id === scene.context.guideSceneId);
    if (!seed) return { ok: false, code: 'guide_seed_missing', message: 'No context-guide seed for ' + sceneId };
    const newDuration = opts.duration !== undefined ? Number(opts.duration) : scene.duration;
    next = planner.buildGuideScene({
      seed, id: scene.id, chapterId: scene.chapterId, number: scene.chapterNumber || seed.number, chapterTitle: scene.chapterTitle || seed.name,
      duration: newDuration, locale: bundle.brief.locale, secondary: bundle.brief.secondaryLocale,
      allText: Object.values(seed.textByLocale || {}).join(' '),
      setting: scene.setting || 'stage', isFirst: bundle.scenes.indexOf(scene) === 0, motif: scene.motif || null
    });
  } else {
    const candidates = direction.generateCandidates(scene);
    const currentId = scene.directionChoice && scene.directionChoice.id;
    const alt = candidates.find((c) => c.id !== currentId) || candidates[0];
    next = util.clone(alt.scene);
    next.directionChoice = { id: alt.id, label: alt.label, reason: 'regenerated with alternate staging candidate', candidates: candidates.map((c) => ({ id: c.id, label: c.label })) };
    next.seed = (Number(scene.seed) + 1) % 1000000007;
  }
  const res = await saveSceneRevision(id, sceneId, next, opts);
  if (res.ok && opts.render) {
    res.render = await renderScene(id, sceneId, opts);
  }
  return res;
}

async function localize(id, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const { project, brief, scenes } = bundle;
  const target = i18n.normalizeLocale(opts.locale || opts.lang || opts.language || (brief.locale === 'en' ? 'fa' : 'en'));
  if (target === brief.locale) return { ok: true, projectId: id, locale: target, note: 'Project already uses this locale.' };
  const ready = checkLocaleReady(scenes, target);
  if (!ready) {
    return {
      ok: false, code: 'missing_locale_text', locale: target,
      message: 'This project has no on-screen text cues for locale ' + target + '. Bilingual context guides localize without replanning; for single-language prompt projects, create a new project in the target language with create --lang ' + target + '.'
    };
  }
  project.activeLocale = target;
  project.pipeline.localizations = project.pipeline.localizations || {};
  project.pipeline.localizations[target] = project.pipeline.localizations[target] || { preview: null, film: null };
  projectLib.saveBundle({ project, brief, story: bundle.story, scenes, questions: bundle.questions, guide: bundle.guide }, { cleanScenes: false });
  const out = { ok: true, projectId: id, locale: target, ready: true, scenes: scenes.length };
  if (opts.renderPreview) out.preview = await preview(id, Object.assign({}, opts, { locale: target }));
  if (opts.render) out.film = await render(id, Object.assign({}, opts, { locale: target }));
  return out;
}

function status(id) {
  const bundle = projectLib.loadBundle(id);
  const { project, brief, scenes } = bundle;
  const p = bundle.paths;
  const fileInfo = (f) => fs.existsSync(f) ? { exists: true, bytes: fs.statSync(f).size, mtime: fs.statSync(f).mtime.toISOString() } : { exists: false };
  return {
    id,
    brief: briefSummary(brief),
    stage: project.pipeline.stage,
    scenes: (scenes || []).length,
    durationSec: (scenes || []).reduce((s, x) => s + x.duration, 0),
    validation: project.validation,
    theme: project.theme,
    ratio: project.render.ratio || brief.ratio,
    resolution: { width: project.render.width, height: project.render.height },
    audio: project.render.audio !== false && brief.audio !== false,
    sound: project.render.sound || brief.sound || null,
    provider: project.provider,
    preview: project.pipeline.preview ? Object.assign({}, project.pipeline.preview, { file: fileInfo(project.pipeline.preview.output) }) : null,
    film: project.pipeline.film ? Object.assign({}, project.pipeline.film, { file: fileInfo(project.pipeline.film.output) }) : null,
    localizations: project.pipeline.localizations || {},
    directions: project.directions || [],
    files: {
      brief: p.brief, story: p.story, project: p.project, storyboard: p.storyboard,
      validation: path.join(p.reviewDir, 'validation.json'),
      reviewIndex: path.join(p.reviewDir, 'index.html'),
      previewReview: path.join(p.reviewDir, 'preview-review.html'),
      filmReview: path.join(p.reviewDir, 'film-review.html')
    },
    contextGuide: project.contextGuide ? { scenes: (project.contextGuide.scenes || []).length, durationSec: project.contextGuide.durationSec, reconciliation: project.contextGuide.reconciliation || null } : null,
    checkpoint: cacheLib.loadCheckpoint(p.root),
    cache: cacheLib.cacheStats(p.cacheDir)
  };
}

function list() {
  return projectLib.listProjects();
}

function load(id) {
  return projectLib.loadBundle(id);
}

function reviewInfo(id) {
  const bundle = projectLib.loadBundle(id);
  const dir = bundle.paths.reviewDir;
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.html') || f.endsWith('.json') || f.endsWith('.png')) : [];
  return { projectId: id, reviewDir: dir, indexHtml: path.join(dir, 'index.html'), previewHtml: path.join(dir, 'preview-review.html'), filmHtml: path.join(dir, 'film-review.html'), files };
}

function acceptPreview(id) {
  const bundle = projectLib.loadBundle(id);
  const { project, brief } = bundle;
  if (!project.pipeline.preview) return { ok: false, code: 'no_preview', message: 'No preview exists yet.' };
  project.pipeline.preview.accepted = true;
  project.pipeline.preview.acceptedAt = nowIso();
  projectLib.saveBundle({ project, brief, story: bundle.story, scenes: bundle.scenes, questions: bundle.questions, guide: bundle.guide }, { cleanScenes: false });
  return { ok: true, projectId: id, preview: project.pipeline.preview };
}

function normalizeTargetKind(kind) {
  const k = String(kind || '').toLowerCase();
  const map = {
    text: 'text', cue: 'text', cueText: 'text', caption: 'text', subtitle: 'text',
    dialogue: 'dialogue', bubble: 'dialogue', line: 'dialogue',
    presentation: 'presentation', popup: 'presentation', card: 'presentation', image: 'presentation',
    prop: 'props', props: 'props', actor: 'actors', actors: 'actors', character: 'actors',
    asset: 'assets', assets: 'assets'
  };
  return map[k] || map[k.replace(/s$/, '')] || null;
}

function findSceneElement(scene, target) {
  if (!target) return null;
  const kind = normalizeTargetKind(target.kind || target.type || target.elementKind);
  const id = target.id || target.elementId;
  if (!kind || !id) return null;
  const arr = scene[kind];
  if (!Array.isArray(arr)) return null;
  const idx = arr.findIndex((x) => x && x.id === id);
  if (idx === -1) return null;
  return { kind, id, arr, idx, item: arr[idx] };
}

function defaultBoxFor(scene, kind, item, theme, locale) {
  const dims = { width: 1920, height: 1080 };
  if (kind === 'text') {
    const captions = require('./draw/captions');
    const lay = captions.layoutCue(null, item, theme, locale, dims, null);
    return { x: lay.box.x, y: lay.box.y };
  }
  if (kind === 'presentation') {
    const pres = require('./draw/presentation');
    const rect = pres.resolveRect(item, theme, item.type || 'card', scene.duration || 20);
    return { x: rect.x, y: rect.y };
  }
  return null;
}

async function applySceneEdit(id, sceneId, op, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const { project, brief, scenes } = bundle;
  const sceneIdx = scenes.findIndex((s) => s.id === sceneId);
  if (sceneIdx === -1) return { ok: false, code: 'scene_not_found', message: 'Scene not found: ' + sceneId };
  const scene = util.clone(scenes[sceneIdx]);
  const theme = themeLib.get(opts.theme || project.theme || brief.theme);
  const locale = i18n.normalizeLocale(opts.locale || brief.locale);
  const operations = Array.isArray(op) ? op : (op && Array.isArray(op.operations) ? op.operations : [op]);
  const applied = [];
  for (const operation of operations) {
    if (!operation || typeof operation !== 'object') continue;
    const kindOp = operation.op || operation.action || 'edit';
    // Camera shot operations (agent/CLI/studio convenience, before element lookup)
    if (['shot-add', 'addShot', 'add-shot', 'camera-add-shot', 'shot-update', 'updateShot', 'update-shot', 'shot-delete', 'deleteShot', 'delete-shot', 'camera-set', 'setCamera'].includes(kindOp)) {
      if (!scene.camera || typeof scene.camera !== 'object') scene.camera = {};
      const cam = scene.camera;
      if (!Array.isArray(cam.shots)) cam.shots = [];
      if (kindOp === 'camera-set' || kindOp === 'setCamera') {
        const camFields = operation.camera || operation.value || operation.fields || {};
        for (const k of Object.keys(camFields)) cam[k] = camFields[k];
        applied.push({ op: kindOp });
        continue;
      }
      if (kindOp === 'shot-add' || kindOp === 'addShot' || kindOp === 'add-shot' || kindOp === 'camera-add-shot') {
        const sh = Object.assign({ shot: 'medium', at: Number.isFinite(Number(operation.at)) ? Number(operation.at) : 0, move: 1.35, follow: true }, operation.shot || operation.value || operation.fields || operation);
        delete sh.op; delete sh.action;
        if (!sh.id) {
          let n = cam.shots.length + 1;
          while (cam.shots.some((x) => x && x.id === 'shot-' + n)) n++;
          sh.id = 'shot-' + n;
        }
        if (Array.isArray(cam.shots) === false) cam.shots = [];
        cam.shots.push(sh);
        cam.shots.sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0));
        applied.push({ op: kindOp, id: sh.id });
        continue;
      }
      const shotId = operation.id || operation.shotId || (operation.target && operation.target.id);
      const idxShot = cam.shots.findIndex((x) => x && x.id === shotId);
      if (idxShot === -1) {
        applied.push({ op: kindOp, skipped: 'shot not found: ' + shotId });
        continue;
      }
      if (kindOp === 'shot-delete' || kindOp === 'deleteShot' || kindOp === 'delete-shot') {
        cam.shots.splice(idxShot, 1);
        applied.push({ op: kindOp, id: shotId });
        continue;
      }
      const fields = operation.fields || operation.shot || operation.value || {};
      const next = Object.assign({}, cam.shots[idxShot], fields);
      delete next.op; delete next.action;
      next.id = cam.shots[idxShot].id;
      cam.shots[idxShot] = next;
      cam.shots.sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0));
      applied.push({ op: kindOp, id: shotId });
      continue;
    }
    const target = operation.target || { kind: operation.kind, id: operation.id };
    const found = findSceneElement(scene, target);
    if (!found) {
      if (kindOp === 'delete') continue;
      return { ok: false, code: 'element_not_found', message: 'Element not found: ' + JSON.stringify(target) };
    }
    if (kindOp === 'delete' || kindOp === 'remove') {
      found.arr.splice(found.idx, 1);
      if (found.kind === 'props') {
        scene.beats = (scene.beats || []).filter((b) => !(b.target === found.id || (b.params && b.params.target === found.id)));
      }
      if (found.kind === 'actors') {
        scene.beats = (scene.beats || []).filter((b) => b.actor !== found.id && b.actorId !== found.id);
        scene.dialogue = (scene.dialogue || []).filter((d) => d.actor !== found.id);
        for (const prop of scene.props || []) if (prop.params && prop.params.actor === found.id) prop.params.actor = undefined;
      }
      if (found.kind === 'assets') {
        scene.presentation = (scene.presentation || []).filter((p) => !(p.type === 'image' && p.asset === found.id));
      }
      if (found.kind === 'presentation' && found.item.type === 'image' && found.item.asset) {
        const stillUsed = (scene.presentation || []).some((p) => p.type === 'image' && p.asset === found.item.asset);
        if (!stillUsed) scene.assets = (scene.assets || []).filter((a) => a.id !== found.item.asset);
      }
      applied.push({ op: kindOp, target });
      continue;
    }
    if (kindOp === 'nudge' || kindOp === 'move') {
      const dx = Number(operation.dx || 0);
      const dy = Number(operation.dy || 0);
      if (found.kind === 'text') {
        const base = found.item.x === undefined || found.item.y === undefined ? defaultBoxFor(scene, 'text', found.item, theme, locale) : { x: found.item.x, y: found.item.y };
        found.item.x = Math.round((base.x + dx) * 10) / 10;
        found.item.y = Math.round((base.y + dy) * 10) / 10;
        found.item.lockedLayout = true;
      } else if (found.kind === 'presentation') {
        if (found.item.type === 'popText' && found.item.x === undefined) {
          const r = require('./draw/presentation').resolveRect(found.item, theme, 'popText', scene.duration || 20);
          found.item.x = r.x; found.item.y = r.y;
        }
        const base = found.item.x === undefined || found.item.y === undefined ? defaultBoxFor(scene, 'presentation', found.item, theme, locale) : { x: found.item.x, y: found.item.y };
        found.item.x = Math.round((base.x + dx) * 10) / 10;
        found.item.y = Math.round((base.y + dy) * 10) / 10;
        found.item.lockedLayout = true;
      } else if (found.kind === 'props') {
        found.item.x = Math.round(((found.item.x === undefined ? 960 : found.item.x) + dx) * 10) / 10;
        found.item.y = Math.round(((found.item.y === undefined ? 620 : found.item.y) + dy) * 10) / 10;
        found.item.lockedLayout = true;
      } else if (found.kind === 'actors') {
        found.item.start = found.item.start || {};
        found.item.start.x = Math.round(((found.item.start.x === undefined ? 640 : found.item.start.x) + dx) * 10) / 10;
        found.item.start.y = Math.round(((found.item.start.y === undefined ? 760 : found.item.start.y) + dy) * 10) / 10;
      } else if (found.kind === 'assets') {
        applied.push({ op: kindOp, target, skipped: 'asset metadata has no position; nudge its image item' });
        continue;
      }
      applied.push({ op: kindOp, target, dx, dy });
      continue;
    }
    // edit fields
    if (operation.fields && typeof operation.fields === 'object') {
      for (const key of Object.keys(operation.fields)) found.item[key] = operation.fields[key];
    } else {
      const field = operation.field || operation.prop || operation.property;
      if (!field) return { ok: false, code: 'field_required', message: 'edit requires field/value' };
      let value = operation.value !== undefined ? operation.value : operation.text;
      if (['start', 'end', 'at', 'dur', 'x', 'y', 'w', 'h', 'scale', 'duration', 'size'].includes(field) && value !== undefined) value = Number(value);
      found.item[field] = value;
    }
    if (found.kind === 'text' && found.item.x !== undefined) found.item.lockedLayout = true;
    applied.push({ op: kindOp, target, field: operation.field || null });
  }
  // keep scene timeline valid if duration changed manually
  const res = await saveSceneRevision(id, sceneId, scene, opts);
  if (!res.ok) return res;
  return Object.assign({ ok: true, sceneId, applied, scene: res.scene, validation: res.validation }, res);
}

async function addAsset(id, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const { project, brief, scenes } = bundle;
  if (!scenes || !scenes.length) return { ok: false, code: 'not_planned', message: 'Plan the project before adding assets.' };
  const assetsLib = require('./assets');
  let imported;
  if (opts.url) {
    if (opts.allowNetwork === false) return { ok: false, error: 'network_disabled' };
    imported = await assetsLib.importAsset({ projectDir: bundle.paths.root, url: opts.url, name: opts.name, id: opts.id || opts.name, alt: opts.alt, source: opts.source, license: opts.license, creator: opts.creator, timeoutMs: opts.timeoutMs || 15000 });
  } else if (opts.file) {
    imported = await assetsLib.importAsset({ projectDir: bundle.paths.root, file: opts.file, name: opts.name, id: opts.id || opts.name, alt: opts.alt, source: opts.source, license: opts.license, creator: opts.creator });
  } else {
    return { ok: false, error: 'url_or_file_required' };
  }
  if (!imported.ok) return imported;
  const asset = imported.asset;
  const sceneId = opts.sceneId || opts.scene || scenes[0].id;
  const sceneIdx = scenes.findIndex((s) => s.id === sceneId);
  if (sceneIdx === -1) return { ok: false, code: 'scene_not_found', message: 'Scene not found: ' + sceneId };
  const scene = util.clone(scenes[sceneIdx]);
  scene.assets = (scene.assets || []).filter((a) => a.id !== asset.id).concat([asset]);
  let item = null;
  if (opts.place !== false) {
    const at = opts.at === undefined ? 0.4 : Number(opts.at);
    const dur = opts.dur === undefined ? Math.min(4, Math.max(1.5, scene.duration * 0.45)) : Number(opts.dur);
    item = {
      id: opts.itemId || ('img-' + asset.id + '-' + ((scene.presentation || []).length + 1)),
      type: 'image', asset: asset.id, at, dur,
      x: opts.x === undefined ? (i18n.normalizeLocale(brief.locale) === 'fa' ? 240 : 1080) : Number(opts.x),
      y: opts.y === undefined ? 160 : Number(opts.y),
      w: opts.w === undefined ? 640 : Number(opts.w),
      h: opts.h === undefined ? 420 : Number(opts.h),
      fit: opts.fit || 'cover', frame: opts.frame === undefined ? 'photo' : opts.frame,
      shape: opts.shape || 'rounded', reveal: opts.reveal || 'wipe',
      alt: opts.alt || asset.alt || ''
    };
    if (opts.filter) item.filter = opts.filter;
    if (opts.duotone) item.duotone = opts.duotone;
    if (opts.tint) item.tint = opts.tint;
    if (opts.kenBurns) item.kenBurns = opts.kenBurns;
    if (opts.caption) item.caption = opts.caption;
    if (opts.topText) item.topText = opts.topText;
    if (opts.bottomText) item.bottomText = opts.bottomText;
    if (opts.label) item.label = opts.label;
    if (opts.rotate !== undefined) item.rotate = Number(opts.rotate);
    scene.presentation = (scene.presentation || []).concat([item]);
    const laid = layoutLib.resolveSceneLayout(scene, { theme: opts.theme || project.theme || brief.theme });
    const moved = laid.scene;
    const saved = await saveSceneRevision(id, sceneId, moved, opts);
    if (!saved.ok) return saved;
    const updated = projectLib.loadBundle(id);
    updated.project.assets = (updated.project.assets || []).filter((a) => a.id !== asset.id).concat([asset]);
    projectLib.saveBundle({ project: updated.project, brief: updated.brief, story: updated.story, scenes: updated.scenes, questions: updated.questions, guide: updated.guide }, { cleanScenes: false });
    return { ok: true, asset, item, sceneId, placed: true, validation: saved.validation };
  }
  const saved = await saveSceneRevision(id, sceneId, scene, opts);
  if (!saved.ok) return saved;
  return { ok: true, asset, item: null, sceneId, placed: false, validation: saved.validation };
}

async function compose(scriptInput, options) {
  const opts = options || {};
  let script = scriptInput;
  if (typeof scriptInput === 'string') {
    if (fs.existsSync(scriptInput)) script = JSON.parse(fs.readFileSync(scriptInput, 'utf8'));
    else script = JSON.parse(scriptInput);
  }
  if (!script || !Array.isArray(script.scenes)) throw new Error('compose: script must include a scenes array');
  const prompt = opts.prompt || script.logline || script.title || 'Director composition';
  return create(Object.assign({}, opts, { director: script, prompt, auto: opts.auto !== false }));
}

module.exports = {
  create, compose, answer, confirmBrief, planProject, preview, render, renderScene, reviseScene, regenerateScene, localize,
  status, list, load, reviewInfo, acceptPreview, briefSummary, parseDurationOption,
  applySceneEdit, addAsset, checkLocaleReady, saveSceneRevision
};
