'use strict';

const util = require('../util');
const skeleton = require('./skeleton');

const REST = { x: 0.045, y: -0.295 };
const REST_B = { x: -0.02, y: -0.295 };
const FEET = { footF: { x: 0.035, y: 0 }, footB: { x: -0.045, y: 0 } };

function def(extra) {
  return Object.assign({
    lean: 0, headTilt: 0, armF: REST, armB: REST_B,
    footF: FEET.footF, footB: FEET.footB, pelvisDrop: 0, hipsShift: 0, expression: 'neutral'
  }, extra);
}

const POSES = {
  stand: def({ expression: 'neutral' }),
  idle: def({ expression: 'calm' }),
  point: def({ lean: 0.06, armF: { x: 0.34, y: 0.02 }, armB: { x: -0.06, y: -0.28 }, expression: 'focused' }),
  think: def({ lean: 0.02, headTilt: 0.10, armF: { x: 0.11, y: 0.005 }, armB: { x: -0.12, y: -0.14 }, expression: 'thinking' }),
  reach: def({ lean: 0.08, armF: { x: 0.33, y: 0.08 }, armB: { x: -0.04, y: -0.27 }, expression: 'focused' }),
  carry: def({ lean: 0.04, armF: { x: 0.20, y: -0.06 }, armB: { x: 0.16, y: -0.08 }, expression: 'focused' }),
  sit: def({ pelvisDrop: 0.23, footF: { x: 0.14, y: 0 }, footB: { x: 0.10, y: 0 }, armF: { x: 0.09, y: -0.22 }, armB: { x: 0.02, y: -0.23 }, expression: 'calm' }),
  surprise: def({ lean: -0.04, headTilt: -0.04, armF: { x: 0.24, y: 0.14 }, armB: { x: -0.22, y: 0.12 }, expression: 'surprised' }),
  surprised: def({ lean: -0.04, headTilt: -0.04, armF: { x: 0.24, y: 0.14 }, armB: { x: -0.22, y: 0.12 }, expression: 'surprised' }),
  slump: def({ lean: 0.12, headTilt: 0.16, armF: { x: 0.02, y: -0.30 }, armB: { x: -0.02, y: -0.30 }, expression: 'sad' }),
  celebrate: def({ lean: -0.03, headTilt: -0.05, armF: { x: 0.22, y: 0.31 }, armB: { x: -0.22, y: 0.31 }, expression: 'excited' }),
  wave: def({ lean: -0.02, armF: { x: 0.22, y: 0.22 }, armB: REST_B, expression: 'happy' }),
  shrug: def({ armF: { x: 0.24, y: -0.06 }, armB: { x: -0.24, y: -0.06 }, expression: 'confused' }),
  confused: def({ headTilt: 0.12, armF: { x: 0.12, y: 0.05 }, armB: REST_B, expression: 'confused' }),
  facepalm: def({ lean: 0.05, headTilt: 0.08, armF: { x: 0.11, y: 0.10 }, armB: REST_B, expression: 'worried' }),
  type: def({ lean: 0.05, armF: { x: 0.22, y: -0.05 }, armB: { x: 0.17, y: -0.07 }, expression: 'focused' }),
  write: def({ lean: 0.09, armF: { x: 0.25, y: -0.05 }, armB: { x: 0.14, y: -0.12 }, expression: 'focused' }),
  draw: def({ lean: 0.09, armF: { x: 0.26, y: 0.0 }, armB: { x: 0.14, y: -0.12 }, expression: 'focused' }),
  laugh: def({ lean: -0.05, headTilt: -0.06, armF: { x: 0.10, y: -0.16 }, armB: { x: 0.05, y: -0.22 }, expression: 'happy' }),
  cry: def({ lean: 0.08, headTilt: 0.10, armF: { x: 0.10, y: 0.12 }, armB: { x: 0.06, y: 0.10 }, expression: 'sad' }),
  crouch: def({ pelvisDrop: 0.15, lean: 0.14, footF: { x: 0.08, y: 0 }, footB: { x: -0.08, y: 0 }, armF: { x: 0.12, y: -0.16 }, armB: { x: -0.05, y: -0.20 }, expression: 'focused' }),
  fall: def({ lean: -0.12, headTilt: -0.10, armF: { x: 0.24, y: 0.18 }, armB: { x: -0.22, y: 0.14 }, footF: { x: 0.14, y: 0.05 }, footB: { x: -0.12, y: 0.08 }, expression: 'surprised' }),
  land: def({ pelvisDrop: 0.10, lean: 0.10, footF: { x: 0.08, y: 0 }, footB: { x: -0.08, y: 0 }, armF: { x: 0.10, y: -0.18 }, armB: { x: -0.08, y: -0.20 }, expression: 'focused' }),
  jump: def({ lean: 0.03, armF: { x: 0.16, y: 0.18 }, armB: { x: -0.14, y: 0.15 }, footF: { x: 0.05, y: 0.08 }, footB: { x: -0.05, y: 0.06 }, expression: 'excited' }),
  ride: def({ lean: 0.06, armF: { x: 0.27, y: -0.03 }, armB: { x: 0.23, y: -0.05 }, footF: { x: 0.10, y: 0.02 }, footB: { x: 0.05, y: 0 }, pelvisDrop: 0.10, expression: 'focused' }),
  climb: def({ lean: 0.14, armF: { x: 0.25, y: 0.16 }, armB: { x: -0.16, y: 0.06 }, footF: { x: 0.12, y: 0.06 }, footB: { x: -0.06, y: 0.02 }, expression: 'focused' }),
  hug: def({ armF: { x: 0.26, y: 0.02 }, armB: { x: 0.22, y: -0.02 }, expression: 'happy' }),
  reflect: def({ lean: 0.03, headTilt: 0.08, armF: { x: 0.02, y: -0.30 }, armB: { x: -0.02, y: -0.30 }, expression: 'calm' }),
  offer: def({ lean: 0.06, armF: { x: 0.31, y: -0.03 }, armB: REST_B, expression: 'calm' }),
  openHands: def({ armF: { x: 0.27, y: 0.08 }, armB: { x: -0.27, y: 0.08 }, expression: 'calm' }),
  explain: def({ lean: 0.05, armF: { x: 0.29, y: 0.02 }, armB: { x: -0.02, y: -0.22 }, expression: 'calm' }),
  thinkHand: def({ lean: 0.02, headTilt: 0.10, armF: { x: 0.11, y: 0.005 }, armB: { x: -0.10, y: -0.16 }, expression: 'thinking' })
};

