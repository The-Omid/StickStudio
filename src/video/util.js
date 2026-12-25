'use strict';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(t) {
  return clamp(t, 0, 1);
}

function invLerp(a, b, value) {
  if (a === b) return 0;
  return clamp01((value - a) / (b - a));
}

const EASE = {
  linear: (t) => t,
  easeInQuad: (t) => t * t,
  easeOutQuad: (t) => 1 - (1 - t) * (1 - t),
  easeInOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  easeInCubic: (t) => t * t * t,
  easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
  easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  easeOutQuart: (t) => 1 - Math.pow(1 - t, 4),
  easeOutExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  easeInOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  easeOutBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  easeOutElastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
  snap: (t) => {
    if (t < 0.72) return EASE.easeOutCubic(t / 0.72) * 1.06;
    return 1.06 - 0.06 * EASE.easeInOutQuad((t - 0.72) / 0.28);
  }
};

function ease(name, t) {
  const fn = EASE[name] || EASE.easeInOutCubic;
  return fn(clamp01(t));
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let a = (typeof seed === 'number' ? seed : hashString(String(seed))) >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFrom() {
  const parts = Array.prototype.slice.call(arguments);
  return hashString(parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join('|'));
}

function pick(list, random) {
  return list[Math.floor(random() * list.length) % list.length];
}

function shuffle(list, random) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function parseTime(text) {
  if (typeof text === 'number' && isFinite(text)) return text;
  if (typeof text !== 'string') return NaN;
  const raw = text.trim();
  if (/^\d+(\.\d+)?$/.test(raw)) return parseFloat(raw);
  const simple = raw.match(/^(\d+):(\d{1,2})$/);
  if (simple) return Number(simple[1]) * 60 + Number(simple[2]);
  let total = 0;
  const parts = raw.split(':').map(Number);
  if (parts.some((n) => !isFinite(n))) return NaN;
  for (let i = 0; i < parts.length; i++) total = total * 60 + parts[i];
  return total;
}

function formatTime(seconds) {
  const s = Math.max(0, Math.round(seconds * 1000) / 1000);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return String(m).padStart(2, '0') + ':' + r.toFixed(r % 1 === 0 ? 0 : 2).padStart(r % 1 === 0 ? 2 : 5, '0').replace(/^(\d)$/, '0$1');
}

function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function hexToRgb(hex) {
  let value = String(hex || '#000000').replace('#', '');
  if (value.length === 3) value = value.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return [0, 0, 0];
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

function rgbToHex(rgb) {
  return '#' + rgb.map((c) => Math.round(clamp(c, 0, 255)).toString(16).padStart(2, '0')).join('');
}

function mixHex(a, b, t) {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  const k = clamp01(t);
  return rgbToHex([lerp(ra[0], rb[0], k), lerp(ra[1], rb[1], k), lerp(ra[2], rb[2], k)]);
}

function rgba(hex, alpha) {
  const c = hexToRgb(hex);
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + clamp(alpha === undefined ? 1 : alpha, 0, 1) + ')';
}

function luminance(hex) {
  const c = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function bestInk(bg, preferred, min) {
  const target = min === undefined ? 7 : min;
  const darkBg = luminance(bg) < 0.4;
  const candidate = preferred || (darkBg ? '#ffffff' : '#101418');
  if (darkBg) return '#ffffff';
  if (contrastRatio(candidate, bg) >= target) return candidate;
  const white = '#ffffff';
  const black = '#0b0f14';
  return contrastRatio(white, bg) >= contrastRatio(black, bg) ? white : black;
}

function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(Math.abs(r || 0), Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function lerpPoint(a, b, t) {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

module.exports = {
  clamp, lerp, clamp01, invLerp, ease, EASE, hashString, rng, seedFrom, pick, shuffle, clone,
  parseTime, formatTime, formatClock, hexToRgb, rgbToHex, mixHex, rgba, luminance, contrastRatio, bestInk,
  roundedRect, lerpPoint, distance
};
