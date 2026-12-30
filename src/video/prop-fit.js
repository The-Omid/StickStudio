'use strict';

// Object sizes are derived from character landmarks (in shares of standing
// height H), not real-world measurements, because the characters have short
// legs. Adult: knee ~0.12H, hip ~0.27H, waist ~0.42H, shoulder ~0.58H, head ~0.81H.
const LANDMARK_RANGES = {
  chair: [0.20, 0.42], table: [0.18, 0.40], desk: [0.18, 0.42], sofa: [0.15, 0.40], bed: [0.12, 0.36],
  bench: [0.10, 0.30], door: [0.88, 1.35], roomDoor: [0.88, 1.35], checkoutCounter: [0.18, 0.40],
  shelf: [0.42, 1.0], cup: [0.04, 0.18], ball: [0.08, 0.24], laptop: [0.08, 0.24], monitor: [0.10, 0.30],
  box: [0.08, 0.32], backpack: [0.10, 0.32], box: [0.08, 0.32], plant: [0.16, 0.55], tree: [0.55, 1.5]
};

// Recommended rendered heights for common objects relative to an adult height H.
const LANDMARK_HEIGHT = {
  chair: 0.30, table: 0.30, desk: 0.30, sofa: 0.26, bed: 0.22, bench: 0.18, door: 1.08, roomDoor: 1.08,
  checkoutCounter: 0.28, shelf: 0.55, cup: 0.085, ball: 0.12, laptop: 0.13, monitor: 0.19, box: 0.16,
  backpack: 0.18, plant: 0.30, tree: 0.85
};

function heightFor(kind, actorHeight) {
  const share = LANDMARK_HEIGHT[kind];
  if (!share) return null;
  return share * (actorHeight || 360);
}

function recommendedScale(kind, propDefHeight, actorHeight) {
  const target = heightFor(kind, actorHeight);
  if (!target || !propDefHeight) return null;
  return Math.round((target / propDefHeight) * 1000) / 1000;
}

function allowedRange(kind, actorHeight) {
  const r = LANDMARK_RANGES[kind];
  if (!r) return null;
  const H = actorHeight || 360;
  return { min: r[0] * H, max: r[1] * H };
}

function isOutOfScale(kind, renderedHeight, actorHeight) {
  const range = allowedRange(kind, actorHeight);
  if (!range) return false;
  return renderedHeight < range.min || renderedHeight > range.max;
}

// One clean check over a prop at a moment. Returns issue codes only; used by
// visual-audit on every frame of each sample.
function propChecks(prop, box, ctx) {
  const issues = [];
  const W = ctx.width, H = ctx.height, groundY = ctx.groundY, actorH = ctx.actorHeight || 360;
  const tol = actorH * 0.12;
  const held = ctx.held;
  const background = Boolean(prop.background || prop.allowOverlap);
  if (held) return issues;
  if (!background) {
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    if (cx < -box.w * 0.25 || cx > W + box.w * 0.25 || cy < -box.h * 0.25 || cy > H + box.h * 0.25) issues.push('prop_offscreen');
    const bottom = box.y + box.h;
    const onGround = Math.abs(bottom - groundY) <= tol || (bottom >= groundY - tol && bottom <= groundY + tol * 1.5);
    const onSurface = ctx.surfaces && ctx.surfaces.some((s) => Math.abs(bottom - s.y) <= tol * 0.8 && cx >= s.x - s.w * 0.55 && cx <= s.x + s.w * 0.55);
    const envBg = prop.environment && prop.background;
    const anchored = prop.mount === 'wall' || prop.support === 'wall' || prop.allowFloat === true || prop.support === 'interaction';
    if (!onGround && !onSurface && !envBg && !anchored) issues.push('prop_floating');
    if (isOutOfScale(prop.kind, box.h, actorH)) issues.push('prop_out_of_scale');
  }
  for (const a of ctx.actors || []) {
    if (!a.box) continue;
    const ox = Math.max(0, Math.min(box.x + box.w, a.box.x + a.box.w) - Math.max(box.x, a.box.x));
    const oy = Math.max(0, Math.min(box.y + box.h, a.box.y + a.box.h) - Math.max(box.y, a.box.y));
    const ratio = (ox * oy) / Math.max(1, a.box.w * a.box.h);
    if (ratio > 0.34 && !background && !ctx.touchProp) issues.push('prop_intersects_actor');
    if (a.headBox) {
      const hx = Math.max(0, Math.min(box.x + box.w, a.headBox.x + a.headBox.w) - Math.max(box.x, a.headBox.x));
      const hy = Math.max(0, Math.min(box.y + box.h, a.headBox.y + a.headBox.h) - Math.max(box.y, a.headBox.y));
      const hr = (hx * hy) / Math.max(1, a.headBox.w * a.headBox.h);
      if (hr > 0.22 && !background) issues.push('prop_face_blocking');
    }
  }
  return issues;
}

module.exports = { LANDMARK_RANGES, LANDMARK_HEIGHT, heightFor, recommendedScale, allowedRange, isOutOfScale, propChecks };
