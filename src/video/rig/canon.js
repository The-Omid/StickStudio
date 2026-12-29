'use strict';

// Versioned character canon. Hands are simple rounded mitten ends with no
// visible fingers by default; the finger system stays available as an explicit
// opt-in for future finger-capable character models.

const CHARACTER_CANON_VERSION = 2;

const HAND_STYLES = ['simple', 'fingers'];
const DEFAULT_HAND_STYLE = 'simple';
const SIMPLE_HAND_POSES = ['simple', 'relaxed'];
const FINGER_HAND_POSES = ['open', 'fist', 'grip', 'point', 'palmOut'];
const ALL_HAND_POSES = SIMPLE_HAND_POSES.concat(FINGER_HAND_POSES);

function handStyleOf(actor) {
  const s = (actor && (actor.start || actor.base)) || {};
  const raw = s.handStyle || (actor && actor.handStyle) || (actor && actor.hand_style) || DEFAULT_HAND_STYLE;
  return HAND_STYLES.includes(raw) ? raw : DEFAULT_HAND_STYLE;
}

function supportsFingers(actor) {
  return handStyleOf(actor) === 'fingers';
}

function normalizeHandStyle(value) {
  return HAND_STYLES.includes(value) ? value : null;
}

function isFingerPose(value) {
  return FINGER_HAND_POSES.includes(value);
}

function allowedHandPosesFor(actor) {
  return supportsFingers(actor) ? ALL_HAND_POSES.slice() : SIMPLE_HAND_POSES.slice();
}

module.exports = {
  CHARACTER_CANON_VERSION,
  HAND_STYLES,
  DEFAULT_HAND_STYLE,
  SIMPLE_HAND_POSES,
  FINGER_HAND_POSES,
  ALL_HAND_POSES,
  handStyleOf,
  supportsFingers,
  normalizeHandStyle,
  isFingerPose,
  allowedHandPosesFor
};
