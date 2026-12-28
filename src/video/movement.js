'use strict';

const util = require('./util');

// Central movement contract: nominal speeds for natural motion and hard caps
// that compile/validation enforce so characters can never snap across the
// stage in a single frame or decelerate unevenly.
const MODES = {
  walk: { speed: 240, maxSpeed: 360, stride: 0.34 },
  run: { speed: 440, maxSpeed: 620, stride: 0.48 },
  sneak: { speed: 120, maxSpeed: 200, stride: 0.24 }
};

function scaleFor(height) {
  return util.clamp((height || 360) / 360, 0.78, 1.3);
}

function modeOf(action) {
  if (action === 'runTo') return 'run';
  if (action === 'sneakTo') return 'sneak';
  return 'walk';
}

function speedFor(mode, height, max) {
  const def = MODES[mode] || MODES.walk;
  return (max ? def.maxSpeed : def.speed) * scaleFor(height);
}

function stageBounds(options) {
  const o = options || {};
  const height = o.actorHeight || 360;
  const width = o.width || 1920;
  const margin = Math.max(o.actorHeight ? Math.min(170, Math.max(120, Math.round(height * 0.42))) : 0, Math.round(height * 0.62));
  return { left: -margin, right: width + margin };
}

function offscreenX(kind, dir, options) {
  const b = stageBounds(options);
  if (kind === 'exit') {
    const extra = Math.max(16, Math.round((options && options.actorHeight || 360) * 0.05));
    return dir === 'left' ? b.left - extra : b.right + extra;
  }
  return dir === 'left' ? b.left : b.right;
}

function travelDistance(action, params, height, stateX, options) {
  const p = params || {};
  const bounds = stageBounds(Object.assign({ actorHeight: height || 360 }, options || {}));
  if (action === 'enter') {
    const from = p.from || 'left';
    const startX = from === 'left' ? bounds.left : bounds.right;
    const targetX = p.x === undefined ? (stateX === undefined ? 640 : stateX) : p.x;
    return Math.abs(targetX - startX);
  }
  if (action === 'exit') {
    const to = p.to || 'right';
    const startX = p.fromX === undefined ? (stateX === undefined ? 640 : stateX) : p.fromX;
    const targetX = to === 'left' ? bounds.left - 20 : bounds.right + 20;
    return Math.abs(targetX - startX);
  }
  if (action === 'stepBack') {
    if (p.dx !== undefined) return Math.abs(p.dx);
    return Math.abs(0.22 * (height || 360));
  }
  const fromX = p.fromX === undefined ? (stateX === undefined ? 640 : stateX) : p.fromX;
  const toX = p.x === undefined ? fromX : p.x;
  return Math.abs(toX - fromX);
}

function travelDuration(action, params, height, stateX, options) {
  const o = options || {};
  const mode = o.mode || modeOf(action);
  const dist = travelDistance(action, params, height, stateX, { width: o.width });
  const speed = speedFor(mode, height, false);
  const min = o.min !== false ? 0.4 : 0.25;
  return Math.max(min, Math.round((dist / Math.max(1, speed)) * 1000) / 1000);
}

function minTravelDuration(action, params, height, stateX, options) {
  const o = options || {};
  const mode = o.mode || modeOf(action);
  const dist = travelDistance(action, params, height, stateX, { width: o.width });
  const speed = speedFor(mode, height, true);
  return Math.max(0.22, Math.round((dist / Math.max(1, speed)) * 1000) / 1000);
}

function isTravel(action) {
  return ['enter', 'exit', 'walkTo', 'runTo', 'sneakTo', 'stepBack', 'moveTo', 'follow'].includes(action);
}

function effectiveSpeed(mode, height, max) {
  return speedFor(mode || 'walk', height, Boolean(max));
}

module.exports = { MODES, isTravel, modeOf, scaleFor, speedFor, effectiveSpeed, travelDistance, travelDuration, minTravelDuration, stageBounds, offscreenX };
