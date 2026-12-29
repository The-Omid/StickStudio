'use strict';

// Acting timing contract (stored in milliseconds so frame rate never changes
// performance) and deterministic beat envelopes for setup → anticipation →
// action → contact → reaction → settle.

const util = require('./util');

const TIMING = {
  anticipationMs: [150, 300],
  actionMs: [250, 500],
  settleMs: [300, 600],
  keyPoseHoldMs: 400,
  overlapOffsetMs: [60, 130],
  easeEntrance: [0.22, 1, 0.36, 1],
  easeOvershoot: [0.34, 1.56, 0.64, 1]
};

const BEAT_PHASES = ['setup', 'anticipation', 'action', 'contact', 'reaction', 'settle'];

function cubicBezier(x1, y1, x2, y2) {
  const A = (a, b) => 1 - 3 * b + 3 * a;
  const B = (a, b) => 3 * b - 6 * a;
  const C = (a) => 3 * a;
  const calc = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
  const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a);
  return function bezier(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const xEst = calc(t, x1, x2) - x;
      if (Math.abs(xEst) < 1e-6) break;
      const d = slope(t, x1, x2);
      if (Math.abs(d) < 1e-6) break;
      t -= xEst / d;
    }
    return calc(t, y1, y2);
  };
}

const EASING = {
  entrance: cubicBezier(TIMING.easeEntrance[0], TIMING.easeEntrance[1], TIMING.easeEntrance[2], TIMING.easeEntrance[3]),
  overshoot: cubicBezier(TIMING.easeOvershoot[0], TIMING.easeOvershoot[1], TIMING.easeOvershoot[2], TIMING.easeOvershoot[3]),
  snap: cubicBezier(0.2, 0.9, 0.2, 1),
  smooth: cubicBezier(0.4, 0, 0.2, 1)
};

function msToSec(ms) {
  return (Number(ms) || 0) / 1000;
}

function clampIntensity(value) {
  if (value === undefined || value === null || !isFinite(Number(value))) return 1;
  return util.clamp(Number(value), 0.35, 1.6);
}

// Beat envelope with a subtle pull-back in anticipation, a fast attack and a
// damped settle. When `anticipation` is 0 this matches the classic rise-hold-fall.
function beatEnvelope(u, options) {
  const o = options || {};
  const x = util.clamp01(u);
  const antic = o.anticipation === undefined ? 0.1 : o.anticipation;
  const inEnd = o.inEnd === undefined ? 0.24 : o.inEnd;
  const outStart = o.outStart === undefined ? 0.82 : o.outStart;
  const settle = o.settle === undefined ? 0.12 : o.settle;
  let amp;
  if (x < antic) amp = -0.06 * EASING.entrance(x / Math.max(0.001, antic));
  else if (x < inEnd) amp = EASING.entrance((x - antic) / Math.max(0.001, inEnd - antic));
  else if (x <= outStart) amp = 1;
  else {
    const t = (x - outStart) / Math.max(0.001, 1 - outStart);
    const base = 1 - EASING.smooth(t);
    amp = base + Math.sin(t * Math.PI * 2) * settle * (1 - t);
  }
  return amp;
}

// Deterministic idle breathing + weight micro-shift; seeded, frame-rate free.
function idleBreath(t, seed) {
  const ph = ((seed || 0) % 97) * 0.173;
  return {
    chest: Math.sin(t * 1.35 + ph) * 0.0055,
    sway: Math.sin(t * 0.43 + ph) * 0.011,
    weight: Math.sin(t * 0.37 + ph * 1.7) * 0.018,
    gaze: Math.sin(t * 0.61 + ph * 0.9) * 0.22
  };
}

// Smooth keyframe arc between two normalized points (hands/head travel on arcs).
function arcPoint(from, to, u, lift) {
  const k = util.clamp01(u);
  return {
    x: util.lerp(from.x, to.x, k),
    y: util.lerp(from.y, to.y, k) - Math.sin(Math.PI * k) * (lift || 0)
  };
}

function hasPhase(phases, name) {
  return Array.isArray(phases) ? phases.includes(name) : true;
}

module.exports = { TIMING, BEAT_PHASES, EASING, cubicBezier, msToSec, clampIntensity, beatEnvelope, idleBreath, arcPoint, hasPhase };
