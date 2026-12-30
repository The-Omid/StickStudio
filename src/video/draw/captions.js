'use strict';

const util = require('../util');
const i18n = require('../i18n');
const textLib = require('../text');
const bidi = require('../bidi');
const primitives = require('./primitives');
const sanitize = require('../review/sanitize-text');
const format = require('../format');

function boxForCue(cue, themeInput, locale, dims) {
  const theme = format.themeFor(themeInput, dims);
  const W = dims.width;
  const H = dims.height;
  const L = theme.layout || {};
  const safeX = L.safeX || 96;
  const safeLeft = L.safeLeft !== undefined ? L.safeLeft : safeX;
  const safeRight = L.safeRight !== undefined ? L.safeRight : safeX;
  const safeTop = L.safeTop || 72;
  const safeBottom = L.safeBottom || 72;
  const safeW = W - safeLeft - safeRight;
  const safeCenterX = safeLeft + safeW / 2;
  const rtl = i18n.isRtl(locale);
  const role = cue.role || 'explanation';
  const layout = cue.layout || 'auto';
  const customCard = cue.card === true;

  if (cue.x !== undefined && cue.y !== undefined) {
    return {
      x: cue.x, y: cue.y, w: cue.w || Math.min(1400, safeW), h: cue.h || 150,
      align: cue.align || (rtl ? 'right' : 'left'), card: customCard, accent: cue.accent || false, role,
      pop: layout === 'pop' || cue.style === 'pop'
    };
  }
  if (layout === 'pop' || cue.style === 'pop' || role === 'pop') {
    const width = Math.min(cue.w || 1250, safeW);
    return { x: safeCenterX - width / 2, y: cue.y !== undefined ? cue.y : (safeTop + Math.round(H * 0.025)), w: width, h: Math.round(Math.min(260, H * 0.16)), align: cue.align || 'center', card: false, accent: true, role, pop: true };
  }
  if (role === 'title' || layout === 'title') {
    return { x: safeLeft, y: safeTop + 28, w: safeW, h: 240, align: 'center', card: false, accent: true, role };
  }
  if (role === 'keyword' || layout === 'keyword') {
    return { x: safeLeft + 40, y: safeTop + 40, w: safeW - 80, h: Math.round(Math.min(220, H * 0.15)), align: 'center', card: false, accent: true, role };
  }
  if (role === 'quote' || layout === 'quote') {
    const qw = Math.min(1280, safeW);
    return { x: safeCenterX - qw / 2, y: safeTop + 60, w: qw, h: Math.round(Math.min(380, H * 0.24)), align: rtl ? 'right' : 'left', card: true, accent: true, role };
  }
  if (role === 'takeaway' || layout === 'takeaway') {
    return { x: safeLeft, y: H - safeBottom - 168, w: safeW, h: 140, align: rtl ? 'right' : 'left', card: true, accent: true, role, takeaway: true };
  }
  if (role === 'chapter' || layout === 'chapter') {
    return { x: safeLeft + Math.round(safeW * 0.06), y: Math.round(H * 0.23), w: safeW - Math.round(safeW * 0.12), h: Math.round(Math.min(300, H * 0.19)), align: rtl ? 'right' : 'left', card: false, accent: true, role };
  }
  if (layout === 'center') {
    const width = Math.min(L.captionWidth || 1420, safeW);
    return { x: safeCenterX - width / 2, y: L.captionTop || (H - 304), w: width, h: 170, align: 'center', card: true, accent: true, role, centered: true };
  }
  // explanation / body / caption — centered inside its minimal reading box
  const width = Math.min(L.captionWidth || 1420, safeW);
  return {
    x: safeCenterX - width / 2,
    y: L.captionTop || (H - 304),
    w: width,
    h: 150,
    align: 'center',
    card: true,
    accent: true,
    role,
    centered: true
  };
}

