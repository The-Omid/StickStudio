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


function drawFlicker(ctx, fx, t, width, height, theme) {
  const start = fx.at || 0;
  const dur = fx.dur || 2;
  if (t < start || t > start + dur) return;
  const r = util.rng((fx.seed || 7) + Math.floor(t * 24) * 131);
  const strength = fx.strength === undefined ? 0.72 : fx.strength;
  // deterministic occasional blackouts/dim frames like failing fluorescent tubes
  const bucket = Math.floor((t - start) * (fx.rate || 11));
  const rr = util.rng((fx.seed || 7) + bucket * 7919);
  const dip = rr() < (fx.probability === undefined ? 0.42 : fx.probability);
  if (!dip) return;
  const fade = Math.min(1, (t - start) / 0.15) * Math.min(1, (start + dur - t) / 0.25);
  ctx.save();
  ctx.globalAlpha = strength * fade * (0.55 + r() * 0.45);
  ctx.fillStyle = (theme && theme.palette && theme.palette.bg) || '#05070e';
  ctx.fillRect(0, 0, width, height);
  // brief pale electrical flash
  if (r() > 0.6) {
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.08 * fade;
    ctx.fillStyle = '#dff6ff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

function drawBlackout(ctx, fx, t, width, height, theme) {
  const start = fx.at || 0;
  const dur = fx.dur || 0.6;
  const p = util.clamp01((t - start) / Math.max(0.001, dur));
  if (p <= 0) return;
  const alpha = fx.to === undefined ? p : util.lerp(fx.from === undefined ? 0 : fx.from, fx.to, util.ease(fx.ease || 'easeInOutCubic', p));
  ctx.save();
  ctx.globalAlpha = util.clamp01(alpha);
  ctx.fillStyle = fx.color || ((theme && theme.palette && theme.palette.bg) || '#03050a');
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawDarkness(ctx, fx, t, width, height, theme) {
  const start = fx.at || 0;
  const end = fx.end === undefined ? start + (fx.dur === undefined ? 9999 : fx.dur) : fx.end;
  if (t < start || t > end) return;
  const p = Math.min(1, (t - start) / Math.max(0.05, fx.fade || 0.4));
  ctx.save();
  ctx.globalAlpha = (fx.alpha === undefined ? 0.55 : fx.alpha) * p;
  ctx.fillStyle = fx.color || '#050914';
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
  if (fx.spot && t >= start) {
    const s = fx.spot;
    const sx = (s.x === undefined ? 0.5 : s.x) * width, sy = (s.y === undefined ? 0.5 : s.y) * height;
    const rad = (s.r === undefined ? 0.3 : s.r) * Math.min(width, height);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
    g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.7, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    // destination-out on whole canvas would erase backdrop; draw overlay into temp approach skipped; instead place a soft light glow above darkness
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.12;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
    glow.addColorStop(0, s.color || '#bfe8ff'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawFlash(ctx, fx, t, width, height) {
  const start = fx.at || 0;
  const dur = fx.dur || 0.25;
  const p = util.clamp01((t - start) / dur);
  if (p <= 0 || p >= 1) return;
  ctx.save();
  ctx.globalAlpha = (1 - p) * (fx.alpha === undefined ? 0.65 : fx.alpha);
  ctx.fillStyle = fx.color || '#f4fbff';
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawLightBeam(ctx, fx, t, width, height) {
  const start = fx.at || 0;
  const dur = fx.dur || 3;
  if (t < start || t > start + dur) return;
  const p = util.clamp01((t - start) / Math.max(0.05, fx.fade || 0.6)) * util.clamp01((start + dur - t) / 0.5);
  const x1 = (fx.x === undefined ? 0.5 : fx.x) * width;
  const y1 = (fx.y === undefined ? 0 : fx.y) * height;
  const x2 = (fx.toX === undefined ? fx.x === undefined ? 0.5 : fx.x : fx.toX) * width;
  const y2 = (fx.toY === undefined ? 0.75 : fx.toY) * height;
  const spread = (fx.spread === undefined ? 0.18 : fx.spread) * Math.min(width, height);
  const color = fx.color || '#cfe9ff';
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = p * (fx.alpha === undefined ? 0.45 : fx.alpha);
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, util.rgba(color, 0.85)); g.addColorStop(0.6, util.rgba(color, 0.35)); g.addColorStop(1, util.rgba(color, 0));
  ctx.fillStyle = g;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * spread * 0.2, y1 + ny * spread * 0.2);
  ctx.lineTo(x2 + nx * spread, y2 + ny * spread);
  ctx.lineTo(x2 - nx * spread, y2 - ny * spread);
  ctx.lineTo(x1 - nx * spread * 0.2, y1 - ny * spread * 0.2);
  ctx.closePath(); ctx.fill();
  // source bloom
  const bloom = ctx.createRadialGradient(x1, y1, 0, x1, y1, spread * 2.2);
  bloom.addColorStop(0, util.rgba(color, 0.9)); bloom.addColorStop(1, util.rgba(color, 0));
  ctx.fillStyle = bloom;
  ctx.beginPath(); ctx.arc(x1, y1, spread * 2.2, 0, Math.PI * 2); ctx.fill();
  // drifting motes
  const r = util.rng(fx.seed || 61);
  for (let i = 0; i < 14; i++) {
    const u = (r() + (t - start) * 0.06) % 1;
    const bx = util.lerp(x1, x2, u) + (r() - 0.5) * spread * 1.4;
    const by = util.lerp(y1, y2, u) + (r() - 0.5) * spread;
    ctx.globalAlpha = p * 0.5;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(bx, by, 1 + r() * 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}



function drawVignettePulse(ctx, fx, t, width, height) {
  const start = fx.at || 0;
  const dur = fx.dur || 3;
  if (t < start || t > start + dur) return;
  const p = util.clamp01((t - start) / Math.max(0.05, dur));
  const env = Math.sin(Math.PI * p);
  const amount = (fx.amount === undefined ? 0.22 : fx.amount) * (0.65 + 0.35 * Math.sin(t * 3.2));
  const g = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.32, width / 2, height / 2, Math.max(width, height) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.7, 'rgba(0,0,0,' + Math.max(0, amount * 0.5 * env).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(0,0,0,' + Math.max(0, amount * env).toFixed(3) + ')');
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawCityBlackout(ctx, fx, t, width, height, compiled) {
  const start = fx.at || 0;
  const dur = fx.dur || 2.5;
  if (t < start) return;
  const p = util.clamp01((t - start) / Math.max(0.05, dur));
  const horizon = height * 0.644;
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const threshold = (i / 9) * 0.85;
    const local = util.clamp01((p - threshold) * 7);
    if (local <= 0) continue;
    const bw = 130 + ((i * 47) % 100), bh = 200 + ((i * 71) % 320);
    ctx.globalAlpha = local;
    ctx.fillStyle = '#04070e';
    ctx.fillRect(i * width / 9 - 30, horizon - bh - 6, bw + 16, bh + 10);
  }
  // windows going dark, deterministic specks
  const r = util.rng((fx.seed || 71) + 5);
  for (let i = 0; i < 9; i++) {
    const local = util.clamp01((p - (i / 9) * 0.85) * 7);
    if (local < 0.5) continue;
    const bw = 130 + ((i * 47) % 100), bh = 200 + ((i * 71) % 320);
    for (let k = 0; k < 8; k++) {
      const wx = i * width / 9 + 6 + (r() * (bw - 20)), wy = horizon - bh + 20 + r() * (bh - 40);
      ctx.globalAlpha = local * 0.5;
      ctx.fillStyle = '#04070e';
      ctx.fillRect(wx, wy, 20, 26);
    }
  }
  ctx.restore();
  void compiled;
}

function drawScreenEffects(ctx, compiled, t, theme, dims) {
  for (const fx of compiled.effects || []) {
    if (!fx) continue;
    if (fx.type === 'flicker') drawFlicker(ctx, fx, t, dims.width, dims.height, theme);
    else if (fx.type === 'blackout') drawBlackout(ctx, fx, t, dims.width, dims.height, theme);
    else if (fx.type === 'darkness') drawDarkness(ctx, fx, t, dims.width, dims.height, theme);
    else if (fx.type === 'flash') drawFlash(ctx, fx, t, dims.width, dims.height);
    else if (fx.type === 'lightBeam') drawLightBeam(ctx, fx, t, dims.width, dims.height);
    else if (fx.type === 'cityBlackout') { /* removed: city lights are handled cleanly in drawDynamicBackdrop */ }
    else if (fx.type === 'vignettePulse') drawVignettePulse(ctx, fx, t, dims.width, dims.height);
  }
}

module.exports = { drawGrain, drawVignette, drawScanlines, drawParticles, drawSpeedLines, drawImpact, drawGlow, drawSoftSpotlight, drawScreenEffects, drawFlicker, drawBlackout, drawDarkness, drawFlash, drawLightBeam, drawVignettePulse };
