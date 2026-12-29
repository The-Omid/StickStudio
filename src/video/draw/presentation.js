'use strict';

const util = require('../util');
const i18n = require('../i18n');
const textLib = require('../text');
const primitives = require('./primitives');
const emblem = require('./emblem');
const effects = require('./effects');
const format = require('../format');

function resolveRect(item, themeInput, type, sceneDuration, dims) {
  const baseL = themeInput.layout || {};
  const dimsUse = dims || { width: baseL.width || 1920, height: baseL.height || 1080 };
  const theme = format.themeFor(themeInput, dimsUse);
  const L = theme.layout || {};
  const W = dimsUse.width || L.width || 1920;
  const H = dimsUse.height || L.height || 1080;
  if (item.x !== undefined || item.y !== undefined) {
    const fullBleed = ['connector', 'spotlight', 'progress'].includes(type);
    const raw = { x: item.x || 0, y: item.y || 0, w: item.w || Math.round(Math.min(620, W * 0.8)), h: item.h || Math.round(Math.min(300, H * 0.24)) };
    if (fullBleed) return raw;
    const sl = L.safeLeft !== undefined ? L.safeLeft : (L.safeX !== undefined ? L.safeX : Math.round(W * 0.05));
    const sr = L.safeRight !== undefined ? L.safeRight : (L.safeX !== undefined ? L.safeX : Math.round(W * 0.05));
    const st = L.safeTop !== undefined ? L.safeTop : Math.round(H * 0.05);
    const sb = L.safeBottom !== undefined ? L.safeBottom : Math.round(H * 0.05);
    const w = Math.min(raw.w, W - sl - sr);
    const h = Math.min(raw.h, H - st - sb);
    const x = Math.min(Math.max(raw.x, sl), W - sr - w);
    const y = Math.min(Math.max(raw.y, st), H - sb - h);
    return { x, y, w, h };
  }
  if (H > W * 1.05) {
    const sx = L.safeX || Math.round(W * 0.07);
    const sy = L.safeTop || 160;
    const cw = W - 2 * sx;
    const capTop = L.captionTop || (H - 450);
    const hMax = Math.max(260, capTop - sy - 80);
    switch (type) {
      case 'chapterCard': return { x: sx, y: Math.round(H * 0.19), w: cw, h: Math.round(Math.min(520, H * 0.27)) };
      case 'quote': return { x: sx, y: sy + 90, w: cw, h: Math.round(Math.min(520, H * 0.27)) };
      case 'timeline': return { x: sx, y: sy + 110, w: cw, h: Math.round(Math.min(520, H * 0.28)) };
      case 'puzzle': case 'split': case 'stairs': case 'domino': case 'bridge': case 'orbit': case 'iceberg': return { x: sx, y: sy + 120, w: cw, h: Math.round(Math.min(680, H * 0.34)) };
      case 'takeawayStrip': return { x: sx, y: capTop - 150, w: cw, h: 128 };
      case 'callout': return { x: sx, y: Math.round(H * 0.64), w: cw, h: 150 };
      case 'popText': {
        const size = Number(item.size) || 96;
        const txt = String(item.text || item.title || '').replace(/\s+/g, ' ').trim();
        const est = textLib.estimateTextWidth(txt || ' ', size, 'en');
        const maxW = cw;
        const lines = Math.max(1, Math.min(4, Math.ceil(est / maxW)));
        const w = Math.max(260, Math.min(maxW, Math.ceil(est / lines) + Math.round(size * 1.1)));
        const h = Math.max(120, Math.round(lines * size * 1.12 + size * 0.9));
        return { x: Math.round((W - w) / 2), y: sy + 60, w, h };
      }
      case 'progress': return { x: sx, y: 86, w: cw, h: 12 };
      default: {
        const side = ['brain', 'hippocampus', 'library', 'mirror', 'photoStrip', 'image', 'icon', 'diagram', 'memoryBar', 'counter', 'bar', 'connector'].includes(type);
        const h = side ? Math.round(Math.min(600, hMax * 0.58)) : Math.round(Math.min(420, H * 0.24));
        return { x: sx, y: sy + (side ? 120 : 150), w: cw, h };
      }
    }
  }
  switch (type) {
    case 'card': return { x: 1090, y: 168, w: 700, h: 356 };
    case 'callout': return { x: 120, y: 590, w: 650, h: 132 };
    case 'quote': return { x: 270, y: 176, w: 1380, h: 430 };
    case 'chapterCard': return { x: 160, y: 250, w: W - 320, h: 540 };
    case 'counter': return { x: 1090, y: 170, w: 660, h: 340 };
    case 'bar': return { x: 1070, y: 390, w: 680, h: 220 };
    case 'timeline': return { x: 140, y: 236, w: W - 280, h: 400 };
    case 'icon': return { x: 1130, y: 190, w: 440, h: 440 };
    case 'diagram': return { x: 1040, y: 160, w: 740, h: 440 };
    case 'memoryBar': return { x: 980, y: 280, w: 800, h: 300 };
    case 'puzzle': return { x: 160, y: 200, w: W - 320, h: 460 };
    case 'photoStrip': return { x: 150, y: 180, w: 760, h: 440 };
    case 'brain': return { x: 1050, y: 170, w: 660, h: 480 };
    case 'library': return { x: 1060, y: 160, w: 680, h: 480 };
    case 'mirror': return { x: 1060, y: 160, w: 680, h: 480 };
    case 'takeawayStrip': return { x: 96, y: 764, w: W - 192, h: 132 };
    case 'image': return { x: 1080, y: 150, w: 700, h: 460 };
    case 'popText': {
      const size = Number(item.size) || 96;
      const txt = String(item.text || item.title || '').replace(/\s+/g, ' ').trim();
      const est = textLib.estimateTextWidth(txt || ' ', size, 'en');
      const maxW = W - 320;
      const lines = Math.max(1, Math.min(3, Math.ceil(est / maxW)));
      const w = Math.max(240, Math.min(maxW, Math.ceil(est / lines) + Math.round(size * 1.1)));
      const h = Math.max(110, Math.round(lines * size * 1.12 + size * 0.9));
      const align = item.align || 'center';
      const x = align === 'left' ? 160 : align === 'right' ? W - 160 - w : Math.round((W - w) / 2);
      return { x, y: 128, w, h };
    }
    case 'progress': return { x: 96, y: 34, w: W - 192, h: 12 };
    case 'split': return { x: 130, y: 180, w: W - 260, h: 460 };
    case 'stairs': return { x: 150, y: 180, w: W - 300, h: 480 };
    case 'domino': return { x: 150, y: 220, w: W - 300, h: 440 };
    case 'bridge': return { x: 130, y: 190, w: W - 260, h: 470 };
    case 'orbit': return { x: 140, y: 160, w: W - 280, h: 500 };
    case 'iceberg': return { x: 150, y: 170, w: W - 300, h: 500 };
    default: return { x: 1090, y: 168, w: 700, h: 356 };
  }
}

function itemTiming(item, sceneDuration) {
  const at = item.at === undefined ? 0 : item.at;
  let end = item.end;
  if (end === undefined) {
    if (item.dur !== undefined) end = at + item.dur;
    else end = sceneDuration;
  }
  end = Math.min(end, sceneDuration);
  const revealDur = Math.min(item.revealDur || 0.65, Math.max(0.25, end - at));
  return { at, end, revealDur };
}

function itemEnvelope(t, timing) {
  if (t < timing.at || t > timing.end + 1e-6) return { active: false, alpha: 0, reveal: 1, p: 0 };
  const p = util.clamp01((t - timing.at) / timing.revealDur);
  const r = util.ease('easeOutCubic', p);
  const outDur = Math.min(0.35, Math.max(0.15, (timing.end - timing.at) * 0.2));
  const out = util.clamp01((timing.end - t) / outDur);
  return { active: true, alpha: Math.min(r, util.ease('easeOutQuad', out)), reveal: r, p, inside: util.clamp01((t - timing.at) / Math.max(0.01, timing.end - timing.at)) };
}

