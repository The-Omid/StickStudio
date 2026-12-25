'use strict';

const util = require('../util');

function cyclePlan(distance, height, mode) {
  const absDist = Math.abs(distance);
  const baseStride = (mode === 'run' ? 0.48 : mode === 'sneak' ? 0.24 : 0.34) * height;
  let cycles = absDist / (2 * baseStride);
  cycles = Math.max(0.5, Math.round(cycles * 2) / 2);
  if (absDist < 4) cycles = 0.5;
  const stride = absDist > 0.5 ? absDist / (2 * cycles) : baseStride * 0.5;
  return { cycles, stride, baseStride };
}

function footOffsets(q, stride, liftHeight) {
  const phase = ((q % 1) + 1) % 1;
  if (phase < 0.5) {
    const u = phase / 0.5;
    return { x: stride * 0.5 - stride * u, y: 0, stance: true, phase };
  }
  const u = (phase - 0.5) / 0.5;
  const eased = util.ease('easeInOutQuad', u);
  return { x: -stride * 0.5 + stride * eased, y: Math.sin(Math.PI * u) * liftHeight, stance: false, phase };
}

function gaitState(options) {
  const opts = options || {};
  const progress = util.clamp01(opts.progress === undefined ? 0 : opts.progress);
  const distance = opts.distance || 0;
  const height = opts.height || 360;
  const mode = opts.mode || 'walk';
  const plan = cyclePlan(distance, height, mode);
  const liftHeight = (mode === 'run' ? 0.10 : mode === 'sneak' ? 0.035 : 0.065) * height;
  const phase = progress * plan.cycles;
  const front = footOffsets(phase, plan.stride, liftHeight);
  const back = footOffsets(phase + 0.5, plan.stride, liftHeight);
  const blend = Math.min(1, progress * 8, (1 - progress) * 8);
  const bob = -Math.abs(Math.sin(Math.PI * 2 * phase)) * height * (mode === 'run' ? 0.022 : 0.013) * blend;
  const sway = Math.sin(Math.PI * 2 * phase) * height * 0.006 * blend;
  const strideScale = 0.35 + 0.65 * blend;
  const armSwing = Math.sin(Math.PI * 2 * phase) * (mode === 'run' ? 0.12 : 0.07) * height * blend;
  return {
    phase,
    cycles: plan.cycles,
    stride: plan.stride,
    mode,
    feet: {
      front: { x: front.x * strideScale + (mode === 'sneak' ? 0.06 * height : 0.02 * height), y: front.y * blend },
      back: { x: back.x * strideScale - (mode === 'sneak' ? 0.02 * height : 0.015 * height), y: back.y * blend }
    },
    pelvisBob: bob,
    pelvisDrop: mode === 'sneak' ? 0.09 : (mode === 'run' ? 0.015 : 0.008),
    sway,
    armSwing,
    lean: mode === 'run' ? 0.15 : mode === 'sneak' ? 0.16 : 0.045,
    planted: { front: front.stance && blend > 0.9, back: back.stance && blend > 0.9 }
  };
}

function gaitPose(options) {
  const g = gaitState(options);
  const H = options.height || 360;
  const pose = options.basePose || {};
  return Object.assign({}, pose, {
    lean: (pose.lean || 0) + g.lean,
    pelvisDrop: g.pelvisDrop,
    hipsShift: g.sway / H,
    footF: { x: g.feet.front.x / H, y: g.feet.front.y / H },
    footB: { x: g.feet.back.x / H, y: g.feet.back.y / H },
    armF: { x: 0.045 + g.armSwing / H, y: -0.29 + Math.abs(g.armSwing / H) * 0.15 },
    armB: { x: -0.02 - g.armSwing / H, y: -0.29 + Math.abs(g.armSwing / H) * 0.15 }
  });
}

function groundContactCheck(options) {
  const g = gaitState(options);
  const height = options.height || 360;
  const distance = options.distance || 0;
  const progress = util.clamp01(options.progress || 0);
  const rootX = progress * distance;
  const rootMove = (options.progress2 === undefined ? progress + 0.002 : options.progress2) * distance - rootX;
  const errors = [];
  const feet = g.feet;
  const stride = g.stride;
  for (const name of ['front', 'back']) {
    if (feet[name].y > 0.0001) continue;
    const phase = g.phase + (name === 'front' ? 0 : 0.5);
    const q = ((phase % 1) + 1) % 1;
    if (q < 0.5) {
      const p2 = (util.clamp01(progress) + 0.002) * (options.height || 360) * 0;
      const next = gaitState({ progress: util.clamp(progress + 0.002, 0, 1), distance, height, mode: options.mode });
      const prevWorld = rootX + feet[name].x;
      const nextWorld = rootX + rootMove + next.feet[name].x;
      const slide = Math.abs(nextWorld - prevWorld);
      if (slide > Math.max(2, Math.abs(rootMove) * 0.4)) errors.push({ code: 'foot_slide', foot: name, slide });
    }
  }
  return { ok: errors.length === 0, errors, gait: g };
}

module.exports = { cyclePlan, footOffsets, gaitState, gaitPose, groundContactCheck };