function layoutCue(ctx, cue, themeInput, locale, dims, cache) {
  const W = dims.width;
  const H = dims.height;
  const role = cue.role || 'explanation';
  const layoutName = cue.layout || 'auto';
  const theme = format.themeFor(themeInput, dims);
  const key = ['cue', locale, theme.id, role, layoutName, cue.style || '', cue.x || '', cue.y || '', cue.w || '', cue.h || '', cue.text, W, H].join('|');
  if (cache && cache.textLayouts && cache.textLayouts[key]) return cache.textLayouts[key];
  const base = boxForCue(cue, theme, locale, dims);
  const typo = theme.typography || {};
  const pop = Boolean(base.pop);
  let fontSize = (typo.sizes && typo.sizes[role === 'body' || role === 'label' ? 'body' : role]) || 44;
  if (pop) fontSize = cue.size || 88;
  const size = typeof fontSize === 'object' ? (fontSize[locale] || fontSize.en || 44) : fontSize;
  const lineHeights = typo.lineHeights || {};
  const lineHeightRatio = pop ? 1.12 : (lineHeights[role] || 1.38);
  const maxLines = pop ? 2 : (role === 'title' ? 2 : role === 'keyword' ? 2 : role === 'quote' ? 3 : role === 'takeaway' ? 2 : 2);
  const padX = base.card ? (role === 'quote' ? 46 : 52) : 0;
  const padTop = base.card ? (role === 'quote' ? 56 : 26) : 0;
  const padBottom = base.card ? (role === 'quote' ? 32 : 26) : 0;
  const maxWidth = base.w - padX * 2;
  const fontRole = role === 'title' || role === 'chapter' || role === 'keyword' || pop ? 'display' : role === 'quote' ? 'quote' : role === 'takeaway' ? 'takeaway' : role === 'body' || role === 'label' ? 'body' : 'explanation';
  const effTheme = cue.font ? textLib.themeWithFont(theme, cue.font) : theme;
  const fit = textLib.fitText(ctx, cue.text, {
    theme: effTheme, locale, font: cue.font || null, role: fontRole === 'display' ? 'display' : (fontRole === 'quote' ? 'quote' : fontRole === 'takeaway' ? 'takeaway' : 'explanation'),
    fontSize: size, maxWidth, maxLines, minSize: Math.round(size * (pop ? 0.52 : 0.72)), lineHeight: lineHeightRatio
  });
  const boxH = base.card ? Math.max(base.h, fit.height + padTop + padBottom) : Math.max(base.h, fit.height + 10);
  const box = {
    x: base.x, y: base.y, w: base.w, h: boxH,
    align: base.align, card: base.card, accent: base.accent, takeaway: base.takeaway,
    role, centered: base.centered, pop
  };
  if ((role === 'keyword' || pop) && base.align === 'center') box.align = 'center';
  const bidiLines = fit.bidiLines || fit.lines.map((line) => textLib.layoutBidiLine(ctx, line, { font: fit.font, locale }));
  const width = Math.max(0, ...bidiLines.map((l) => l.width));
  const layout = {
    key, cueId: cue.id, box, text: fit, bidiLines, width, role, locale,
    padX, padTop, padBottom, safe: box.x >= 40 && box.x + box.w <= W - 40 && box.y >= 24 && box.y + box.h <= H - 24,
    overflow: fit.overflow || box.y + box.h > H - (theme.layout && theme.layout.safeBottom || 72) + 4,
    direction: i18n.isRtl(locale) ? 'rtl' : 'ltr'
  };
  if (cache && cache.textLayouts) cache.textLayouts[key] = layout;
  return layout;
}

function tokenMatches(token, emphasis) {
  return bidi.tokenMatches(token, emphasis);
}

function wordTimingState(timings, t) {
  // Returns a per-word state resolver for on-the-word reveal.
  if (!Array.isArray(timings) || !timings.length) return null;
  return (index) => {
    const wt = timings[index];
    if (!wt) return 'done';
    const start = Number(wt.start);
    const next = timings[index + 1] ? Number(timings[index + 1].start) : Number(wt.end);
    if (!Number.isFinite(start)) return 'done';
    if (t < start) return 'hidden';
    if (t < Math.max(start + 0.04, next)) return 'current';
    return 'done';
  };
}