function rtlAlign(locale) {
  return i18n.isRtl(locale) ? 'right' : 'left';
}

function drawTextBlock(ctx, text, rect, theme, locale, options) {
  const o = options || {};
  if (!text) return 0;
  const role = o.role || 'body';
  const size = o.size || textLib.fontSize(theme, role, locale);
  const fitted = textLib.fitText(ctx, text, {
    theme, locale, role: role === 'display' ? 'display' : (role === 'title' ? 'title' : (role === 'quote' ? 'quote' : 'explanation')),
    fontSize: size, maxWidth: rect.w, maxLines: o.maxLines || 4, minSize: o.minSize || Math.round(size * 0.64),
    lineHeight: o.lineHeight || 1.32
  });
  const rtl = i18n.isRtl(locale);
  const align = o.align || (rtl ? 'right' : 'left');
  const lines = fitted.bidiLines || fitted.lines.map((line) => textLib.layoutBidiLine(ctx, line, { font: fitted.font, locale }));
  const isTitle = role === 'display' || role === 'title' || role === 'quote';
  const baseInk = o.color || (isTitle
    ? util.bestInk(theme.palette.surface || theme.palette.bg, util.bestInk(theme.palette.bg, theme.palette.ink, 7), 7)
    : util.bestInk(theme.palette.surface || theme.palette.bg, theme.palette.ink, 4.5));
  ctx.save();
  ctx.font = fitted.font;
  ctx.fillStyle = baseInk;
  let y = rect.y;
  for (const line of lines) {
    let x;
    if (align === 'center') x = rect.x + (rect.w - line.width) / 2;
    else if (align === 'right') x = rect.x + rect.w - line.width;
    else x = rect.x;
    textLib.drawBidiLine(ctx, line, x, y, { ink: baseInk, accent: o.accent || theme.palette.accent1, emphasis: o.emphasis || [], highlight: o.highlight === true, font: fitted.font, baseline: 'top' });
    y += fitted.lineHeight;
  }
  ctx.restore();
  return y - rect.y;
}

function drawLabel(ctx, text, x, y, theme, locale, options) {
  const o = options || {};
  const size = o.size || 26;
  const font = textLib.fontString(theme, 'label', size, locale);
  const rtl = i18n.isRtl(locale);
  const align = o.align || (rtl ? 'right' : 'left');
  const list = String(text || '').split('\n');
  let yy = y;
  for (const line of list) {
    textLib.drawBidiText(ctx, line, x, yy, {
      font, locale, align, baseline: 'middle', ink: o.color || theme.palette.muted, accent: o.accent || theme.palette.accent1
    });
    yy += Math.round(size * 1.25);
  }
}

function drawChapterCard(ctx, item, rect, theme, locale, env, t, timing) {
  const rtl = i18n.isRtl(locale);
  const pal = theme.palette;
  const accent = item.color ? (theme.resolveAccent ? theme.resolveAccent(theme, item.color) : (pal[item.color] || pal.accent1)) : pal.accent1;
  const num = item.number === undefined ? 1 : item.number;
  const numText = i18n.formatNumber(String(num).padStart(2, '0'), locale);
  const scale = 0.985 + 0.015 * env.reveal;
  ctx.save();
  ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-(rect.x + rect.w / 2), -(rect.y + rect.h / 2));
  primitives.card(ctx, rect, theme, {
    radius: 30,
    fill: util.rgba(pal.surface, 0.93),
    fill2: null,
    borderWidth: 1.5,
    border: util.rgba((theme.caption && theme.caption.border) || pal.line, 0.32),
    accent: accent,
    accentBar: 5,
    elevate: true
  });
  const padX = Math.round(rect.w * 0.045);
  const numSize = Math.min(Math.round(rect.h * 0.55), 168);
  const numFont = textLib.fontString(theme, 'display', numSize, locale);
  const numW = Math.min(rect.w * 0.24, textLib.measureBidiLine(ctx, numText, { font: numFont, locale }));
  const numX = rtl ? rect.x + rect.w - padX : rect.x + padX;
  textLib.drawBidiText(ctx, numText, numX, rect.y + rect.h / 2 + 4, {
    font: numFont, locale, align: rtl ? 'right' : 'left', baseline: 'middle', ink: util.rgba(accent, 0.96)
  });

  const textX = rtl ? rect.x + padX : rect.x + padX + numW + Math.round(padX * 0.85);
  const textW = Math.max(240, rect.w - padX * 2 - numW - Math.round(padX * 0.85));
  const align = rtl ? 'right' : 'left';
  const eyebrow = String(item.subtitle || '').trim();
  if (eyebrow) {
    textLib.drawBidiText(ctx, eyebrow, rtl ? rect.x + rect.w - padX : textX, rect.y + rect.h * 0.25, {
      font: textLib.fontString(theme, 'label', Math.round(rect.h * 0.085), locale), locale, align, baseline: 'middle', ink: util.rgba(accent, 0.95)
    });
  }
  const titleSize = Math.min(84, Math.max(44, Math.round(rect.h * 0.285)));
  const titleTop = rect.y + rect.h * 0.35;
  const used = drawTextBlock(ctx, item.title || '', { x: rtl ? rect.x + padX : textX, y: titleTop, w: textW, h: rect.h * 0.42 }, theme, locale, {
    role: 'display', size: titleSize, color: pal.ink, align, maxLines: 2, minSize: 34, lineHeight: 1.12
  });
  const lineW = Math.min(160, textW * 0.22) * env.reveal;
  const lineY = Math.min(rect.y + rect.h - 42, titleTop + used + 18);
  ctx.fillStyle = accent;
  util.roundedRect(ctx, rtl ? rect.x + rect.w - padX - lineW : textX, lineY, lineW, 6, 3);
  ctx.fill();
  ctx.restore();
}

function drawCard(ctx, item, rect, theme, locale, env, t) {
  const rtl = i18n.isRtl(locale);
  const accent = item.color ? theme.resolveAccent ? theme.resolveAccent(theme, item.color) : theme.palette[item.color] || theme.palette.accent1 : theme.palette.accent1;
  primitives.card(ctx, rect, theme, { radius: 28, accent: item.accent === false ? null : accent, accentBar: 6, glow: item.glow ? accent : null });
  let contentX = rect.x + 40;
  let contentY = rect.y + 34;
  let contentW = rect.w - 80;
  const hasIcon = Boolean(item.icon || item.emblem);
  const iconSize = Math.min(rect.h - 70, 190);
  const iconRect = { x: rtl ? rect.x + 36 : rect.x + rect.w - iconSize - 36, y: rect.y + (rect.h - iconSize) / 2, w: iconSize, h: iconSize };
  if (hasIcon) contentW = rect.w - 80 - iconSize - 26;
  if (item.badge) {
    const p = primitives.pill(ctx, item.badge, contentX, contentY, theme, { size: 24, font: textLib.fontString(theme, 'label', 24, locale), align: rtl ? 'right' : 'left', locale });
    contentY += p.h + 16;
  }
  if (item.title) {
    const titleY = contentY;
    const used = drawTextBlock(ctx, item.title, { x: contentX, y: titleY, w: contentW, h: 120 }, theme, locale, {
      role: 'display', size: item.titleSize || 46, color: theme.palette.ink, align: rtl ? 'right' : 'left', maxLines: 2
    });
    contentY = titleY + used + 14;
  }
  if (item.body) {
    drawTextBlock(ctx, item.body, { x: contentX, y: contentY, w: contentW, h: rect.y + rect.h - contentY - 26 }, theme, locale, {
      role: 'body', size: item.bodySize || 32, color: theme.palette.body, align: rtl ? 'right' : 'left', maxLines: item.maxLines || 4, minSize: 24
    });
  }
  if (hasIcon) {
    ctx.save();
    ctx.globalAlpha *= 0.96;
    emblem.drawEmblem(ctx, item.icon || item.emblem, iconRect, theme, { accent });
    ctx.restore();
  }
}

