'use strict';

// Stage / framing contract: a single ground plane with perspective scale,
// contact-point anchoring, and configurable safe-area presets. All pixel
// constants assume the short side of the frame is 1080 px and scale with it.

const util = require('./util');

const TEMPLATES = {
  '16:9': {
    id: '16:9',
    grid: { columns: 12, rows: 6, gutter: 24 },
    safe: { left: 0.05, right: 0.05, top: 0.05, bottom: 0.05 },
    captionTop: 0.789,
    groundY: 0.704,
    characterHeight: { minWithPanel: 0.5, maxWithPanel: 0.65, minFull: 0.55, maxFull: 0.72, closeUpMin: 0.8 },
    captionCharsPerLine: 45,
    captionSize: [48, 56],
    headlineSize: [72, 96],
    labelMin: 32
  },
  '9:16': {
    id: '9:16',
    grid: { columns: 6, rows: 10, gutter: 20 },
    safe: { left: 0.06, right: 0.12, top: 0.10, bottom: 0.20 },
    captionTop: 0.688,
    groundY: 0.644,
    characterHeight: { minWithPanel: 0.38, maxWithPanel: 0.55, minFull: 0.4, maxFull: 0.6, closeUpMin: 0.72 },
    captionCharsPerLine: 32,
    captionSize: [48, 56],
    headlineSize: [72, 96],
    labelMin: 32
  }
};

function templateFor(dims) {
  const w = (dims && dims.width) || 1920;
  const h = (dims && dims.height) || 1080;
  return h > w * 1.05 ? TEMPLATES['9:16'] : TEMPLATES['16:9'];
}

function configuredSafe(themeLayout, dims) {
  const L = themeLayout || {};
  const W = (dims && dims.width) || L.width || 1920;
  const H = (dims && dims.height) || L.height || 1080;
  const base = templateFor(dims);
  const left = L.safeLeft !== undefined ? L.safeLeft : (L.safeX !== undefined ? L.safeX : Math.round(W * base.safe.left));
  const right = L.safeRight !== undefined ? L.safeRight : (L.safeX !== undefined ? L.safeX : Math.round(W * base.safe.right));
  const top = L.safeTop !== undefined ? L.safeTop : Math.round(H * base.safe.top);
  const bottom = L.safeBottom !== undefined ? L.safeBottom : Math.round(H * base.safe.bottom);
  return { left, right, top, bottom, width: W - left - right, height: H - top - bottom, W, H };
}

function safeRect(theme, dims) {
  const s = configuredSafe(theme && theme.layout, dims);
  return { x: s.left, y: s.top, w: s.width, h: s.height, left: s.left, right: s.right, top: s.top, bottom: s.bottom };
}

function groundPlane(theme, dims) {
  const L = (theme && theme.layout) || {};
  const W = (dims && dims.width) || L.width || 1920;
  const H = (dims && dims.height) || L.height || 1080;
  const base = templateFor(dims);
  const y = L.groundY !== undefined ? L.groundY : Math.round(H * base.groundY);
  const horizon = Math.round(y * 0.62);
  return { y, horizon, depthRange: Math.max(1, y - horizon) };
}

// Perspective scale at a world contact point: objects at the ground line are
// 1.0, objects closer to the horizon shrink toward 0.55.
function perspectiveScale(worldY, plane) {
  if (!plane || plane.y <= plane.horizon) return 1;
  const u = util.clamp((worldY - plane.horizon) / plane.depthRange, 0, 1.35);
  return 0.55 + 0.45 * u;
}

function snapPropToGround(prop, def, groundY) {
  const scale = prop.scale === undefined ? 1 : Number(prop.scale) || 1;
  const h = (prop.h || (def && def.h) || 200) * scale;
  return { x: prop.x, y: groundY - h / 2 };
}

// Resolve stage metadata for a scene: ground plane, perspective anchors, safe
// areas and character-height guidance. Existing authored coordinates are kept
// unless `anchorContact` is requested.
function resolveStage(scene, theme, dims, options) {
  const opts = options || {};
  const plane = groundPlane(theme, dims);
  const safe = safeRect(theme, dims);
  const base = templateFor(dims);
  const out = { groundY: plane.y, horizon: plane.horizon, safe, template: base, anchors: {} };
  for (const actor of scene.actors || []) {
    const start = actor.start || {};
    const h = start.height || actor.height || 360;
    const y = start.y === undefined ? plane.y : start.y;
    const scale = perspectiveScale(y, plane);
    if (opts.perspective && start.scale === undefined) {
      start.scale = Math.round(scale * 100) / 100;
    }
    out.anchors[actor.id] = { x: start.x, y, height: h, groundY: y, perspectiveScale: scale };
  }
  for (const prop of scene.props || []) {
    if (prop.heldBy || prop.held || prop.mounted || prop.mount === 'wall') continue;
    if (prop.support === 'ground' || prop.supportOnce === true) {
      const propsReg = require('./registry/props');
      const def = propsReg.get(prop.kind);
      if (opts.anchorContact) {
        const snapped = snapPropToGround(prop, def, plane.y);
        prop.y = snapped.y;
      }
    }
    const def = require('./registry/props').get(prop.kind);
    const scale = prop.scale === undefined ? 1 : prop.scale;
    const h = (prop.h || def.h || 200) * scale;
    out.anchors[prop.id] = { x: prop.x, y: prop.y, bottom: prop.y + h / 2, perspectiveScale: perspectiveScale(prop.y + h / 2, plane) };
  }
  return out;
}

function characterHeightRange(dims, framing) {
  const base = templateFor(dims);
  const h = (dims && dims.height) || 1080;
  const f = framing || 'medium';
  if (f === 'closeUp' || f === 'face') return { min: Math.round(h * base.characterHeight.closeUpMin), max: Math.round(h * 0.95) };
  if (f === 'wide' || f === 'full') return { min: Math.round(h * base.characterHeight.minFull), max: Math.round(h * base.characterHeight.maxFull) };
  return { min: Math.round(h * base.characterHeight.minWithPanel), max: Math.round(h * base.characterHeight.maxWithPanel) };
}

module.exports = { TEMPLATES, templateFor, configuredSafe, safeRect, groundPlane, perspectiveScale, snapPropToGround, resolveStage, characterHeightRange };