function getPose(name) {
  const base = POSES[name] || POSES.stand;
  return {
    lean: base.lean, headTilt: base.headTilt,
    armF: { x: base.armF.x, y: base.armF.y }, armB: { x: base.armB.x, y: base.armB.y },
    footF: { x: base.footF.x, y: base.footF.y }, footB: { x: base.footB.x, y: base.footB.y },
    pelvisDrop: base.pelvisDrop, hipsShift: base.hipsShift || 0, expression: base.expression
  };
}

function clonePose(pose) {
  const p = pose || {};
  return {
    lean: p.lean || 0, headTilt: p.headTilt || 0,
    armF: { x: (p.armF || REST).x, y: (p.armF || REST).y },
    armB: { x: (p.armB || REST_B).x, y: (p.armB || REST_B).y },
    footF: { x: (p.footF || FEET.footF).x, y: (p.footF || FEET.footF).y },
    footB: { x: (p.footB || FEET.footB).x, y: (p.footB || FEET.footB).y },
    pelvisDrop: p.pelvisDrop || 0, hipsShift: p.hipsShift || 0,
    expression: p.expression || 'neutral'
  };
}

function blendPose(a, b, t) {
  const pa = clonePose(a);
  const pb = clonePose(b);
  const k = util.clamp01(t);
  return {
    lean: util.lerp(pa.lean, pb.lean, k),
    headTilt: util.lerp(pa.headTilt, pb.headTilt, k),
    armF: { x: util.lerp(pa.armF.x, pb.armF.x, k), y: util.lerp(pa.armF.y, pb.armF.y, k) },
    armB: { x: util.lerp(pa.armB.x, pb.armB.x, k), y: util.lerp(pa.armB.y, pb.armB.y, k) },
    footF: { x: util.lerp(pa.footF.x, pb.footF.x, k), y: util.lerp(pa.footF.y, pb.footF.y, k) },
    footB: { x: util.lerp(pa.footB.x, pb.footB.x, k), y: util.lerp(pa.footB.y, pb.footB.y, k) },
    pelvisDrop: util.lerp(pa.pelvisDrop, pb.pelvisDrop, k),
    hipsShift: util.lerp(pa.hipsShift, pb.hipsShift, k),
    expression: k >= 0.5 ? pb.expression : pa.expression
  };
}