function drawCallout(ctx, item, rect, theme, locale, env, t) {
  const rtl = i18n.isRtl(locale);
  const accent = theme.palette.accent2;
  primitives.card(ctx, rect, theme, { radius: rect.h / 2 > 60 ? 30 : rect.h / 2, accent: accent, accentBar: 5, fill: util.rgba(theme.palette.surface, 0.92), fill2: util.rgba(theme.palette.surfaceAlt || theme.palette.surface, 0.92) });
  const size = Math.min(rect.h - 34, 92);
  const iconRect = { x: rtl ? rect.x + rect.w - size - 22 : rect.x + 22, y: rect.y + (rect.h - size) / 2, w: size, h: size };
  if (item.icon || item.emblem) emblem.drawEmblem(ctx, item.icon || item.emblem, iconRect, theme, { accent });
  const textX = rtl ? rect.x + 40 : rect.x + size + 52;
  const textW = rect.w - size - 92;
  if (item.title) drawTextBlock(ctx, item.title, { x: textX, y: rect.y + 20, w: textW, h: 46 }, theme, locale, { role: 'display', size: 32, color: theme.palette.ink, align: rtl ? 'right' : 'left', maxLines: 1 });
  if (item.body) drawTextBlock(ctx, item.body, { x: textX, y: rect.y + 62, w: textW, h: rect.h - 78 }, theme, locale, { role: 'body', size: 26, color: theme.palette.body, align: rtl ? 'right' : 'left', maxLines: 2, minSize: 20 });
}

function drawQuote(ctx, item, rect, theme, locale, env, t) {
  const rtl = i18n.isRtl(locale);
  primitives.card(ctx, rect, theme, { radius: 30, accent: theme.palette.accent1, accentBar: 7 });
  ctx.save();
  ctx.font = '160px "SS-Display"';
  ctx.fillStyle = util.rgba(theme.palette.accent1, 0.24);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText('“', rect.x + 40, rect.y + 8);
  ctx.restore();
  const body = item.text || item.body || item.title || '';
  const textX = rtl ? rect.x + 90 : rect.x + 106;
  const textW = rect.w - 196;
  const used = drawTextBlock(ctx, body, { x: textX, y: rect.y + 84, w: textW, h: rect.h - 160 }, theme, locale, {
    role: 'quote', size: 54, color: theme.palette.ink, align: rtl ? 'right' : 'left', maxLines: 3, minSize: 38
  });
  if (item.attribution) {
    drawTextBlock(ctx, '— ' + item.attribution, { x: textX, y: rect.y + 104 + used, w: textW, h: 48 }, theme, locale, { role: 'body', size: 28, color: theme.palette.muted, align: rtl ? 'right' : 'left', maxLines: 1 });
  }
}

function drawCounter(ctx, item, rect, theme, locale, env, t) {
  primitives.card(ctx, rect, theme, { radius: 28, accent: theme.palette.accent3, accentBar: 6 });
  const target = Number(item.value === undefined ? 100 : item.value);
  const anim = util.clamp01((t - (item.at || 0)) / (item.animDur || 1.0));
  const value = target * util.ease('easeOutCubic', anim);
  const suffix = item.suffix || '';
  const prefix = item.prefix || '';
  const text = prefix + i18n.formatNumber(value, locale, { decimals: item.decimals || 0 }) + suffix;
  const bigSize = Math.min(150, Math.round(rect.h * 0.44));
  textLib.drawBidiText(ctx, text, rect.x + rect.w / 2, rect.y + rect.h * 0.22, {
    font: textLib.fontString(theme, 'display', bigSize, locale), locale, align: 'center', baseline: 'top', ink: theme.palette.accent1
  });
  if (item.label) {
    drawTextBlock(ctx, item.label, { x: rect.x + 40, y: rect.y + rect.h * 0.66, w: rect.w - 80, h: 70 }, theme, locale, {
      role: 'body', size: 32, color: theme.palette.body, align: 'center', maxLines: 2
    });
  }
  if (item.caption) {
    drawLabel(ctx, item.caption, rect.x + rect.w / 2, rect.y + rect.h - 26, theme, locale, { align: 'center', size: 22, color: theme.palette.muted });
  }
}

function drawBar(ctx, item, rect, theme, locale, env, t) {
  primitives.card(ctx, rect, theme, { radius: 26, accent: theme.palette.accent2, accentBar: 5 });
  const p = util.clamp01((t - (item.at || 0)) / (item.animDur || 1.1));
  const value = util.clamp01((item.value === undefined ? 0.72 : item.value) * util.ease('easeOutCubic', p));
  const rtl = i18n.isRtl(locale);
  if (item.title) drawTextBlock(ctx, item.title, { x: rect.x + 34, y: rect.y + 26, w: rect.w - 68, h: 52 }, theme, locale, { role: 'display', size: 32, color: theme.palette.ink, align: rtl ? 'right' : 'left', maxLines: 1 });
  const trackX = rect.x + 34;
  const trackY = rect.y + rect.h - 88;
  const trackW = rect.w - 68;
  const trackH = 26;
  util.roundedRect(ctx, trackX, trackY, trackW, trackH, trackH / 2);
  ctx.fillStyle = util.rgba(theme.palette.ink, 0.1);
  ctx.fill();
  const fillW = Math.max(trackH, trackW * value);
  const fillX = rtl ? trackX + trackW - fillW : trackX;
  const grad = ctx.createLinearGradient(trackX, 0, trackX + trackW, 0);
  grad.addColorStop(0, theme.palette.accent1);
  grad.addColorStop(1, theme.palette.accent2);
  util.roundedRect(ctx, fillX, trackY, fillW, trackH, trackH / 2);
  ctx.fillStyle = grad;
  ctx.fill();
  const pct = i18n.formatNumber(Math.round(value * 100), locale) + (item.unit || '%');
  textLib.drawBidiText(ctx, pct, rtl ? trackX : trackX + trackW, trackY - 26, {
    font: textLib.fontString(theme, 'label', 26, locale), locale, align: rtl ? 'left' : 'right', baseline: 'middle', ink: theme.palette.ink
  });
  if (item.caption) drawLabel(ctx, item.caption, rect.x + 34, rect.y + rect.h - 28, theme, locale, { size: 22, color: theme.palette.muted });
}

