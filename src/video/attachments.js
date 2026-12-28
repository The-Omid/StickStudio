'use strict';

// Prop support (ground / shelf / wall / held) and hand attachment.
// One place resolves where props rest and how held props follow the hand and
// keep their grip/aim direction, so scenes cannot place objects in mid-air or
// leave held items behind when the arm moves.

const util = require('./util');
const GROUNDED_KINDS = new Set([
  'tree', 'bench', 'lampPost', 'streetLamp', 'table', 'chair', 'sofa', 'couch', 'bed', 'desk', 'car', 'house', 'door',
  'shoppingCart', 'cart', 'freezer', 'freezerDoor', 'checkoutCounter', 'shelf', 'tv', 'box', 'boxes', 'trafficLight',
  'can', 'basket', 'calendar', 'slidingDoor', 'glassDoor', 'building', 'shopCounter', 'cart', 'roomDoor', 'shoppingBag',
  'trashCan', 'fridge', 'container', 'crate'
]);
const WALL_KINDS = new Set(['window', 'clock', 'photo', 'photos', 'whiteboard', 'calendar', 'tv', 'mirror', 'sign', 'painting']);
const FLYING_KINDS = new Set(['bird', 'birds', 'butterfly', 'cloud', 'balloon', 'plane', 'airplane', 'rocket', 'star', 'stars', 'sun', 'moon', 'raindrop', 'snowflake', 'leaf', 'leaves', 'spark', 'sparkle']);

function propDims(prop, def) {
  const scale = prop && prop.scale !== undefined ? Number(prop.scale) || 1 : 1;
  return {
    w: Number((prop && prop.w) || (def && def.w) || 200) * scale,
    h: Number((prop && prop.h) || (def && def.h) || 200) * scale,
    scale
  };
}

function shelfSlot(parent, parentDef, prop, def) {
  const surf = parentDef && parentDef.surfaces;
  if (!surf) return null;
  const pd = propDims(parent, parentDef);
  const id = propDims(prop, def);
  const row = Math.max(0, Math.min((surf.rows || []).length - 1, Number(prop.row === undefined ? (prop.shelfRow === undefined ? 0 : prop.shelfRow) : prop.row)));
  const col = Math.max(0, Math.min((surf.cols || 5) - 1, Number(prop.col === undefined ? (prop.shelfCol === undefined ? 0 : prop.shelfCol) : prop.col)));
  const rowY = (surf.rows && surf.rows[row] !== undefined) ? surf.rows[row] : 0.24 + row * 0.2;
  const colX = (surf.colStart === undefined ? 0.15 : surf.colStart) + col * (surf.colStep === undefined ? 0.17 : surf.colStep);
  const boardTop = parent.y - pd.h / 2 + (rowY - (surf.boardHalf || 0)) * pd.h;
  const x = parent.x - pd.w / 2 + colX * pd.w;
  const y = boardTop - id.h / 2;
  return { x, y, row, col, parentId: parent.id, support: 'shelf' };
}

