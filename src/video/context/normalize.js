'use strict';

const util = require('../util');
const i18n = require('../i18n');
const parse = require('./parse');
const signals = require('./signals');

function suggestTheme(guide) {
  const tone = String((guide.global && (guide.global.designTone || guide.global.visualThroughline)) || '').toLowerCase();
  if (/warm|paper|editorial|calm|hand|ink/.test(tone)) return 'ink-paper';
  if (/energetic|bold|pop|poster|data|vibrant/.test(tone)) return 'signal-pop';
  return 'midnight-glass';
}

function chooseLocale(guide, options) {
  const opts = options || {};
  const wanted = opts.locale || opts.lang;
  if (wanted) return i18n.normalizeLocale(wanted);
  if (guide.locales && guide.locales.length === 1) return guide.locales[0];
  return (guide.locales && guide.locales[0]) || 'en';
}

function normalizeContext(input, options) {
  const opts = options || {};
  const guide = typeof input === 'string' ? parse.parseContextGuide(input, opts) : util.clone(input);
  if (opts.durationSec) guide.requestedDurationSec = opts.durationSec;
  const locale = chooseLocale(guide, opts);
  const secondary = guide.locales && guide.locales.length > 1 ? guide.locales.find((l) => l !== locale) : null;
  const format = (guide.global && guide.global.format) || { ratio: '16:9', width: 1920, height: 1080, fps: 30, silent: true };
  const durationSec = opts.durationSec || guide.durationSec || 600;
  const title = (guide.global && guide.global.title ? guide.global.title.split('/')[0].trim() : guide.title) || guide.title;
  const cleanMd = (t) => String(t || '').replace(/\*\*?([^*]+)\*\*?/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\s+/g, ' ').trim();
  const logline = cleanMd((guide.global && (guide.global.visualThroughline || guide.global.designTone)) || ('A visual essay about ' + title + '.'));
  const sceneSeeds = [];
  let cursor = 0;
  for (let i = 0; i < guide.scenes.length; i++) {
    const s = guide.scenes[i];
    const startSec = s.startSec === null ? cursor : s.startSec;
    const endSec = s.endSec === null ? startSec + Math.max(8, Math.round(durationSec / guide.scenes.length)) : s.endSec;
    cursor = endSec;
    const sig = signals.extractSceneSignals(s);
    sceneSeeds.push({
      id: s.id,
      number: s.number,
      name: s.name,
      title: s.name,
      goal: s.goal,
      startSec,
      endSec,
      duration: Math.max(1, endSec - startSec),
      textByLocale: s.textByLocale,
      directions: s.directions,
      pacingNotes: s.pacingNotes || [],
      patternInterrupt: s.patternInterrupt || null,
      signals: sig,
      activeText: s.textByLocale[locale] || s.textByLocale[secondary] || s.textByLocale.en || s.textByLocale.fa || '',
      activeLocale: s.textByLocale[locale] ? locale : (s.textByLocale[secondary] ? secondary : (s.textByLocale.en ? 'en' : 'fa'))
    });
  }
  const briefSeed = {
    id: opts.id,
    rawPrompt: opts.rawPrompt || ('Context guide: ' + guide.title),
    locale,
    secondaryLocale: secondary,
    title,
    logline,
    durationSec,
    ratio: format.ratio || '16:9',
    resolution: { width: format.width || 1920, height: format.height || 1080 },
    fps: format.fps || 30,
    audience: opts.audience || 'curious general audience',
    purpose: opts.purpose || 'Explain the idea through a visual story with a clear takeaway.',
    tone: cleanMd((guide.global && guide.global.designTone) || 'curious, calm, editorial'),
    stylePack: opts.stylePack || opts.theme || suggestTheme(guide),
    theme: opts.stylePack || opts.theme || suggestTheme(guide),
    audio: false,
    voice_over: false,
    mustInclude: ((guide.global && guide.global.motifs) || []).map(cleanMd),
    mustAvoid: [],
    keyTakeaways: [],
    assumptions: [
      { field: 'stylePack', value: opts.stylePack || suggestTheme(guide), why: 'Inferred from guide tone and visual throughline.', confidence: 0.72 },
      { field: 'audience', value: opts.audience || 'curious general audience', why: 'Guide does not specify an audience; general explainer default.', confidence: 0.6 },
      { field: 'fps', value: format.fps || 30, why: 'Silent 1080p default.', confidence: 0.95 }
    ],
    approved: Boolean(opts.auto || opts.approve),
    approvedAt: opts.auto || opts.approve ? new Date().toISOString() : null,
    revision: 0,
    contextGuidePath: opts.contextPath || null,
    sourceFacts: [],
    fromContextGuide: true
  };
  return {
    guide,
    briefSeed,
    sceneSeeds,
    locale,
    secondaryLocale: secondary,
    summary: parse.guideSummary(guide),
    signalsSummary: sceneSeeds.map((s) => ({ sceneId: s.id, props: s.signals.propKinds, actions: s.signals.actions, hints: s.signals.hints }))
  };
}

module.exports = { normalizeContext, suggestTheme, chooseLocale };
