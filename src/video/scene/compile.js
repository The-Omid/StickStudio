'use strict';

const util = require('../util');
const dsl = require('./dsl');
const actionsReg = require('../registry/actions');
const propsReg = require('../registry/props');
const timing = require('../timing');

class SceneCompileError extends Error {
  constructor(sceneId, errors) {
    super('Scene compile failed for ' + sceneId + ': ' + errors.map((e) => e.code + ' ' + (e.message || '')).join('; '));
    this.name = 'SceneCompileError';
    this.sceneId = sceneId;
    this.errors = errors;
  }
}

function targetPoint(scene, params, actor, anchors) {
  const p = params || {};
  if (typeof p.x === 'number' && typeof p.y === 'number') return { x: p.x, y: p.y };
  if (p.target) {
    const prop = (scene.props || []).find((pr) => pr.id === p.target);
    if (prop) {
      if (typeof p.x === 'number') return { x: p.x, y: prop.y };
      const a = anchors && anchors[p.target] ? anchors[p.target] : propsReg.anchor(prop, 'hand');
      return { x: a.x, y: a.y };
    }
    const other = (scene.actors || []).find((a) => a.id === p.target);
    if (other) {
      const s = other.start || {};
      return { x: s.x + 40, y: (s.y || 760) - (other.height || 360) * 0.7 };
    }
  }
  if (typeof p.x === 'number') return { x: p.x, y: actor ? (actor.start.y - (actor.height || 360) * 0.6) : 540 };
  return null;
}

function buildAnchors(scene) {
  const anchors = {};
  for (const prop of scene.props || []) anchors[prop.id] = propsReg.anchor(prop, 'hand');
  return anchors;
}