function resolveSupports(scene, options) {
  const opts = options || {};
  const props = scene.props || [];
  const byId = {};
  for (const p of props) byId[p.id] = p;
  const propsReg = require('./registry/props');
  const fixes = [];
  const groundY = (scene.stage && scene.stage.groundY) || opts.groundY || 760;
  const contactTargets = new Set((scene.beats || []).filter((b) => b.kind === 'action' || b.kind === 'contact').map((b) => b.params && b.params.target).filter(Boolean));

  // Pass 1: shelf / on-prop supports (parents first; supports can be nested one level)
  for (const prop of props) {
    const def = propsReg.get(prop.kind);
    const supportSpec = prop.on !== undefined ? prop.on : (prop.support && typeof prop.support === 'object' ? prop.support : null);
    let parentId = null;
    if (typeof supportSpec === 'string') parentId = supportSpec;
    else if (supportSpec && typeof supportSpec === 'object') parentId = supportSpec.prop || supportSpec.on || supportSpec.id;
    if (prop.supportOn) parentId = prop.supportOn;
    if (parentId && byId[parentId]) {
      const parent = byId[parentId];
      const parentDef = propsReg.get(parent.kind);
      const slot = shelfSlot(parent, parentDef, prop, def);
      if (slot) {
        prop.x = slot.x; prop.y = slot.y;
        prop.resolvedSupport = { type: 'shelf', on: parentId, row: slot.row, col: slot.col };
        prop.allowOverlap = true;
        continue;
      }
      const pd = propDims(parent, parentDef);
      const id = propDims(prop, def);
      const topY = parent.y - pd.h / 2;
      prop.x = prop.x === undefined ? parent.x : prop.x;
      prop.y = topY - id.h / 2;
      prop.resolvedSupport = { type: 'top', on: parentId };
      prop.allowOverlap = true;
      continue;
    }
    if (typeof prop.support === 'string' && prop.support === 'ground') {
      const id = propDims(prop, def);
      prop.y = groundY - id.h / 2;
      prop.resolvedSupport = { type: 'ground' };
      continue;
    }
    if (prop.mount === 'ground') {
      const id = propDims(prop, def);
      prop.y = groundY - id.h / 2;
      prop.resolvedSupport = { type: 'ground' };
      continue;
    }
    // Safe automatic fix for explicitly grounded props (or autoGround).
    const kindResolved = propsReg.resolveKind(prop.kind);
    const isGrounded = GROUNDED_KINDS.has(prop.kind) || GROUNDED_KINDS.has(kindResolved);
    if ((prop.autoGround || prop.grounded === true) && isGrounded && !prop.heldBy && !prop.held) {
      const id = propDims(prop, def);
      prop.y = groundY - id.h / 2;
      prop.resolvedSupport = { type: 'ground' };
      fixes.push({ code: 'prop_grounded', propId: prop.id, kind: prop.kind, y: Math.round(prop.y) });
    } else if (isGrounded && !prop.ui && !prop.overlay && !prop.background && !prop.environment && !prop.heldBy && !prop.held && prop.mount !== 'wall' && !prop.allowFloat && !prop.floating) {
      const id = propDims(prop, def);
      const bottom = prop.y + id.h / 2;
      if (Math.abs(bottom - groundY) <= 4) prop.resolvedSupport = { type: 'ground' };
      else if (contactTargets && contactTargets.has(prop.id)) prop.resolvedSupport = { type: 'interaction' };
    } else if (prop.mount === 'wall' || WALL_KINDS.has(prop.kind) || WALL_KINDS.has(kindResolved)) {
      prop.resolvedSupport = prop.resolvedSupport || { type: 'wall' };
    } else if (FLYING_KINDS.has(prop.kind) || FLYING_KINDS.has(kindResolved) || prop.airborne) {
      prop.resolvedSupport = prop.resolvedSupport || { type: 'air' };
    } else if (prop.ui || prop.overlay) {
      prop.resolvedSupport = prop.resolvedSupport || { type: 'ui' };
    } else if (prop.background || prop.environment) {
      prop.resolvedSupport = prop.resolvedSupport || { type: 'background' };
    } else if (prop.heldBy || prop.held) {
      prop.resolvedSupport = prop.resolvedSupport || { type: 'held' };
      prop.allowOverlap = true;
    }
  }
  return { scene, fixes };
}

function isHeldAt(prop, t) {
  if (!prop || !(prop.heldBy || prop.held)) return false;
  const holder = prop.heldBy || (prop.held && prop.held.actor);
  if (!holder) return false;
  const from = prop.heldFrom === undefined ? (prop.held && prop.held.from) : prop.heldFrom;
  const to = prop.heldTo === undefined ? (prop.held && prop.held.to) : prop.heldTo;
  if (from !== undefined && t < from) return false;
  if (to !== undefined && t > to) return false;
  return true;
}

function holderId(prop) {
  return prop.heldBy || (prop.held && prop.held.actor) || null;
}

