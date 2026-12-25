'use strict';

const util = require('../util');

function hex(theme, role, fallback) {
  const p = (theme && theme.palette) || {};
  return p[role] || fallback || '#ffffff';
}

function withAlpha(theme, role, alpha) {
  return util.rgba(hex(theme, role), alpha);
}

function card(ctx, rect, theme, options) {
  const opts = options || {};
  const pal = theme.palette;
  const radius = opts.radius === undefined ? 26 : opts.radius;
  const alpha = opts.alpha === undefined ? 1 : opts.alpha;
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (opts.elevate !== false) {
    const sh = (theme.character.shadow || '#000000');
    const baseAlpha = ((theme.effects && theme.effects.shadowAlpha) || 0.3) * 0.42;
    ctx.save();
    util.roundedRect(ctx, rect.x + 4, rect.y + 14, rect.w - 8, rect.h, radius + 4);
    ctx.fillStyle = util.rgba(sh, baseAlpha * 0.55);
    ctx.fill();
    util.roundedRect(ctx, rect.x + 2, rect.y + 7, rect.w - 4, rect.h, radius + 2);
    ctx.fillStyle = util.rgba(sh, baseAlpha * 0.7);
    ctx.fill();
    ctx.restore();
  }
  util.roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  ctx.fillStyle = opts.fill || util.rgba(pal.surface, 0.95);
  ctx.fill();
  if (opts.fill2) {
    ctx.save();
    util.roundedRect(ctx, rect.x, rect.y + rect.h * 0.62, rect.w, rect.h * 0.38, radius);
    ctx.fillStyle = opts.fill2;
    ctx.globalAlpha *= 0.35;
    ctx.fill();
    ctx.restore();
  }
  const bw = opts.borderWidth === undefined ? 2 : opts.borderWidth;
  if (bw > 0) {
    ctx.lineWidth = bw;
    ctx.strokeStyle = opts.border || (theme.caption && theme.caption.border ? util.rgba(theme.caption.border, (theme.caption.borderAlpha || 0.5)) : util.rgba(pal.line, 0.35));
    ctx.stroke();
  }
  if (opts.accent) {
    ctx.save();
    util.roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, radius);
    ctx.clip();
    ctx.fillStyle = opts.accent;
    ctx.globalAlpha *= opts.accentAlpha === undefined ? 0.9 : opts.accentAlpha;
    ctx.fillRect(rect.x, rect.y, rect.w, opts.accentBar || 6);
    ctx.restore();
  }
  if (opts.glow && (theme.effects && theme.effects.glow)) {
    ctx.save();
    util.roundedRect(ctx, rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4, radius + 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = util.rgba(opts.glow, 0.28 * (theme.effects.glow || 0.3));
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function pill(ctx, text, x, y, theme, options) {
  const opts = options || {};
  const size = opts.size || 26;
  ctx.save();
  ctx.font = opts.font || (size + 'px "SS-Body"');
  const w = ctx.measureText(text).width + size * 1.5;
  const h = size * 1.9;
  const rx = opts.align === 'right' ? x - w : x;
  util.roundedRect(ctx, rx, y, w, h, h / 2);
  ctx.fillStyle = opts.background || (theme.caption ? theme.caption.pillBackground : theme.palette.surfaceAlt);
  ctx.fill();
  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.fillStyle = opts.ink || (theme.caption ? theme.caption.pillInk : theme.palette.accent1);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, rx + w / 2, y + h / 2 + 1);
  ctx.restore();
  return { x: rx, y, w, h };
}

function arrow(ctx, from, to, progress, color, options) {
  const opts = options || {};
  const p = util.clamp01(progress);
  if (p <= 0.001) return;
  const ex = util.lerp(from.x, to.x, p);
  const ey = util.lerp(from.y, to.y, p);
  const width = opts.width || 6;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  if (opts.glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
  }
  ctx.beginPath();
  if (opts.curve) {
    const mx = (from.x + to.x) / 2;
    const my = (from.y + to.y) / 2 - opts.curve;
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(mx, my, ex, ey);
  } else {
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(ex, ey);
  }
  ctx.stroke();
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const head = opts.head || Math.max(14, width * 3.2);
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - Math.cos(angle - 0.45) * head, ey - Math.sin(angle - 0.45) * head);
  ctx.lineTo(ex - Math.cos(angle + 0.45) * head, ey - Math.sin(angle + 0.45) * head);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function checkMark(ctx, x, y, r, color, width) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width || Math.max(3, r * 0.24);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.5, y);
  ctx.lineTo(x - r * 0.1, y + r * 0.42);
  ctx.lineTo(x + r * 0.55, y - r * 0.42);
  ctx.stroke();
  ctx.restore();
}

function crossMark(ctx, x, y, r, color, width) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width || Math.max(3, r * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.45, y - r * 0.45);
  ctx.lineTo(x + r * 0.45, y + r * 0.45);
  ctx.moveTo(x + r * 0.45, y - r * 0.45);
  ctx.lineTo(x - r * 0.45, y + r * 0.45);
  ctx.stroke();
  ctx.restore();
}

function glowCircle(ctx, x, y, r, color, alpha) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, util.rgba(color, alpha === undefined ? 0.5 : alpha));
  grad.addColorStop(0.55, util.rgba(color, alpha === undefined ? 0.16 : alpha * 0.32));
  grad.addColorStop(1, util.rgba(color, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function roundedPath(ctx, x, y, w, h, r) {
  util.roundedRect(ctx, x, y, w, h, r);
}

function applyShadow(ctx, color, blur, offsetY) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = offsetY || 0;
}

function resetShadow(ctx) {
  ctx.shadowColor = 'rgba(0,0,0,0)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

module.exports = { hex, withAlpha, card, pill, arrow, checkMark, crossMark, glowCircle, roundedPath, applyShadow, resetShadow };
