'use strict';

// Lightweight bidi layout for Canvas2D. Canvas text shaping (Skia/HarfBuzz)
// does not place trailing neutral punctuation correctly for RTL runs, so we
// split words / punctuation into directional runs and order them visually.
// Supports Persian/Arabic + Latin + digits + neutrals (UAX#9 subset).

const RTL_RANGES = [
  [0x0590, 0x05ff], [0x0600, 0x06ff], [0x0750, 0x077f], [0x08a0, 0x08ff],
  [0xfb1d, 0xfdff], [0xfe70, 0xfeff], [0x10800, 0x10fff], [0x1e800, 0x1efff]
];

const PUNCT = '.,!?;:\'"()\\[\\]{}<>«»‹›“”‘’…،؛؟۔—–';
const LEADING_PUNCT_RE = new RegExp('^[' + PUNCT + '\\-]+');
const TRAILING_PUNCT_RE = new RegExp('[' + PUNCT + '\\-]+$');
const PUNCT_ONLY_RE = new RegExp('^[' + PUNCT + '\\-]+$');
const BRACKET_MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<' };

function codePoint(ch) {
  return ch && ch.codePointAt ? ch.codePointAt(0) : 0;
}

function isRtlCode(cp) {
  if ((cp >= 0x0660 && cp <= 0x0669) || (cp >= 0x06f0 && cp <= 0x06f9)) return false;
  for (let i = 0; i < RTL_RANGES.length; i++) {
    if (cp >= RTL_RANGES[i][0] && cp <= RTL_RANGES[i][1]) return true;
  }
  return false;
}

function charKind(ch) {
  const cp = codePoint(ch);
  if (isRtlCode(cp)) return 'R';
  if ((cp >= 0x30 && cp <= 0x39) || (cp >= 0x0660 && cp <= 0x0669) || (cp >= 0x06f0 && cp <= 0x06f9)) return 'EN';
  if (cp === 0x200c || cp === 0x200f || cp === 0x200e || cp === 0x0640) return 'M';
  if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a) || (cp >= 0xc0 && cp <= 0x24f) || (cp >= 0x370 && cp <= 0x52f)) return 'L';
  if (ch === ' ' || ch === '\t' || ch === '\n') return 'WS';
  return 'N';
}

function charClassOfWord(word) {
  let hasR = false;
  let hasL = false;
  let hasEN = false;
  for (const ch of String(word || '')) {
    const k = charKind(ch);
    if (k === 'R') hasR = true;
    else if (k === 'L') hasL = true;
    else if (k === 'EN') hasEN = true;
  }
  if (hasR) return 'R';
  if (hasL) return 'L';
  if (hasEN) return 'EN';
  return 'N';
}

function segmentWord(core) {
  const chars = Array.from(String(core || ''));
  const out = [];
  let current = '';
  let currentKind = null;
  const flush = () => {
    if (current) { out.push({ text: current, kind: currentKind }); current = ''; currentKind = null; }
  };
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    let k = charKind(ch);
    if (k === 'M') k = currentKind || 'R';
    if (k === 'N') {
      const nextKind = i + 1 < chars.length ? charKind(chars[i + 1]) : null;
      if (currentKind && (nextKind === currentKind || nextKind === 'M' || nextKind === 'N' || nextKind === null)) { current += ch; continue; }
      if (!currentKind && nextKind === 'EN') { current = ch; currentKind = 'EN'; continue; }
      k = currentKind || 'R';
    }
    if (currentKind && k !== currentKind && !(currentKind === 'EN' && k === 'N')) {
      flush();
    }
    if (!currentKind) currentKind = k;
    current += ch;
  }
  flush();
  return out.map((seg) => ({ text: seg.text, kind: seg.kind === 'EN' ? 'L' : seg.kind }));
}

function wordChunks(rawWord) {
  const word = String(rawWord);
  let lead = '';
  let trail = '';
  let core = word;
  const lm = core.match(LEADING_PUNCT_RE);
  if (lm && lm[0] && lm[0].length < core.length) { lead = lm[0]; core = core.slice(lead.length); }
  const tm = core.match(TRAILING_PUNCT_RE);
  if (tm && tm[0] && tm[0].length < core.length) { trail = tm[0]; core = core.slice(0, core.length - trail.length); }
  if (!core && PUNCT_ONLY_RE.test(word)) return Array.from(word).map((ch) => ({ text: ch, kind: 'N', punct: true }));
  const pieces = [];
  if (lead) for (const ch of lead) pieces.push({ text: ch, kind: 'N', punct: true, lead: true });
  for (const seg of segmentWord(core)) pieces.push({ text: seg.text, kind: seg.kind });
  if (trail) for (const ch of trail) pieces.push({ text: ch, kind: 'N', punct: true, trail: true });
  return pieces;
}