function drawTimeline(ctx, item, rect, theme, locale, env, t, timing, sceneDuration) {
  const rtl = i18n.isRtl(locale);
  const nodes = (item.items && item.items.length ? item.items : [{ label: '' }, { label: '' }, { label: '' }, { label: '' }]).slice(0, 8);
  const lineY = rect.y + rect.h * (item.lineY || 0.46);
  const pad = 90;
  const x0 = rect.x + pad;
  const x1 = rect.x + rect.w - pad;
  const pMain = util.clamp01((t - timing.at) / Math.max(0.4, item.lineDur || 1.0));
  const drawW = (x1 - x0) * util.ease('easeOutCubic', pMain);
  ctx.save();
  ctx.strokeStyle = util.rgba(theme.palette.ink, 0.18);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rtl ? x1 : x0, lineY);
  ctx.lineTo(rtl ? x0 : x1, lineY);
  ctx.stroke();
  const activeX0 = rtl ? x1 : x0;
  ctx.strokeStyle = theme.palette.accent1;
  ctx.beginPath();
  ctx.moveTo(activeX0, lineY);
  ctx.lineTo(activeX0 + (rtl ? -drawW : drawW), lineY);
  ctx.stroke();
  ctx.restore();
  const step = nodes.length > 1 ? (x1 - x0) / (nodes.length - 1) : 0;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const logicalIndex = rtl ? nodes.length - 1 - i : i;
    const nx = x0 + step * i;
    const subAt = node.at !== undefined ? (node.absolute ? node.at : timing.at + node.at) : timing.at + 0.25 + i * 0.45;
    const p = util.clamp01((t - subAt) / 0.45);
    if (p <= 0) continue;
    const e = util.ease('easeOutBack', p);
    const highlight = node.highlight || (i === nodes.length - 1 && item.highlightLast);
    ctx.save();
    ctx.globalAlpha *= util.ease('easeOutCubic', p);
    const radius = 34 * (0.6 + 0.4 * e);
    ctx.beginPath();
    ctx.arc(nx, lineY, radius + 6, 0, Math.PI * 2);
    ctx.fillStyle = util.rgba(highlight ? theme.palette.accent2 : theme.palette.surface, 0.96);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = highlight ? theme.palette.accent2 : theme.palette.accent1;
    ctx.stroke();
    if (node.icon || node.emblem) {
      emblem.drawEmblem(ctx, node.icon || node.emblem, { x: nx - radius * 0.76, y: lineY - radius * 0.76, w: radius * 1.52, h: radius * 1.52 }, theme, {});
    } else {
      ctx.fillStyle = highlight ? theme.palette.textOnAccent : theme.palette.accent1;
      ctx.beginPath();
      ctx.arc(nx, lineY, Math.max(5, 11 * e), 0, Math.PI * 2);
      ctx.fill();
    }
    if (node.label) {
      const above = i % 2 === 0;
      const ly = above ? lineY - 84 : lineY + 58;
      drawTextBlock(ctx, node.label, { x: nx - 110, y: ly, w: 220, h: 74 }, theme, locale, {
        role: 'body', size: 24, color: theme.palette.ink, align: 'center', maxLines: 2, minSize: 18
      });
    }
    ctx.restore();
  }
}

function drawConnector(ctx, item, rect, theme, locale, env, t) {
  const W = theme.layout.width;
  const H = theme.layout.height;
  const point = (p, fallback) => {
    if (!p) return fallback;
    if (Array.isArray(p)) return { x: p[0] <= 1 && p[1] <= 1 ? p[0] * W : p[0], y: p[0] <= 1 && p[1] <= 1 ? p[1] * H : p[1] };
    return p;
  };
  const from = point(item.from, { x: W * 0.35, y: H * 0.42 });
  const to = point(item.to, { x: W * 0.65, y: H * 0.42 });
  const p = util.ease('easeInOutCubic', util.clamp01((t - (item.at || 0)) / (item.drawDur || 0.9)));
  primitives.arrow(ctx, from, to, p, item.color ? (theme.palette[item.color] || item.color) : theme.palette.accent2, { width: item.width || 6, curve: item.curve, glow: true });
  if (item.label) {
    const mx = (from.x + to.x) / 2;
    const my = (from.y + to.y) / 2 - (item.curve || 0) * 0.5 - 28;
    drawTextBlock(ctx, item.label, { x: mx - 160, y: my - 20, w: 320, h: 50 }, theme, locale, { role: 'body', size: 24, color: theme.palette.ink, align: 'center', maxLines: 1 });
  }
}

function drawIconItem(ctx, item, rect, theme, locale, env, t) {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const scale = (0.82 + 0.18 * util.ease('easeOutBack', env.reveal)) * (item.scale || 1);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);
  if (item.glow !== false) primitives.glowCircle(ctx, cx, cy, Math.min(rect.w, rect.h) * 0.62, theme.palette.accent1, 0.16);
  emblem.drawEmblem(ctx, item.kind || item.icon || item.emblem || 'orb', rect, theme, {
    accent: item.color ? (theme.palette[item.color] || item.color) : theme.palette.accent1,
    lit: item.lit, crossed: item.crossed, hippocampus: item.hippocampus,
    values: item.values, labels: item.labels, nodes: item.nodes, progress: item.progress
  });
  if (item.sublabel) {
    drawTextBlock(ctx, item.sublabel, { x: rect.x - 30, y: rect.y + rect.h + 8, w: rect.w + 60, h: 60 }, theme, locale, {
      role: 'body', size: 28, color: theme.palette.ink, align: 'center', maxLines: 2
    });
  }
  ctx.restore();
}

function drawDiagram(ctx, item, rect, theme, locale, env, t, timing) {
  const nodes = (item.items && item.items.length ? item.items : [
    { id: 'a', label: item.labelA || '', icon: item.iconA },
    { id: 'b', label: item.labelB || '', icon: item.iconB },
    { id: 'c', label: item.labelC || '', icon: item.iconC }
  ]).slice(0, 8);
  const pos = (node, i) => {
    if (node.x !== undefined && node.y !== undefined) {
      return { x: rect.x + node.x * rect.w, y: rect.y + node.y * rect.h };
    }
    if (node.x !== undefined) return { x: rect.x + node.x * rect.w, y: rect.y + rect.h / 2 };
    if (nodes.length === 1) return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / nodes.length;
    return { x: rect.x + rect.w / 2 + Math.cos(angle) * rect.w * 0.34, y: rect.y + rect.h / 2 + Math.sin(angle) * rect.h * 0.32 };
  };
  const positions = {};
  nodes.forEach((n, i) => { positions[n.id || i] = pos(n, i); });
  const edges = item.edges || nodes.slice(1).map((n, i) => ({ from: nodes[0].id || 0, to: n.id || i + 1 }));
  for (const edge of edges) {
    const a = positions[edge.from] || positions[nodes.findIndex((n) => n.id === edge.from)];
    const b = positions[edge.to] || positions[nodes.findIndex((n) => n.id === edge.to)];
    if (!a || !b) continue;
    const subAt = edge.at !== undefined ? timing.at + edge.at : timing.at + 0.35;
    const p = util.ease('easeInOutCubic', util.clamp01((t - subAt) / 0.6));
    if (p > 0) primitives.arrow(ctx, a, b, p, util.rgba(theme.palette.accent1, 0.72), { width: 4, head: 12 });
  }
  nodes.forEach((node, i) => {
    const p0 = positions[node.id || i];
    const subAt = node.at !== undefined ? timing.at + node.at : timing.at + 0.15 + i * 0.24;
    const p = util.clamp01((t - subAt) / 0.45);
    if (p <= 0) return;
    const e = util.ease('easeOutBack', p);
    const r = 56;
    ctx.save();
    ctx.globalAlpha *= util.ease('easeOutCubic', p);
    ctx.beginPath();
    ctx.arc(p0.x, p0.y, r * (0.7 + 0.3 * e) + 8, 0, Math.PI * 2);
    ctx.fillStyle = util.rgba(theme.palette.surface, 0.96);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = theme.palette.accent1;
    ctx.stroke();
    if (node.icon || node.emblem) emblem.drawEmblem(ctx, node.icon || node.emblem, { x: p0.x - r * 0.8, y: p0.y - r * 0.8, w: r * 1.6, h: r * 1.6 }, theme, {});
    if (node.label) {
      drawTextBlock(ctx, node.label, { x: p0.x - 100, y: p0.y + r + 12, w: 200, h: 54 }, theme, locale, { role: 'body', size: 24, color: theme.palette.ink, align: 'center', maxLines: 2, minSize: 18 });
    }
    ctx.restore();
  });
}

