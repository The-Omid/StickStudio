'use strict';

const util = require('../util');
const camPlan = require('../camera-plan');

function evaluateLegacy(camera, t, options) {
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
        if (t < keys[i].at) { next = keys[i]; break; }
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
  const clamped = camPlan.clampCameraState(state, width, height);
  return { x: clamped.x, y: clamped.y, zoom: clamped.zoom, shakeX: state.shakeX || 0, shakeY: state.shakeY || 0 };
}

function evaluateCamera(camera, t, options) {
  const opts = options || {};
  const width = opts.width || 1920;
  const height = opts.height || 1080;
  const cam = camera || {};
  let state;
  if (Array.isArray(cam.shots) && cam.shots.length) {
    state = camPlan.evaluateShots(cam.shots, t, {
      width, height, actorStates: opts.actorStates, actorsAt: opts.actorsAt,
      duration: opts.duration || cam.duration || 0, camera: cam
    });
    if (!state) state = evaluateLegacy({ start: cam.start }, t, opts);
    const shake = cam.shake && cam.shake.amount ? cam.shake : (opts.shake || null);
    if (shake && shake.amount) {
      state.shakeX = Math.sin(t * 43.0 + (shake.seed || 0)) * shake.amount;
      state.shakeY = Math.cos(t * 37.0 + (shake.seed || 0)) * shake.amount;
    }
    return Object.assign({ shakeX: 0, shakeY: 0 }, state);
  }
  return evaluateLegacy(cam, t, opts);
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
  return camPlan.projectPoint(camState, point, width, height);
}

function parallaxOffset(camState, depth, width, height) {
  const k = 1 - util.clamp(depth, 0, 1);
  return {
    x: (camState.x - width / 2) * k,
    y: (camState.y - height / 2) * k
  };
}

module.exports = { evaluateCamera, applyCamera, resetCamera, cameraBounds, screenToWorld, worldToScreen, parallaxOffset, normalizeShots: camPlan.normalizeShots };
