'use strict';

const ik = require('./ik');

const RIG = {
  hipHeight: 0.465,
  torsoLength: 0.255,
  neckLength: 0.075,
  headOffset: 0.115,
  headRadius: 0.135,
  shoulderHalf: 0.018,
  hipHalf: 0.03,
  upperArm: 0.16,
  forearm: 0.15,
  thigh: 0.235,
  shin: 0.23,
  ankleHeight: 0.035,
  footLength: 0.105,
  handRadius: 0.044,
  limbWidth: 0.05,
  outlineRatio: 0.008,
  characterCanonVersion: 2,
  handStyleDefault: 'simple'
};

function solveSkeleton(state) {
  const H = state.height || 360;
  const facing = state.facing === -1 ? -1 : 1;
  const pose = state.pose || {};
  const lean = pose.lean || 0;
  const headTilt = pose.headTilt || 0;
  const pelvisDrop = pose.pelvisDrop || 0;
  const hipsShift = pose.hipsShift || 0;
  const rootX = state.x || 0;
  const rootY = state.y || 0;

  const W = (lx, ly) => ({ x: rootX + facing * lx * H, y: rootY - ly * H });
  const L = (wx, wy) => ({ x: ((wx - rootX) / H) * facing, y: -(wy - rootY) / H });

  const pelvisY = RIG.hipHeight - pelvisDrop;
  const pelvisL = { x: hipsShift, y: pelvisY };
  const chestL = { x: pelvisL.x + Math.sin(lean) * RIG.torsoLength, y: pelvisL.y + Math.cos(lean) * RIG.torsoLength };
  const neckL = { x: chestL.x + Math.sin(lean) * RIG.neckLength, y: chestL.y + Math.cos(lean) * RIG.neckLength };
  const headAngle = lean + headTilt;
  const headL = { x: neckL.x + Math.sin(headAngle) * RIG.headOffset, y: neckL.y + Math.cos(headAngle) * RIG.headOffset };

  const shoulderFL = { x: chestL.x + RIG.shoulderHalf, y: chestL.y + 0.008 };
  const shoulderBL = { x: chestL.x - RIG.shoulderHalf, y: chestL.y + 0.008 };
  const hipFL = { x: pelvisL.x + RIG.hipHalf, y: pelvisL.y };
  const hipBL = { x: pelvisL.x - RIG.hipHalf, y: pelvisL.y };

  const armF = pose.armF || { x: 0.04, y: -0.29 };
  const armB = pose.armB || { x: -0.02, y: -0.29 };
  const footF = pose.footF || { x: 0.035, y: 0 };
  const footB = pose.footB || { x: -0.045, y: 0 };

  const handTargetFL = { x: shoulderFL.x + armF.x, y: shoulderFL.y + armF.y };
  const handTargetBL = { x: shoulderBL.x + armB.x, y: shoulderBL.y + armB.y };
  const ankleFL = { x: footF.x, y: RIG.ankleHeight + Math.max(0, footF.y || 0) };
  const ankleBL = { x: footB.x, y: RIG.ankleHeight + Math.max(0, footB.y || 0) };

  const armFront = ik.solveTwoBone(shoulderFL, handTargetFL, RIG.upperArm, RIG.forearm, { pole: -1 });
  const armBack = ik.solveTwoBone(shoulderBL, handTargetBL, RIG.upperArm, RIG.forearm, { pole: -1 });
  const legFront = ik.solveTwoBone(hipFL, ankleFL, RIG.thigh, RIG.shin, { pole: 1 });
  const legBack = ik.solveTwoBone(hipBL, ankleBL, RIG.thigh, RIG.shin, { pole: 1 });

  const makeFoot = (leg, lift) => {
    const ankle = leg.end;
    const tilt = Math.min(0.55, (lift || 0) * 6);
    const toe = { x: ankle.x + Math.cos(tilt) * RIG.footLength, y: ankle.y - RIG.ankleHeight * 0.75 + Math.sin(tilt) * RIG.footLength * 0.5 };
    const heel = { x: ankle.x - RIG.footLength * 0.28, y: ankle.y - RIG.ankleHeight * 0.78 };
    return { ankle, joint: leg.joint, toe, heel, soleY: Math.min(ankle.y - RIG.ankleHeight * 0.78, toe.y) };
  };

  const local = {
    pelvis: pelvisL, chest: chestL, neck: neckL, head: headL,
    shoulderF: shoulderFL, shoulderB: shoulderBL, hipF: hipFL, hipB: hipBL,
    elbowF: armFront.joint, handF: armFront.end, elbowB: armBack.joint, handB: armBack.end,
    kneeF: legFront.joint, ankleF: legFront.end, kneeB: legBack.joint, ankleB: legBack.end,
    toeF: { x: legFront.end.x + RIG.footLength, y: RIG.ankleHeight * 0.2 },
    toeB: { x: legBack.end.x + RIG.footLength, y: RIG.ankleHeight * 0.2 }
  };

  const joints = {
    pelvis: W(local.pelvis.x, local.pelvis.y),
    chest: W(local.chest.x, local.chest.y),
    neck: W(local.neck.x, local.neck.y),
    head: W(local.head.x, local.head.y),
    shoulderF: W(local.shoulderF.x, local.shoulderF.y),
    shoulderB: W(local.shoulderB.x, local.shoulderB.y),
    elbowF: W(local.elbowF.x, local.elbowF.y),
    handF: W(local.handF.x, local.handF.y),
    elbowB: W(local.elbowB.x, local.elbowB.y),
    handB: W(local.handB.x, local.handB.y),
    hipF: W(local.hipF.x, local.hipF.y),
    kneeF: W(local.kneeF.x, local.kneeF.y),
    ankleF: W(local.ankleF.x, local.ankleF.y),
    toeF: W(local.toeF.x, local.toeF.y),
    hipB: W(local.hipB.x, local.hipB.y),
    kneeB: W(local.kneeB.x, local.kneeB.y),
    ankleB: W(local.ankleB.x, local.ankleB.y),
    toeB: W(local.toeB.x, local.toeB.y)
  };

  const feet = [makeFoot(legFront, footF.y), makeFoot(legBack, footB.y)];
  const clamped = [];
  if (!armFront.reachable) clamped.push('armF');
  if (!armBack.reachable) clamped.push('armB');
  if (!legFront.reachable) clamped.push('legF');
  if (!legBack.reachable) clamped.push('legB');

  return {
    state,
    H,
    facing,
    rig: RIG,
    local,
    joints,
    feet,
    head: { x: joints.head.x, y: joints.head.y, r: RIG.headRadius * H, angle: headTilt + (state.rotate || 0) },
    sockets: {
      handF: { x: joints.handF.x, y: joints.handF.y, angle: Math.atan2(joints.handF.y - joints.elbowF.y, joints.handF.x - joints.elbowF.x) },
      handB: { x: joints.handB.x, y: joints.handB.y, angle: Math.atan2(joints.handB.y - joints.elbowB.y, joints.handB.x - joints.elbowB.x) },
      head: { x: joints.head.x, y: joints.head.y - RIG.headRadius * H * 1.05 },
      chest: { x: joints.chest.x, y: joints.chest.y },
      back: { x: joints.chest.x - facing * RIG.shoulderHalf * H * 2, y: joints.chest.y }
    },
    clamped,
    reachable: clamped.length === 0,
    world: W,
    toLocal: L,
    bounds: computeBounds(joints, H)
  };
}