function buildTokens(text) {
  const rawWords = String(text || '').trim().split(/\s+/).filter(Boolean);
  const tokens = [];
  for (let wi = 0; wi < rawWords.length; wi++) {
    const pieces = wordChunks(rawWords[wi]);
    for (let pi = 0; pi < pieces.length; pi++) {
      tokens.push({
        text: pieces[pi].text,
        kind: pieces[pi].kind,
        punct: Boolean(pieces[pi].punct),
        lead: Boolean(pieces[pi].lead),
        trail: Boolean(pieces[pi].trail),
        wordIndex: wi,
        word: rawWords[wi],
        pieceIndex: pi
      });
    }
  }
  return { tokens, words: rawWords };
}

function dirOfKind(kind) {
  return kind === 'R' ? 'R' : (kind === 'L' || kind === 'EN') ? 'L' : 'N';
}

function resolveNeutrals(tokens, baseDir) {
  const out = tokens.map((t) => Object.assign({}, t, { dir: dirOfKind(t.kind) }));
  for (let i = 0; i < out.length; i++) {
    if (out[i].dir !== 'N') continue;
    let prev = null;
    for (let j = i - 1; j >= 0; j--) { if (out[j].dir !== 'N') { prev = out[j].dir; break; } }
    let next = null;
    for (let j = i + 1; j < out.length; j++) { if (out[j].dir !== 'N') { next = out[j].dir; break; } }
    let resolved;
    if (prev && next) resolved = prev === next ? prev : baseDir;
    else if (prev) resolved = baseDir;
    else if (next) resolved = baseDir;
    else resolved = baseDir;
    out[i].dir = resolved;
  }
  return out;
}

function visualOrder(tokens, baseDir) {
  const runs = [];
  for (const t of tokens) {
    const last = runs[runs.length - 1];
    if (last && last.dir === t.dir) last.items.push(t);
    else runs.push({ dir: t.dir, items: [t] });
  }
  const orderedRuns = baseDir === 'R' ? runs.slice().reverse() : runs.slice();
  const visual = [];
  for (const run of orderedRuns) {
    const items = run.dir === 'R' ? run.items.slice().reverse() : run.items.slice();
    for (const item of items) visual.push(item);
  }
  return visual;
}

function shapeTokenText(token, baseDir) {
  if (!token.punct) return token.text;
  let out = token.text;
  if (token.dir === 'R' && baseDir === 'R') {
    out = out.replace(/[()[\]{}<>]/g, (ch) => BRACKET_MIRROR[ch] || ch);
  }
  return out;
}

function measureToken(ctx, text, font) {
  if (ctx && typeof ctx.measureText === 'function') {
    const prev = ctx.font;
    if (font) ctx.font = font;
    const w = ctx.measureText(text).width;
    if (font) ctx.font = prev;
    return w;
  }
  return 0;
}

function layoutLine(ctx, text, options) {
  const opts = options || {};
  const font = opts.font || (ctx && ctx.font) || '44px sans-serif';
  const baseDir = opts.baseDir || opts.direction || (opts.locale === 'fa' ? 'R' : 'L');
  const built = buildTokens(text);
  if (!built.tokens.length) return { baseDir, width: 0, tokens: [], words: [], spaceW: 0, totalWords: 0 };
  const resolved = resolveNeutrals(built.tokens, baseDir);
  const visual = visualOrder(resolved, baseDir);
  const spaceW = measureToken(ctx, ' ', font);
  let x = 0;
  let prevWord = -1;
  let prevDir = null;
  const tokens = [];
  for (const item of visual) {
    let spaceBefore = false;
    if (prevWord !== -1 && item.wordIndex !== prevWord) spaceBefore = true;
    // A space sits between runs of different original words; keep it before the
    // visually next token so widths and hit boxes stay aligned.
    if (spaceBefore) x += spaceW;
    const display = shapeTokenText(item, baseDir);
    const w = measureToken(ctx, display, font);
    tokens.push({
      text: display, logical: item.text, dir: item.dir, kind: item.kind, punct: item.punct,
      x, width: w, wordIndex: item.wordIndex, word: item.word,
      emphasisWord: wordForEmphasis(item.word, item.punct, item.lead, item.trail)
    });
    x += w;
    prevWord = item.wordIndex;
    prevDir = item.dir;
  }
  const builtWords = built.words.length;
  return {
    baseDir, width: x, tokens, words: built.words, spaceW,
    totalWords: builtWords,
    line: String(text || ''),
    font
  };
}

