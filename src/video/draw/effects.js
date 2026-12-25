'use strict';

const util = require('../util');
const primitives = require('./primitives');

function drawGrain(ctx, width, height, theme, time, seed) {
  const amount = ((theme.effects && theme.effects.grain) || 0) * 220;
  if (amount <= 0.1) return;
  const r = util.rng((seed || 1) + Math.floor((time || 0) * 12) * 7919);
  ctx.save();
  ctx.globalAlpha = Math.min(0.16, amount / 1600);
  const light = theme.palette.bg && util.luminance(theme.palette.bg) < 0.45;
  ctx.fillStyle = light ? '#ffffff' : '#000000';
  for (let i = 0; i < amount; i++) {
    const x = r() * width;
    const y = r() * height;
    const s = r() < 0.85 ? 1 : 2;
    ctx.fillRect(x, y, s, s);
  }
  ctx.restore();
}

function drawVignette(ctx, width, height, theme) {
  const strength = (theme.effects && theme.effects.vignette) || 0;
  if (strength <= 0.01) return;
  ctx.save();
  const grad = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.32, width / 2, height / 2, Math.max(width, height) * 0.72);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, util.rgba(theme.character.shadow || '#000000', strength));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawScanlines(ctx, width, height, theme) {
  if (!theme.effects || !theme.effects.scanlines) return;
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = '#000000';
  for (let y = 0; y < height; y += 4) ctx.fillRect(0, y, width, 1.5);
  ctx.restore();
}

function drawParticles(ctx, opts) {
  const o = opts || {};
  const start = o.at || 0;
  const duration = o.dur || 1.2;
  const t = o.t === undefined ? 0 : o.t;
  const p = util.clamp01((t - start) / duration);
  if (p <= 0 || p >= 1) return;
  const random = util.rng(o.seed || 17);
  const count = o.count || 24;
  const cx = o.x === undefined ? 960 : o.x;
  const cy = o.y === undefined ? 480 : o.y;
  const color = o.color || o.theme.palette.accent1;
  const ease = util.ease('easeOutCubic', p);
  ctx.save();
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const dist = (0.3 + random() * 0.7) * (o.distance || 260) * ease;
    const px = cx + Math.cos(angle) * dist;
    const py = cy + Math.sin(angle) * dist - ease * 40 * (o.rise === undefined ? 1 : o.rise);
    const size = (2 + random() * 5) * (1 - p * 0.7);
    ctx.globalAlpha = (1 - p) * 0.9;
    ctx.fillStyle = i % 3 === 0 ? o.theme.palette.accent2 : color;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(0.5, size), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSpeedLines(ctx, opts) {
  const o = opts || {};
  const p = util.clamp01((o.t - (o.at || 0)) / (o.dur || 0.8));
  if (p <= 0 || p >= 1) return;
  const random = util.rng(o.seed || 5);
  const width = o.width || 1920;
  const height = o.height || 1080;
  const cx = o.x === undefined ? width / 2 : o.x;
  const cy = o.y === undefined ? height / 2 : o.y;
  const color = o.color || o.theme.palette.accent1;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = Math.sin(Math.PI * p) * 0.5;
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const a = random() * Math.PI * 2;
    const r0 = 260 + random() * 260 + p * 120;
    const r1 = r0 + 60 + random() * 120;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.62);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}

function drawImpact(ctx, opts) {
  const o = opts || {};
  const p = util.clamp01((o.t - (o.at || 0)) / (o.dur || 0.5));
  if (p <= 0 || p >= 1) return;
  const cx = o.x === undefined ? 960 : o.x;
  const cy = o.y === undefined ? 540 : o.y;
  const color = o.color || o.theme.palette.accent2;
  ctx.save();
  ctx.globalAlpha = 1 - p;
  ctx.strokeStyle = color;
  ctx.lineWidth = 6 * (1 - p) + 2;
  const r = 40 + p * (o.radius || 180);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGlow(ctx, x, y, radius, color, alpha) {
  primitives.glowCircle(ctx, x, y, radius, color, alpha);
}

function drawSoftSpotlight(ctx, opts) {
  const o = opts || {};
  const x = o.x === undefined ? 960 : o.x;
  const y = o.y === undefined ? 540 : o.y;
  const r = o.radius || 520;
  const alpha = o.alpha === undefined ? 0.5 : o.alpha;
  const color = o.color || '#ffffff';
  const width = o.width || 1920;
  const height = o.height || 1080;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'destination-out';
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.65)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  primitives.glowCircle(ctx, x, y, r * (alpha > 0.2 ? 0.9 : 0.5), color, 0.1);
}

module.exports = { drawGrain, drawVignette, drawScanlines, drawParticles, drawSpeedLines, drawImpact, drawGlow, drawSoftSpotlight };