function resolveActions(scene, options) {
  const anchors = buildAnchors(scene);
  const actorActions = {};
  for (const actor of scene.actors) actorActions[actor.id] = [];
  const extraPropActions = {};
  const reachIssues = [];
  const compiledTargets = [];

  for (const actor of scene.actors) {
    for (const a of actor.actions || []) {
      actorActions[actor.id].push({
        at: a.at || 0, dur: a.dur || 1, action: a.action, params: util.clone(a.params || {}),
        beatId: a.beatId || null, description: a.description || ''
      });
    }
  }

  const sortedBeats = scene.beats.slice().sort((a, b) => a.at - b.at);
  for (const beat of sortedBeats) {
    if (beat.kind === 'action' || beat.kind === 'contact') {
      if (!beat.action || !actionsReg.has(beat.action)) continue;
      const actorId = beat.actor || beat.actorId || (beat.params && beat.params.actor);
      if (!actorActions[actorId]) continue;
      const params = util.clone(beat.params || {});
      actorActions[actorId].push({
        at: beat.at, dur: beat.dur, action: beat.action, params,
        beatId: beat.id, description: beat.description || '',
        protected: Boolean(beat.protected || actionsReg.isProtected(beat.action)),
        intentional_repeat: Boolean(beat.intentional_repeat), continuous_action: Boolean(beat.continuous_action)
      });
    }
  }

  // Resolve targets and sequential pre-state in chronological order.
  for (const actor of scene.actors) {
    const height = (actor.start && actor.start.height) || actor.height || 360;
    const list = actorActions[actor.id].sort((a, b) => a.at - b.at);
    let sx = (actor.start && actor.start.x) !== undefined ? actor.start.x : 640;
    let sy = (actor.start && actor.start.y) !== undefined ? actor.start.y : 760;
    let facing = (actor.start && actor.start.facing) === -1 ? -1 : 1;
    let pose = (actor.start && actor.start.pose) || 'stand';
    const timelineSpan = [];

    for (const a of list) {
      const p = a.params;
      p.fromX = sx;
      p.fromY = sy;
      if (a.action === 'enter') {
        if (p.x === undefined) p.x = sx;
        if (p.y === undefined) p.y = sy;
        if (p.from === undefined) p.from = facing === 1 ? 'left' : 'right';
        facing = p.x >= (p.from === 'left' ? -220 : 2140) ? 1 : -1;
        sx = p.x;
      } else if (a.action === 'walkTo' || a.action === 'runTo' || a.action === 'sneakTo') {
        if (p.x === undefined) {
          const tgt = targetPoint(scene, p, actor, anchors);
          if (tgt) p.x = tgt.x;
        }
        if (p.x !== undefined) {
          if (!p.keepFacing) facing = p.x >= sx ? 1 : -1;
          sx = p.x;
        }
        if (p.y !== undefined) sy = p.y;
      } else if (a.action === 'stepBack') {
        if (p.dx === undefined) p.dx = -0.22 * height * facing;
        sx = sx + p.dx;
      } else if (a.action === 'exit') {
        if (p.to === undefined) p.to = facing === 1 ? 'right' : 'left';
        sx = p.to === 'left' ? -240 : 2160;
      } else if (a.action === 'turn') {
        p.fromFacing = facing;
        facing = -facing;
      } else if (a.action === 'jump') {
        if (p.x !== undefined) sx = p.x;
        if (p.height === undefined) p.height = height * 0.26;
      } else if (a.action === 'fall') {
        if (p.x !== undefined) sx = p.x;
        if (p.toY === undefined) p.toY = sy;
        sy = p.toY;
      } else if (a.action === 'sit') {
        pose = 'sit';
      } else if (a.action === 'stand') {
        pose = 'stand';
      } else {
        const tgtActions = ['point', 'reach', 'lookAt', 'grab', 'place', 'press', 'open', 'close', 'push', 'pull', 'throw', 'write', 'draw', 'gesture'];
        const tgt = targetPoint(scene, p, actor, anchors);
        if (tgt) { p.x = tgt.x; p.y = tgt.y; }
        if (a.action === 'gesture' && p.style === 'offer' && tgt) { p.x = tgt.x; p.y = tgt.y; }
        if (['grab', 'place', 'press', 'push', 'pull', 'open', 'close'].includes(a.action) && p.target) {
          const propId = p.target;
          const prop = (scene.props || []).find((pr) => pr.id === propId);
          if (prop) {
            const anchor = propsReg.anchor(prop, 'hand');
            if (a.action === 'push' || a.action === 'pull') {
              if (p.dx === undefined) p.dx = (a.action === 'push' ? 1 : -1) * facing * 120;
              const ex = prop.x + p.dx;
              extraPropActions[propId] = extraPropActions[propId] || [];
              extraPropActions[propId].push({ at: a.at, dur: a.dur, action: 'moveTo', params: { x: ex, y: prop.y } });
            }
            if (a.action === 'press') {
              extraPropActions[propId] = extraPropActions[propId] || [];
              extraPropActions[propId].push({ at: a.at + a.dur * 0.35, dur: 0.5, action: 'pulse', params: { amount: 0.14 } });
              extraPropActions[propId].push({ at: a.at + a.dur * 0.45, dur: 0.4, action: 'open', params: {} });
            }
            if (a.action === 'grab') {
              extraPropActions[propId] = extraPropActions[propId] || [];
              extraPropActions[propId].push({ at: a.at + a.dur * 0.8, dur: 0.4, action: 'highlight', params: {} });
            }
            const shoulder = { x: sx + facing * height * 0.07, y: sy - height * (0.72 + (pose === 'sit' ? -0.23 : 0)) };
            const maxReach = (0.16 + 0.15) * height * 0.98;
            const dist = Math.hypot(anchor.x - shoulder.x, anchor.y - shoulder.y);
            if (['grab', 'place', 'press', 'push', 'pull', 'open', 'close'].includes(a.action) && dist > maxReach + 8) {
              reachIssues.push({
                code: 'contact_unreachable', sceneId: scene.id, beatId: a.beatId, actorId: actor.id, propId,
                action: a.action, distance: Math.round(dist), maxReach: Math.round(maxReach)
              });
            }
          }
        }
        compiledTargets.push({ actorId: actor.id, beatId: a.beatId, action: a.action, x: p.x, y: p.y });
      }
      timelineSpan.push({ at: a.at, end: a.at + a.dur, action: a.action });
    }
  }

  return { actorActions, extraPropActions, reachIssues, compiledTargets };
}

function resolvePropActions(scene, extraPropActions) {
  const result = [];
  for (const prop of scene.props || []) {
    const base = util.clone(prop);
    base.actions = (base.actions || []).concat(extraPropActions[prop.id] || []);
    for (const beat of scene.beats) {
      if (beat.kind === 'prop') {
        const pid = beat.target || beat.propId || (beat.params && beat.params.target);
        if (pid === prop.id && beat.action) {
          base.actions.push({ at: beat.at, dur: beat.dur, action: beat.action, params: util.clone(beat.params || {}), beatId: beat.id });
        }
      }
    }
    for (const beat of scene.beats) {
      if (beat.kind === 'action' && ['show', 'hide', 'moveTo', 'pulse', 'highlight', 'transform', 'fill', 'countTo', 'open', 'close'].includes(beat.action)) {
        if (beat.target === prop.id || (beat.params && beat.params.target === prop.id)) {
          base.actions.push({ at: beat.at, dur: beat.dur, action: beat.action, params: util.clone(beat.params || {}), beatId: beat.id });
        }
      }
      if (beat.kind === 'action' && beat.action === 'show' && beat.params && beat.params.target === prop.id && base.at === undefined) {
        base.at = beat.at;
      }
    }
    base.actions.sort((a, b) => a.at - b.at);
    if (base.w === undefined || base.h === undefined) {
      const def = propsReg.get(base.kind);
      base.w = base.w || def.w;
      base.h = base.h || def.h;
    }
    if (base.x === undefined) base.x = 1180;
    if (base.y === undefined) base.y = 560;
    result.push(base);
  }
  return result;
}