function wordForEmphasis(word, punct, lead, trail) {
  if (!punct) return String(word);
  let core = String(word);
  if (lead) core = core.replace(LEADING_PUNCT_RE, '');
  if (trail) core = core.replace(TRAILING_PUNCT_RE, '');
  return core || String(word);
}

function alignOffset(layout, maxWidth, align) {
  if (align === 'center') return (maxWidth - layout.width) / 2;
  if (align === 'right') return maxWidth - layout.width;
  return 0;
}

function drawLine(ctx, layout, x, y, options) {
  const opts = options || {};
  const ink = opts.ink || '#ffffff';
  const accent = opts.accent || ink;
  const emphasis = opts.emphasis || [];
  const highlight = opts.highlight;
  const highlightBg = opts.highlightBg || 'rgba(255,255,255,0.18)';
  const lineHeight = opts.lineHeight || 0;
  ctx.save();
  if (layout.font) ctx.font = layout.font;
  ctx.textBaseline = opts.baseline || 'top';
  ctx.textAlign = 'left';
  ctx.direction = 'ltr';
  for (const tok of layout.tokens) {
    const hot = Boolean(emphasis && emphasis.length && tokenMatches(tok.emphasisWord, emphasis));
    if (hot && highlight) {
      ctx.save();
      ctx.fillStyle = highlightBg;
      const padX = opts.highlightPadX === undefined ? 5 : opts.highlightPadX;
      const padY = opts.highlightPadY === undefined ? 2 : opts.highlightPadY;
      const h = opts.highlightHeight || Math.max(1, lineHeight || 0) * 0.96;
      ctx.beginPath();
      const rx = x + tok.x - padX, ry = y - padY, rw = tok.width + padX * 2, rh = h;
      const r = Math.min(8, rh / 2);
      if (ctx.roundRect) ctx.roundRect(rx, ry, rw, rh, r); else ctx.rect(rx, ry, rw, rh);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = hot ? accent : ink;
    ctx.fillText(tok.text, x + tok.x, y);
  }
  ctx.restore();
  return layout.width;
}

function drawText(ctx, text, x, y, options) {
  const opts = options || {};
  const layout = layoutLine(ctx, text, opts);
  const offset = opts.x !== undefined ? 0 : x;
  const offsetX = opts.align === 'center' ? alignOffset(layout, opts.maxWidth || layout.width, 'center') : (opts.align === 'right' ? alignOffset(layout, opts.maxWidth || layout.width, 'right') : 0);
  drawLine(ctx, layout, offset + offsetX, y, opts);
  return { layout, width: layout.width, x: offset + offsetX };
}

function tokenMatches(token, emphasis) {
  if (!emphasis || !emphasis.length) return false;
  const clean = String(token || '').replace(/^[\s«»"'“”‘’.,!?;:()\[\]{}—–-]+|[\s«»"'“”‘’.,!?;:()\[\]{}—–-]+$/g, '').toLowerCase();
  if (!clean) return false;
  for (const term of emphasis) {
    const t = String(term).toLowerCase().trim();
    if (!t) continue;
    if (clean === t) return true;
    if (t.indexOf(' ') === -1 && clean.indexOf(t) !== -1 && t.length >= 3) return true;
  }
  return false;
}

function directionOf(text, locale) {
  if (locale === 'fa') return 'R';
  const cls = charClassOfWord(text);
  return cls === 'R' ? 'R' : 'L';
}

function normalizeSpaces(text) {
  return String(text || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ +([،؛؟!?.,:;»»])/g, '$1')
    .replace(/([«])(\s+)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

module.exports = {
  isRtlCode, charKind, charClassOfWord, segmentWord, wordChunks, buildTokens,
  resolveNeutrals, visualOrder, layoutLine, drawLine, drawText, alignOffset,
  tokenMatches, directionOf, normalizeSpaces, BRACKET_MIRROR
};
