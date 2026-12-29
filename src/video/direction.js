'use strict';

// Semantic direction layer: a text LLM states intent ("worried, pushes the
// door shut, medium shot") and this deterministic resolver converts it into
// coordinates, beats, camera, lighting, transitions and captions. Explicit
// low-level beats remain an override for advanced use.

const util = require('./util');
const actionsReg = require('./registry/actions');
const expressions = require('./rig/expressions');
const cameraPlan = require('./camera-plan');
const lighting = require('./draw/lighting');
const acting = require('./acting');
const themeLib = require('./theme');
const format = require('./format');
const locations = require('./locations');
const propsReg = require('./registry/props');

const VERB_ACTIONS = {
  notice: 'notice',
  push: 'push',
  pull: 'pull',
  close: 'closeDoor',
  closeDoor: 'closeDoor',
  open: 'open',
  press: 'press',
  block: 'block',
  lift: 'lift',
  carry: 'carry',
  give: 'give',
  take: 'take',
  grab: 'grab',
  place: 'place',
  point: 'point',
  wave: 'wave',
  think: 'think',
  reflect: 'reflect',
  sit: 'sit',
  stand: 'stand',
  jump: 'jumpForJoy',
  jumpForJoy: 'jumpForJoy',
  react: 'react',
  turn: 'turn',
  walk: 'walkTo',
  run: 'runTo',
  sneak: 'sneakTo',
  celebrate: 'celebrate',
  cheer: 'cheer',
  cry: 'cry',
  laugh: 'laugh',
  facepalm: 'facepalm',
  search: 'search',
  write: 'write',
  draw: 'draw',
  hug: 'hug',
  kneel: 'kneel',
  bow: 'bow',
  stretch: 'stretch',
  dance: 'dance',
  idle: 'reflect'
};

const GESTURES = ['explain', 'open', 'wave', 'offer', 'consider'];
const STANCES = ['stand', 'sit', 'crouch', 'kneel', 'lean'];
const LOCOMOTION = ['walk', 'run', 'sneak', 'jump'];
const PROP_INTERACTIONS = ['push', 'pull', 'grab', 'place', 'press', 'open', 'close', 'closeDoor', 'lift', 'carry', 'block', 'give', 'take'];
const GAZES = ['left', 'right', 'up', 'down', 'camera', 'target'];
const CAMERA_MOVES = ['static', 'push', 'pull', 'pan', 'parallax'];
const TRANSITIONS = ['cut', 'fade', 'matchCut', 'wipe'];
const LIGHTING_MOODS = Object.keys(lighting.MOODS);
const SAFE_AREA_PRESETS = ['default', 'phone', 'tight', 'cinematic'];
const handCanon = require('./rig/canon');
const HAND_STYLES = handCanon.HAND_STYLES;

function allowed() {
  return {
    verb: Object.keys(VERB_ACTIONS),
    emotion: expressions.list(),
    gesture: GESTURES.concat(Object.keys(VERB_ACTIONS).filter((v) => actionsReg.has(v))),
    gaze: GAZES,
    stance: STANCES,
    locomotion: LOCOMOTION,
    propInteraction: PROP_INTERACTIONS,
    shot: Object.keys(cameraPlan.SHOT_PRESETS),
    cameraMove: CAMERA_MOVES,
    lightingMood: LIGHTING_MOODS,
    transition: TRANSITIONS,
    beatPhases: acting.BEAT_PHASES,
    safeArea: SAFE_AREA_PRESETS,
    handStyle: HAND_STYLES,
    theme: themeLib.list(),
    aspect: Object.keys(format.FORMATS)
  };
}

