'use strict';

const util = require('../util');

function evaluateCamera(camera, t, options) {
  const opts = options || {};
  const width = opts.width || 1920;
  const height = opts.height || 1080;
  const cam = camera || {};
  const start = cam.start || { x: width / 2, y: height / 2, zoom: 1 };
  const keys = (cam.keyframes || cam.keys || []).slice().sort((a, b) => a.at - b.at);
  let state = { x: start.x, y: start.y, zoom: start.zoom || 1 };

  if (keys.length) {
    if (t <= keys[0].at) state = {
      x: keys[0].x === undefined ? state.x : keys[0].x,
      y: keys[0].y === undefined ? state.y : keys[0].y,
      zoom: keys[0].zoom === undefined ? state.zoom : keys[0].zoom
    };
    else {
      let prev = { at: 0, x: state.x, y: state.y, zoom: state.zoom };
      let next = null;
      for (let i = 0; i < keys.length; i++) {
        if (t >= keys[i].at) prev = keys[i];
        if (t < keys[i].at) {
          next = keys[i];
          break;
        }
      }
      if (!next) {
        const last = keys[keys.length - 1];
        state = {
          x: last.x === undefined ? state.x : last.x,
          y: last.y === undefined ? state.y : last.y,
          zoom: last.zoom === undefined ? state.zoom : last.zoom
        };
      } else {
        const span = Math.max(1e-6, next.at - prev.at);
        const raw = util.clamp01((t - prev.at) / span);
        const k = util.ease(next.ease || 'easeInOutCubic', raw);
        state = {
          x: util.lerp(prev.x === undefined ? state.x : prev.x, next.x === undefined ? state.x : next.x, k),
          y: util.lerp(prev.y === undefined ? state.y : prev.y, next.y === undefined ? state.y : next.y, k),
          zoom: util.lerp(prev.zoom === undefined ? state.zoom : prev.zoom, next.zoom === undefined ? state.zoom : next.zoom, k)
        };
      }
    }
  }

  if (cam.follow && opts.target) {
    state.x = util.lerp(state.x, opts.target.x, 0.5);
    state.y = util.lerp(state.y, opts.target.y, 0.5);
  }
  if (cam.shake && cam.shake.amount) {
    state.shakeX = Math.sin(t * 43.0 + (cam.shake.seed || 0)) * cam.shake.amount;
    state.shakeY = Math.cos(t * 37.0 + (cam.shake.seed || 0)) * cam.shake.amount;
  }
  const zoom = util.clamp(state.zoom, 0.25, 2.2);
  const halfW = width / (2 * zoom);
  const halfH = height / (2 * zoom);
  const clampedX = util.clamp(state.x, Math.min(width / 2, halfW), Math.max(width / 2, width - halfW));
  const clampedY = util.clamp(state.y, Math.min(height / 2, halfH), Math.max(height / 2, height - halfH));
  return { x: clampedX, y: clampedY, zoom, shakeX: state.shakeX || 0, shakeY: state.shakeY || 0 };
}

function applyCamera(ctx, camState, options) {
  const opts = options || {};
  const width = opts.width || 1920;
  const height = opts.height || 1080;
  ctx.save();
  ctx.translate(width / 2 + (camState.shakeX || 0), height / 2 + (camState.shakeY || 0));
  ctx.scale(camState.zoom, camState.zoom);
  ctx.translate(-camState.x, -camState.y);
}

function resetCamera(ctx) {
  ctx.restore();
}

function cameraBounds(camState, width, height) {
  const w = width / camState.zoom;
  const h = height / camState.zoom;
  return { x: camState.x - w / 2, y: camState.y - h / 2, w, h };
}

function screenToWorld(camState, point, width, height) {
  return {
    x: (point.x - width / 2) / camState.zoom + camState.x,
    y: (point.y - height / 2) / camState.zoom + camState.y
  };
}

function worldToScreen(camState, point, width, height) {
  return {
    x: (point.x - camState.x) * camState.zoom + width / 2,
    y: (point.y - camState.y) * camState.zoom + height / 2
  };
}

function parallaxOffset(camState, depth, width, height) {
  const k = 1 - util.clamp(depth, 0, 1);
  return {
    x: (camState.x - width / 2) * k,
    y: (camState.y - height / 2) * k
  };
}

module.exports = { evaluateCamera, applyCamera, resetCamera, cameraBounds, screenToWorld, worldToScreen, parallaxOffset };