function applyIdleMotion(pose, t, opts) {
  const o = opts || {};
  const p = clonePose(pose);
  const name = o.poseName || '';
  const seed = o.seed || 0;
  const ph = (seed % 97) * 0.173;
  const breath = Math.sin(t * 1.35 + ph) * 0.0025;
  p.armF.y += breath;
  p.armB.y += breath;
  // Seeded, incommensurate idle layers: weight shift, soft side sway, slow
  // glances and micro arm drift so long holds never look frozen or identical.
  const standing = !name || ['stand', 'idle', 'neutral', ''].includes(name);
  const sway = Math.sin(t * 0.43 + ph) * (standing ? 0.0075 : 0.004);
  p.lean += sway;
  p.hipsShift += Math.sin(t * 0.37 + ph * 1.7) * (standing ? 0.014 : 0.006);
  p.headTilt += Math.sin(t * 0.8 + ph * 0.6) * 0.009 + Math.sin(t * 0.29 + ph * 2.1) * (standing ? 0.03 : 0.008);
  if (standing) {
    p.armF.x += Math.sin(t * 0.52 + ph * 0.8) * 0.007;
    p.armB.x += Math.sin(t * 0.47 + ph * 1.3) * 0.006;
    p.pelvisDrop += Math.max(0, Math.sin(t * 1.35 + ph)) * 0.002;
  }
  if (name === 'wave' || o.wave) {
    p.armF.x += Math.sin(t * 8.2) * 0.035;
    p.armF.y += Math.cos(t * 8.2) * 0.02;
  }
  if (name === 'type') {
    p.armF.x += Math.sin(t * 9.5) * 0.018;
    p.armF.y += Math.cos(t * 9.5) * 0.012;
    p.armB.x += Math.sin(t * 9.5 + Math.PI) * 0.016;
    p.armB.y += Math.cos(t * 9.5 + Math.PI) * 0.012;
  }
  if (name === 'write' || name === 'draw') {
    p.armF.x += Math.sin(t * 7.5) * 0.024;
    p.armF.y += Math.sin(t * 9.0) * 0.012;
  }
  if (name === 'laugh') {
    p.pelvisDrop += Math.abs(Math.sin(t * 6.2)) * 0.012;
    p.lean += Math.sin(t * 6.2) * 0.018;
  }
  if (name === 'cry') {
    p.headTilt += Math.sin(t * 8.5) * 0.022;
    p.armF.y += Math.sin(t * 8.5) * 0.008;
  }
  if (name === 'surprise' || name === 'surprised') {
    p.lean += Math.sin(t * 3.0) * 0.006;
  }
  if (name === 'celebrate') {
    p.pelvisDrop += Math.abs(Math.sin(t * 5.4)) * 0.014;
    p.armF.y += Math.abs(Math.sin(t * 5.4)) * 0.02;
    p.armB.y += Math.abs(Math.sin(t * 5.4)) * 0.02;
  }
  if (name === 'think') {
    p.headTilt += Math.sin(t * 1.7) * 0.02;
  }
  return p;
}

function evaluatePose(poseOrName, t, opts) {
  const o = opts || {};
  const base = typeof poseOrName === 'string' ? getPose(poseOrName) : clonePose(poseOrName);
  return applyIdleMotion(base, t, Object.assign({ poseName: typeof poseOrName === 'string' ? poseOrName : (o.poseName || '') }, o));
}

function mixSequence(keys, t, opts) {
  const o = opts || {};
  const list = (keys || []).slice().sort((a, b) => a.t - b.t);
  if (!list.length) return getPose(o.fallback || 'stand');
  let prev = list[0];
  let next = list[list.length - 1];
  for (let i = 0; i < list.length - 1; i++) {
    if (t >= list[i].t && t <= list[i + 1].t) {
      prev = list[i];
      next = list[i + 1];
      break;
    }
  }
  if (t <= list[0].t) return evaluatePose(list[0].pose, t, o);
  if (t >= list[list.length - 1].t) return evaluatePose(list[list.length - 1].pose, t, o);
  const span = Math.max(1e-6, next.t - prev.t);
  const raw = util.clamp01((t - prev.t) / span);
  const k = util.ease(next.ease || o.ease || 'snap', raw);
  const pa = evaluatePose(prev.pose, t, o);
  const pb = evaluatePose(next.pose, t, o);
  return blendPose(pa, pb, k);
}

function poseReachToward(state, basePose, target, options) {
  const opts = options || {};
  const H = state.height || 360;
  const facing = state.facing === -1 ? -1 : 1;
  const base = clonePose(basePose);
  const shoulderLocalX = Math.sin(base.lean) * skeleton.RIG.torsoLength + skeleton.RIG.shoulderHalf;
  const shoulderLocalY = skeleton.RIG.hipHeight - base.pelvisDrop + Math.cos(base.lean) * skeleton.RIG.torsoLength + 0.008;
  const shoulderWorld = { x: state.x + facing * shoulderLocalX * H, y: state.y - shoulderLocalY * H };
  const dx = target && isFinite(target.x) ? target.x - shoulderWorld.x : facing * H * 0.3;
  const dy = target && isFinite(target.y) ? target.y - shoulderWorld.y : -H * 0.02;
  const lx = (dx / H) * facing;
  const ly = -(dy / H);
  const maxArm = (skeleton.RIG.upperArm + skeleton.RIG.forearm) * 0.97;
  const len = Math.hypot(lx, ly);
  const scale = len > maxArm ? maxArm / len : 1;
  const armF = { x: lx * scale, y: ly * scale };
  const out = clonePose(base);
  out.armF = armF;
  if (opts.both) {
    const backTarget = opts.backOffset || { x: -facing * H * 0.03, y: H * 0.015 };
    const bx = (target.x + backTarget.x - shoulderWorld.x) / H * facing;
    const by = -(target.y + backTarget.y - shoulderWorld.y) / H;
    const blen = Math.hypot(bx, by);
    const bs = blen > maxArm ? maxArm / blen : 1;
    out.armB = { x: bx * bs, y: by * bs };
  }
  return out;
}

function registerPose(name, pose) {
  POSES[name] = def(pose || {});
  return POSES[name];
}

module.exports = { POSES, getPose, clonePose, blendPose, evaluatePose, applyIdleMotion, mixSequence, poseReachToward, registerPose, REST, REST_B };
