'use strict';

const LOCALES = {
  en: {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    dir: 'ltr',
    wordsPerMinute: 180,
    minHold: 2.0,
    maxHold: 7.0,
    minCueWords: 2,
    maxCueWords: 18,
    digits: 'latin',
    fonts: { display: 'en', body: 'en' }
  },
  fa: {
    code: 'fa',
    name: 'Persian',
    nativeName: 'فارسی',
    dir: 'rtl',
    wordsPerMinute: 160,
    minHold: 2.2,
    maxHold: 7.5,
    minCueWords: 2,
    maxCueWords: 15,
    digits: 'persian',
    fonts: { display: 'fa', body: 'fa' }
  }
};

const ALIASES = { 'en-US': 'en', 'en-GB': 'en', 'fa-IR': 'fa', persian: 'fa', farsi: 'fa', english: 'en' };


const FA_SCENE_NAMES = {
  'hook': 'قلاب',
  'story development': 'گسترش داستان',
  'scientific explanation': 'توضیح علمی',
  'rehook + evidence': 'قلاب دوباره و شواهد',
  'emotional + curiosity': 'احساس و کنجکاوی',
  'final reveal': 'افشای نهایی',
  'resolution + ending': 'گشایش و پایان'
};

function localizeSceneName(name, locale) {
  if (normalizeLocale(locale) !== 'fa') return name;
  const key = String(name || '').toLowerCase().trim();
  if (FA_SCENE_NAMES[key]) return FA_SCENE_NAMES[key];
  const pairs = [['hook', 'قلاب'], ['story', 'داستان'], ['scientific', 'توضیح علمی'], ['evidence', 'شواهد'], ['emotional', 'احساس'], ['reveal', 'افشا'], ['resolution', 'گشایش'], ['ending', 'پایان']];
  for (const [en, fa] of pairs) if (key.includes(en)) return fa;
  return name;
}

function normalizeLocale(locale) {
  if (!locale) return 'en';
  const raw = String(locale).trim().toLowerCase();
  if (LOCALES[raw]) return raw;
  if (ALIASES[locale]) return ALIASES[locale];
  if (ALIASES[raw]) return ALIASES[raw];
  if (raw.startsWith('fa')) return 'fa';
  if (raw.startsWith('en')) return 'en';
  return 'en';
}

function getLocale(locale) {
  return LOCALES[normalizeLocale(locale)];
}

function isRtl(locale) {
  return getLocale(locale).dir === 'rtl';
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

function toLocaleDigits(value, locale) {
  const text = String(value);
  if (normalizeLocale(locale) !== 'fa') return text.replace(/[۰-۹٠-٩]/g, (ch) => {
    const fa = FA_DIGITS.indexOf(ch);
    if (fa >= 0) return String(fa);
    return String(AR_DIGITS.indexOf(ch));
  });
  return text.replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]).replace(/[٠-٩]/g, (ch) => FA_DIGITS[Math.max(0, AR_DIGITS.indexOf(ch))]);
}

function formatNumber(value, locale, options) {
  const opts = options || {};
  let text;
  if (typeof value === 'number') {
    const decimals = opts.decimals === undefined ? 0 : opts.decimals;
    text = value.toFixed(decimals);
    if (opts.group !== false) {
      const parts = text.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, opts.separator || ',');
      text = parts.join('.');
    }
  } else {
    text = String(value);
  }
  return toLocaleDigits(text, locale);
}

function direction(locale) {
  return isRtl(locale) ? 'rtl' : 'ltr';
}

function wordCount(text) {
  if (!text) return 0;
  return String(text).trim().split(/\s+/).filter(Boolean).length;
}

module.exports = {
  LOCALES,
  normalizeLocale,
  getLocale,
  isRtl,
  direction,
  toLocaleDigits,
  formatNumber,
  wordCount,
  localizeSceneName
};