function drawMemoryBar(ctx, item, rect, theme, locale, env, t, timing) {
  const values = item.values || [1, 1, 1, 0.22];
  const labels = item.labels || ['Face', 'Skills', 'Facts', 'Personal'];
  primitives.card(ctx, rect, theme, { radius: 28, accent: theme.palette.accent3, accentBar: 5 });
  if (item.title) drawTextBlock(ctx, item.title, { x: rect.x + 36, y: rect.y + 26, w: rect.w - 72, h: 52 }, theme, locale, { role: 'display', size: 34, color: theme.palette.ink, align: i18n.isRtl(locale) ? 'right' : 'left', maxLines: 1 });
  const n = values.length;
  const gap = 18;
  const barW = (rect.w - 72 - gap * (n - 1)) / n;
  const baseY = rect.y + 100;
  const barH = rect.h - 170;
  for (let i = 0; i < n; i++) {
    const subAt = timing.at + 0.2 + i * 0.2;
    const p = util.ease('easeOutCubic', util.clamp01((t - subAt) / 0.55));
    const x = rect.x + 36 + i * (barW + gap);
    util.roundedRect(ctx, x, baseY, barW, barH, 16);
    ctx.fillStyle = util.rgba(theme.palette.ink, 0.09);
    ctx.fill();
    const lit = values[i] > 0.6;
    const fillH = Math.max(10, barH * util.clamp01(values[i]) * p);
    const grad = ctx.createLinearGradient(x, baseY + barH, x, baseY + barH - fillH);
    const col = lit ? [theme.palette.accent1, theme.palette.accent2, theme.palette.accent3][i % 3] : theme.palette.muted;
    grad.addColorStop(0, util.rgba(col, lit ? 0.55 : 0.25));
    grad.addColorStop(1, util.rgba(col, lit ? 1 : 0.4));
    util.roundedRect(ctx, x, baseY + barH - fillH, barW, fillH, 16);
    ctx.fillStyle = grad;
    ctx.fill();
    drawTextBlock(ctx, labels[i] || '', { x: x - 6, y: rect.y + rect.h - 58, w: barW + 12, h: 48 }, theme, locale, {
      role: 'body', size: 23, color: lit ? theme.palette.ink : theme.palette.muted, align: 'center', maxLines: 1, minSize: 16
    });
  }
}

function drawPuzzle(ctx, item, rect, theme, locale, env, t, timing) {
  const pieces = (item.items && item.items.length ? item.items : [
    { label: 'Brain', icon: 'brain' }, { label: 'Memory', icon: 'puzzle' }, { label: 'Language', icon: 'key' }, { label: 'Self', icon: 'mirror' }
  ]).slice(0, 4);
  const center = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 - 16 };
  const convergeStart = timing.at + 0.2;
  const convergeEnd = timing.at + Math.min(2.0, (timing.end - timing.at) * 0.55);
  const joined = util.ease('easeInOutCubic', util.clamp01((t - convergeStart) / Math.max(0.5, convergeEnd - convergeStart)));
  const colors = [theme.palette.accent1, theme.palette.accent2, theme.palette.accent3, theme.palette.success];
  pieces.forEach((piece, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / pieces.length;
    const fromX = center.x + Math.cos(angle) * Math.min(rect.w * 0.36, 300);
    const fromY = center.y + Math.sin(angle) * Math.min(rect.h * 0.4, 190);
    const toX = center.x + Math.cos(angle) * 92;
    const toY = center.y + Math.sin(angle) * 92;
    const x = util.lerp(fromX, toX, joined);
    const y = util.lerp(fromY, toY, joined);
    const subAt = timing.at + i * 0.16;
    const p = util.clamp01((t - subAt) / 0.45);
    if (p <= 0) return;
    const e = util.ease('easeOutBack', p);
    const size = 150;
    ctx.save();
    ctx.globalAlpha *= util.ease('easeOutCubic', p);
    ctx.translate(x, y);
    ctx.scale(0.6 + 0.4 * e, 0.6 + 0.4 * e);
    emblem.drawEmblem(ctx, 'puzzle', { x: -size / 2, y: -size / 2, w: size, h: size }, theme, { color: colors[i % colors.length] });
    if (piece.icon) emblem.drawEmblem(ctx, piece.icon, { x: -size * 0.26, y: -size * 0.26, w: size * 0.52, h: size * 0.52 }, theme, {});
    ctx.restore();
    if (piece.label) {
      drawTextBlock(ctx, piece.label, { x: fromX - 140, y: fromY + (fromY > center.y ? 62 : -98), w: 280, h: 62 }, theme, locale, {
        role: 'body', size: 26, color: theme.palette.ink, align: 'center', maxLines: 2, minSize: 18
      });
    }
  });
  const glowP = util.clamp01((t - (convergeEnd + 0.1)) / 0.6);
  if (glowP > 0) primitives.glowCircle(ctx, center.x, center.y, 220, theme.palette.accent1, 0.28 * glowP);
}

function drawPhotoStrip(ctx, item, rect, theme, locale, env, t, timing) {
  const photos = item.items && item.items.length ? item.items : [{ icon: 'photo', label: '' }, { icon: 'photo', label: '' }, { icon: 'photo', label: '' }];
  const aside = util.ease('easeInOutCubic', util.clamp01((t - (timing.at + (item.moveAsideAt || 1.4))) / 0.9));
  photos.slice(0, 5).forEach((photo, i) => {
    const w = rect.w * 0.46;
    const h = rect.h * 0.62;
    const x0 = rect.x + rect.w * 0.24 + i * 26;
    const y0 = rect.y + i * 24;
    const x = x0 - aside * (recWidth(rect) * 0.55 + i * 40) + i * 26;
    const y = y0 - aside * 90 - i * 16;
    const p = util.clamp01((t - (timing.at + i * 0.16)) / 0.45);
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= util.ease('easeOutCubic', p) * (1 - aside * 0.22) * (0.6 + 0.4 * util.clamp01(1 - i * 0.15));
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((i - 1) * 0.045 - aside * 0.12);
    ctx.translate(-(x + w / 2), -(y + h / 2));
    emblem.drawEmblem(ctx, photo.icon || 'photo', { x, y, w, h }, theme, {});
    ctx.restore();
    if (photo.label) drawTextBlock(ctx, photo.label, { x: x + w * 0.08, y: y + h * 0.78, w: w * 0.84, h: 40 }, theme, locale, { role: 'body', size: 24, color: theme.palette.ink, align: 'center', maxLines: 1 });
  });
}

function recWidth(rect) {
  return rect.w;
}

function drawBrainLike(ctx, item, rect, theme, locale, env, t, timing, kind) {
  const morph = item.to ? util.ease('easeInOutCubic', util.clamp01((t - (timing.at + (timing.dur || 4) * 0.45)) / 0.8)) : 0;
  const showKind = morph >= 0.5 ? item.to : kind;
  primitives.glowCircle(ctx, rect.x + rect.w / 2, rect.y + rect.h / 2, Math.min(rect.w, rect.h) * 0.58, theme.palette.accent1, 0.12);
  const scale = 0.86 + 0.14 * util.ease('easeOutBack', env.reveal);
  ctx.save();
  ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-(rect.x + rect.w / 2), -(rect.y + rect.h / 2));
  emblem.drawEmblem(ctx, showKind === 'library' ? 'library' : (showKind === 'mirror' ? 'mirror' : (showKind === 'brain' ? 'brain' : kind)), rect, theme, {
    hippocampus: item.hippocampus || showKind === 'hippocampus', progress: util.clamp01((t - timing.at) / 6)
  });
  ctx.restore();
  if (item.to === 'library') {
    const books = item.books || item.items || [];
    books.slice(0, 6).forEach((bk, i) => {
      const bp = util.clamp01((t - (timing.at + (timing.dur || 4) * 0.55 + i * 0.22)) / 0.5);
      if (bp <= 0) return;
      const x = rect.x + rect.w * 0.25 + (i % 3) * rect.w * 0.2;
      const y = rect.y + rect.h * 0.3 + Math.floor(i / 3) * rect.h * 0.2;
      ctx.save();
      ctx.globalAlpha *= util.ease('easeOutCubic', bp);
      emblem.drawEmblem(ctx, bk.icon || 'book', { x, y: y - (1 - bp) * 60, w: 96, h: 112 }, theme, {});
      ctx.restore();
    });
  }
  if (item.label) {
    drawTextBlock(ctx, item.label, { x: rect.x - 40, y: rect.y + rect.h + 4, w: rect.w + 80, h: 56 }, theme, locale, { role: 'body', size: 28, color: theme.palette.ink, align: 'center', maxLines: 2 });
  }
}

