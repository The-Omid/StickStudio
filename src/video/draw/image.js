'use strict';

const util = require('../util');
const i18n = require('../i18n');
const textLib = require('../text');
const primitives = require('./primitives');

function filterString(filter) {
  if (!filter) return '';
  if (typeof filter === 'string') return filter;
  const parts = [];
  const push = (name, value, unit) => {
    if (value === undefined || value === null || value === false) return;
    parts.push(name + '(' + value + (unit || '') + ')');
  };
  if (filter.grayscale !== undefined) push('grayscale', filter.grayscale === true ? 1 : filter.grayscale);
  if (filter.sepia !== undefined) push('sepia', filter.sepia === true ? 1 : filter.sepia);
  if (filter.brightness !== undefined) push('brightness', filter.brightness);
  if (filter.contrast !== undefined) push('contrast', filter.contrast);
  if (filter.saturate !== undefined) push('saturate', filter.saturate);
  if (filter.blur !== undefined) push('blur', filter.blur, 'px');
  if (filter.hue !== undefined) push('hue-rotate', filter.hue, 'deg');
  if (filter.invert !== undefined) push('invert', filter.invert === true ? 1 : filter.invert);
  return parts.join(' ');
}

function shapePath(ctx, rect, shape, radius) {
  const r = radius === undefined ? 24 : radius;
  if (shape === 'circle' || shape === 'ellipse') {
    ctx.beginPath();
    ctx.ellipse(rect.x + rect.w / 2, rect.y + rect.h / 2, rect.w / 2, rect.h / 2, 0, 0, Math.PI * 2);
  } else if (shape === 'arch') {
    const rad = Math.min(rect.w / 2, rect.h * 0.5);
    ctx.beginPath();
    ctx.moveTo(rect.x, rect.y + rect.h);
    ctx.lineTo(rect.x, rect.y + rad);
    ctx.arc(rect.x + rect.w / 2, rect.y + rad, rect.w / 2, Math.PI, 0);
    ctx.lineTo(rect.x + rect.w, rect.y + rect.h);
    ctx.closePath();
  } else if (shape === 'rect') {
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
  } else {
    primitives.panelPath(ctx, rect.x, rect.y, rect.w, rect.h, { cut: Math.min(20, Math.min(rect.w, rect.h) * 0.18), radius: 7 });
  }
}

function drawPlaceholder(ctx, rect, item, theme, locale) {
  ctx.save();
  primitives.panelPath(ctx, rect.x, rect.y, rect.w, rect.h, { cut: 20, radius: 7 });
  ctx.fillStyle = util.rgba(theme.palette.surfaceAlt || theme.palette.surface, 0.9);
  ctx.fill();
  ctx.strokeStyle = util.rgba(theme.palette.line, 0.5);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = util.rgba(theme.palette.muted, 0.6);
  ctx.lineWidth = 3;
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  ctx.beginPath();
  ctx.moveTo(rect.x + rect.w * 0.15, rect.y + rect.h * 0.78);
  ctx.lineTo(rect.x + rect.w * 0.38, rect.y + rect.h * 0.45);
  ctx.lineTo(rect.x + rect.w * 0.56, rect.y + rect.h * 0.66);
  ctx.lineTo(rect.x + rect.w * 0.7, rect.y + rect.h * 0.5);
  ctx.lineTo(rect.x + rect.w * 0.85, rect.y + rect.h * 0.78);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rect.x + rect.w * 0.7, rect.y + rect.h * 0.3, Math.min(rect.w, rect.h) * 0.07, 0, Math.PI * 2);
  ctx.stroke();
  const label = item.alt || item.caption || item.label || (locale === 'fa' ? 'تصویر' : 'Image');
  const font = textLib.fontString(theme, 'label', 26, locale);
  textLib.drawBidiText(ctx, label, cx, cy + Math.min(rect.w, rect.h) * 0.24, { font, locale, align: 'center', baseline: 'middle', ink: theme.palette.muted });
  ctx.restore();
}

