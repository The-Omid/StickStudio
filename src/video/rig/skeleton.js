'use strict';

const ik = require('./ik');
const util = require('../util');
const { LINE_STYLE } = require('./line-style');

// Storybook proportions as share of standing height (from the ground up):
//   Adult/elderly: legs 27% · torso 31% · neck 4% · head 38%
//   Child:         legs 23% · torso 30% · neck 3% · head 44%
// The head sits on top of a real neck gap (headOffset == headRadius), the torso
// runs from hips to shoulders, and legs start inside the hips.
const ADULT_RIG = {
  hipHeight: 0.27,
  torsoLength: 0.31,
  neckLength: 0.04,
  headOffset: 0.19,
  headRadius: 0.19,
  shoulderHalf: 0.03,
  hipHalf: 0.032,
  upperArm: 0.17,
  forearm: 0.16,
  thigh: 0.125,
  shin: 0.12,
  ankleHeight: 0.025,
  footLength: 0.09,
  handRadius: LINE_STYLE.mittenRatio,
  limbWidth: LINE_STYLE.legRatio,
  armWidth: LINE_STYLE.armRatio,
  legWidth: LINE_STYLE.legRatio,
  outlineRatio: LINE_STYLE.outlineRatio,
  headOutlineRatio: LINE_STYLE.headOutlineRatio,
  detailRatio: LINE_STYLE.detailRatio,
  characterCanonVersion: 4,
  handStyleDefault: 'simple',
  headRatioAdult: 0.38,
  headRatioChild: 0.44,
  headHeightPercentOfHeight: [0.38, 0.44]
};

const CHILD_RIG = {
  hipHeight: 0.23,
  torsoLength: 0.30,
  neckLength: 0.03,
  headOffset: 0.22,
  headRadius: 0.22,
  shoulderHalf: 0.028,
  hipHalf: 0.03,
  upperArm: 0.16,
  forearm: 0.15,
  thigh: 0.105,
  shin: 0.10,
  ankleHeight: 0.025,
  footLength: 0.085,
  handRadius: LINE_STYLE.mittenRatio * 0.95,
  limbWidth: LINE_STYLE.legRatio,
  armWidth: LINE_STYLE.armRatio,
  legWidth: LINE_STYLE.legRatio,
  outlineRatio: LINE_STYLE.outlineRatio,
  headOutlineRatio: LINE_STYLE.headOutlineRatio,
  detailRatio: LINE_STYLE.detailRatio,
  characterCanonVersion: 4,
  handStyleDefault: 'simple',
  headRatioAdult: 0.38,
  headRatioChild: 0.44,
  headHeightPercentOfHeight: [0.38, 0.44]
};

const RIG = ADULT_RIG;

function rigFor(state) {
  if (!state) return ADULT_RIG;
  const bodyType = state.bodyType || (state.cast && state.cast.ageGroup === 'child' ? 'child' : 'adult');
  return bodyType === 'child' ? CHILD_RIG : ADULT_RIG;
}