function drawMirror(ctx, item, rect, theme, locale, env, t, timing) {
  primitives.card(ctx, rect, theme, { radius: 28, accent: theme.palette.accent3, accentBar: 5 });
  const half = { x: rect.x + 30, y: rect.y + 50, w: rect.w - 60, h: rect.h - 110 };
  const icons = item.items && item.items.length ? item.items : [{ icon: 'orphan', label: item.leftLabel || 'Child' }, { icon: 'mirror', label: item.rightLabel || 'Adult' }];
  const n = Math.min(2, icons.length);
  for (let i = 0; i < n; i++) {
    const w = half.w / 2;
    const bx = { x: half.x + i * w + 10, y: half.y, w: w - 20, h: half.h };
    const p = util.clamp01((t - (timing.at + 0.15 + i * 0.35)) / 0.55);
    ctx.save();
    ctx.globalAlpha *= util.ease('easeOutCubic', p);
    emblem.drawEmblem(ctx, icons[i].icon || (i === 0 ? 'star' : 'mirror'), { x: bx.x + bx.w * 0.18, y: bx.y + bx.h * 0.04, w: bx.w * 0.64, h: bx.h * 0.68 }, theme, {});
    if (icons[i].label) drawTextBlock(ctx, icons[i].label, { x: bx.x, y: bx.y + bx.h * 0.74, w: bx.w, h: 50 }, theme, locale, { role: 'body', size: 28, color: theme.palette.ink, align: 'center', maxLines: 1 });
    ctx.restore();
  }
  if (item.label) drawLabel(ctx, item.label, rect.x + 34, rect.y + 28, theme, locale, { size: 24 });
}

function drawSplit(ctx, item, rect, theme, locale, env, t, timing) {
  const panels = item.items && item.items.length ? item.items : [{ title: '', icon: 'orb', body: '' }, { title: '', icon: 'orb', body: '' }];
  const n = Math.min(2, panels.length);
  const colW = (rect.w - 40) / 2;
  for (let i = 0; i < n; i++) {
    const panel = panels[i];
    const p = util.clamp01((t - (timing.at + i * 0.28)) / 0.5);
    if (p <= 0) continue;
    const x = rect.x + (i === 0 ? 0 : colW + 40);
    const r = { x: x + (i === 0 ? -(1 - util.ease('easeOutCubic', p)) * 40 : (1 - util.ease('easeOutCubic', p)) * 40), y: rect.y, w: colW, h: rect.h };
    ctx.save();
    ctx.globalAlpha *= util.ease('easeOutCubic', p);
    primitives.card(ctx, r, theme, { radius: 26, accent: i === 0 ? theme.palette.accent1 : theme.palette.accent2, accentBar: 5 });
    if (panel.icon) emblem.drawEmblem(ctx, panel.icon, { x: r.x + r.w * 0.3, y: r.y + 34, w: r.w * 0.4, h: r.h * 0.4 }, theme, {});
    drawTextBlock(ctx, panel.title || '', { x: r.x + 30, y: r.y + r.h * 0.5, w: r.w - 60, h: 70 }, theme, locale, { role: 'display', size: 38, color: theme.palette.ink, align: 'center', maxLines: 2 });
    if (panel.body) drawTextBlock(ctx, panel.body, { x: r.x + 34, y: r.y + r.h * 0.64, w: r.w - 68, h: r.h * 0.32 }, theme, locale, { role: 'body', size: 28, color: theme.palette.body, align: 'center', maxLines: 2 });
    ctx.restore();
  }
  ctx.save();
  ctx.fillStyle = util.rgba(theme.palette.ink, 0.25);
  ctx.fillRect(rect.x + rect.w / 2 - 1.5, rect.y + 20, 3, rect.h - 40);
  ctx.restore();
}

function drawStairs(ctx, item, rect, theme, locale, env, t, timing) {
  const steps = item.items && item.items.length ? item.items : [{ label: '1' }, { label: '2' }, { label: '3' }, { label: '4' }];
  const n = steps.length;
  const stepW = rect.w / n;
  steps.forEach((step, i) => {
    const p = util.clamp01((t - (timing.at + i * 0.28)) / 0.5);
    if (p <= 0) return;
    const e = util.ease('easeOutCubic', p);
    const h = ((i + 1) / n) * rect.h * 0.78 * e;
    const x = rect.x + i * stepW + 10;
    const y = rect.y + rect.h - h;
    util.roundedRect(ctx, x, y, stepW - 20, h, 16);
    ctx.fillStyle = util.rgba([theme.palette.accent1, theme.palette.accent2, theme.palette.accent3, theme.palette.success][i % 4], 0.78);
    ctx.fill();
    ctx.strokeStyle = util.rgba(theme.palette.bg, 0.35);
    ctx.lineWidth = 3;
    ctx.stroke();
    if (step.label) drawTextBlock(ctx, step.label, { x: x - 6, y: y - 60, w: stepW - 8, h: 52 }, theme, locale, { role: 'body', size: 26, color: theme.palette.ink, align: 'center', maxLines: 2 });
  });
}

function drawDomino(ctx, item, rect, theme, locale, env, t, timing) {
  const n = (item.items && item.items.length) || 7;
  const items = item.items && item.items.length ? item.items : Array.from({ length: n }, (_, i) => ({ label: '' }));
  const step = rect.w / Math.max(1, items.length);
  const startAt = timing.at + 0.2;
  items.forEach((it, i) => {
    const fallAt = startAt + i * 0.28;
    const p = util.ease('easeInOutQuad', util.clamp01((t - fallAt) / 0.35));
    if (t < timing.at + i * 0.05) return;
    const x = rect.x + i * step + step * 0.5;
    const baseY = rect.y + rect.h - 20;
    const h = rect.h * 0.62;
    const angle = p * (i % 2 === 0 ? 1 : -1) * 1.25;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.rotate(angle);
    util.roundedRect(ctx, -step * 0.13, -h, step * 0.26, h, 10);
    ctx.fillStyle = util.rgba([theme.palette.accent1, theme.palette.accent2, theme.palette.accent3][i % 3], 0.9);
    ctx.fill();
    ctx.strokeStyle = util.rgba(theme.palette.bg, 0.4);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    if (it.label) drawTextBlock(ctx, it.label, { x: x - 70, y: baseY + 8, w: 140, h: 44 }, theme, locale, { role: 'body', size: 22, color: theme.palette.muted, align: 'center', maxLines: 1 });
  });
}