function validateDirection(dir, scene) {
  const errors = [];
  const allow = allowed();
  const knownActors = new Set(((scene && scene.actors) || []).map((a) => a && a.id));
  const knownProps = new Set(((scene && scene.props) || []).map((p) => p && p.id));
  if (!dir || typeof dir !== 'object') return [{ code: 'direction_invalid', message: 'direction must be an object' }];
  const checkEnum = (key, value, list, extra) => {
    if (value === undefined || value === null) return;
    if (!list.includes(value)) {
      errors.push({ code: 'direction_unknown_value', path: 'direction.' + key, message: 'unknown ' + key + ' "' + value + '"; allowed: ' + list.join(', ') + (extra ? ' (' + extra + ')' : '') });
    }
  };
  checkEnum('verb', dir.verb, allow.verb);
  checkEnum('emotion', dir.emotion, allow.emotion);
  checkEnum('gesture', dir.gesture, allow.gesture);
  checkEnum('stance', dir.stance, allow.stance);
  checkEnum('locomotion', dir.locomotion, allow.locomotion);
  checkEnum('shot', dir.shot, allow.shot);
  checkEnum('cameraMove', dir.cameraMove, allow.cameraMove);
  checkEnum('lightingMood', dir.lightingMood, allow.lightingMood);
  checkEnum('transition', dir.transition, allow.transition);
  checkEnum('safeArea', dir.safeArea, allow.safeArea);
  checkEnum('theme', dir.theme, allow.theme);
  checkEnum('aspect', dir.aspect, allow.aspect);
  checkEnum('handStyle', dir.handStyle, allow.handStyle);
  if (dir.gaze !== undefined && dir.gaze !== null) {
    if (typeof dir.gaze !== 'string' || (!allow.gaze.includes(dir.gaze) && !knownActors.has(dir.gaze) && !knownProps.has(dir.gaze))) {
      errors.push({ code: 'direction_unknown_value', path: 'direction.gaze', message: 'unknown gaze target "' + dir.gaze + '"; use one of ' + allow.gaze.join(', ') + ' or an existing actor/prop id' });
    }
  }
  if (dir.propInteraction !== undefined && dir.propInteraction !== null) {
    if (typeof dir.propInteraction === 'string') {
      checkEnum('propInteraction', dir.propInteraction, allow.propInteraction);
    } else if (typeof dir.propInteraction === 'object') {
      const pi = dir.propInteraction;
      const interaction = pi.interaction || pi.verb || pi.action;
      checkEnum('propInteraction.interaction', interaction, allow.propInteraction);
      if (!pi.prop || !knownProps.has(pi.prop)) {
        errors.push({ code: 'direction_unknown_value', path: 'direction.propInteraction.prop', message: 'unknown prop "' + (pi.prop || '') + '"; existing props: ' + Array.from(knownProps).join(', ') });
      }
      if (pi.approach !== undefined && !['auto', 'left', 'right', 'front'].includes(pi.approach)) {
        errors.push({ code: 'direction_unknown_value', path: 'direction.propInteraction.approach', message: 'unknown approach "' + pi.approach + '"; allowed: auto, left, right, front' });
      }
    }
  }
  if (dir.character !== undefined && dir.character !== null && scene && ((scene.actors || []).length) && !knownActors.has(dir.character)) {
    errors.push({ code: 'direction_unknown_value', path: 'direction.character', message: 'unknown character "' + dir.character + '"; existing actors: ' + Array.from(knownActors).join(', ') });
  }
  if (dir.beats !== undefined && dir.beats !== null) {
    if (!Array.isArray(dir.beats)) errors.push({ code: 'direction_invalid', path: 'direction.beats', message: 'direction.beats must be an array of phases: ' + allow.beatPhases.join(', ') });
    else for (const b of dir.beats) checkEnum('beats', b, allow.beatPhases);
  }
  if (dir.intensity !== undefined && (typeof dir.intensity !== 'number' || !isFinite(dir.intensity) || dir.intensity < 0.35 || dir.intensity > 1.6)) {
    errors.push({ code: 'direction_invalid', path: 'direction.intensity', message: 'direction.intensity must be a number between 0.35 and 1.6' });
  }
  if (dir.duration !== undefined && dir.duration !== null && dir.duration !== 'auto' && (typeof dir.duration !== 'number' || !isFinite(dir.duration) || dir.duration < 1 || dir.duration > 600)) {
    errors.push({ code: 'direction_invalid', path: 'direction.duration', message: 'direction.duration must be "auto" or seconds between 1 and 600' });
  }
  if (dir.caption !== undefined && dir.caption !== null && typeof dir.caption !== 'string') {
    errors.push({ code: 'direction_invalid', path: 'direction.caption', message: 'direction.caption must be a string' });
  }
  if (dir.emphasis !== undefined && dir.emphasis !== null && !Array.isArray(dir.emphasis)) {
    errors.push({ code: 'direction_invalid', path: 'direction.emphasis', message: 'direction.emphasis must be an array of words/phrases' });
  }
  return errors;
}

