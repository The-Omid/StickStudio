'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const util = require('./util');
const i18n = require('./i18n');
const questionsLib = require('./wizard/questions');
const contextParse = require('./context/parse');
const contextNormalize = require('./context/normalize');
const planner = require('./planner');
const compile = require('./scene/compile');
const validate = require('./validate');
const projectLib = require('./project');
const cacheLib = require('./render/cache');
const nodeRenderer = require('./render/node');
const verify = require('./render/verify');
const artifacts = require('./review/artifacts');
const direction = require('./review/direction');
const themeLib = require('./theme');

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

  if (isContext) {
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
    if (!brief.contextGuidePath && opts.contextPath) brief.contextGuidePath = opts.contextPath;
    questions = auto ? [] : pending;
    if (auto && pending.length) {
      // already resolved defaults above
    }
  } else {
    const prompt = String(opts.prompt || '').trim();
    if (!prompt) {
      const err = new Error('A prompt or --context guide is required');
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
    if (!brief.stylePack) brief.stylePack = 'midnight-glass';
    if (!brief.theme) brief.theme = brief.stylePack;
    if (!brief.audience) brief.audience = 'Curious general audience';
    if (!brief.durationSec) brief.durationSec = 720;
  }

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
  if (!brief.stylePack) brief.stylePack = 'midnight-glass';
  if (!brief.theme) brief.theme = brief.stylePack;
  if (!brief.durationSec) brief.durationSec = 720;

  const project = projectLib.buildProject({ id: brief.id, brief, autoMode: auto, contextGuide: guide });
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
    contextGuideSummary: normalized ? normalized.summary : null
  };
  if (auto) {
    const plan = await planProject(project.id, { auto: true, mock: opts.mock, provider: opts.provider, model: opts.model });
    result.plan = { ok: plan.ok, scenes: plan.scenesCount, durationSec: plan.durationSec, errors: plan.validation ? plan.validation.errors.length : null, validationOk: plan.ok };
    result.needsAnswers = false;
    result.ok = plan.ok;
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
  if (e.keyTakeaways) brief.keyTakeaways = e.keyTakeaways;
  if (e.mustInclude) brief.mustInclude = e.mustInclude;
  if (e.mustAvoid) brief.mustAvoid = e.mustAvoid;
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
    fps: brief.fps,
    audio: false,
    silent: true,
    assumptions: brief.assumptions || [],
    approved: brief.approved,
    fromContextGuide: Boolean(brief.fromContextGuide)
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
    result = await planner.planProject({ brief, contextGuide: project.contextGuide || bundle.guide }, { mock: opts.mock, provider: opts.provider, model: opts.model, baseUrl: opts.baseUrl, apiKey: opts.apiKey, seed: opts.seed });
  } catch (error) {
    project.pipeline.lastError = String(error.message || error);
    projectLib.saveBundle({ project, brief, story: bundle.story, scenes: bundle.scenes, questions: bundle.questions, guide: bundle.guide }, { cleanScenes: false });
    throw error;
  }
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
  const has = scenes.some((s) => (s.text || []).some((c) => c.lang === locale || c.lang === 'both'));
  const allTextless = scenes.length > 0 && scenes.every((s) => s.textless === true);
  return has || allTextless;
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
  const fps = project.render.fps || 30;
  const width = project.render.width || 1920;
  const height = project.render.height || 1080;
  const compiled = compile.compileScenes(scenes, { fps, width, height });
  const validation = validate.validateProject({ brief, theme, story: bundle.story, contextGuide: project.contextGuide || bundle.guide }, compiled, { theme, locales: [locale], strictCoverage: false });
  if (!validation.ok && opts.force !== true) {
    project.pipeline.lastError = 'validation_failed';
    projectLib.saveBundle({ project, brief, story: bundle.story, scenes, questions: bundle.questions, guide: bundle.guide }, { validation, cleanScenes: false });
    return { ok: false, stage: 'validation', errors: validation.errors, warnings: validation.warnings, validation };
  }
  const previewSeconds = Math.max(1, Number(opts.seconds || opts.previewSeconds || 20));
  const outName = locale === brief.locale ? 'preview.mp4' : 'preview-' + locale + '.mp4';
  const outPath = opts.outputPath || path.join(bundle.paths.outputDir, outName);
  const workers = opts.workers === undefined ? 1 : opts.workers;
  const render = await nodeRenderer.renderProject({
    compiledScenes: compiled, theme, locale, outPath, previewSeconds,
    projectDir: bundle.paths.root, cacheDir: bundle.paths.cacheDir,
    fps, width, height, workers, crf: opts.crf || 19, preset: opts.preset || 'medium',
    reuseCache: opts.reuseCache !== false
  });
  const review = artifacts.buildReviewPacket({
    project, brief, story: bundle.story, scenes, compiledScenes: compiled,
    locale, theme, outputPath: outPath, reviewDir: bundle.paths.reviewDir, previewSeconds, mode: 'preview',
    artifactPrefix: locale === brief.locale ? 'preview' : 'preview-' + locale, renderResult: render, validation
  });
  const accepted = Boolean(opts.accept || opts.auto || project.pipeline.autoMode || brief.autoMode);
  project.activeLocale = locale;
  project.pipeline.stage = 'previewed';
  project.pipeline.preview = {
    output: outPath, locale, seconds: previewSeconds, durationSec: render.durationSec, frames: render.expected.frameCount,
    verified: render.verification.ok, packetCount: render.verification.info.packetCount, renderedAt: nowIso(),
    accepted, acceptedAt: accepted ? nowIso() : null, reviewHtml: review.reviewHtml, reviewJson: review.reviewJson,
    contactSheet: review.contactSheet, evaluation_mode: 'metadata_and_frames'
  };
  project.hashes = Object.assign({}, project.hashes || {}, { preview: cacheLib.hashContent({ file: outPath, bytes: render.verification.bytes, frames: render.expected.frameCount }) });
  project.validation = { ok: validation.ok, errors: validation.errors.length, warnings: validation.warnings.length, summary: validation.summary, checks: validation.checks };
  projectLib.saveBundle({ project, brief, story: bundle.story, scenes, questions: bundle.questions, guide: bundle.guide }, { validation, cleanScenes: false });
  const checkpoint = cacheLib.loadCheckpoint(bundle.paths.root);
  checkpoint.stages.preview = { completedAt: nowIso(), output: outPath, locale, frames: render.expected.frameCount, verified: render.verification.ok, accepted };
  cacheLib.saveCheckpoint(bundle.paths.root, checkpoint);
  return {
    ok: true, stage: 'previewed', projectId: id, output: outPath, durationSec: render.durationSec, frames: render.expected.frameCount,
    verification: render.verification, review: { html: review.reviewHtml, json: review.reviewJson, contactSheet: review.contactSheet, frames: review.review.frames.summary },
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
  const fps = project.render.fps || 30;
  const width = project.render.width || 1920;
  const height = project.render.height || 1080;
  const compiled = compile.compileScenes(scenes, { fps, width, height });
  const validation = validate.validateProject({ brief, theme, story: bundle.story, contextGuide: project.contextGuide || bundle.guide }, compiled, { theme, locales: [locale], strictCoverage: false });
  if (!validation.ok && opts.force !== true) {
    project.pipeline.lastError = 'validation_failed';
    projectLib.saveBundle({ project, brief, story: bundle.story, scenes, questions: bundle.questions, guide: bundle.guide }, { validation, cleanScenes: false });
    return { ok: false, stage: 'validation', errors: validation.errors, warnings: validation.warnings, validation };
  }
  const outName = opts.outputName || (locale === brief.locale ? 'film.mp4' : 'film-' + locale + '.mp4');
  const outPath = opts.outputPath || path.join(bundle.paths.outputDir, outName);
  const workers = opts.workers === undefined ? Math.min(4, Math.max(1, os.cpus().length)) : Math.max(1, opts.workers);
  const renderStart = Date.now();
  const renderResult = await nodeRenderer.renderProject({
    compiledScenes: compiled, theme, locale, outPath,
    projectDir: bundle.paths.root, cacheDir: bundle.paths.cacheDir,
    fps, width, height, workers, crf: opts.crf || 19, preset: opts.preset || 'medium', reuseCache: opts.reuseCache !== false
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
    audioStreams: renderResult.verification.info.audioStreams
  };
  validation.checks.hashes = { ok: true, fileHash: cacheLib.fileHash(outPath) };
  validation.checks.evaluation_mode = 'metadata_and_frames';
  const review = artifacts.buildReviewPacket({
    project, brief, story: bundle.story, scenes, compiledScenes: compiled,
    locale, theme, outputPath: outPath, reviewDir: bundle.paths.reviewDir, mode: 'film',
    artifactPrefix: locale === brief.locale ? 'film' : 'film-' + locale, renderResult, validation
  });
  project.activeLocale = locale;
  project.pipeline.stage = 'rendered';
  project.pipeline.film = {
    output: outPath, locale, bytes: renderResult.verification.bytes, durationSec: renderResult.durationSec, frames: renderResult.expected.frameCount,
    verified: renderResult.verification.ok, packetCount: renderResult.verification.info.packetCount, renderMs, renderedAt: nowIso(),
    workers, reviewHtml: review.reviewHtml, reviewJson: review.reviewJson, contactSheet: review.contactSheet,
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
    bytes: renderResult.verification.bytes, renderMs, workers, verification: renderResult.verification,
    review: { html: review.reviewHtml, json: review.reviewJson, contactSheet: review.contactSheet, frames: review.review.frames.summary },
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
  const compiled = compile.compileScene(scene, { fps: bundle.project.render.fps, width: bundle.project.render.width, height: bundle.project.render.height, theme, locale });
  const local = validate.validateCompiledScene(compiled, { theme, locales: [locale] });
  if (!local.ok && !opts.force) return { ok: false, stage: 'validation', errors: local.errors };
  const outPath = opts.outputPath || path.join(bundle.paths.outputDir, 'scene-' + sceneId + '-' + locale + '.mp4');
  const res = await nodeRenderer.renderProject({
    compiledScenes: [compiled], theme, locale, outPath, projectDir: bundle.paths.root, cacheDir: bundle.paths.cacheDir,
    fps: bundle.project.render.fps, width: bundle.project.render.width, height: bundle.project.render.height,
    workers: 1, crf: opts.crf || 19, preset: opts.preset || 'medium', reuseCache: opts.reuseCache !== false
  });
  return { ok: true, sceneId, output: outPath, verification: res.verification, durationSec: res.durationSec, frames: res.expected.frameCount };
}

async function saveSceneRevision(id, sceneId, nextScene, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const { project, brief, scenes } = bundle;
  const idx = scenes.findIndex((s) => s.id === sceneId);
  if (idx === -1) return { ok: false, code: 'scene_not_found', message: 'Scene not found: ' + sceneId };
  const theme = project.theme || brief.theme;
  const compiledSingle = compile.compileScene(nextScene, { fps: project.render.fps, width: project.render.width, height: project.render.height, theme, locale: brief.locale });
  const local = validate.validateCompiledScene(compiledSingle, { theme, locales: [brief.locale, brief.secondaryLocale].filter(Boolean), strictCoverage: false });
  if (!local.ok && !opts.force) return { ok: false, stage: 'validation', errors: local.errors, sceneId };
  const nextScenes = scenes.slice();
  nextScenes[idx] = nextScene;
  const compiled = compile.compileScenes(nextScenes, { fps: project.render.fps, width: project.render.width, height: project.render.height });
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

module.exports = {
  create, answer, confirmBrief, planProject, preview, render, renderScene, reviseScene, regenerateScene, localize,
  status, list, load, reviewInfo, acceptPreview, briefSummary, parseDurationOption
};