function drawBridge(ctx, item, rect, theme, locale, env, t, timing) {
  const left = item.left || { label: item.leftLabel || 'Now', icon: 'person' };
  const right = item.right || { label: item.rightLabel || 'Then', icon: 'star' };
  const p = util.ease('easeInOutCubic', util.clamp01((t - (timing.at + 0.2)) / 1.1));
  const lx = rect.x + rect.w * 0.16;
  const rx = rect.x + rect.w * 0.84;
  const y = rect.y + rect.h * 0.62;
  primitives.card(ctx, { x: lx - 120, y: y + 26, w: 240, h: 80 }, theme, { radius: 22, accent: theme.palette.accent1, accentBar: 4 });
  primitives.card(ctx, { x: rx - 120, y: y + 26, w: 240, h: 80 }, theme, { radius: 22, accent: theme.palette.accent2, accentBar: 4 });
  emblem.drawEmblem(ctx, left.icon || 'person', { x: lx - 80, y: y - 150, w: 160, h: 160 }, theme, {});
  emblem.drawEmblem(ctx, right.icon || 'star', { x: rx - 80, y: y - 150, w: 160, h: 160 }, theme, {});
  drawTextBlock(ctx, left.label || '', { x: lx - 120, y: y + 42, w: 240, h: 48 }, theme, locale, { role: 'body', size: 26, color: theme.palette.ink, align: 'center', maxLines: 1 });
  drawTextBlock(ctx, right.label || '', { x: rx - 120, y: y + 42, w: 240, h: 48 }, theme, locale, { role: 'body', size: 26, color: theme.palette.ink, align: 'center', maxLines: 1 });
  const x0 = lx + 130;
  const x1 = rx - 130;
  ctx.save();
  ctx.strokeStyle = theme.palette.accent2;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y);
  const steps = 24;
  for (let i = 1; i <= steps * p; i++) {
    const u = i / steps;
    const x = util.lerp(x0, x1, u);
    const arch = Math.sin(Math.PI * u) * 110;
    ctx.lineTo(x, y - arch);
  }
  ctx.stroke();
  ctx.strokeStyle = util.rgba(theme.palette.ink, 0.4);
  ctx.lineWidth = 3;
  for (let i = 1; i < steps * p; i++) {
    const u = i / steps;
    const x = util.lerp(x0, x1, u);
    const arch = Math.sin(Math.PI * u) * 110;
    ctx.beginPath();
    ctx.moveTo(x, y - arch);
    ctx.lineTo(x, y - arch + 22 + 16 * Math.sin(Math.PI * u));
    ctx.stroke();
  }
  ctx.restore();
}

function drawOrbit(ctx, item, rect, theme, locale, env, t, timing) {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const satellites = item.items && item.items.length ? item.items : [{ label: '', icon: 'orb' }, { label: '', icon: 'orb' }, { label: '', icon: 'orb' }];
  ctx.save();
  ctx.strokeStyle = util.rgba(theme.palette.ink, 0.16);
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 12]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rect.w * 0.37, rect.h * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  const centerIcon = item.center || item.icon || 'lightbulb';
  emblem.drawEmblem(ctx, centerIcon, { x: cx - 105, y: cy - 105, w: 210, h: 210 }, theme, {});
  if (item.label) drawTextBlock(ctx, item.label, { x: cx - 130, y: cy + 112, w: 260, h: 44 }, theme, locale, { role: 'body', size: 26, color: theme.palette.ink, align: 'center', maxLines: 1 });
  satellites.forEach((sat, i) => {
    const p = util.clamp01((t - (timing.at + 0.2 + i * 0.3)) / 0.5);
    if (p <= 0) return;
    const a = -Math.PI / 2 + (i * Math.PI * 2) / satellites.length + t * 0.25;
    const x = cx + Math.cos(a) * rect.w * 0.37;
    const y = cy + Math.sin(a) * rect.h * 0.34;
    ctx.save();
    ctx.globalAlpha *= util.ease('easeOutCubic', p);
    ctx.beginPath();
    ctx.arc(x, y, 52, 0, Math.PI * 2);
    ctx.fillStyle = util.rgba(theme.palette.surface, 0.96);
    ctx.fill();
    ctx.strokeStyle = theme.palette.accent2;
    ctx.lineWidth = 4;
    ctx.stroke();
    emblem.drawEmblem(ctx, sat.icon || 'orb', { x: x - 38, y: y - 38, w: 76, h: 76 }, theme, {});
    if (sat.label) drawTextBlock(ctx, sat.label, { x: x - 100, y: y + 58, w: 200, h: 40 }, theme, locale, { role: 'body', size: 22, color: theme.palette.ink, align: 'center', maxLines: 1 });
    ctx.restore();
  });
}

function drawIceberg(ctx, item, rect, theme, locale, env, t, timing) {
  const waterY = rect.y + rect.h * 0.48;
  ctx.save();
  ctx.fillStyle = util.rgba(theme.palette.accent1, 0.14);
  ctx.fillRect(rect.x, waterY, rect.w, rect.h * 0.52);
  ctx.strokeStyle = util.rgba(theme.palette.accent1, 0.6);
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.moveTo(rect.x, waterY);
  ctx.lineTo(rect.x + rect.w, waterY);
  ctx.stroke();
  ctx.restore();
  const p = util.ease('easeOutCubic', util.clamp01((t - timing.at) / 1.0));
  const cx = rect.x + rect.w / 2;
  const w = rect.w * 0.19;
  ctx.save();
  ctx.fillStyle = util.rgba(theme.palette.accent3, 0.85);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.7, waterY);
  ctx.lineTo(cx - w * 0.25, waterY - 110 * p);
  ctx.lineTo(cx + w * 0.05, waterY - 48 * p);
  ctx.lineTo(cx + w * 0.4, waterY - 140 * p);
  ctx.lineTo(cx + w * 0.8, waterY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = util.rgba(theme.palette.accent1, 0.75);
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.8, waterY);
  ctx.lineTo(cx - w * 1.25, waterY + 120 * p);
  ctx.lineTo(cx - w * 0.3, waterY + 190 * p);
  ctx.lineTo(cx + w * 0.2, waterY + 150 * p);
  ctx.lineTo(cx + w * 0.95, waterY + 200 * p);
  ctx.lineTo(cx + w * 0.8, waterY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const topLabels = item.visible || item.top || [];
  const hiddenLabels = item.deep || item.hidden || [];
  topLabels.forEach((l, i) => drawTextBlock(ctx, l.label || l, { x: rect.x + 80 + i * (rect.w - 160) / Math.max(1, topLabels.length), y: rect.y + 20, w: 240, h: 56 }, theme, locale, { role: 'body', size: 26, color: theme.palette.ink, align: 'center', maxLines: 1 }));
  hiddenLabels.forEach((l, i) => drawTextBlock(ctx, l.label || l, { x: rect.x + 100 + i * (rect.w - 200) / Math.max(1, hiddenLabels.length), y: waterY + 46, w: 240, h: 56 }, theme, locale, { role: 'body', size: 26, color: theme.palette.body, align: 'center', maxLines: 1 }));
}