function solveSkeleton(state) {
  const H = state.height || 360;
  const facing = state.facing === -1 ? -1 : 1;
  const rig = rigFor(state);
  const pose = state.pose || {};
  const stoop = Math.max(0, Math.min(0.4, Number(state.stoop) || 0));
  const lean = (pose.lean || 0) + stoop * 0.55;
  const headTilt = (pose.headTilt || 0) - stoop * 0.3;
  const pelvisDrop = (pose.pelvisDrop || 0) + stoop * 0.09;
  const hipsShift = pose.hipsShift || 0;
  const pelvisY = rig.hipHeight - pelvisDrop;
  const pelvisL = { x: hipsShift, y: pelvisY };
  const pelvisW = { x: state.x + hipsShift * H * facing, y: state.y - pelvisY * H };
  const chestL = { x: pelvisL.x + Math.sin(lean) * rig.torsoLength, y: pelvisL.y + Math.cos(lean) * rig.torsoLength };
  const chestW = { x: state.x + (pelvisL.x + Math.sin(lean) * rig.torsoLength) * H * facing, y: state.y - (pelvisL.y + Math.cos(lean) * rig.torsoLength) * H };
  const neckL = { x: chestL.x + Math.sin(lean) * rig.neckLength, y: chestL.y + Math.cos(lean) * rig.neckLength };
  const neckW = { x: state.x + neckL.x * H * facing, y: state.y - neckL.y * H };
  const headAngle = lean + headTilt;
  const headL = { x: neckL.x + Math.sin(headAngle) * rig.headOffset, y: neckL.y + Math.cos(headAngle) * rig.headOffset };
  const headW = { x: state.x + headL.x * H * facing, y: state.y - headL.y * H };

  const bodyRight = { x: Math.cos(lean) * facing, y: Math.sin(lean) };
  const shoulderHalf = rig.shoulderHalf * H;
  const hipHalf = rig.hipHalf * H;
  const shoulderF = { x: chestW.x + bodyRight.x * shoulderHalf + facing * 0.004 * H, y: chestW.y + bodyRight.y * shoulderHalf };
  const shoulderB = { x: chestW.x - bodyRight.x * shoulderHalf - facing * 0.004 * H, y: chestW.y - bodyRight.y * shoulderHalf };
  const hipF = { x: pelvisW.x + facing * hipHalf, y: pelvisW.y };
  const hipB = { x: pelvisW.x - facing * hipHalf, y: pelvisW.y };

  const restF = pose.armF || { x: 0.045, y: -0.295 };
  const restB = pose.armB || { x: -0.02, y: -0.295 };
  const footF = pose.footF || { x: 0.035, y: 0 };
  const footB = pose.footB || { x: -0.045, y: 0 };
  const targetArmF = { x: shoulderF.x + facing * restF.x * H + Math.sin(lean) * 0, y: shoulderF.y - restF.y * H };
  const targetArmB = { x: shoulderB.x + facing * restB.x * H, y: shoulderB.y - restB.y * H };
  const targetFootF = { x: pelvisW.x + facing * footF.x * H, y: state.y - footF.y * H };
  const targetFootB = { x: pelvisW.x + facing * footB.x * H, y: state.y - footB.y * H };

  const armF = ik.solveTwoBone(shoulderF, targetArmF, rig.upperArm * H, rig.forearm * H, { pole: facing, bend: 'elbow', prefer: 'forward' });
  const armB = ik.solveTwoBone(shoulderB, targetArmB, rig.upperArm * H, rig.forearm * H, { pole: facing, bend: 'elbow', prefer: 'forward' });
  const legF = ik.solveTwoBone(hipF, targetFootF, rig.thigh * H, rig.shin * H, { pole: facing, bend: 'knee', prefer: 'forward' });
  const legB = ik.solveTwoBone(hipB, targetFootB, rig.thigh * H, rig.shin * H, { pole: facing, bend: 'knee', prefer: 'forward' });

  const clamped = [];
  if (!armF.reachable) clamped.push('armF');
  if (!armB.reachable) clamped.push('armB');
  if (!legF.reachable) clamped.push('footF');
  if (!legB.reachable) clamped.push('footB');

  const joints = {
    pelvis: pelvisW, chest: chestW, neck: neckW, head: headW,
    shoulderF, shoulderB,
    elbowF: armF.joint, elbowB: armB.joint,
    handF: armF.end, handB: armB.end,
    hipF, hipB,
    kneeF: legF.joint, kneeB: legB.joint,
    ankleF: legF.end, ankleB: legB.end
  };
  const headScale = 1;
  const headR = rig.headRadius * H;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const key of Object.keys(joints)) {
    const p = joints[key];
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  minX = Math.min(minX, joints.head.x - headR); maxX = Math.max(maxX, joints.head.x + headR);
  minY = Math.min(minY, joints.head.y - headR); maxY = Math.max(maxY, joints.head.y + headR);
  return {
    H, facing, rig,
    joints,
    head: { x: joints.head.x, y: joints.head.y, r: headR, angle: headTilt + (state.rotate || 0), headScale },
    bounds: { minX, maxX, minY, maxY },
    clamped,
    pose
  };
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

function validateBoneLengths(solved, tolerance) {
  const tol = tolerance === undefined ? 1.2 : tolerance;
  const rig = solved.rig || RIG;
  const H = solved.H;
  const expected = {
    upperArmF: rig.upperArm * H, forearmF: rig.forearm * H,
    upperArmB: rig.upperArm * H, forearmB: rig.forearm * H,
    thighF: rig.thigh * H, shinF: rig.shin * H,
    thighB: rig.thigh * H, shinB: rig.shin * H
  };
  const actual = boneLengths(solved);
  const errors = [];
  const joints = solved.joints || {};
  for (const k of Object.keys(joints)) {
    if (!Number.isFinite(joints[k].x) || !Number.isFinite(joints[k].y)) errors.push({ bone: k, actual: NaN, expected: 0, reason: 'non-finite' });
  }
  for (const k of Object.keys(expected)) {
    if (Math.abs(actual[k] - expected[k]) > Math.max(0.75, expected[k] * 0.045) * tol) errors.push({ bone: k, actual: Math.round(actual[k] * 100) / 100, expected: Math.round(expected[k] * 100) / 100 });
  }
  return { ok: errors.length === 0, errors, lengths: actual, expected };
}

module.exports = {
  RIG, ADULT_RIG, CHILD_RIG, LINE_STYLE, rigFor, solveSkeleton, boneLengths, validateBoneLengths,
  // legacy export names
  hip: RIG.hipHeight, torso: RIG.torsoLength, thigh: RIG.thigh, shin: RIG.shin, foot: RIG.ankleHeight
};
