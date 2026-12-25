'use strict';

const i18n = require('./i18n');

const FONT_ALIASES = {
  displayEn: 'SS-Display',
  displayFa: 'SS-FaBold',
  bodyEn: 'SS-Body',
  bodyFa: 'SS-Fa'
};

function fontFamily(theme, role, locale) {
  const typo = (theme && theme.typography) || {};
  const loc = i18n.normalizeLocale(locale);
  const fonts = typo.fonts || {};
  const roleFonts = fonts[role] || fonts.body || {};
  const picked = roleFonts[loc] || roleFonts.en || (loc === 'fa' ? FONT_ALIASES.bodyFa : FONT_ALIASES.bodyEn);
  return picked;
}

function fontSize(theme, role, locale) {
  const sizes = ((theme && theme.typography) || {}).sizes || {};
  const raw = sizes[role] !== undefined ? sizes[role] : sizes.body;
  if (typeof raw === 'object' && raw) {
    const loc = i18n.normalizeLocale(locale);
    return raw[loc] || raw.en || 44;
  }
  return raw || 44;
}

function fontString(theme, role, size, locale) {
  const family = fontFamily(theme, role, locale);
  return Math.round(size) + 'px "' + family + '"';
}

function estimateTextWidth(text, fontSize, locale) {
  const rtl = i18n.isRtl(locale);
  let width = 0;
  for (const ch of String(text || '')) {
    if (ch === ' ') width += fontSize * 0.28;
    else if (/[\u0600-\u06FF]/.test(ch)) width += fontSize * (rtl ? 0.52 : 0.56);
    else if (/[A-Z0-9]/.test(ch)) width += fontSize * 0.62;
    else if (/[mwMW]/.test(ch)) width += fontSize * 0.78;
    else if (/[.,:;!?'|ilI1]/.test(ch)) width += fontSize * 0.3;
    else width += fontSize * 0.52;
  }
  return width;
}

function measureWidth(ctx, text, font) {
  if (!ctx || typeof ctx.measureText !== 'function') {
    const size = parseFloat(String(font || '').match(/(\d+(?:\.\d+)?)px/)?.[1] || '44');
    return estimateTextWidth(text, size, 'en');
  }
  const prev = ctx.font;
  ctx.font = font;
  const w = ctx.measureText(String(text || '')).width;
  ctx.font = prev;
  return w;
}

function tokenize(text) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim();
  if (!raw) return [];
  return raw.split(' ').filter(Boolean);
}

function wrapText(ctx, text, options) {
  const opts = options || {};
  const font = opts.font || '44px sans-serif';
  const maxWidth = opts.maxWidth || 1200;
  const maxLines = opts.maxLines || 2;
  const words = tokenize(text);
  const lines = [];
  let current = '';

  const pushLine = () => {
    if (current.trim()) lines.push(current.trim());
    current = '';
  };

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? current + ' ' + word : word;
    if (measureWidth(ctx, candidate, font) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) {
      pushLine();
      current = '';
    }
    if (measureWidth(ctx, word, font) <= maxWidth) {
      current = word;
    } else {
      let piece = '';
      for (const ch of word) {
        if (piece && measureWidth(ctx, piece + ch, font) > maxWidth) {
          lines.push(piece);
          piece = ch;
        } else {
          piece += ch;
        }
      }
      current = piece;
    }
  }
  pushLine();

  const overflow = lines.length > maxLines;
  return {
    lines: overflow ? lines.slice(0, maxLines) : lines,
    totalLines: lines.length,
    overflow,
    width: Math.max(0, ...lines.map((l) => measureWidth(ctx, l, font)))
  };
}

function fitText(ctx, text, options) {
  const opts = options || {};
  const minSize = opts.minSize || Math.max(18, Math.round((opts.fontSize || 44) * 0.62));
  const maxLines = opts.maxLines || 2;
  let size = opts.fontSize || 44;
  let wrapped = null;
  while (size >= minSize) {
    const font = fontString(opts.theme, opts.role || 'explanation', size, opts.locale);
    wrapped = wrapText(ctx, text, { font, maxWidth: opts.maxWidth, maxLines });
    if (!wrapped.overflow) break;
    size -= 2;
  }
  const font = fontString(opts.theme, opts.role || 'explanation', size, opts.locale);
  if (!wrapped) wrapped = wrapText(ctx, text, { font, maxWidth: opts.maxWidth, maxLines });
  const lineHeight = Math.round(size * (opts.lineHeight || 1.38));
  return {
    fontSize: size,
    font,
    lines: wrapped.lines,
    totalLines: wrapped.totalLines,
    overflow: wrapped.overflow,
    width: wrapped.width,
    lineHeight,
    height: wrapped.lines.length * lineHeight
  };
}

function glyphCoverage(text, locale) {
  const str = String(text || '');
  const unsupported = [];
  for (const ch of str) {
    const cp = ch.codePointAt(0);
    if (cp === 0xfeff) continue;
    if (cp < 32 && ch !== '\n' && ch !== '\t') unsupported.push(ch);
    if (cp >= 0x1f000) unsupported.push(ch);
  }
  return {
    ok: unsupported.length === 0,
    locale: i18n.normalizeLocale(locale),
    unsupported: Array.from(new Set(unsupported)),
    textLength: str.length
  };
}

module.exports = {
  FONT_ALIASES,
  fontFamily,
  fontSize,
  fontString,
  estimateTextWidth,
  measureWidth,
  wrapText,
  fitText,
  tokenize,
  glyphCoverage
};
