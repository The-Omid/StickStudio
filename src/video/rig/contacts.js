'use strict';

const util = require('../util');
const skeleton = require('./skeleton');
const ik = require('./ik');

const CONTACT_ACTIONS = new Set(['push', 'pull', 'lift', 'carry', 'sit', 'stand', 'ride', 'drive', 'climb', 'fall', 'recover', 'grab', 'place', 'press', 'hold', 'open', 'close']);

function isContactAction(action) {
  return CONTACT_ACTIONS.has(action);
}

function handOffsets(action, t) {
  const p = util.clamp01(t);
  const e = util.ease('easeInOutCubic', p);
  switch (action) {
    case 'push':
      return { front: { x: 0.30, y: 0.01 }, back: { x: 0.26, y: -0.04 }, lean: 0.10 + 0.06 * e, drop: 0.015 };
    case 'pull':
      return { front: { x: 0.28, y: 0.02 }, back: { x: 0.24, y: -0.03 }, lean: -0.06 - 0.05 * e, drop: 0.02 };
    case 'lift':
      return { front: { x: 0.23, y: -0.02 }, back: { x: 0.19, y: -0.05 }, lean: 0.06, drop: 0.035 - 0.06 * e };
    case 'carry':
      return { front: { x: 0.21, y: -0.05 }, back: { x: 0.17, y: -0.07 }, lean: 0.04, drop: 0.02 };
    case 'grab':
    case 'press':
    case 'place':
    case 'open':
    case 'close':
      return { front: { x: 0.21 + 0.08 * e, y: 0.0 + 0.03 * e }, back: { x: -0.02, y: -0.28 }, lean: 0.04 + 0.04 * e, drop: 0.01 };
    case 'sit':
    case 'stand':
      return null;
    case 'ride':
    case 'drive':
      return { front: { x: 0.26, y: -0.04 }, back: { x: 0.22, y: -0.06 }, lean: 0.05, drop: 0.0 };
    case 'climb':
      return { front: { x: 0.26, y: 0.16 * Math.sin(e * Math.PI) }, back: { x: 0.18, y: 0.12 * Math.cos(e * Math.PI) }, lean: 0.12, drop: 0.02 };
    case 'fall':
      return { front: { x: 0.22, y: 0.2 }, back: { x: -0.2, y: 0.16 }, lean: -0.08, drop: 0.05 };
    case 'recover':
      return { front: { x: 0.16, y: -0.08 * e }, back: { x: -0.1, y: -0.15 }, lean: 0.08 * (1 - e), drop: 0.12 * (1 - e) };
    default:
      return { front: { x: 0.25, y: 0.02 }, back: { x: 0.2, y: -0.04 }, lean: 0.05, drop: 0.02 };
  }
}

function contactPose(action, t) {
  const o = handOffsets(action, t);
  if (!o) return null;
  return {
    lean: o.lean,
    pelvisDrop: o.drop,
    armF: o.front,
    armB: o.back,
    footF: { x: 0.07, y: 0 },
    footB: { x: -0.08, y: 0 }
  };
}

function propAnchorFor(action, prop, actor) {
  const name = 'hand';
  const props = require('../registry/props');
  return props.anchor(prop, name);
}

function handTargets(action, options) {
  const opts = options || {};
  const actor = opts.actor;
  const prop = opts.prop;
  const t = util.clamp01(opts.t === undefined ? 0.5 : opts.t);
  const H = actor.height || 360;
  const facing = actor.facing || 1;
  const anchor = prop ? propAnchorFor(action, prop, actor) : { x: actor.x + facing * H * 0.33, y: actor.y - H * 0.55 };
  const solved = skeleton.solveSkeleton({ x: actor.x, y: actor.y, facing, height: H, pose: { lean: 0, armF: { x: 0.04, y: -0.29 }, armB: { x: -0.02, y: -0.29 }, footF: { x: 0.035, y: 0 }, footB: { x: -0.045, y: 0 } } });
  const shoulderF = solved.joints.shoulderF;
  const shoulderB = solved.joints.shoulderB;
  const maxArm = (skeleton.RIG.upperArm + skeleton.RIG.forearm) * H;
  const front = ik.reachablePoint(shoulderF, anchor, maxArm * 0.995, maxArm * 0.25);
  const backAnchor = { x: anchor.x - facing * H * 0.03, y: anchor.y + H * 0.015 };
  const back = ik.reachablePoint(shoulderB, backAnchor, maxArm * 0.995, maxArm * 0.25);
  return {
    action,
    anchor,
    front: { x: front.x, y: front.y, clamped: front.clamped },
    back: { x: back.x, y: back.y, clamped: back.clamped },
    reachable: !front.clamped && !back.clamped,
    gripError: Math.hypot(front.x - anchor.x, front.y - anchor.y),
    shoulderF,
    shoulderB
  };
}

function validateContact(action, options) {
  if (!isContactAction(action)) return { ok: true, errors: [], skipped: true };
  const targets = handTargets(action, options);
  const errors = [];
  const tolerance = (options && options.tolerance) || 4;
  if (!targets.reachable) {
    errors.push({ code: 'contact_unreachable', action, actionId: options && options.actionId, distance: Math.max(targets.front.clamped ? 1 : 0, 0) });
  }
  if (action === 'grab' || action === 'place' || action === 'press' || action === 'open' || action === 'close') {
    if (targets.gripError > tolerance) errors.push({ code: 'hand_detached', action, actionId: options && options.actionId, gripError: targets.gripError });
  }
  return { ok: errors.length === 0, errors, targets };
}

function sharedAnchors(prop) {
  const props = require('../registry/props');
  const names = ['hand', 'press', 'button', 'handle', 'center'];
  const out = {};
  for (const name of names) {
    const a = props.anchor(prop, name);
    if (a) out[name] = a;
  }
  return out;
}

module.exports = { CONTACT_ACTIONS, isContactAction, contactPose, handOffsets, handTargets, validateContact, sharedAnchors, propAnchorFor };