function drawPopText(ctx, item, rect, theme, locale, env, t) {
  const text = item.text || item.title || '';
  if (!text) return;
  const rtl = i18n.isRtl(locale);
  const size = item.size || 96;
  let fitted = textLib.fitText(ctx, text, {
    theme, locale, role: 'display', fontSize: size, maxWidth: rect.w, maxLines: item.maxLines || 2,
    minSize: Math.round(size * 0.5), lineHeight: item.lineHeight || 1.08
  });
  if (rect.h > 30 && fitted.height > rect.h) {
    const reduced = Math.max(20, Math.floor(size * (rect.h / fitted.height) * 0.96));
    fitted = textLib.fitText(ctx, text, {
      theme, locale, role: 'display', fontSize: reduced, maxWidth: rect.w, maxLines: item.maxLines || 2,
      minSize: Math.min(reduced, Math.round(size * 0.4)), lineHeight: item.lineHeight || 1.08
    });
  }
  const lines = fitted.bidiLines || fitted.lines.map((line) => textLib.layoutBidiLine(ctx, line, { font: fitted.font, locale }));
  const align = item.align || 'center';
  const totalH = fitted.height;
  let y = rect.y + Math.max(0, (rect.h - totalH) / 2);
  const scale = 0.78 + 0.22 * util.ease('easeOutBack', env.reveal);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);
  let ink = item.color ? (theme.resolveAccent ? theme.resolveAccent(theme, item.color) : theme.palette[item.color] || item.color) : util.bestInk(theme.palette.bg, theme.palette.ink, 7);
  if (theme.palette && theme.palette.bg && /^#[0-9a-fA-F]{6}$/.test(String(ink)) && util.contrastRatio(ink, theme.palette.bg) < 3.0) {
    ink = util.contrastRatio(theme.palette.ink, theme.palette.bg) >= 4.0 ? theme.palette.ink : '#ffffff';
  }
  const accent = item.accent || theme.palette.accent2;
  const stroke = item.stroke || theme.palette.bg || '#000000';
  const strokeW = item.strokeWidth || Math.max(10, Math.round(fitted.fontSize * 0.14));
  for (const line of lines) {
    const x = align === 'left' ? rect.x : (align === 'right' ? rect.x + rect.w - line.width : rect.x + (rect.w - line.width) / 2);
    // flat pop shadow
    ctx.save();
    ctx.font = fitted.font;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = util.rgba(theme.character && theme.character.shadow || '#000000', 0.45);
    ctx.lineWidth = strokeW;
    for (const tok of line.tokens) ctx.strokeText(tok.text, x + tok.x + 6, y + 9);
    ctx.restore();
    ctx.save();
    ctx.font = fitted.font;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeW;
    for (const tok of line.tokens) ctx.strokeText(tok.text, x + tok.x, y);
    ctx.restore();
    textLib.drawBidiLine(ctx, line, x, y, {
      ink, accent, emphasis: item.emphasis || [], highlight: item.emphasis && item.emphasis.length > 0,
      highlightBg: util.rgba(accent, 0.22), highlightHeight: fitted.lineHeight, lineHeight: fitted.lineHeight,
      font: fitted.font, baseline: 'top', highlightPadX: 6, highlightPadY: 3
    });
    y += fitted.lineHeight;
  }
  ctx.restore();
}

function drawTakeawayStrip(ctx, item, rect, theme, locale, env, t) {
  const accent = theme.palette.accent1;
  primitives.card(ctx, rect, theme, { radius: 24, fill: util.rgba(accent, 0.96), fill2: util.rgba(util.mixHex(accent, theme.palette.bg, 0.16), 0.96), border: util.rgba(theme.palette.bg, 0.25) });
  drawTextBlock(ctx, item.text || item.title || '', { x: rect.x + 44, y: rect.y + 26, w: rect.w - 88, h: rect.h - 44 }, theme, locale, {
    role: 'takeaway', size: 44, color: theme.palette.textOnAccent || '#0b1020', align: i18n.isRtl(locale) ? 'right' : 'left', maxLines: 2, minSize: 30
  });
}

function drawProgress(ctx, item, rect, theme, locale, env, t, timing, sceneDuration) {
  const p = item.value !== undefined ? util.clamp01(item.value) : util.clamp01(t / Math.max(1, sceneDuration));
  const trackW = rect.w;
  util.roundedRect(ctx, rect.x, rect.y, trackW, Math.max(6, rect.h), Math.max(6, rect.h) / 2);
  ctx.fillStyle = util.rgba(theme.palette.ink, 0.14);
  ctx.fill();
  util.roundedRect(ctx, rect.x, rect.y, Math.max(4, trackW * p), Math.max(6, rect.h), Math.max(6, rect.h) / 2);
  ctx.fillStyle = theme.palette.accent1;
  ctx.fill();
}

function drawItem(ctx, item, themeInput, locale, t, sceneDuration, cache, dims, callbacks) {
  const dimsUse = dims || { width: 1920, height: 1080 };
  let theme = format.themeFor(themeInput, dimsUse);
  if (item && item.font) theme = textLib.themeWithFont(theme, item.font);
  const type = item.type || 'card';
  const timing = itemTiming(item, sceneDuration);
  const env = itemEnvelope(t, timing);
  if (!env.active || env.alpha <= 0.001) return null;
  const rect = resolveRect(item, theme, type, sceneDuration, dimsUse);
  const scaled = { x: rect.x, y: rect.y + (1 - env.reveal) * 24, w: rect.w, h: rect.h };
  ctx.save();
  ctx.globalAlpha *= env.alpha;
  const draw = (fn) => fn();
  switch (type) {
    case 'chapterCard': draw(() => drawChapterCard(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'card': draw(() => drawCard(ctx, item, scaled, theme, locale, env, t)); break;
    case 'callout': draw(() => drawCallout(ctx, item, scaled, theme, locale, env, t)); break;
    case 'quote': draw(() => drawQuote(ctx, item, scaled, theme, locale, env, t)); break;
    case 'counter': draw(() => drawCounter(ctx, item, scaled, theme, locale, env, t)); break;
    case 'bar': draw(() => drawBar(ctx, item, scaled, theme, locale, env, t)); break;
    case 'timeline': draw(() => drawTimeline(ctx, item, scaled, theme, locale, env, t, timing, sceneDuration)); break;
    case 'connector': draw(() => drawConnector(ctx, item, rect, theme, locale, env, t)); break;
    case 'icon': draw(() => drawIconItem(ctx, item, scaled, theme, locale, env, t)); break;
    case 'diagram': draw(() => drawDiagram(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'memoryBar': draw(() => drawMemoryBar(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'puzzle': draw(() => drawPuzzle(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'photoStrip': draw(() => drawPhotoStrip(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'brain':
    case 'hippocampus':
    case 'library': draw(() => drawBrainLike(ctx, item, scaled, theme, locale, env, t, timing, type)); break;
    case 'mirror': draw(() => drawMirror(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'split': draw(() => drawSplit(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'stairs': draw(() => drawStairs(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'domino': draw(() => drawDomino(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'bridge': draw(() => drawBridge(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'orbit': draw(() => drawOrbit(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'iceberg': draw(() => drawIceberg(ctx, item, scaled, theme, locale, env, t, timing)); break;
    case 'takeawayStrip': draw(() => drawTakeawayStrip(ctx, item, scaled, theme, locale, env, t)); break;
    case 'popText': draw(() => drawPopText(ctx, item, scaled, theme, locale, env, t)); break;
    case 'image': draw(() => require('./image').drawImageItem(ctx, item, scaled, theme, locale, env, t, timing, cache, dims)); break;
    case 'progress': draw(() => drawProgress(ctx, item, scaled, theme, locale, env, t, timing, sceneDuration)); break;
    case 'spotlight': {
      const target = item.target || { x: 0.5, y: 0.5 };
      effects.drawSoftSpotlight(ctx, { x: target.x * dims.width, y: target.y * dims.height, radius: item.radius || 480, alpha: 0.35 });
      break;
    }
    case 'banner': {
      drawTextBlock(ctx, item.text || item.title || '', { x: scaled.x, y: scaled.y + 40, w: scaled.w, h: 260 }, theme, locale, { role: 'display', size: 100, color: theme.palette.ink, align: i18n.isRtl(locale) ? 'right' : 'left', maxLines: 2 });
      break;
    }
    default: {
      if (item.icon || item.emblem) drawIconItem(ctx, Object.assign({}, item, { kind: item.kind || item.icon || item.emblem }), scaled, theme, locale, env, t);
      break;
    }
  }
  ctx.restore();
  return { id: item.id, type, rect, timing, env };
}

function drawPresentation(ctx, scene, theme, locale, t, sceneDuration, cache, dims) {
  const dimsUse = dims || { width: 1920, height: 1080 };
  const items = (scene.presentation || []).slice().sort((a, b) => (a.at || 0) - (b.at || 0));
  const drawn = [];
  for (const item of items) {
    const r = drawItem(ctx, item, theme, locale, t, sceneDuration, cache, dimsUse, {});
    if (r) drawn.push(r);
  }
  return drawn;
}

module.exports = { resolveRect, itemTiming, itemEnvelope, drawItem, drawPresentation, drawTextBlock, drawLabel };
