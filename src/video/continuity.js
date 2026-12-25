'use strict';

const util = require('./util');

function appearanceOf(actor) {
  const s = actor.start || actor.base || {};
  return {
    castId: actor.castId || actor.id,
    height: s.height || actor.height || 360,
    accessories: s.accessories || actor.accessories || { scarf: false, hair: true, bag: false },
    color: actor.color || null
  };
}

function validateContinuity(scenes) {
  const errors = [];
  const warnings = [];
  const cast = {};
  const ledger = [];
  let previousOut = null;

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const actors = (scene.actors || []).map((a) => ({ id: a.id, castId: a.castId, ...appearanceOf(a) }));
    for (const a of actors) {
      if (!cast[a.castId]) cast[a.castId] = a;
      else {
        const existing = cast[a.castId];
        if (Math.abs(existing.height - a.height) > 2) {
          errors.push({ code: 'cast_identity_mismatch', sceneId: scene.id, castId: a.castId, field: 'height', expected: existing.height, actual: a.height });
        }
        const accE = existing.accessories || {};
        const accA = a.accessories || {};
        for (const key of ['scarf', 'hair', 'bag']) {
          if (accE[key] !== undefined && accA[key] !== undefined && accE[key] !== accA[key]) {
            warnings.push({ code: 'cast_accessory_change', sceneId: scene.id, castId: a.castId, field: key, expected: accE[key], actual: accA[key] });
          }
        }
      }
    }
    const out = scene.continuity && scene.continuity.out ? scene.continuity.out : null;
    const kin = scene.continuity && scene.continuity.in ? scene.continuity.in : null;
    if (kin && previousOut) {
      if (kin.location && previousOut.location && kin.location !== previousOut.location && !(scene.continuity && scene.continuity.allowLocationJump)) {
        warnings.push({ code: 'location_jump', sceneId: scene.id, from: previousOut.location, to: kin.location });
      }
      for (const expected of kin.actors || []) {
        const prev = (previousOut.actors || []).find((a) => a.id === expected.id || a.castId === expected.castId);
        if (prev && expected.x !== undefined && Math.abs(prev.x - expected.x) > 320) {
          warnings.push({ code: 'actor_handoff_jump', sceneId: scene.id, actorId: expected.id, from: prev.x, to: expected.x });
        }
      }
    }
    if (previousOut && scene.transitionIn && ['matchCut', 'pushMatch', 'carry'].includes(scene.transitionIn.type) && !kin) {
      warnings.push({ code: 'transition_without_handoff', sceneId: scene.id, transition: scene.transitionIn.type });
    }
    ledger.push({ sceneId: scene.id, actors: actors.map((a) => ({ castId: a.castId, height: a.height, accessories: a.accessories })), out });
    previousOut = out;
  }
  return { ok: errors.length === 0, errors, warnings, ledger, cast };
}

function propagateContinuity(scenes) {
  const out = util.clone(scenes);
  let prev = null;
  for (const scene of out) {
    scene.continuity = scene.continuity || {};
    if (!scene.continuity.in && prev) scene.continuity.in = { actors: prev.actors || [], props: prev.props || [], location: prev.location };
    const actorsOut = (scene.actors || []).map((a) => {
      const s = a.start || {};
      let x = s.x;
      let y = s.y;
      let pose = s.pose || 'stand';
      for (const act of (a.actions || []).concat((scene.beats || []).filter((b) => b.kind === 'action' && (b.actor === a.id || b.actorId === a.id) && b.action).map((b) => ({ at: b.at, dur: b.dur, action: b.action, params: b.params })))) {
        if (['walkTo', 'runTo', 'sneakTo'].includes(act.action) && act.params && act.params.x !== undefined) x = act.params.x;
        if (act.action === 'sit') pose = 'sit';
        if (act.action === 'stand') pose = 'stand';
      }
      return { id: a.id, castId: a.castId, x, y, pose };
    });
    const propsOut = (scene.props || []).map((p) => ({ id: p.id, kind: p.kind, x: p.x, y: p.y }));
    scene.continuity.out = { actors: actorsOut, props: propsOut, location: scene.setting || 'stage', motif: scene.motif || null };
    prev = scene.continuity.out;
  }
  return out;
}

module.exports = { validateContinuity, propagateContinuity, appearanceOf };
