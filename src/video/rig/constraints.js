'use strict';

const util = require('../util');
const ik = require('./ik');
const skeleton = require('./skeleton');

function actorRadius(actor) {
  return (actor.height || 360) * 0.16;
}

function clampToStage(actor, options) {
  const opts = options || {};
  const minX = opts.minX === undefined ? 70 : opts.minX;
  const maxX = opts.maxX === undefined ? (opts.width || 1920) - 70 : opts.maxX;
  return Object.assign({}, actor, { x: util.clamp(actor.x, minX, maxX) });
}

function separateActors(actors, options) {
  const opts = options || {};
  const pairs = [];
  const result = actors.map((a) => Object.assign({}, a));
  for (let iter = 0; iter < 4; iter++) {
    for (let i = 0; i < result.length; i++) {
      for (let j = i + 1; j < result.length; j++) {
        const a = result[i];
        const b = result[j];
        if (a.contactWith === b.id || b.contactWith === a.id) continue;
        if (Math.abs((a.y || 760) - (b.y || 760)) > (opts.verticalTolerance || 90)) continue;
        const ra = actorRadius(a) * (opts.padding || 1.0);
        const rb = actorRadius(b) * (opts.padding || 1.0);
        const minDistance = ra + rb;
        let dx = b.x - a.x;
        const dy = (b.y || 760) - (a.y || 760);
        if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) dx = 0.01;
        const dist = Math.hypot(dx, dy);
        if (dist < minDistance) {
          const push = (minDistance - dist) / 2;
          const nx = dx / (dist || 1);
          const ny = dy / (dist || 1) * 0.2;
          a.x -= nx * push;
          a.y = (a.y || 760) - ny * push;
          b.x += nx * push;
          b.y = (b.y || 760) + ny * push;
          pairs.push({ a: a.id, b: b.id, overlap: minDistance - dist });
        }
      }
    }
  }
  return { actors: result.map((a) => clampToStage(a, opts)), repairs: pairs };
}

function actorSeparationErrors(actors, options) {
  const opts = options || {};
  const errors = [];
  for (let i = 0; i < actors.length; i++) {
    for (let j = i + 1; j < actors.length; j++) {
      const a = actors[i];
      const b = actors[j];
      if (a.contactWith === b.id || b.contactWith === a.id) continue;
      if (Math.abs((a.y || 760) - (b.y || 760)) > (opts.verticalTolerance || 90)) continue;
      const ra = actorRadius(a) * 0.86;
      const rb = actorRadius(b) * 0.86;
      const dist = Math.hypot(b.x - a.x, (b.y || 760) - (a.y || 760));
      if (dist < ra + rb) errors.push({ code: 'actor_overlap', a: a.id, b: b.id, distance: dist, min: ra + rb });
    }
  }
  return errors;
}

function boundsErrors(solved, options) {
  const opts = options || {};
  const width = opts.width || 1920;
  const height = opts.height || 1080;
  const margin = opts.margin === undefined ? 24 : opts.margin;
  const b = solved.bounds;
  const errors = [];
  if (b.minX < -margin || b.maxX > width + margin) errors.push({ code: 'actor_out_of_bounds_x', minX: b.minX, maxX: b.maxX });
  if (b.maxY > height + margin) errors.push({ code: 'actor_out_of_bounds_y', minY: b.minY, maxY: b.maxY });
  return errors;
}

function validateStage(state, options) {
  const solved = skeleton.solveSkeleton(state);
  const errors = [];
  if (!isFinite(state.x) || !isFinite(state.y)) errors.push({ code: 'nan_position' });
  for (const key of Object.keys(solved.joints)) {
    const p = solved.joints[key];
    if (!isFinite(p.x) || !isFinite(p.y)) errors.push({ code: 'nan_joint', joint: key });
  }
  errors.push(...boundsErrors(solved, options));
  return { ok: errors.length === 0, errors, solved };
}

function contactAnchor(actor, prop, anchorName) {
  const theProps = require('../registry/props');
  const anchor = theProps.anchor(prop, anchorName || 'hand');
  return anchor;
}

function computeReachAdjustment(actor, prop, options) {
  const opts = options || {};
  const H = actor.height || 360;
  const facing = actor.facing || 1;
  const anchor = contactAnchor(actor, prop, opts.anchor || 'hand');
  const shoulder = { x: actor.x + facing * H * 0.07, y: actor.y - H * (opts.shoulderHeight || 0.72) };
  const maxReach = (skeleton.RIG.upperArm + skeleton.RIG.forearm) * H * 0.95;
  const reach = ik.checkReach(shoulder, anchor, skeleton.RIG.upperArm * H, skeleton.RIG.forearm * H, { tolerance: opts.tolerance || 6 });
  const desiredX = anchor.x - facing * H * (opts.bodyOffset || 0.34);
  const suggestedX = reach.ok ? actor.x : desiredX;
  return {
    anchor,
    shoulder,
    reach,
    maxReach,
    suggestedX: util.clamp(suggestedX, 70, (opts.width || 1920) - 70),
    attached: reach.ok
  };
}

module.exports = { actorRadius, clampToStage, separateActors, actorSeparationErrors, boundsErrors, validateStage, computeReachAdjustment };