function drawProcessedImage(ctx, img, rect, item, env, t, timing, theme) {
  const filter = item.filter || item.filters || null;
  const fs = filterString(filter);
  ctx.save();
  if (fs) ctx.filter = fs;
  const fit = item.fit || 'cover';
  const iw = img.width || 1;
  const ih = img.height || 1;
  const boxRatio = rect.w / rect.h;
  const imgRatio = iw / ih;
  let sx = 0, sy = 0, sw = iw, sh = ih;
  if (fit === 'cover') {
    if (imgRatio > boxRatio) { sw = ih * boxRatio; sx = (iw - sw) / 2; }
    else { sh = iw / boxRatio; sy = (ih - sh) / 2; }
  } else if (fit === 'contain') {
    // drawn with letterbox below
  }
  // optional source crop (fractional 0..1)
  if (item.crop) {
    const c = item.crop;
    sx += (c.x || 0) * iw; sy += (c.y || 0) * ih;
    sw *= c.w === undefined ? 1 : c.w; sh *= c.h === undefined ? 1 : c.h;
  }
  // ken burns
  const kb = item.kenBurns;
  if (kb) {
    const start = timing.at;
    const end = Math.max(start + 0.2, timing.end);
    const p = util.clamp01((t - start) / (end - start));
    const e = util.ease((kb.ease || 'easeInOutSine'), p);
    const z0 = kb.zoomFrom === undefined ? 1.02 : kb.zoomFrom;
    const z1 = kb.zoomTo === undefined ? 1.14 : kb.zoomTo;
    const z = util.lerp(z0, z1, e);
    const maxPanX = kb.panX === undefined ? 0 : kb.panX;
    const maxPanY = kb.panY === undefined ? 0 : kb.panY;
    const panX = util.lerp(-maxPanX, maxPanX, e) * (rect.w / 2);
    const panY = util.lerp(-maxPanY, maxPanY, e) * (rect.h / 2);
    ctx.translate(rect.x + rect.w / 2 + panX, rect.y + rect.h / 2 + panY);
    ctx.rotate(item.rotate ? item.rotate * Math.PI / 180 : 0);
    ctx.scale(z, z);
    const dw = fit === 'contain' ? Math.min(rect.w, rect.h * imgRatio) : rect.w;
    const dh = fit === 'contain' ? Math.min(rect.h, rect.w / imgRatio) : rect.h;
    ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  } else {
    ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
    ctx.rotate(item.rotate ? item.rotate * Math.PI / 180 : 0);
    const dw = fit === 'contain' ? Math.min(rect.w, rect.h * imgRatio) : rect.w;
    const dh = fit === 'contain' ? Math.min(rect.h, rect.w / imgRatio) : rect.h;
    ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  }
  ctx.restore();
}