function computeBounds(joints, H) {
  const pts = Object.keys(joints).map((k) => joints[k]);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const pad = H * 0.12;
  return { minX: Math.min(...xs) - pad, maxX: Math.max(...xs) + pad, minY: Math.min(...ys) - pad, maxY: Math.max(...ys) + pad };
}

function boneLengths(solved) {
  const j = solved.joints;
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  return {
    upperArmF: d(j.shoulderF, j.elbowF), forearmF: d(j.elbowF, j.handF),
    upperArmB: d(j.shoulderB, j.elbowB), forearmB: d(j.elbowB, j.handB),
    thighF: d(j.hipF, j.kneeF), shinF: d(j.kneeF, j.ankleF),
    thighB: d(j.hipB, j.kneeB), shinB: d(j.kneeB, j.ankleB)
  };
}

function validateBoneLengths(solved, tolerancePx) {
  const H = solved.H;
  const tol = tolerancePx === undefined ? 0.75 : tolerancePx;
  const b = boneLengths(solved);
  const target = {
    upperArmF: RIG.upperArm * H, forearmF: RIG.forearm * H,
    upperArmB: RIG.upperArm * H, forearmB: RIG.forearm * H,
    thighF: RIG.thigh * H, shinF: RIG.shin * H,
    thighB: RIG.thigh * H, shinB: RIG.shin * H
  };
  const errors = [];
  for (const key of Object.keys(target)) {
    if (Math.abs(b[key] - target[key]) > tol) errors.push({ bone: key, expected: target[key], actual: b[key] });
  }
  return { ok: errors.length === 0, errors, lengths: b };
}

module.exports = { RIG, solveSkeleton, boneLengths, validateBoneLengths, computeBounds };
