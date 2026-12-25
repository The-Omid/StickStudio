'use strict';

const util = require('../util');
const i18n = require('../i18n');
const textLib = require('../text');
const primitives = require('./primitives');
const sanitize = require('../review/sanitize-text');

function boxForCue(cue, theme, locale, dims) {
  const W = dims.width;
  const H = dims.height;
  const L = theme.layout || {};
  const safeX = L.safeX || 96;
  const safeTop = L.safeTop || 72;
  const safeBottom = L.safeBottom || 72;
  const rtl = i18n.isRtl(locale);
  const role = cue.role || 'explanation';
  const layout = cue.layout || 'auto';

  if (cue.x !== undefined && cue.y !== undefined) {
    return {
      x: cue.x, y: cue.y, w: cue.w || Math.min(1400, W - 2 * safeX), h: cue.h || 150,
      align: cue.align || (rtl ? 'right' : 'left'), card: cue.card === true, accent: cue.accent || false, role
    };
  }
  if (role === 'title' || layout === 'title') {
    return { x: safeX, y: safeTop + 28, w: W - 2 * safeX, h: 240, align: rtl ? 'right' : 'left', card: false, accent: true, role };
  }
  if (role === 'keyword' || layout === 'keyword') {
    return { x: 160, y: 170, w: W - 320, h: 220, align: 'center', card: false, accent: true, role };
  }
  if (role === 'quote' || layout === 'quote') {
    return { x: (W - 1280) / 2, y: 196, w: 1280, h: 380, align: rtl ? 'right' : 'left', card: true, accent: true, role };
  }
  if (role === 'takeaway' || layout === 'takeaway') {
    return { x: safeX, y: H - safeBottom - 168, w: W - 2 * safeX, h: 140, align: rtl ? 'right' : 'left', card: true, accent: true, role, takeaway: true };
  }
  if (role === 'chapter' || layout === 'chapter') {
    return { x: safeX + 80, y: 300, w: W - 2 * safeX - 160, h: 300, align: rtl ? 'right' : 'left', card: false, accent: true, role };
  }
  // explanation / body / caption
  const width = Math.min(L.captionWidth || 1420, W - 2 * safeX);
  return {
    x: (W - width) / 2,
    y: L.captionTop || (H - 304),
    w: width,
    h: 150,
    align: rtl ? 'right' : 'left',
    card: true,
    accent: true,
    role,
    centered: layout === 'caption-center'
  };
}

function layoutCue(ctx, cue, theme, locale, dims, cache) {
  const W = dims.width;
  const H = dims.height;
  const role = cue.role || 'explanation';
  const key = ['cue', locale, theme.id, role, cue.layout || '', cue.text, W, H].join('|');
  if (cache && cache.textLayouts && cache.textLayouts[key]) return cache.textLayouts[key];
  const base = boxForCue(cue, theme, locale, dims);
  const typo = theme.typography || {};
  const fontSize = (typo.sizes && typo.sizes[role === 'body' || role === 'label' ? 'body' : role]) || 44;
  const size = typeof fontSize === 'object' ? (fontSize[locale] || fontSize.en || 44) : fontSize;
  const lineHeights = typo.lineHeights || {};
  const lineHeightRatio = lineHeights[role] || 1.38;
  const maxLines = role === 'title' ? 2 : role === 'keyword' ? 2 : role === 'quote' ? 3 : role === 'takeaway' ? 2 : 2;
  const padX = base.card ? (role === 'quote' ? 46 : 52) : 0;
  const padTop = base.card ? (role === 'quote' ? 56 : 26) : 0;
  const padBottom = base.card ? (role === 'quote' ? 32 : 26) : 0;
  const maxWidth = base.w - padX * 2;
  const fontRole = role === 'title' || role === 'chapter' || role === 'keyword' ? 'display' : role === 'quote' ? 'quote' : role === 'takeaway' ? 'takeaway' : role === 'body' || role === 'label' ? 'body' : 'explanation';
  const fit = textLib.fitText(ctx, cue.text, {
    theme, locale, role: fontRole === 'display' ? 'display' : (fontRole === 'quote' ? 'quote' : fontRole === 'takeaway' ? 'takeaway' : 'explanation'),
    fontSize: size, maxWidth, maxLines, minSize: Math.round(size * 0.7), lineHeight: lineHeightRatio
  });
  const boxH = base.card ? Math.max(base.h, fit.height + padTop + padBottom) : Math.max(base.h, fit.height + 10);
  const box = {
    x: base.x, y: base.y, w: base.w, h: boxH,
    align: base.align, card: base.card, accent: base.accent, takeaway: base.takeaway,
    role, centered: base.centered
  };
  if (role === 'keyword' && base.align === 'center') box.align = 'center';
  let metrics = null;
  if (ctx && typeof ctx.measureText === 'function') {
    ctx.font = fit.font;
    const spaceW = ctx.measureText(' ').width;
    const linesMeta = fit.lines.map((line) => {
      const tokens = line.split(/\s+/).filter(Boolean);
      const widths = tokens.map((tok) => ctx.measureText(tok).width);
      return { tokens, widths, total: widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, tokens.length - 1) };
    });
    metrics = { spaceW, lines: linesMeta };
  }
  const layout = {
    key, cueId: cue.id, box, text: fit, metrics, role, locale,
    padX, padTop, padBottom, safe: box.x >= 40 && box.x + box.w <= W - 40 && box.y >= 24 && box.y + box.h <= H - 24,
    overflow: fit.overflow || box.y + box.h > H - (theme.layout && theme.layout.safeBottom || 72) + 4,
    direction: i18n.isRtl(locale) ? 'rtl' : 'ltr'
  };
  if (cache && cache.textLayouts) cache.textLayouts[key] = layout;
  return layout;
}