// Transform a held prop so its grip point sits in the actor's hand and its
// natural forward vector follows the aim direction (or stays upright for
// screens/phones/bags). Returns {x,y,rotate,visible}.
function heldPropTransform(prop, actorState, def, t) {
  if (!actorState || !actorState.solved) return null;
  const joints = actorState.solved.joints;
  const handKey = prop.holdHand || (prop.held && prop.held.hand) || 'handF';
  const elbowKey = handKey === 'handB' ? 'elbowB' : 'elbowF';
  const hand = joints[handKey] || joints.handF;
  const elbow = joints[elbowKey] || joints.elbowF;
  if (!hand) return null;
  const dims = propDims(prop, def);
  const w = dims.w, h = dims.h;
  const grip = prop.grip || def.grip || [0.5, 0.5];
  const facing = actorState.facing || 1;
  const upright = prop.holdUpright === true || (def.holdUpright === true && prop.holdUpright !== false);
  let angle = 0;
  if (upright) {
    const baseTilt = (prop.holdTilt !== undefined ? prop.holdTilt : (def.holdTilt !== undefined ? def.holdTilt : -0.06)) * facing;
    // gentle carry sway follows arm motion
    const armAng = Math.atan2(hand.y - elbow.y, hand.x - elbow.x);
    angle = baseTilt + Math.sin((t || 0) * 1.7 + (actorState.seed || 0)) * 0.015 + (armAng - (facing > 0 ? 0 : Math.PI)) * 0.08;
  } else {
    let aim = { x: hand.x - elbow.x, y: hand.y - elbow.y };
    if (actorState.handTarget && actorState.handTarget.x !== undefined) {
      const dx = actorState.handTarget.x - hand.x, dy = actorState.handTarget.y - hand.y;
      if (Math.hypot(dx, dy) > 8) aim = { x: dx, y: dy };
    }
    if (Math.hypot(aim.x, aim.y) < 4) aim = { x: facing, y: 0 };
    // Optional explicit aim preference: facing horizontal (flashlight/remote aimed forward)
    const mode = prop.aim || def.aim;
    if (mode === 'facing') aim = { x: facing, y: 0 };
    const fwd = prop.forward || def.forward || [0, -1];
    const fwdAng = Math.atan2(fwd[1], fwd[0]);
    angle = Math.atan2(aim.y, aim.x) - fwdAng;
  }
  if (prop.holdRotate !== undefined) angle += Number(prop.holdRotate) * Math.PI / 180;
  const lx = (grip[0] - 0.5) * w, ly = (grip[1] - 0.5) * h;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const rx = lx * cos - ly * sin, ry = lx * sin + ly * cos;
  const off = prop.holdOffset || (prop.held && prop.held.offset) || [0, 0];
  return {
    x: hand.x - rx + (Number(off[0]) || 0),
    y: hand.y - ry + (Number(off[1]) || 0),
    rotate: angle * 180 / Math.PI,
    visible: true
  };
}

function supportIssue(prop, def, groundY, tol) {
  if (!prop) return null;
  if (prop.background || prop.environment || prop.ui || prop.overlay || prop.allowFloat || prop.floating || prop.mount === 'wall') return null;
  if (prop.heldBy || prop.held) return null;
  if (prop.resolvedSupport && (prop.resolvedSupport.type === 'interaction' || prop.resolvedSupport.type === 'air')) return null;
  if (prop.resolvedSupport) {
    if (prop.resolvedSupport.type === 'ground') {
      const dims = propDims(prop, def);
      const bottom = prop.y + dims.h / 2;
      if (bottom < groundY - (tol || 70)) return { code: 'floating_prop', message: 'grounded prop is above the floor', bottom: Math.round(bottom), groundY: Math.round(groundY) };
    }
    return null;
  }
  const dims = propDims(prop, def);
  const bottom = prop.y + dims.h / 2;
  if (bottom < groundY - (tol || 70)) return { code: 'unsupported_prop', message: 'prop is not resting on the ground, a shelf, a wall or a hand', bottom: Math.round(bottom), groundY: Math.round(groundY) };
  return null;
}

module.exports = { resolveSupports, isHeldAt, holderId, heldPropTransform, propDims, supportIssue, GROUNDED_KINDS, WALL_KINDS };
