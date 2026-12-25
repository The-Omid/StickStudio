'use strict';

const math = require('./math');

const SPHERE_RADIUS = 10;
const CYLINDER_RADIUS = 10;
const CYLINDER_LENGTH = 16;
const DEFAULT_FRAME = 0;

function parseMiobject(input) {
  const model = typeof input === 'string' ? JSON.parse(input) : input;
  if (!model || typeof model !== 'object') {
    throw new Error('Invalid miobject: expected a JSON object');
  }
  if (!Array.isArray(model.templates) || !Array.isArray(model.timelines)) {
    throw new Error('Invalid miobject: missing templates or timelines');
  }
  return model;
}

function firstKeyframe(node, frame) {
  const keyframes = node && node.keyframes ? node.keyframes : null;
  if (!keyframes) return {};

  const exact = keyframes[String(frame)];
  if (exact) return exact;

  const keys = Object.keys(keyframes)
    .map(Number)
    .filter((value) => !Number.isNaN(value))
    .sort((a, b) => a - b);

  if (keys.length === 0) return {};
  return keyframes[String(keys[0])] || {};
}

function value(value, fallback) {
  return value === undefined || value === null ? fallback : value;
}

function localTransform(node) {
  const keyframe = node.keyframe || firstKeyframe(node, DEFAULT_FRAME);

  return math.composeLocal({
    position: [
      value(keyframe.POS_X, 0),
      value(keyframe.POS_Y, 0),
      value(keyframe.POS_Z, 0)
    ],
    rotation: [
      value(keyframe.ROT_X, 0),
      value(keyframe.ROT_Y, 0),
      value(keyframe.ROT_Z, 0)
    ],
    scale: [
      value(keyframe.SCA_X, 1),
      value(keyframe.SCA_Y, 1),
      value(keyframe.SCA_Z, 1)
    ],
    pivot: node.rot_point || [0, 0, 0],
    usePivot: Boolean(node.rot_point_custom)
  });
}

function emptyBounds() {
  return {
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
    minZ: Infinity,
    maxZ: -Infinity
  };
}

function expandBounds(bounds, x, y, z) {
  bounds.minX = Math.min(bounds.minX, x);
  bounds.maxX = Math.max(bounds.maxX, x);
  bounds.minY = Math.min(bounds.minY, y);
  bounds.maxY = Math.max(bounds.maxY, y);
  bounds.minZ = Math.min(bounds.minZ, z);
  bounds.maxZ = Math.max(bounds.maxZ, z);
}

function addPointBounds(bounds, matrix, localPoint) {
  const point = math.transformPoint(matrix, localPoint);
  expandBounds(bounds, point[0], point[1], point[2]);
}

function boundsForNode(node) {
  const bounds = emptyBounds();
  const m = node.world;

  if (node.renderable && node.shape === 'sphere') {
    const radiusX = SPHERE_RADIUS * Math.hypot(m[0], m[4], m[8]);
    const radiusY = SPHERE_RADIUS * Math.hypot(m[1], m[5], m[9]);
    const radiusZ = SPHERE_RADIUS * Math.hypot(m[2], m[6], m[10]);
    const center = math.transformPoint(m, [0, 0, 0]);
    expandBounds(bounds, center[0] - radiusX, center[1] - radiusY, center[2] - radiusZ);
    expandBounds(bounds, center[0] + radiusX, center[1] + radiusY, center[2] + radiusZ);
    return bounds;
  }

  if (node.renderable && node.shape === 'cylinder') {
    const radiusX = CYLINDER_RADIUS * Math.hypot(m[0], m[4]);
    const radiusY = CYLINDER_RADIUS * Math.hypot(m[1], m[5]);
    const radiusZ = CYLINDER_RADIUS * Math.hypot(m[2], m[6]);
    const start = math.transformPoint(m, [0, 0, 0]);
    const end = math.transformPoint(m, [0, 0, -CYLINDER_LENGTH]);
    const minX = Math.min(start[0], end[0]) - radiusX;
    const maxX = Math.max(start[0], end[0]) + radiusX;
    const minY = Math.min(start[1], end[1]) - radiusY;
    const maxY = Math.max(start[1], end[1]) + radiusY;
    const minZ = Math.min(start[2], end[2]) - radiusZ;
    const maxZ = Math.max(start[2], end[2]) + radiusZ;
    expandBounds(bounds, minX, minY, minZ);
    expandBounds(bounds, maxX, maxY, maxZ);
    return bounds;
  }

  return null;
}