function drawImageItem(ctx, item, rect, theme, locale, env, t, timing, cache, dims) {
  const img = cache && cache.images ? (cache.images[item.asset] || cache.images[item.src] || null) : null;
  const shape = item.shape || 'rounded';
  const radius = item.radius === undefined ? 26 : item.radius;
  const frame = item.frame || 'none';
  const pad = frame === 'polaroid' ? Math.min(28, rect.h * 0.06) : (frame === 'photo' ? 14 : 0);
  const outer = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
  const inner = { x: rect.x + pad, y: rect.y + pad, w: rect.w - pad * 2, h: rect.h - pad * 2 - (frame === 'polaroid' ? 34 : 0) };

  ctx.save();
  // reveal clip
  const reveal = item.reveal === undefined ? 'fade' : item.reveal;
  if (reveal === 'wipe' || reveal === 'wipe-up' || reveal === 'iris' || reveal === 'slide') {
    ctx.save();
    if (reveal === 'wipe') {
      ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w * env.reveal, rect.h); ctx.clip();
    } else if (reveal === 'wipe-up') {
      ctx.beginPath(); ctx.rect(rect.x, rect.y + rect.h * (1 - env.reveal), rect.w, rect.h * env.reveal); ctx.clip();
    } else if (reveal === 'iris') {
      ctx.beginPath(); ctx.arc(rect.x + rect.w / 2, rect.y + rect.h / 2, Math.min(rect.w, rect.h) * 0.62 * env.reveal, 0, Math.PI * 2); ctx.clip();
    } else if (reveal === 'slide') {
      ctx.translate((1 - util.ease('easeOutCubic', env.reveal)) * 60, 0);
    }
  }

  // shadow / backing card
  if (item.shadow !== false) {
    ctx.save();
    const sh = (theme.character && theme.character.shadow) || '#000000';
    const base = ((theme.effects && theme.effects.shadowAlpha) || 0.3) * 0.5;
    primitives.panelPath(ctx, outer.x + 4, outer.y + 14, outer.w - 8, outer.h, { cut: 20, radius: 7 });
    ctx.fillStyle = util.rgba(sh, base * 0.5);
    ctx.fill();
    primitives.panelPath(ctx, outer.x + 2, outer.y + 7, outer.w - 4, outer.h, { cut: 20, radius: 7 });
    ctx.fillStyle = util.rgba(sh, base * 0.72);
    ctx.fill();
    ctx.restore();
  }
  if (frame !== 'none') {
    ctx.save();
    primitives.panelPath(ctx, outer.x, outer.y, outer.w, outer.h, { cut: 18, radius: 7 });
    ctx.fillStyle = frame === 'polaroid' ? '#f7f2e7' : util.rgba(theme.palette.surface, 0.96);
    ctx.fill();
    ctx.strokeStyle = util.rgba(theme.palette.ink, 0.28);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  shapePath(ctx, inner, shape, radius);
  ctx.clip();
  if (img) {
    drawProcessedImage(ctx, img, inner, item, env, t, timing, theme);
  } else {
    drawPlaceholder(ctx, inner, item, theme, locale);
  }
  // colour treatment overlays
  if (item.duotone) {
    const colors = Array.isArray(item.duotone) ? item.duotone : [item.duotone, theme.palette.bg];
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = util.rgba(colors[0], 0.62);
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = util.rgba(colors[1], 0.28);
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    ctx.restore();
  }
  if (item.tint) {
    ctx.save();
    ctx.globalAlpha *= item.tintAlpha === undefined ? 0.32 : item.tintAlpha;
    ctx.fillStyle = theme.resolveAccent ? theme.resolveAccent(theme, item.tint) : item.tint;
    ctx.globalCompositeOperation = item.tintMode || 'multiply';
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    ctx.restore();
  }
  if (item.gradient) {
    ctx.save();
    const g = ctx.createLinearGradient(inner.x, inner.y, inner.x, inner.y + inner.h);
    g.addColorStop(0, util.rgba(theme.palette.bg, item.gradient));
    g.addColorStop(0.45, util.rgba(theme.palette.bg, 0));
    g.addColorStop(1, util.rgba(theme.palette.bg, item.gradient));
    ctx.fillStyle = g;
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    ctx.restore();
  }
  if (item.blend) {
    ctx.save();
    ctx.globalCompositeOperation = item.blend;
    ctx.fillStyle = util.rgba(theme.palette.accent1, item.blendAlpha === undefined ? 0.12 : item.blendAlpha);
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    ctx.restore();
  }
  ctx.restore();

  // border stroke on inner shape
  if (item.stroke) {
    ctx.save();
    shapePath(ctx, inner, shape, radius);
    ctx.strokeStyle = item.stroke;
    ctx.lineWidth = item.strokeWidth || 4;
    ctx.stroke();
    ctx.restore();
  }
  // meme / caption text
  if (item.caption || item.topText || item.bottomText) {
    const text = item.caption || '';
    const top = item.topText || (item.captionPosition === 'top' ? text : '');
    const bottom = item.bottomText || (item.captionPosition === 'top' ? '' : text);
    const font = textLib.fontString(theme, 'display', item.captionSize || Math.max(26, Math.min(54, Math.round(rect.h * 0.11))), locale);
    const drawCap = (value, atTop) => {
      if (!value) return;
      const fitted = textLib.fitText(ctx, value, { theme, locale, role: 'display', fontSize: item.captionSize || Math.max(26, Math.min(54, Math.round(rect.h * 0.11))), maxWidth: rect.w * 0.86, maxLines: 2, minSize: 22, lineHeight: 1.15 });
      const lines = fitted.bidiLines || fitted.lines.map((l) => textLib.layoutBidiLine(ctx, l, { font: fitted.font, locale }));
      let y = atTop ? rect.y + 18 : rect.y + rect.h - 18 - fitted.height;
      for (const line of lines) {
        const x = rect.x + (rect.w - line.width) / 2;
        ctx.save();
        ctx.font = fitted.font;
        ctx.textBaseline = 'top';
        ctx.textAlign = 'left';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = Math.max(6, fitted.fontSize * 0.16);
        for (const tok of line.tokens) ctx.strokeText(tok.text, x + tok.x, y);
        ctx.restore();
        textLib.drawBidiLine(ctx, line, x, y, { ink: '#ffffff', accent: item.accent || theme.palette.accent2, baseline: 'top', font: fitted.font });
        y += fitted.lineHeight;
      }
    };
    drawCap(top, true);
    drawCap(bottom, false);
  }
  if (item.label) {
    const font = textLib.fontString(theme, 'label', item.labelSize || 26, locale);
    const ly = rect.y + rect.h - (item.labelBelow === false ? 26 : (pad + 12));
    const align = i18n.isRtl(locale) ? 'right' : 'left';
    const lx = align === 'right' ? rect.x + rect.w - 14 : rect.x + 14;
    ctx.save();
    util.roundedRect(ctx, align === 'right' ? lx - 260 : lx - 8, ly - 22, 268, 44, 14);
    ctx.fillStyle = util.rgba(theme.palette.bg, 0.72);
    ctx.fill();
    ctx.restore();
    textLib.drawBidiText(ctx, item.label, lx, ly, { font, locale, align: align === 'right' ? 'right' : 'left', baseline: 'middle', ink: theme.palette.ink });
  }

  if (reveal === 'wipe' || reveal === 'wipe-up' || reveal === 'iris' || reveal === 'slide') ctx.restore();
  ctx.restore();
}

module.exports = { filterString, shapePath, drawImageItem, drawProcessedImage, drawPlaceholder };