function buildCamera(scene, cameraBeats, anchors, props) {
  const W = 1920;
  const H = 1080;
  const cam = scene.camera || {};
  const start = Object.assign({ x: W / 2, y: H / 2, zoom: 1 }, cam.start || {});
  const keys = [];
  for (const k of cam.keyframes || cam.keys || []) {
    keys.push({
      at: k.at || 0,
      x: k.x === undefined ? start.x : k.x,
      y: k.y === undefined ? start.y : k.y,
      zoom: k.zoom === undefined ? start.zoom : k.zoom,
      ease: k.ease || 'easeInOutCubic'
    });
  }
  for (const beat of cameraBeats) {
    if (beat.action === 'cameraTo' || beat.action === 'focusOn') {
      const p = beat.params || {};
      let x = p.x;
      let y = p.y;
      if (beat.action === 'focusOn' && p.target) {
        const prop = props.find((pr) => pr.id === p.target);
        if (prop) { x = prop.x; y = prop.y; }
        else if (anchors[p.target]) { x = anchors[p.target].x; y = anchors[p.target].y; }
      }
      keys.push({
        at: beat.at,
        x: x === undefined ? start.x : x,
        y: y === undefined ? start.y : y,
        zoom: p.zoom === undefined ? (beat.action === 'focusOn' ? 1.3 : 1.1) : p.zoom,
        ease: p.ease || 'easeInOutCubic'
      });
    }
  }
  keys.sort((a, b) => a.at - b.at);
  if (!keys.length && cam.auto !== false) {
    keys.push({ at: 0, x: start.x, y: start.y, zoom: start.zoom, ease: 'linear' });
    keys.push({ at: scene.duration, x: start.x, y: start.y, zoom: start.zoom * 1.035, ease: 'easeInOutSine' });
  }
  return { start, keyframes: keys };
}

function buildEffects(scene) {
  const out = [];
  for (const fx of scene.effects || []) out.push(Object.assign({ at: 0, dur: 1.2 }, fx));
  for (const beat of scene.beats) {
    if (beat.kind === 'effect' || (beat.kind === 'action' && ['particles', 'speedLines', 'impact', 'glow', 'drawStroke'].includes(beat.action))) {
      const p = beat.params || {};
      out.push(Object.assign({ type: beat.action, at: beat.at, dur: beat.dur }, p, { seed: beat.id ? util.hashString(beat.id) : 1 }));
    }
  }
  return out;
}

function buildContinuity(compiled, scene) {
  const actorsOut = [];
  for (const actor of compiled.actors) {
    let x = actor.start.x;
    let y = actor.start.y;
    let facing = actor.start.facing || 1;
    let pose = actor.start.pose || 'stand';
    for (const a of actor.actions) {
      const p = a.params || {};
      if (a.action === 'walkTo' || a.action === 'runTo' || a.action === 'sneakTo' || a.action === 'enter') {
        if (p.x !== undefined) x = p.x;
        if (p.y !== undefined) y = p.y;
        if (!p.keepFacing && p.x !== undefined) facing = p.x >= (p.fromX === undefined ? x : p.fromX) ? 1 : -1;
      } else if (a.action === 'exit') {
        x = p.to === 'left' ? -240 : 2160;
      } else if (a.action === 'sit') pose = 'sit';
      else if (a.action === 'stand') pose = 'stand';
      else if (a.action === 'jump' && p.x !== undefined) x = p.x;
      else if (a.action === 'fall' && p.toY !== undefined) y = p.toY;
    }
    actorsOut.push({ id: actor.id, castId: actor.castId, x, y, facing, pose, accessories: actor.accessories || null });
  }
  const propsOut = (compiled.props || []).map((p) => {
    let x = p.x;
    let y = p.y;
    let lit = Boolean(p.lit);
    for (const a of p.actions || []) {
      const q = a.params || {};
      if (a.action === 'moveTo') {
        x = q.x === undefined ? x : q.x;
        y = q.y === undefined ? y : q.y;
      }
      if (a.action === 'open') lit = true;
      if (a.action === 'close') lit = false;
    }
    return { id: p.id, kind: p.kind, x, y, lit };
  });
  return {
    in: scene.continuity && scene.continuity.in ? scene.continuity.in : null,
    out: { actors: actorsOut, props: propsOut, location: compiled.setting, motif: scene.motif || null }
  };
}