function createScene(input, options) {
  const model = parseMiobject(input);
  const settings = options || {};
  const frame = value(settings.frame, DEFAULT_FRAME);

  const templates = new Map();
  for (const template of model.templates) {
    templates.set(template.id, template);
  }

  const nodes = [];
  const nodeById = new Map();
  const worldCache = new Map();

  model.timelines.forEach((timeline, order) => {
    const template = timeline.temp ? templates.get(timeline.temp) : null;
    const shape = template && template.shape ? template.shape : null;
    const type = timeline.type || (template && template.type) || 'folder';
    const keyframe = firstKeyframe(timeline, frame);
    const renderable = Boolean(shape) && (type === 'sphere' || type === 'cylinder');

    const node = {
      id: timeline.id,
      order,
      name: timeline.name || type,
      type,
      templateId: timeline.temp || null,
      template,
      shape: renderable ? (template.type === 'sphere' ? 'sphere' : 'cylinder') : null,
      renderable,
      invert: Boolean(shape && shape.invert),
      detail: shape ? value(shape.detail, 32) : 32,
      color: timeline.color || '#ffffff',
      hide: Boolean(timeline.hide),
      depth: value(timeline.depth, 0),
      alpha: value(keyframe.ALPHA, 1),
      keyframe,
      parentId: timeline.parent && timeline.parent !== 'root' ? timeline.parent : null,
      rot_point: timeline.rot_point || [0, 0, 0],
      rot_point_custom: Boolean(timeline.rot_point_custom),
      children: [],
      local: math.identity(),
      world: math.identity(),
      isJoint: /^joint$/i.test(timeline.name || '') || /joint/i.test(timeline.name || '')
    };

    nodes.push(node);
    nodeById.set(node.id, node);
  });

  function getWorld(node, visiting) {
    if (worldCache.has(node.id)) return worldCache.get(node.id);
    if (visiting.has(node.id)) {
      throw new Error('Invalid miobject: cycle detected at ' + node.id);
    }
    visiting.add(node.id);

    const local = localTransform(node);

    node.local = local;

    let world = local;
    const parent = node.parentId ? nodeById.get(node.parentId) : null;
    if (parent) {
      parent.children.push(node);
      world = math.multiply(getWorld(parent, visiting), local);
    }

    node.world = world;
    worldCache.set(node.id, world);
    visiting.delete(node.id);
    return world;
  }

  for (const node of nodes) {
    getWorld(node, new Set());
  }

  if (settings.normalizeFace !== false) {
    const faceBasis = math.multiply(math.rotationZ(180), math.rotationX(90));

    const applyBasis = (node, matrix) => {
      node.world = math.multiply(matrix, node.world);
      for (const child of node.children) applyBasis(child, matrix);
    };

    for (const head of nodes) {
      if (!head.renderable || head.shape !== 'sphere' || head.children.length === 0) continue;
      if ((head.name || '').toLowerCase() !== 'head') continue;

      const center = [head.world[12], head.world[13], head.world[14]];
      const matrix = math.multiply(
        math.translation(center[0], center[1], center[2]),
        math.multiply(
          faceBasis,
          math.translation(-center[0], -center[1], -center[2])
        )
      );

      for (const child of head.children) applyBasis(child, matrix);
    }
  }

  const bounds = emptyBounds();
  for (const node of nodes) {
    if (!node.renderable || node.hide) continue;
    const nodeBounds = boundsForNode(node);
    if (!nodeBounds) continue;
    expandBounds(bounds, nodeBounds.minX, nodeBounds.minY, nodeBounds.minZ);
    expandBounds(bounds, nodeBounds.maxX, nodeBounds.maxY, nodeBounds.maxZ);
  }

  if (!Number.isFinite(bounds.minX)) {
    expandBounds(bounds, -10, -10, -10);
    expandBounds(bounds, 10, 10, 10);
  }

  return {
    model,
    nodes,
    nodeById,
    templates,
    bounds,
    frame,
    constants: {
      SPHERE_RADIUS,
      CYLINDER_RADIUS,
      CYLINDER_LENGTH
    }
  };
}

module.exports = {
  SPHERE_RADIUS,
  CYLINDER_RADIUS,
  CYLINDER_LENGTH,
  parseMiobject,
  createScene,
  firstKeyframe
};
