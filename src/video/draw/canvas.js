'use strict';

const util = require('../util');

function canvasFactory() {
  if (typeof document !== 'undefined' && document.createElement) {
    return function create(w, h) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    };
  }
  return null;
}

const createCanvas = canvasFactory();

function makeCanvas(w, h) {
  if (createCanvas) return createCanvas(w, h);
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return null;
}

function easeInOut(t) {
  return util.ease('easeInOutCubic', t);
}

function clipRect(ctx, rect, fn) {
  ctx.save();
  util.roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, rect.r || 0);
  ctx.clip();
  fn();
  ctx.restore();
}

function layer(ctx, transform, fn) {
  ctx.save();
  if (transform) {
    if (transform.x !== undefined || transform.y !== undefined) ctx.translate(transform.x || 0, transform.y || 0);
    if (transform.rotate) ctx.rotate(transform.rotate);
    if (transform.scale !== undefined) {
      if (typeof transform.scale === 'number') ctx.scale(transform.scale, transform.scale);
      else ctx.scale(transform.scale.x, transform.scale.y);
    }
  }
  fn();
  ctx.restore();
}

function resetTransform(ctx, width, height) {
  if (typeof ctx.setTransform === 'function') ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (typeof ctx.clearRect === 'function') ctx.clearRect(0, 0, width, height);
}

function styleRect(ctx, rect, fill, stroke, lineWidth, radius) {
  util.roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, radius || 0);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth || 1;
    ctx.stroke();
  }
}

module.exports = { createCanvas: makeCanvas, clipRect, layer, resetTransform, styleRect, easeInOut };
