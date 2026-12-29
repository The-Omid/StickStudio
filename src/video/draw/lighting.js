'use strict';

// One key light direction per scene (default upper-left), soft fill and rim,
// plus contact shadows placed on the ground plane. Shadows stay on the ground
// and shrink as an actor jumps away from it.

const util = require('../util');

const DEFAULT_LIGHT = {
  key: { x: -0.55, y: -0.84 },
  fill: 0.18,
  rim: 0.4,
  shadowOpacity: 0.34,
  mood: 'editorial'
};

const MOODS = {
  editorial: { key: { x: -0.55, y: -0.84 }, fill: 0.18, rim: 0.4, shadowOpacity: 0.3 },
  night: { key: { x: -0.42, y: -0.9 }, fill: 0.12, rim: 0.48, shadowOpacity: 0.34 },
  warm: { key: { x: -0.68, y: -0.74 }, fill: 0.22, rim: 0.34, shadowOpacity: 0.28 },
  comic: { key: { x: -0.7, y: -0.7 }, fill: 0.1, rim: 0.35, shadowOpacity: 0.32 },
  bright: { key: { x: -0.5, y: -0.86 }, fill: 0.24, rim: 0.3, shadowOpacity: 0.25 }
};

function resolveLight(theme, compiled) {
  const tLight = (theme && theme.lighting) || {};
  const sceneLight = (compiled && (compiled.lighting || (compiled.direction && compiled.direction.lightingMood))) || null;
  const mood = typeof sceneLight === 'string' ? sceneLight : (sceneLight && sceneLight.mood) || tLight.mood || 'editorial';
  const base = MOODS[mood] || MOODS.editorial;
  return Object.assign({}, DEFAULT_LIGHT, base, tLight, typeof sceneLight === 'object' && sceneLight ? sceneLight : {});
}

function drawContactShadow(ctx, options) {
  const o = options || {};
  const x = o.x;
  const groundY = o.groundY === undefined ? o.y : o.groundY;
  const H = o.height || 360;
  const airborne = Math.max(0, o.airborne || 0);
  const opacity = o.opacity === undefined ? 0.3 : o.opacity;
  const moving = Boolean(o.moving);
  const shrink = 1 / (1 + airborne / Math.max(1, H * 0.55));
  const rx = H * (moving ? 0.2 : 0.23) * Math.max(0.35, shrink);
  const ry = Math.max(2, H * 0.036 * Math.max(0.4, shrink));
  const alpha = util.clamp(opacity * (0.55 + 0.45 * shrink), 0.08, 0.4);
  ctx.save();
  ctx.fillStyle = util.rgba(o.color || '#000000', alpha);
  ctx.beginPath();
  ctx.ellipse(x, groundY + H * 0.012, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Soft ground-plane light pool / falloff under the key light so characters
// sit in the same light as the set.
function drawGroundPool(ctx, options) {
  const o = options || {};
  const W = o.width || 1920;
  const H = o.height || 1080;
  const groundY = o.groundY || H * 0.7;
  const light = resolveLight(o.theme, o.compiled);
  const kx = W * (0.5 + light.key.x * 0.32);
  const grad = ctx.createLinearGradient(0, groundY, 0, H);
  const dark = util.luminance(o.theme.palette.bg) < 0.4;
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, dark ? 'rgba(0,0,0,0.3)' : 'rgba(20,35,55,0.14)');
  ctx.save();
  ctx.fillStyle = grad;
  ctx.fillRect(0, groundY, W, H - groundY);
  const pool = ctx.createRadialGradient(kx, groundY + 10, 0, kx, groundY + 10, W * 0.34);
  pool.addColorStop(0, dark ? util.rgba(o.theme.palette.accent1, 0.11) : 'rgba(255,255,255,0.18)');
  pool.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, groundY - 30, W, H - groundY + 30);
  ctx.restore();
}

module.exports = { DEFAULT_LIGHT, MOODS, resolveLight, drawContactShadow, drawGroundPool };