function promptVocabulary() {
  const allow = allowed();
  const lines = [];
  lines.push('Semantic direction block (preferred; deterministic resolver computes layout, poses, IK, camera and light):');
  lines.push('scene.direction = {');
  lines.push('  character: "<actor id>", verb: "' + allow.verb.join('|') + '",');
  lines.push('  emotion: "' + allow.emotion.join('|') + '", intensity: 0.35..1.6,');
  lines.push('  gesture: "' + allow.gesture.join('|') + '", gaze: "' + allow.gaze.join('|') + ' | actor/prop id",');
  lines.push('  stance: "' + allow.stance.join('|') + '", locomotion: "' + allow.locomotion.join('|') + '",');
  lines.push('  propInteraction: { prop: "<prop id>", interaction: "' + allow.propInteraction.join('|') + '", approach: "auto|left|right|front" },');
  lines.push('  beats: [' + allow.beatPhases.map((b) => '"' + b + '"').join(', ') + '],');
  lines.push('  shot: "' + allow.shot.join('|') + '", cameraMove: "' + allow.cameraMove.join('|') + '",');
  lines.push('  lightingMood: "' + allow.lightingMood.join('|') + '", transition: "' + allow.transition.join('|') + '",');
  lines.push('  safeArea: "' + allow.safeArea.join('|') + '", theme: "' + allow.theme.join('|') + '", aspect: "' + allow.aspect.join('|') + '", handStyle: "' + allow.handStyle.join('|') + '" (default simple; fingers opt-in only),');
  lines.push('  caption: "verbatim requested text or omit", emphasis: ["whole phrase"], duration: "auto" | seconds');
  lines.push('}');
  return lines.join('\n');
}

