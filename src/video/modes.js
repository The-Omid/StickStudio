'use strict';

const MODES = ['animation', 'dialogue', 'explainer', 'presentation'];

const ALIASES = {
  animation: 'animation', 'pure-animation': 'animation', pure: 'animation', film: 'animation', silent: 'animation', story: 'explainer', narrative: 'explainer',
  dialogue: 'dialogue', dialog: 'dialogue', conversation: 'dialogue', talk: 'dialogue', گفتگو: 'dialogue', دیالوگ: 'dialogue',
  explainer: 'explainer', explain: 'explainer', situational: 'explainer', توضیحی: 'explainer',
  presentation: 'presentation', slides: 'presentation', slide: 'presentation', deck: 'presentation', ارائه: 'presentation'
};

function normalizeMode(value, fallback) {
  if (!value) return fallback || 'explainer';
  const raw = String(value).trim().toLowerCase();
  if (ALIASES[raw]) return ALIASES[raw];
  for (const key of Object.keys(ALIASES)) {
    if (raw.includes(key)) return ALIASES[key];
  }
  return fallback || 'explainer';
}

function defaultFeatures(mode) {
  switch (mode) {
    case 'presentation': return { captions: true, popups: true, text: true, bubbles: false, chrome: true };
    case 'dialogue': return { captions: false, popups: false, text: false, bubbles: true, chrome: false };
    case 'explainer': return { captions: false, popups: false, text: false, bubbles: false, chrome: false };
    case 'animation': return { captions: false, popups: false, text: false, bubbles: false, chrome: false };
    default: return { captions: false, popups: false, text: false, bubbles: false, chrome: false };
  }
}

function resolveFeatures(modeInput, input) {
  const mode = normalizeMode(modeInput);
  const base = defaultFeatures(mode);
  const src = input || {};
  const out = Object.assign({}, base);
  if (src.features && typeof src.features === 'object') {
    for (const key of ['captions', 'popups', 'text', 'bubbles', 'chrome', 'wordReveal']) {
      if (src.features[key] !== undefined) out[key] = Boolean(src.features[key]);
    }
  }
  for (const key of ['captions', 'popups', 'text', 'bubbles', 'chrome', 'wordReveal']) {
    if (src[key] === true || src[key] === false) out[key] = src[key];
    if (src[key] === 'true') out[key] = true;
    if (src[key] === 'false') out[key] = false;
  }
  if (mode === 'dialogue' && src.bubbles === undefined && src.features === undefined) out.bubbles = true;
  if (mode === 'presentation' && src.popups === false) out.popups = false;
  return out;
}

function inferModeFromPrompt(prompt) {
  const text = String(prompt || '').toLowerCase();
  if (/\b(presentation|slide deck|slides|deck)\b/.test(text) || /ارائه|اسلاید/.test(text)) return 'presentation';
  if (/\b(dialogue|dialog|conversation|two characters talk|interview)\b/.test(text) || /دیالوگ|گفتگو|مکالمه/.test(text)) return 'dialogue';
  if (/\b(pure animation|no text|without text|no captions|wordless|silent animation)\b/.test(text) || /بدون متن|بدون زیرنویس|انیمیشن خالص/.test(text)) return 'animation';
  return 'explainer';
}

function modeSummary(mode, features) {
  const f = features || defaultFeatures(normalizeMode(mode));
  const on = [];
  if (f.captions) on.push('captions');
  if (f.popups) on.push('pop-ups');
  if (f.bubbles) on.push('speech bubbles');
  if (f.text) on.push('titles/on-screen text');
  return normalizeMode(mode) + (on.length ? ' (' + on.join(', ') + ')' : ' (visual only)');
}

module.exports = { MODES, normalizeMode, defaultFeatures, resolveFeatures, inferModeFromPrompt, modeSummary };