function tokenMatches(token, emphasis) {
  if (!emphasis || !emphasis.length) return false;
  const clean = token.replace(/^[\s«»"'“”‘’.,!?;:()\[\]{}—–-]+|[\s«»"'“”‘’.,!?;:()\[\]{}—–-]+$/g, '').toLowerCase();
  if (!clean) return false;
  for (const term of emphasis) {
    const t = String(term).toLowerCase().trim();
    if (!t) continue;
    if (clean === t) return true;
    if (t.indexOf(' ') === -1 && clean.indexOf(t) !== -1 && t.length >= 3) return true;
  }
  return false;
}

function drawWrappedText(ctx, layout, theme, options) {
  const fit = layout.text;
  const box = layout.box;
  const o = options || {};
  const rtl = layout.direction === 'rtl';
  const accent = o.accent || (theme.caption && theme.caption.accent) || theme.palette.accent1;
  const baseInk = o.ink || (theme.caption && theme.caption.ink) || theme.palette.ink;
  const emphasis = o.emphasis || [];
  let x0 = box.x + layout.padX;
  let maxW = box.w - layout.padX * 2;
  let y = box.y + layout.padTop;
  ctx.save();
  ctx.font = fit.font;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  const linesData = layout.metrics ? layout.metrics.lines : fit.lines.map((line) => {
    const tokens = line.split(/\s+/).filter(Boolean);
    const widths = tokens.map((tok) => ctx.measureText(tok).width);
    const spaceW = ctx.measureText(' ').width;
    return { tokens, widths, total: widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, tokens.length - 1), spaceW };
  });
  const fallbackSpace = layout.metrics ? layout.metrics.spaceW : ctx.measureText(' ').width;
  for (const meta of linesData) {
    const tokens = meta.tokens;
    const widths = meta.widths;
    const spaceW = meta.spaceW === undefined ? fallbackSpace : meta.spaceW;
    const total = meta.total;
    let startX;
    if (box.align === 'center') startX = x0 + (maxW - total) / 2;
    else if (box.align === 'right') startX = x0 + maxW - total;
    else startX = x0;
    let consumed = 0;
    for (let i = 0; i < tokens.length; i++) {
      let tx;
      if (rtl) {
        tx = startX + total - consumed - widths[i];
        consumed += widths[i] + spaceW;
      } else {
        tx = startX + consumed;
        consumed += widths[i] + spaceW;
      }
      const hot = tokenMatches(tokens[i], emphasis);
      if (hot) {
        ctx.fillStyle = util.rgba(accent, 0.18);
        util.roundedRect(ctx, tx - 5, y - 2, widths[i] + 10, fit.lineHeight * 0.96, 8);
        ctx.fill();
      }
      ctx.fillStyle = hot ? accent : baseInk;
      ctx.fillText(tokens[i], tx, y);
    }
    y += fit.lineHeight;
  }
  ctx.restore();
  return y;
}

function drawCue(ctx, cue, theme, locale, t, cache, dims) {
  if (!cue || t < cue.start - 1e-6 || t > cue.end + 1e-6) return null;
  if (cue.lang && cue.lang !== locale && cue.lang !== 'both') return null;
  const layout = layoutCue(ctx, cue, theme, locale, dims, cache);
  const box = layout.box;
  const inDur = Math.min(0.42, Math.max(0.18, (cue.end - cue.start) * 0.22));
  const outDur = Math.min(0.28, Math.max(0.12, (cue.end - cue.start) * 0.14));
  const pIn = util.clamp01((t - cue.start) / inDur);
  const pOut = util.clamp01((cue.end - t) / outDur);
  const alpha = Math.min(util.ease('easeOutCubic', pIn), util.ease('easeOutQuad', pOut));
  if (alpha <= 0.001) return layout;
  const slide = (1 - util.ease('easeOutCubic', pIn)) * 26;
  const rtl = i18n.isRtl(locale);
  const accent = theme.caption && theme.caption.accent || theme.palette.accent1;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, slide);

  if (box.card) {
    const cap = theme.caption || {};
    if (box.takeaway) {
      primitives.card(ctx, box, theme, {
        radius: cap.radius || 24,
        fill: util.rgba(accent, 0.96),
        fill2: util.rgba(util.mixHex(accent, theme.palette.bg, 0.18), 0.96),
        border: util.rgba(theme.palette.bg, 0.25),
        elevate: true
      });
    } else if (box.role === 'quote' || box.role === 'chapter') {
      primitives.card(ctx, box, theme, {
        radius: cap.radius || 24,
        fill: util.rgba(cap.background || theme.palette.surface, cap.backgroundAlpha === undefined ? 0.9 : cap.backgroundAlpha),
        fill2: util.rgba(util.mixHex(cap.background || theme.palette.surface, theme.palette.bg, 0.14), cap.backgroundAlpha === undefined ? 0.9 : cap.backgroundAlpha),
        border: util.rgba(cap.border || theme.palette.line, Math.min(0.3, cap.borderAlpha === undefined ? 0.3 : cap.borderAlpha)),
        elevate: true
      });
      if (box.accent) {
        const barX = rtl ? box.x + box.w - 8 : box.x;
        ctx.save();
        util.roundedRect(ctx, box.x, box.y, box.w, box.h, cap.radius || 24);
        ctx.clip();
        ctx.fillStyle = accent;
        ctx.fillRect(barX, box.y, 8, box.h);
        ctx.restore();
      }
    } else {
      // Minimal reading card: soft surface, no border, no accent rule, no underline.
      primitives.card(ctx, box, theme, {
        radius: cap.radius || 28,
        fill: util.rgba(cap.background || theme.palette.surface, cap.backgroundAlpha === undefined ? 0.84 : Math.min(0.9, cap.backgroundAlpha)),
        fill2: null,
        borderWidth: 0,
        elevate: true
      });
    }
  }

  drawWrappedText(ctx, layout, theme, {
    ink: box.takeaway ? (theme.palette.textOnAccent || '#0b1020') : (box.card ? ((theme.caption && theme.caption.ink) || theme.palette.ink) : theme.palette.ink),
    accent: box.takeaway ? (theme.palette.textOnAccent || '#0b1020') : accent,
    emphasis: cue.emphasis || []
  });
  ctx.restore();
  return layout;
}

function activeCues(scene, t, locale) {
  return (scene.text || []).filter((c) => c.lang === locale || c.lang === 'both' || (!c.lang && locale === 'en')).filter((c) => t >= c.start && t <= c.end);
}

function validateCueLayout(ctx, scene, theme, locale, dims) {
  const errors = [];
  const cache = {};
  for (const cue of scene.text || []) {
    if (cue.lang && cue.lang !== locale && cue.lang !== 'both') continue;
    const clean = sanitize.sanitizeText(cue.text);
    if (!clean.ok) errors.push({ code: 'text_rejected', sceneId: scene.id, cueId: cue.id, reason: clean.reason });
    const layout = layoutCue(ctx, cue, theme, locale, dims, cache);
    if (layout.overflow) errors.push({ code: 'text_overflow', sceneId: scene.id, cueId: cue.id, lines: layout.text.totalLines });
  }
  return errors;
}

function layoutCaptionText(ctx, cue, theme, locale, dims, cache) {
  return layoutCue(ctx, cue, theme, locale, dims, cache);
}

module.exports = { boxForCue, layoutCue, drawCue, drawWrappedText, activeCues, validateCueLayout, layoutCaptionText };
