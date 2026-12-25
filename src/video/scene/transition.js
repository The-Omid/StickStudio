'use strict';

function cut(from, to) {
  return { type: 'cut', from: from, to: to };
}

function fade(from, to, dur) {
  return { type: 'fade', from: from, to: to, dur: dur || 0.4 };
}

function wipe(from, to, options) {
  return Object.assign({ type: 'wipe', from: from, to: to, dur: 0.45, direction: 'left' }, options || {});
}

function matchCut(from, to, anchor) {
  return { type: 'matchCut', from: from, to: to, anchor: anchor || null };
}

function pushMatch(from, to) {
  return { type: 'pushMatch', from: from, to: to, dur: 0.4 };
}

function carry(from, to, propId) {
  return { type: 'carry', from: from, to: to, propId: propId || null };
}

function validateTransition(tr) {
  const errors = [];
  const allowed = ['cut', 'fade', 'wipe', 'matchCut', 'pushMatch', 'carry'];
  if (!tr || !allowed.includes(tr.type)) errors.push({ code: 'transition_invalid', message: 'unknown transition ' + (tr && tr.type) });
  return { ok: errors.length === 0, errors };
}

function resolveTransitionDuration(type, requested) {
  if (type === 'cut') return 0;
  if (type === 'matchCut') return 0.12;
  if (requested !== undefined) return Math.max(0, Math.min(0.8, requested));
  return type === 'fade' ? 0.4 : 0.45;
}

module.exports = { cut, fade, wipe, matchCut, pushMatch, carry, validateTransition, resolveTransitionDuration };
