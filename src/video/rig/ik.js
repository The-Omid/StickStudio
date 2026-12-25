'use strict';

const util = require('../util');

function solveTwoBone(origin, target, upper, lower, options) {
  const opts = options || {};
  const bend = opts.pole === undefined ? 1 : opts.pole;
  const eps = 1e-6;
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = upper + lower - eps;
  const minReach = Math.abs(upper - lower) + eps;
  const clampedDist = util.clamp(rawDist, minReach, maxReach);
  const unreachable = rawDist > maxReach + (opts.tolerance || 0.3) || rawDist < minReach - (opts.tolerance || 0.3);
  const dir = rawDist > eps ? { x: dx / rawDist, y: dy / rawDist } : { x: 1, y: 0 };
  const end = rawDist > eps
    ? { x: origin.x + dir.x * clampedDist, y: origin.y + dir.y * clampedDist }
    : { x: origin.x + upper, y: origin.y };
  const cosA = util.clamp((upper * upper + clampedDist * clampedDist - lower * lower) / (2 * upper * clampedDist), -1, 1);
  const a = Math.acos(cosA);
  const baseAngle = Math.atan2(dir.y, dir.x);
  const jointAngle = baseAngle + bend * a;
  const joint = {
    x: origin.x + Math.cos(jointAngle) * upper,
    y: origin.y + Math.sin(jointAngle) * upper
  };
  return {
    origin: { x: origin.x, y: origin.y },
    joint,
    end,
    target: { x: target.x, y: target.y },
    reachable: !unreachable,
    clamped: rawDist > maxReach || rawDist < minReach,
    rawDist,
    endDist: clampedDist,
    upper,
    lower
  };
}

function preserveLength(origin, joint, end) {
  return {
    upper: Math.hypot(joint.x - origin.x, joint.y - origin.y),
    lower: Math.hypot(end.x - joint.x, end.y - joint.y)
  };
}

function reachablePoint(origin, target, maxReach, minReach) {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy);
  const min = minReach || 0;
  const clamped = util.clamp(dist, min, maxReach);
  if (dist < 1e-9) return { x: origin.x + maxReach, y: origin.y, clamped: true, distance: 0 };
  return {
    x: origin.x + (dx / dist) * clamped,
    y: origin.y + (dy / dist) * clamped,
    clamped: Math.abs(clamped - dist) > 0.5,
    distance: dist
  };
}

function checkReach(origin, target, upper, lower, options) {
  const opts = options || {};
  const tolerance = opts.tolerance === undefined ? 2.0 : opts.tolerance;
  const dist = Math.hypot(target.x - origin.x, target.y - origin.y);
  const max = upper + lower;
  const min = Math.abs(upper - lower);
  return {
    ok: dist <= max + tolerance && dist >= min - tolerance,
    distance: dist,
    max,
    min,
    overreach: Math.max(0, dist - max),
    underreach: Math.max(0, min - dist)
  };
}

module.exports = { solveTwoBone, preserveLength, reachablePoint, checkReach };