function compileScene(input, options) {
  const opts = options || {};
  const fps = opts.fps || 30;
  const width = opts.width || 1920;
  const height = opts.height || 1080;
  let scene = dsl.normalizeScene(input);
  let check = dsl.validateScene(scene);
  if (!check.ok) {
    const onlyRepetition = check.errors.every((e) => e.code === 'repeated_gesture');
    if (onlyRepetition) {
      const repaired = dsl.repairRepetition(scene);
      if (repaired.repairs > 0) {
        scene = repaired.scene;
        check = dsl.validateScene(scene);
      }
    }
    if (!check.ok) throw new SceneCompileError(scene.id, check.errors);
  }

  const anchors = buildAnchors(scene);
  const resolved = resolveActions(scene, opts);
  const props = resolvePropActions(scene, resolved.extraPropActions);
  const cameraBeats = scene.beats.filter((b) => b.kind === 'camera' || (b.kind === 'stage' && ['cameraTo', 'focusOn'].includes(b.action)));
  const camera = buildCamera(scene, cameraBeats, anchors, props);
  const effects = buildEffects(scene);
  const actors = scene.actors.map((actor) => {
    const start = Object.assign({ facing: 1, pose: 'stand', expression: 'neutral', height: 360, scale: 1, z: 5, visible: true }, actor.start || {});
    start.height = start.height || actor.height || 360;
    return {
      id: actor.id, castId: actor.castId, role: actor.role || 'lead',
      start, actions: (resolved.actorActions[actor.id] || []).sort((a, b) => a.at - b.at),
      accessories: actor.accessories || start.accessories || { scarf: true, hair: true, bag: false },
      z: start.z,
      color: actor.color || null,
      seed: actor.seed === undefined ? (util.hashString(actor.id) % 1000) : actor.seed
    };
  });
  const text = scene.text.map((cue) => Object.assign({}, cue, {
    start: util.clamp(cue.start, 0, scene.duration),
    end: util.clamp(cue.end, 0.1, scene.duration)
  })).sort((a, b) => a.start - b.start);
  const presentation = scene.presentation.map((item) => Object.assign({}, item)).sort((a, b) => (a.at || 0) - (b.at || 0));

  const compiled = {
    schemaVersion: 1,
    sceneId: scene.id,
    id: scene.id,
    chapterId: scene.chapterId,
    chapterNumber: scene.chapterNumber,
    chapterTitle: scene.chapterTitle || '',
    title: scene.title,
    summary: scene.summary,
    setting: scene.setting,
    mood: scene.mood,
    archetype: scene.archetype || 'character-stage',
    seed: scene.seed,
    duration: scene.duration,
    fps,
    frames: Math.max(1, Math.round(scene.duration * fps)),
    width,
    height,
    camera,
    actors,
    props,
    beats: scene.beats.slice().sort((a, b) => a.at - b.at),
    text,
    presentation,
    effects,
    transitionIn: scene.transitionIn,
    transitionOut: scene.transitionOut,
    continuity: scene.continuity || {},
    context: scene.context || null,
    layout: scene.layout || null,
    textless: scene.textless === true,
    reachIssues: resolved.reachIssues,
    targets: resolved.compiledTargets,
    warnings: check.warnings,
    chrome: {
      label: opts.chapterTitle || scene.chapterTitle || '',
      progressStart: opts.globalStart || 0,
      progressTotal: opts.totalDuration || scene.duration,
      duration: scene.duration
    }
  };
  compiled.continuity = Object.assign({}, compiled.continuity, { out: buildContinuity(compiled, scene).out });
  return compiled;
}

function compileScenes(scenes, options) {
  const opts = options || {};
  const fps = opts.fps || 30;
  const width = opts.width || 1920;
  const height = opts.height || 1080;
  let cursor = 0;
  const total = scenes.reduce((s, sc) => s + sc.duration, 0);
  const compiled = [];
  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const c = compileScene(sc, Object.assign({}, opts, { fps, width, height, globalStart: cursor, totalDuration: total }));
    c.chrome.progressStart = cursor;
    c.chrome.progressTotal = total;
    c.continuity.in = sc.continuity && sc.continuity.in ? sc.continuity.in : (i > 0 ? compiled[i - 1].continuity.out : null);
    compiled.push(c);
    cursor += c.duration;
  }
  return compiled;
}

module.exports = { SceneCompileError, compileScene, compileScenes, buildAnchors, resolveActions, targetPoint, buildCamera, buildContinuity };
