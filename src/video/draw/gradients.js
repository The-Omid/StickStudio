'use strict';

const util = require('../util');

function linearGradient(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const s of stops || []) g.addColorStop(util.clamp01(s.t === undefined ? s.offset : s.t), s.color);
  return g;
}

function radialGradient(ctx, cx, cy, r, stops) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  for (const s of stops || []) g.addColorStop(util.clamp01(s.t === undefined ? s.offset : s.t), s.color);
  return g;
}

function backdropGradient(ctx, theme, dims) {
  const pal = theme.palette;
  const grad = linearGradient(ctx, 0, 0, dims.width * 0.35, dims.height, [
    { t: 0, color: util.mixHex(pal.bg, pal.bgAlt || pal.bg, 0.65) },
    { t: 0.55, color: pal.bg },
    { t: 1, color: util.mixHex(pal.bg, pal.bgAlt || pal.bg, 0.35) }
  ]);
  return grad;
}

module.exports = { linearGradient, radialGradient, backdropGradient };