function drawWrappedText(ctx, layout, theme, options) {
  const fit = layout.text;
  const box = layout.box;
  const o = options || {};
  const rtl = layout.direction === 'rtl';
  const accent = o.accent || (theme.caption && theme.caption.accent) || theme.palette.accent1;
  const baseInk = o.ink || (theme.caption && theme.caption.ink) || theme.palette.ink;
  const emphasis = o.emphasis || [];
  const x0 = box.x + layout.padX;
  const maxW = box.w - layout.padX * 2;
  const bidiLines = layout.bidiLines || fit.bidiLines || [];
  const blockH = bidiLines.length * fit.lineHeight;
  const innerH = Math.max(0, box.h - layout.padTop - layout.padBottom);
  let y = box.y + layout.padTop + Math.max(0, (innerH - blockH) / 2);
  const align = box.align || (rtl ? 'right' : 'left');
  const reveal = o.wordReveal && Array.isArray(o.wordTimings) ? wordTimingState(o.wordTimings, o.time || 0) : null;
  let wordOffset = 0;
  for (const line of bidiLines) {
    let startX;
    if (align === 'center') startX = x0 + (maxW - line.width) / 2;
    else if (align === 'right') startX = x0 + maxW - line.width;
    else startX = x0;
    const lineWords = Math.max(0, ...line.tokens.map((tok) => tok.wordIndex + 1));
    const tokenState = reveal ? ((tok) => reveal(wordOffset + tok.wordIndex)) : null;
    if (o.stroke) {
      ctx.save();
      ctx.font = fit.font;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.direction = 'ltr';
      ctx.strokeStyle = o.stroke;
      ctx.lineWidth = o.strokeWidth || 12;
      ctx.lineJoin = 'round';
      for (const tok of line.tokens) {
        if (tokenState && tokenState(tok) === 'hidden') continue;
        ctx.strokeText(tok.text, startX + tok.x, y);
      }
      ctx.restore();
    }
    textLib.drawBidiLine(ctx, line, startX, y, {
      ink: baseInk, accent: o.highlightAccent || accent, emphasis,
      highlight: o.highlight === true || Boolean(reveal), highlightBg: o.highlightBg || util.rgba(accent, 0.18),
      highlightHeight: fit.lineHeight, lineHeight: fit.lineHeight, font: fit.font,
      highlightPadX: 5, highlightPadY: 2,
      tokenState
    });
    y += fit.lineHeight;
    wordOffset += lineWords;
  }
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

  if (box.pop) {
    const scale = 0.86 + 0.14 * util.ease('easeOutBack', pIn);
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
    drawWrappedText(ctx, layout, theme, {
      ink: cue.color ? theme.resolveAccent(theme, cue.color) : util.bestInk(theme.palette.bg, theme.palette.ink, 7),
      accent: theme.palette.accent2,
      highlight: true,
      highlightBg: util.rgba(theme.palette.accent2, 0.22),
      emphasis: cue.emphasis || [],
      wordReveal: Boolean(cue.wordReveal || cue.reveal === 'word'),
      wordTimings: cue.wordTimings,
      time: t,
      stroke: theme.palette.bg || '#000000',
      strokeWidth: Math.max(8, Math.round(layout.text.fontSize * 0.14))
    });
    ctx.restore();
    return layout;
  }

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

  const captionInk = (box.card && box.role !== 'takeaway')
    ? util.bestInk((theme.caption && theme.caption.background) || theme.palette.surface, (theme.caption && theme.caption.ink) || theme.palette.ink, 7)
    : util.bestInk(theme.palette.bg, theme.palette.ink, 7);
  drawWrappedText(ctx, layout, theme, {
    ink: box.takeaway ? (theme.palette.textOnAccent || '#0b1020') : captionInk,
    accent: box.takeaway ? (theme.palette.textOnAccent || '#0b1020') : accent,
    emphasis: cue.emphasis || [],
    highlight: true,
    wordReveal: Boolean(cue.wordReveal || cue.reveal === 'word'),
    wordTimings: cue.wordTimings,
    time: t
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

module.exports = { boxForCue, layoutCue, drawCue, drawWrappedText, activeCues, validateCueLayout, layoutCaptionText, wordTimingState };