function normalizeWords(text) {
  return String(text || '').replace(/[\u064A]/g, '\u06CC').replace(/\u0643/g, '\u06A9').replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

function phaseSchedule(phases) {
  const names = Array.isArray(phases) && phases.length ? phases : ['setup', 'anticipation', 'action', 'contact', 'reaction', 'settle'];
  const ms = {
    setup: 250, anticipation: 200, action: 400, contact: 250, reaction: 350, settle: 400
  };
  const out = [];
  let t = 0;
  for (const name of names) {
    const dur = (ms[name] || 300) / 1000;
    out.push({ phase: name, at: Math.round(t * 1000) / 1000, dur });
    t += dur;
  }
  return out;
}

function propActionFor(interaction) {
  const map = {
    push: 'push', pull: 'pull', grab: 'grab', place: 'place', press: 'press', open: 'open', close: 'closeDoor',
    closeDoor: 'closeDoor', lift: 'lift', carry: 'carry', block: 'block', give: 'give', take: 'take'
  };
  return map[interaction] || 'push';
}

function resolveDirection(inputScene, options) {
  const opts = options || {};
  const scene = inputScene;
  if (!scene || !scene.direction) return scene;
  const dir = scene.direction;
  const errs = validateDirection(dir, scene);
  if (errs.length) {
    const err = new Error('Invalid direction: ' + errs.map((e) => e.message).join('; '));
    err.errors = errs;
    err.code = 'direction_invalid';
    throw err;
  }
  const fingerprint = util.hashString(JSON.stringify(dir));
  if (scene._directionResolved === fingerprint) return scene;

  const W = opts.width || scene.width || 1920;
  const H = opts.height || scene.height || 1080;
  const portrait = H > W * 1.05;
  const theme = themeLib.get(opts.theme || scene.theme || 'midnight-glass');
  const dims = { width: W, height: H };
  const layout = format.themeFor(theme, dims).layout || {};
  const groundY = layout.groundY || Math.round(H * 0.704);
  const safeLeft = layout.safeLeft !== undefined ? layout.safeLeft : (layout.safeX || Math.round(W * 0.05));
  const safeRight = layout.safeRight !== undefined ? layout.safeRight : (layout.safeX || Math.round(W * 0.05));
  const safeTop = layout.safeTop || Math.round(H * 0.05);

  scene.actors = scene.actors || [];
  scene.props = scene.props || [];
  scene.beats = scene.beats || [];
  scene.text = scene.text || [];
  scene.presentation = scene.presentation || [];
  scene.schemaVersion = scene.schemaVersion || 1;
  scene.id = scene.id || 's01';
  scene.chapterId = scene.chapterId || 'ch01';
  scene.title = scene.title || dir.verb || 'Scene';
  scene.summary = scene.summary || scene.title;

  // Remove only beats/cues produced by a previous semantic resolution.
  scene.beats = scene.beats.filter((b) => !(b && b.semanticResolved === true));
  scene.text = scene.text.filter((c) => !(c && c.semanticResolved === true));

  let actor = scene.actors.find((a) => a.id === dir.character) || scene.actors.find((a) => a.role === 'lead') || scene.actors[0];
  if (!actor) {
    const st = format.stageDefaults(dims);
    actor = {
      id: dir.character || 'alex',
      castId: dir.character || 'Alex',
      name: dir.character || 'Alex',
      role: 'lead',
      start: {
        x: Math.round(W * (portrait ? 0.5 : 0.34)),
        y: groundY,
        facing: 1,
        pose: 'stand',
        expression: dir.emotion || 'calm',
        height: st.actorHeight,
        scale: 1,
        z: 5,
        visible: true
      },
      accessories: { scarf: false, hair: true, bag: false }
    };
    scene.actors.push(actor);
  }
  actor.start = actor.start || {};
  if (actor.start.x === undefined) actor.start.x = Math.round(W * (portrait ? 0.5 : 0.34));
  if (actor.start.y === undefined) actor.start.y = groundY;
  if (actor.start.height === undefined) actor.start.height = format.stageDefaults(dims).actorHeight;
  if (actor.start.facing === undefined) actor.start.facing = 1;
  if (actor.start.pose === undefined) actor.start.pose = 'stand';
  if (dir.emotion) actor.start.expression = dir.emotion;
  if (dir.handStyle) actor.start.handStyle = dir.handStyle;

  const Hact = actor.start.height;
  let facing = actor.start.facing === -1 ? -1 : 1;
  let actorX = actor.start.x;
  let actorY = actor.start.y;
  let cursor = 0.25;
  const beats = [];
  let seq = 0;
  const addBeat = (kind, action, params, dur, description, extra) => {
    const b = Object.assign({
      id: scene.id + '-dir-' + (++seq),
      at: Math.round(cursor * 1000) / 1000,
      dur: Math.round(dur * 1000) / 1000,
      kind,
      actor: actor.id,
      action,
      params: params || {},
      description: description || (actor.id + ' ' + action),
      semanticResolved: true
    }, extra || {});
    if (!b.description || b.description.length < 3) b.description = actor.id + ' ' + action;
    scene.beats.push(b);
    beats.push(b);
    cursor += b.dur;
    return b;
  };

  // Locomotion / approach
  const pi = dir.propInteraction && typeof dir.propInteraction === 'object' ? dir.propInteraction : null;
  let targetProp = pi && pi.prop ? scene.props.find((p) => p.id === pi.prop) : null;
  let anchor = null;
  let approachX = actorX;
  if (targetProp) {
    anchor = propsReg.anchor(targetProp, 'hand');
    const dx = anchor.x - actorX;
    facing = Math.abs(dx) < Hact * 0.08 ? facing : (dx >= 0 ? 1 : -1);
    if (pi.approach === 'left') facing = 1;
    else if (pi.approach === 'right') facing = -1;
    const shoulderY = actorY - Hact * 0.72;
    const dy = Math.abs(anchor.y - shoulderY);
    const maxReach = Hact * 0.29;
    const usableX = Math.sqrt(Math.max(1, maxReach * maxReach - Math.min(dy, maxReach * 0.98) ** 2));
    const standOff = Math.min(Hact * 0.19, Math.max(Hact * 0.07, usableX - Hact * 0.04));
    const allowedReach = Math.min(maxReach, usableX + Hact * 0.02);
    const dist = Math.hypot(anchor.x - (actorX + facing * Hact * 0.018), anchor.y - shoulderY);
    if (dist > allowedReach) {
      approachX = util.clamp(anchor.x - facing * standOff, safeLeft + Hact * 0.2, W - safeRight - Hact * 0.2);
      const travelAction = dir.locomotion === 'run' ? 'runTo' : (dir.locomotion === 'sneak' ? 'sneakTo' : 'walkTo');
      addBeat('action', travelAction, { x: Math.round(approachX), y: actorY }, 1.0, actor.id + ' approaches ' + targetProp.id, { travelApproach: true });
      actorX = approachX;
    }
    actor.start.facing = facing;
  } else if (dir.locomotion && ['walk', 'run', 'sneak'].includes(dir.locomotion)) {
    const act = dir.locomotion === 'run' ? 'runTo' : (dir.locomotion === 'sneak' ? 'sneakTo' : 'walkTo');
    const span = W * (portrait ? 0.35 : 0.22);
    const destX = util.clamp(actorX + facing * span, safeLeft + Hact * 0.2, W - safeRight - Hact * 0.2);
    addBeat('action', act, { x: Math.round(destX), y: actorY }, 1.0, actor.id + ' ' + dir.locomotion + 's across the stage');
    actorX = destX;
  }

  // Stance
  if (dir.stance && ['sit', 'stand', 'crouch', 'kneel', 'lean'].includes(dir.stance)) {
    const poseMap = { sit: 'sit', stand: 'stand', crouch: 'crouch', kneel: 'kneel', lean: 'lean' };
    const act = poseMap[dir.stance];
    if (!(act === 'stand' && (actor.start.pose || 'stand') === 'stand' && !beats.length)) {
      addBeat('action', act, act === 'lean' ? { amount: 0.14 * acting.clampIntensity(dir.intensity) } : {}, 0.8, actor.id + ' takes a ' + dir.stance + ' stance');
    }
  }

  // Main verb / prop interaction / locomotion jump
  const phase = phaseSchedule(dir.beats);
  const actionStart = Math.max(cursor, phase.find((p) => p.phase === 'action') ? phase.find((p) => p.phase === 'action').at : cursor);
  const settleEnd = phase[phase.length - 1].at + phase[phase.length - 1].dur;
  const intensity = acting.clampIntensity(dir.intensity);
  const verbAction = dir.verb ? VERB_ACTIONS[dir.verb] : null;
  const interaction = pi ? (pi.interaction || pi.verb || pi.action) : null;
  const mainActionName = interaction ? propActionFor(interaction) : verbAction;
  if (mainActionName) {
    const params = {};
    if (targetProp) params.target = targetProp.id;
    if (intensity !== 1) params.intensity = intensity;
    if (dir.emotion && ['react', 'celebrate', 'cheer', 'cry', 'laugh', 'facepalm'].includes(mainActionName)) params.expression = dir.emotion;
    if (mainActionName === 'gesture' && dir.gesture) params.style = dir.gesture;
    if (mainActionName === 'walkTo' || mainActionName === 'runTo' || mainActionName === 'sneakTo') {
      const span = W * (portrait ? 0.3 : 0.18);
      params.x = util.clamp(actorX + facing * span, safeLeft + Hact * 0.2, W - safeRight - Hact * 0.2);
      params.y = actorY;
    }
    if (dir.verb === 'jump' || dir.verb === 'jumpForJoy' || mainActionName === 'jumpForJoy') {
      params.height = Hact * 0.34 * intensity;
    }
    cursor = Math.max(cursor, actionStart);
    let dur = 0.9;
    if (['push', 'pull', 'block', 'closeDoor', 'lift', 'carry'].includes(mainActionName)) dur = 1.1;
    else if (['notice', 'react', 'gesture', 'think', 'reflect'].includes(mainActionName)) dur = 1.1;
    else if (mainActionName === 'jumpForJoy') dur = 1.1;
    else if (mainActionName === 'sit' || mainActionName === 'stand') dur = 0.8;
    if (targetProp && ['push', 'pull'].includes(mainActionName)) {
      const sign = facing;
      params.dx = Math.round(sign * (targetProp.w || 160) * 0.22 * intensity);
    }
    addBeat(mainActionName === 'closeDoor' ? 'contact' : 'action', mainActionName, params, dur, actor.id + (dir.verb ? ' ' + dir.verb + 's' : ' acts') + (targetProp ? ' with ' + targetProp.id : ''));
    // Let the prop visually respond.
    if (targetProp) {
      if (mainActionName === 'closeDoor') targetProp.actions = (targetProp.actions || []).concat([{ at: Math.round((cursor - dur * 0.45) * 1000) / 1000, dur: 0.5, action: 'close', params: {} }]);
      else if (mainActionName === 'block') targetProp.actions = (targetProp.actions || []).concat([{ at: Math.round((cursor - dur * 0.3) * 1000) / 1000, dur: 0.5, action: 'close', params: {} }]);
      else if (mainActionName === 'open') targetProp.actions = (targetProp.actions || []).concat([{ at: Math.round((cursor - dur * 0.5) * 1000) / 1000, dur: 0.5, action: 'open', params: {} }]);
    }
  } else if (dir.locomotion === 'jump') {
    addBeat('action', 'jumpForJoy', { height: Hact * 0.24 * intensity, intensity }, 1.1, actor.id + ' jumps for joy');
  }

  // Gesture overlay (if verb wasn't the gesture itself)
  if (dir.gesture && dir.gesture !== dir.verb) {
    if (GESTURES.includes(dir.gesture)) {
      addBeat('action', 'gesture', { style: dir.gesture, intensity }, 1.0, actor.id + ' gestures: ' + dir.gesture);
    } else if (VERB_ACTIONS[dir.gesture] && VERB_ACTIONS[dir.gesture] !== mainActionName) {
      addBeat('action', VERB_ACTIONS[dir.gesture], { intensity, ...(targetProp ? { target: targetProp.id } : {}) }, 0.9, actor.id + ' ' + dir.gesture + 's');
    }
  }

  // Gaze
  if (dir.gaze) {
    const gp = {};
    if (dir.gaze === 'camera') {
      gp.x = Math.round(W / 2); gp.y = Math.round(H * 0.42);
    } else if (dir.gaze === 'left') {
      gp.x = Math.round(actorX - Hact * 0.7); gp.y = Math.round(actorY - Hact * 0.8);
    } else if (dir.gaze === 'right') {
      gp.x = Math.round(actorX + Hact * 0.7); gp.y = Math.round(actorY - Hact * 0.8);
    } else if (dir.gaze === 'up') {
      gp.x = Math.round(actorX); gp.y = Math.round(actorY - Hact * 1.2);
    } else if (dir.gaze === 'down') {
      gp.x = Math.round(actorX); gp.y = Math.round(actorY - Hact * 0.25);
    } else if (dir.gaze === 'target') {
      if (targetProp) gp.target = targetProp.id;
      else { gp.x = Math.round(actorX + facing * Hact * 0.6); gp.y = Math.round(actorY - Hact * 0.7); }
    } else {
      gp.target = dir.gaze;
    }
    addBeat('action', 'lookAt', gp, 0.7, actor.id + ' looks ' + dir.gaze);
  }

  // Emotion reaction after the main action
  if (dir.emotion && beats.length) {
    const hasExpressionBeat = beats.some((b) => ['react', 'smile', 'frown', 'grieve', 'cheer', 'celebrate', 'cry', 'laugh', 'tremble', 'notice'].includes(b.action));
    if (!hasExpressionBeat) {
      addBeat('action', 'react', { expression: dir.emotion, intensity }, 0.9, actor.id + ' reacts (' + dir.emotion + ')');
    }
  }

  // Caption (requested text only; never duplicate an existing on-screen phrase)
  let captionEnd = 0;
  if (typeof dir.caption === 'string' && dir.caption.trim()) {
    const caption = dir.caption.trim();
    const norm = normalizeWords(caption);
    const exists = scene.text.some((c) => normalizeWords(c.text) === norm) || scene.presentation.some((p) => normalizeWords([p.title, p.text, p.body].filter(Boolean).join(' ')) === norm);
    if (!exists) {
      const chars = caption.replace(/\s+/g, '').length;
      const hold = Math.max(1.2, chars / 15);
      const start = 0.4;
      const end = Math.round((start + hold + 0.35) * 100) / 100;
      scene.text.push({
        id: scene.id + '-dir-caption',
        lang: /[\u0600-\u06FF]/.test(caption) ? 'fa' : 'en',
        text: caption,
        role: 'explanation',
        start,
        end,
        emphasis: Array.isArray(dir.emphasis) ? dir.emphasis : [],
        layout: 'auto',
        semanticResolved: true
      });
      captionEnd = end;
    }
  }

  // Camera
  scene.camera = scene.camera || {};
  if (dir.shot) {
    const shot = { id: 'dir-shot-1', shot: dir.shot, at: 0.1, move: 0.8, target: dir.shot === 'wide' ? null : actor.id, follow: true, ease: 'easeInOutSine' };
    if (dir.shot === 'twoShot' || dir.shot === 'group') { shot.target = 'all'; delete shot.follow; }
    scene.camera.shots = [shot];
    delete scene.camera.keyframes;
  }
  if (dir.cameraMove) {
    if (dir.cameraMove === 'static') {
      scene.camera.auto = false;
      if (!dir.shot) delete scene.camera.shots;
    } else if (!dir.shot) {
      const dur = scene.duration || 6;
      const cx = Math.round(W / 2);
      const cy = Math.round(H * 0.5);
      if (dir.cameraMove === 'push' || dir.cameraMove === 'parallax') {
        scene.camera.keyframes = [{ at: 0, x: cx, y: cy, zoom: 1, ease: 'linear' }, { at: dur, x: cx, y: cy, zoom: 1.05, ease: 'easeInOutSine' }];
      } else if (dir.cameraMove === 'pull') {
        scene.camera.keyframes = [{ at: 0, x: cx, y: cy, zoom: 1.06, ease: 'linear' }, { at: dur, x: cx, y: cy, zoom: 1, ease: 'easeInOutSine' }];
      } else if (dir.cameraMove === 'pan') {
        scene.camera.keyframes = [{ at: 0, x: cx - 30, y: cy, zoom: 1.02, ease: 'linear' }, { at: dur, x: cx + 30, y: cy, zoom: 1.02, ease: 'easeInOutSine' }];
      }
    }
  }

  // Lighting, transition, safe area preset
  if (dir.lightingMood) scene.lighting = { mood: dir.lightingMood, key: lighting.resolveLight(theme, null).key };
  if (dir.transition) {
    const type = dir.transition === 'matchCut' ? 'cut' : dir.transition;
    scene.transitionIn = { type, dur: type === 'cut' ? 0 : 0.35, matchCut: dir.transition === 'matchCut' };
    scene.transitionOut = { type, dur: type === 'cut' ? 0 : 0.28 };
  }
  if (dir.safeArea) scene.safeArea = dir.safeArea;
  if (dir.theme) scene.theme = dir.theme;
  if (dir.aspect) scene.aspect = dir.aspect;

  // Duration (automatic timing)
  let maxEnd = 0;
  for (const b of scene.beats) maxEnd = Math.max(maxEnd, (b.at || 0) + (b.dur || 0));
  for (const c of scene.text) maxEnd = Math.max(maxEnd, c.end || 0);
  if (typeof dir.duration === 'number' && isFinite(dir.duration)) {
    scene.duration = dir.duration;
  } else if (dir.duration === 'auto' || scene.duration === undefined || scene.duration === null || scene.duration === 'auto') {
    scene.duration = Math.max(2.5, Math.ceil((Math.max(maxEnd, settleEnd, captionEnd) + 0.8) * 2) / 2);
  }
  if (scene.duration > 600) scene.duration = 600;
  if (scene.duration < 1) scene.duration = 1;

  scene.markers = (scene.beats || []).map((b) => ({
    at: b.at, type: b.kind === 'contact' ? 'impact' : 'beat', label: b.action, actor: b.actor
  })).concat(scene.text.map((c) => ({ at: c.start, type: 'caption', label: c.id })))
    .concat(scene.markers && scene.markers.filter((m) => m.semanticResolved) || []);
  scene.markers.sort((a, b) => a.at - b.at);
  scene._directionResolved = fingerprint;
  if (!scene.setting) scene.setting = 'stage';
  if (!scene.mood) scene.mood = dir.emotion || 'calm';
  if (!scene.mood || scene.mood === 'calm' && dir.emotion) scene.mood = dir.emotion;
  return scene;
}

function describeResolvedScene(compiled) {
  if (!compiled) return '';
  const W = compiled.width || 1920;
  const H = compiled.height || 1080;
  const lines = [];
  lines.push('Scene ' + compiled.sceneId + ' — "' + compiled.title + '" (' + compiled.duration + 's, ' + W + 'x' + H + ', setting: ' + (compiled.setting || 'stage') + ', mood: ' + (compiled.mood || 'calm') + ')');
  let actorLib;
  try { actorLib = require('./rig/actor'); } catch (e) { actorLib = null; }
  for (const actor of compiled.actors || []) {
    const start = actor.start || {};
    const st = actorLib ? actorLib.evaluateActor(actor, 0) : null;
    const x = st ? st.x : start.x;
    const y = st ? st.y : start.y;
    const h = start.height || 360;
    const pctX = Math.round((x / W) * 100);
    const groundPct = Math.round((y / H) * 100);
    const facing = (start.facing === -1 ? 'left' : 'right');
    lines.push('Actor ' + actor.id + ': at x=' + pctX + '% of frame width, ground at y=' + groundPct + '%, height=' + Math.round((h / H) * 100) + '% of frame, facing ' + facing + ', expression ' + (start.expression || 'neutral') + (start.pose ? ', pose ' + start.pose : ''));
    for (const a of actor.actions || []) {
      const p = a.params || {};
      const target = p.target ? ' toward ' + p.target : (p.x !== undefined ? ' to x=' + Math.round((p.x / W) * 100) + '%' : '');
      lines.push('  ' + a.at.toFixed(2) + 's–' + (a.at + a.dur).toFixed(2) + 's: ' + a.action + target + (p.expression ? ' (' + p.expression + ')' : ''));
    }
  }
  for (const prop of compiled.props || []) {
    if (prop.environment || prop.background) continue;
    const support = prop.heldBy ? 'held by ' + prop.heldBy : ((prop.resolvedSupport && prop.resolvedSupport.type) || prop.support || 'free');
    lines.push('Prop ' + prop.id + ' (' + prop.kind + '): x=' + Math.round((prop.x / W) * 100) + '%, y=' + Math.round((prop.y / H) * 100) + '%, support=' + support);
  }
  const shots = (compiled.camera && compiled.camera.shots) || [];
  if (shots.length) lines.push('Camera: ' + shots.map((s) => s.shot + (s.target ? ' on ' + (Array.isArray(s.target) ? s.target.join('+') : s.target) : '') + ' at ' + s.at + 's').join('; '));
  else lines.push('Camera: gentle push / static');
  if (compiled.lighting && compiled.lighting.mood) lines.push('Lighting mood: ' + compiled.lighting.mood + ' (key upper-left)');
  const texts = (compiled.text || []);
  if (texts.length) {
    for (const c of texts) lines.push('Text [' + c.lang + '] ' + c.start.toFixed(2) + 's–' + c.end.toFixed(2) + 's: "' + c.text + '"' + (c.emphasis && c.emphasis.length ? ' (emphasis: ' + c.emphasis.join(', ') + ')' : ''));
  } else if (compiled.chromeEnabled && compiled.chrome && compiled.chrome.label) {
    lines.push('Text [chrome label]: "' + compiled.chrome.label + '"');
  } else {
    lines.push('Text: none on screen (visual-only)');
  }
  const pops = (compiled.presentation || []).filter((p) => p.title || p.text || p.body);
  for (const p of pops) {
    const txt = [p.title, p.text, p.body].filter(Boolean).join(' — ');
    lines.push('Presentation ' + p.type + ' at ' + (p.at || 0) + 's: "' + txt + '"');
  }
  return lines.join('\n');
}

module.exports = {
  VERB_ACTIONS, GESTURES, STANCES, LOCOMOTION, PROP_INTERACTIONS, GAZES, CAMERA_MOVES, TRANSITIONS, LIGHTING_MOODS, SAFE_AREA_PRESETS,
  allowed, validateDirection, resolveDirection, describeResolvedScene, promptVocabulary, propActionFor
};
