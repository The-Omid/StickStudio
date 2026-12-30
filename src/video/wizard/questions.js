'use strict';

const util = require('../util');
const i18n = require('../i18n');

function parsePrompt(prompt) {
  const raw = String(prompt || '').trim();
  const normalized = i18n.toLocaleDigits(raw, 'en');
  const info = { raw, topic: raw, locale: null, durationSec: null, stylePack: null, audience: null, tone: null };
  if (/[\u0600-\u06FF]/.test(raw)) info.locale = 'fa';
  else if (/[a-zA-Z]/.test(raw)) info.locale = 'en';
  const durMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:دقیقه‌ای|دقیقه|min(?:ute)?s?|m\b)/i);
  if (durMatch) info.durationSec = Math.round(parseFloat(durMatch[1]) * 60);
  const durSec = normalized.match(/(\d+)\s*(?:seconds?|ثانیه)/i);
  if (!info.durationSec && durSec) info.durationSec = Number(durSec[1]);
  const style = raw.match(/storybook-bright|midnight-glass|ink-paper|signal-pop/i);
  if (style) info.stylePack = style[0].toLowerCase();
  if (/habits?|focus|routine|عادت|تمرکز/i.test(raw)) info.tone = info.locale === 'fa' ? 'آرام، روشنگر، داستانی' : 'calm, wry, explanatory';
  if (/student|دانشجو/i.test(raw)) info.audience = 'students';
  else if (/professional|متخصص|کارآفرین/i.test(raw)) info.audience = 'young professionals';
  info.topic = normalized
    .replace(/\d+(?:\.\d+)?\s*(?:دقیقه‌ای|دقیقه|min(?:ute)?s?|m\b)/ig, '')
    .replace(/^(?:مفهوم اصلی|موضوع|topic)\s*[:：]\s*/i, '')
    .replace(/[.،؟!]?\s*یک انیمیشن[^.]*?(?:بساز|بسازید)[.،؟!]?\s*$/i, '')
    .replace(/^\s*(?:make|create|build)\s+(?:a|an)?\s*(?:short\s+)?(?:animation|video)\s+about\s+/i, '')
    .replace(/^\s*an?\s+(?:short\s+)?(?:animation|video)\s+about\s+/i, '')
    .replace(/\s+/g, ' ').trim() || normalized;
  if (/^(?:یک انیمیشن|an? .*animation|make .*video)/i.test(info.topic)) info.topic = info.topic.replace(/^(?:یک انیمیشن[^:：]*?بساز|an? .*?video about|make .*?video about)/i, '').trim() || info.topic;
  return info;
}

function durationOptionLabel(seconds, locale) {
  const m = Math.round(seconds / 60);
  return i18n.toLocaleDigits(String(m), locale) + (locale === 'fa' ? ' دقیقه' : ' min');
}

function questionDef(id, promptText, type, options, def, why, extra) {
  return Object.assign({ id, prompt: promptText, type, options: options || [], default: def, why, allowAuto: true }, extra || {});
}

function buildQuestions(seed, options) {
  const opts = options || {};
  const questions = [];
  const known = opts.known || seed;
  const fromGuide = Boolean(seed.fromContextGuide);
  const hasDuration = known.durationSec !== null && known.durationSec !== undefined;
  const hasLocale = Boolean(known.locale);
  const promptText = known.rawPrompt || '';
  const promptSubstantive = i18n.wordCount(promptText.replace(/^(?:create|make|build|بساز|create)\b/i, '')) >= 4 || fromGuide;

  if (!hasDuration) {
    questions.push(questionDef('duration', 'How long should the film be?', 'choice', [
      { value: '10m', label: durationOptionLabel(600, known.locale || 'en') },
      { value: '12m', label: durationOptionLabel(720, known.locale || 'en'), recommended: true },
      { value: '15m', label: durationOptionLabel(900, known.locale || 'en') },
      { value: '20m', label: durationOptionLabel(1200, known.locale || 'en') },
      { value: 'auto', label: 'Auto (decide for me)' }
    ], '12m', 'Duration drives chapter count, scene count, and writing depth.', { allowAuto: true }));
  }
  if (!hasLocale) {
    questions.push(questionDef('language', 'Which language should the film use?', 'choice', [
      { value: 'en', label: 'English' },
      { value: 'fa', label: 'Persian (فارسی)', recommended: /[\u0600-\u06FF]/.test(promptText) },
      { value: 'auto', label: 'Auto' }
    ], /[\u0600-\u06FF]/.test(promptText) ? 'fa' : 'en', 'Determines typography, reading rate, and RTL layout.', { allowAuto: true }));
  }
  if (!fromGuide && !promptSubstantive) {
    questions.push(questionDef('focus', 'What should the film focus on?', 'text', [
      { value: 'auto', label: 'Auto: a character-led explainer with a clear takeaway' },
      { value: 'story', label: 'A story with a character and a turn' },
      { value: 'explainer', label: 'A structured explanation with visual models' }
    ], 'auto', 'A one-line topic can be framed as a story, explainer, or both.', { allowAuto: true }));
  }
  if (!fromGuide) {
    if (!known.audience) {
      questions.push(questionDef('audience', 'Who is the main audience?', 'choice', [
        { value: 'Curious general audience', label: 'Curious general audience', recommended: true },
        { value: 'Students', label: 'Students' },
        { value: 'Professionals', label: 'Professionals' },
        { value: 'auto', label: 'Auto' }
      ], 'Curious general audience', 'Audience tunes examples and vocabulary.', { allowAuto: true }));
    }
    if (!known.stylePack) {
      questions.push(questionDef('style', 'Which visual direction fits best?', 'choice', [
        { value: 'storybook-bright', label: 'Storybook Bright (warm expressive day)', recommended: true },
        { value: 'midnight-glass', label: 'Midnight Glass (cinematic night)' },
        { value: 'ink-paper', label: 'Ink & Paper (warm editorial)' },
        { value: 'signal-pop', label: 'Signal Pop (bold data poster)' },
        { value: 'auto', label: 'Auto' }
      ], 'storybook-bright', 'Sets palette, line style, motion feel, and typography.', { allowAuto: true }));
    }
  }
  const cap = opts.cap === undefined ? 4 : opts.cap;
  return questions.slice(0, cap);
}

