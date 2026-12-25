'use strict';

const util = require('./util');
const i18n = require('./i18n');
const questions = require('./wizard/questions');

function createBrief(input, options) {
  const opts = options || {};
  const prompt = typeof input === 'string' ? input : (input && input.prompt) || opts.prompt || '';
  const info = questions.parsePrompt(prompt);
  const brief = {
    schemaVersion: 1,
    id: opts.id || null,
    createdAt: new Date().toISOString(),
    rawPrompt: prompt,
    locale: i18n.normalizeLocale(opts.locale || opts.lang || info.locale || 'en'),
    secondaryLocale: opts.secondaryLocale ? i18n.normalizeLocale(opts.secondaryLocale) : null,
    title: opts.title || (info.topic.charAt(0).toUpperCase() + info.topic.slice(1)),
    logline: opts.logline || (info.locale === 'fa' ? 'یک مقاله تصویری بی‌صدا درباره ' + info.topic + '.' : 'A silent visual essay about ' + info.topic + '.'),
    topic: info.topic,
    durationSec: opts.durationSec || info.durationSec || 720,
    ratio: '16:9',
    resolution: { width: 1920, height: 1080 },
    fps: opts.fps === 60 ? 60 : 30,
    audience: opts.audience || 'Curious general audience',
    purpose: opts.purpose || 'Explain the idea through a visual story with a clear takeaway.',
    tone: opts.tone || 'calm, explanatory',
    stylePack: opts.stylePack || opts.theme || 'midnight-glass',
    theme: opts.theme || opts.stylePack || 'midnight-glass',
    audio: false,
    voice_over: false,
    mustInclude: [], mustAvoid: [], keyTakeaways: [],
    wizard: { answers: {}, openQuestions: [], questionsAsked: 0 },
    assumptions: [],
    approved: Boolean(opts.approved || opts.auto),
    approvedAt: opts.approved || opts.auto ? new Date().toISOString() : null,
    revision: 0,
    contextGuidePath: null,
    sourceFacts: [],
    fromContextGuide: false,
    autoMode: Boolean(opts.auto)
  };
  return brief;
}

function summarize(brief) {
  return {
    title: brief.title, logline: brief.logline, language: brief.locale + (brief.secondaryLocale ? ' + ' + brief.secondaryLocale : ''),
    durationSec: brief.durationSec, duration: util.formatClock(brief.durationSec), audience: brief.audience, tone: brief.tone,
    style: brief.stylePack, theme: brief.theme, ratio: brief.ratio, fps: brief.fps, audio: false, silent: true,
    assumptions: brief.assumptions || [], approved: brief.approved, fromContextGuide: Boolean(brief.fromContextGuide)
  };
}

module.exports = { createBrief, summarize, parsePrompt: questions.parsePrompt, buildQuestions: questions.buildQuestions, applyAnswers: questions.applyAnswers };