function resolveAnswer(q, rawAnswer) {
  if (rawAnswer === undefined || rawAnswer === null || rawAnswer === '' || rawAnswer === 'auto') {
    if (q.type === 'text') return q.default === 'auto' ? 'Auto' : q.default;
    if (q.id === 'duration') return 720;
    if (q.id === 'language') return q.default || 'en';
    return q.default;
  }
  if (q.id === 'duration') {
    if (typeof rawAnswer === 'number') return rawAnswer;
    const parsed = util.parseTime(String(rawAnswer).replace(/\s*(?:min|m|دقیقه|دقیقه‌ای)\s*$/i, '').trim() + (/^\d+$/.test(String(rawAnswer).trim()) ? 'm' : ''));
    if (typeof rawAnswer === 'string' && /^\d+m$/i.test(rawAnswer.trim())) return Number(rawAnswer.trim().replace(/m/i, '')) * 60;
    if (typeof rawAnswer === 'string' && /^\d+$/.test(rawAnswer.trim())) {
      const n = Number(rawAnswer.trim());
      return n <= 30 ? n * 60 : n;
    }
    if (typeof rawAnswer === 'string' && /^\d+:\d+$/.test(rawAnswer.trim())) return util.parseTime(rawAnswer.trim());
    return isFinite(parsed) ? parsed : 720;
  }
  if (q.id === 'language') return i18n.normalizeLocale(rawAnswer);
  if (q.id === 'style') {
    const v = String(rawAnswer).toLowerCase();
    return /ink/.test(v) ? 'ink-paper' : (/signal/.test(v) ? 'signal-pop' : (/midnight/.test(v) ? 'midnight-glass' : 'storybook-bright'));
  }
  return rawAnswer;
}

function applyAnswers(seed, answers) {
  const out = util.clone(seed);
  out.answers = Object.assign({}, out.answers || {});
  const a = answers || {};
  const set = (k, v) => { out[k] = v; out.answers[k] = v; };
  if (a.duration !== undefined) { const v = resolveAnswer({ id: 'duration' }, a.duration); set('durationSec', v); }
  if (a.durationSec !== undefined) set('durationSec', Number(a.durationSec));
  if (a.language !== undefined) set('locale', i18n.normalizeLocale(a.language));
  if (a.locale !== undefined) set('locale', i18n.normalizeLocale(a.locale));
  if (a.lang !== undefined) set('locale', i18n.normalizeLocale(a.lang));
  if (a.style !== undefined) set('stylePack', resolveAnswer({ id: 'style' }, a.style));
  if (a.stylePack !== undefined) set('stylePack', a.stylePack);
  if (a.theme !== undefined) set('theme', a.theme);
  if (a.audience !== undefined) set('audience', a.audience === 'auto' ? 'Curious general audience' : a.audience);
  if (a.tone !== undefined) set('tone', a.tone);
  if (a.focus !== undefined) set('focus', a.focus);
  if (out.stylePack && out.theme !== out.stylePack) out.theme = out.stylePack;
  return out;
}

module.exports = { parsePrompt, buildQuestions, questionDef, resolveAnswer, applyAnswers, durationOptionLabel };
