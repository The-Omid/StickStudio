'use strict';

const util = require('../util');

const DEFINITIONS = {
  // Locomotion
  enter: { category: 'locomotion', duration: 1.6, protected: false, params: { from: ['left', 'right'], x: 'number', y: 'number' } },
  exit: { category: 'locomotion', duration: 1.4, protected: false, params: { to: ['left', 'right'] } },
  walkTo: { category: 'locomotion', duration: 2.0, protected: false, params: { x: 'number', y: 'number' } },
  runTo: { category: 'locomotion', duration: 1.2, protected: false, params: { x: 'number', y: 'number' } },
  sneakTo: { category: 'locomotion', duration: 2.4, protected: false, params: { x: 'number', y: 'number' } },
  turn: { category: 'locomotion', duration: 0.5, protected: false, params: { facing: [-1, 1] } },
  stepBack: { category: 'locomotion', duration: 0.9, protected: false, params: { dx: 'number' } },
  jump: { category: 'locomotion', duration: 0.9, protected: false, params: { height: 'number', x: 'number', toY: 'number', intensity: 'number' } },
  jumpForJoy: { category: 'locomotion', duration: 1.2, protected: false, params: { height: 'number', x: 'number', toY: 'number', intensity: 'number' }, alternatives: ['celebrate', 'cheer', 'jump'] },
  fall: { category: 'locomotion', duration: 1.0, protected: true, params: { toY: 'number', x: 'number' } },
  land: { category: 'locomotion', duration: 0.5, protected: true, params: {} },
  sit: { category: 'locomotion', duration: 0.9, protected: true, params: { y: 'number', intensity: 'number' } },
  stand: { category: 'locomotion', duration: 0.8, protected: true, params: {} },
  crouch: { category: 'locomotion', duration: 0.7, protected: false, params: {} },
  lean: { category: 'locomotion', duration: 0.8, protected: false, params: { amount: 'number' } },
  // Acting
  lookAt: { category: 'acting', duration: 0.7, protected: false, params: { target: 'string', x: 'number', y: 'number' } },
  notice: { category: 'acting', duration: 1.2, protected: false, params: { target: 'string', x: 'number', y: 'number' }, alternatives: ['lookAt', 'react', 'gesture'] },
  gaze: { category: 'acting', duration: 0.7, protected: false, params: { target: 'string', x: 'number', y: 'number' } },
  nod: { category: 'acting', duration: 0.6, protected: false, params: { times: 'number' } },
  shakeHead: { category: 'acting', duration: 0.8, protected: false, params: {} },
  point: { category: 'acting', duration: 1.6, protected: false, params: { target: 'string', x: 'number', y: 'number' }, alternatives: ['reach', 'gesture', 'lookAt'] },
  gesture: { category: 'acting', duration: 1.4, protected: false, params: { style: ['explain', 'open', 'wave', 'offer', 'consider'], target: 'string', hand: ['simple', 'relaxed', 'open', 'fist', 'grip', 'point', 'palmOut'] }, alternatives: ['point', 'nod', 'shrug'] },
  reach: { category: 'acting', duration: 1.0, protected: false, params: { target: 'string', x: 'number', y: 'number' } },
  grab: { category: 'acting', duration: 0.7, protected: true, params: { target: 'string' , intensity: 'number'} },
  release: { category: 'acting', duration: 0.5, protected: true, params: { target: 'string' } },
  pull: { category: 'acting', duration: 1.2, protected: true, params: { target: 'string', dx: 'number', intensity: 'number' } },
  lift: { category: 'acting', duration: 1.2, protected: true, params: { target: 'string', x: 'number', y: 'number', intensity: 'number' } },
  carry: { category: 'acting', duration: 1.0, protected: false, params: { target: 'string', intensity: 'number' } },
  push: { category: 'acting', duration: 1.2, protected: true, params: { target: 'string', dx: 'number', intensity: 'number' } },
  place: { category: 'acting', duration: 0.9, protected: true, params: { target: 'string', x: 'number', y: 'number' , intensity: 'number'} },
  throw: { category: 'acting', duration: 0.9, protected: true, params: { target: 'string', x: 'number', y: 'number' } },
  open: { category: 'acting', duration: 1.0, protected: true, params: { target: 'string' , intensity: 'number'} },
  close: { category: 'acting', duration: 0.9, protected: true, params: { target: 'string' } },
  closeDoor: { category: 'acting', duration: 0.9, protected: true, params: { target: 'string' , intensity: 'number'} },
  block: { category: 'acting', duration: 1.4, protected: true, params: { target: 'string', x: 'number', y: 'number', intensity: 'number' } },
  write: { category: 'acting', duration: 1.6, protected: false, params: { target: 'string', text: 'string' } },
  draw: { category: 'acting', duration: 1.8, protected: false, params: { target: 'string', shape: 'string' } },
  hug: { category: 'acting', duration: 1.2, protected: true, params: { target: 'string' } },
  shrug: { category: 'acting', duration: 0.8, protected: false, params: {}, alternatives: ['gesture', 'nod', 'lookAt'] },
  react: { category: 'acting', duration: 1.0, protected: false, params: { intensity: 'number', expression: ['neutral', 'happy', 'curious', 'surprised', 'sad', 'focused', 'thinking', 'worried', 'excited', 'calm', 'confident', 'confused', 'grief', 'angry', 'scared', 'bored', 'proud', 'grateful', 'embarrassed', 'hopeful', 'relieved', 'determined', 'awed', 'disgusted', 'sleepy', 'shy'] }, alternatives: ['gesture', 'nod'] },
  smile: { category: 'emotion', duration: 1.0, protected: false, params: { intensity: 'number' }, alternatives: ['gesture', 'nod'] },
  frown: { category: 'emotion', duration: 1.0, protected: false, params: { intensity: 'number' }, alternatives: ['reflect', 'lookAt'] },
  grieve: { category: 'emotion', duration: 2.2, protected: false, params: { intensity: 'number' }, alternatives: ['cry', 'reflect'] },
  sigh: { category: 'emotion', duration: 1.4, protected: false, params: {} },
  cheer: { category: 'emotion', duration: 1.4, protected: false, params: {} },
  clap: { category: 'emotion', duration: 1.2, protected: false, params: { times: 'number' } },
  tremble: { category: 'emotion', duration: 1.2, protected: false, params: { intensity: 'number' } },
  pace: { category: 'emotion', duration: 1.8, protected: false, params: { distance: 'number', direction: [-1, 1] } },
  kneel: { category: 'acting', duration: 1.2, protected: false, params: {} },
  bow: { category: 'acting', duration: 1.2, protected: false, params: {} },
  stretch: { category: 'acting', duration: 1.2, protected: false, params: {} },
  yawn: { category: 'acting', duration: 1.4, protected: false, params: {} },
  dance: { category: 'acting', duration: 2.0, protected: false, params: { style: ['sway', 'spin', 'bounce'] } },
  kick: { category: 'acting', duration: 0.8, protected: false, params: { target: 'string' } },
  bang: { category: 'acting', duration: 1.4, protected: false, params: { target: 'string', times: 'number' }, alternatives: ['push', 'press', 'gesture'] },
  swing: { category: 'acting', duration: 0.9, protected: false, params: { target: 'string' }, alternatives: ['push', 'kick'] },
  read: { category: 'acting', duration: 2.0, protected: false, params: { target: 'string' } },
  eat: { category: 'acting', duration: 1.4, protected: false, params: { target: 'string' } },
  drink: { category: 'acting', duration: 1.4, protected: false, params: { target: 'string' } },
  listen: { category: 'acting', duration: 1.4, protected: false, params: { target: 'string' } },
  whisper: { category: 'acting', duration: 1.2, protected: false, params: { target: 'string' } },
  give: { category: 'acting', duration: 1.0, protected: false, params: { target: 'string', x: 'number', y: 'number' , intensity: 'number'} },
  take: { category: 'acting', duration: 1.0, protected: false, params: { target: 'string' , intensity: 'number'} },
  search: { category: 'acting', duration: 1.6, protected: false, params: {} },
  sleep: { category: 'acting', duration: 2.4, protected: false, params: {} },
  wake: { category: 'acting', duration: 1.0, protected: false, params: {} },
  say: { category: 'dialogue', duration: 1.0, protected: false, params: { text: 'string', style: ['speech', 'thought', 'shout', 'whisper'] } },
  press: { category: 'acting', duration: 0.7, protected: true, params: { target: 'string' , intensity: 'number'} },
  type: { category: 'acting', duration: 2.0, protected: false, params: {} },
  think: { category: 'acting', duration: 1.6, protected: false, params: {} },
  wave: { category: 'acting', duration: 1.2, protected: false, params: { intensity: 'number', hand: ['simple', 'relaxed', 'open', 'fist', 'grip', 'point', 'palmOut'] } },
  celebrate: { category: 'acting', duration: 1.4, protected: false, params: { intensity: 'number' } },
  facepalm: { category: 'acting', duration: 1.0, protected: false, params: {} },
  reflect: { category: 'acting', duration: 1.8, protected: false, params: {} },
  // Props
  show: { category: 'props', duration: 0.6, protected: false, params: { target: 'string' } },
  hide: { category: 'props', duration: 0.5, protected: false, params: { target: 'string' } },
  moveTo: { category: 'props', duration: 1.0, protected: false, params: { target: 'string', x: 'number', y: 'number' } },
  follow: { category: 'props', duration: 1.0, protected: false, params: { target: 'string', actor: 'string' } },
  attachTo: { category: 'props', duration: 0.4, protected: true, params: { target: 'string', anchor: 'string' } },
  detach: { category: 'props', duration: 0.4, protected: true, params: { target: 'string' } },
  transform: { category: 'props', duration: 1.2, protected: false, params: { target: 'string', to: 'string' } },
  pulse: { category: 'props', duration: 0.8, protected: false, params: { target: 'string', amount: 'number' } },
  typeOn: { category: 'props', duration: 1.2, protected: false, params: { target: 'string' } },
  countTo: { category: 'props', duration: 1.2, protected: false, params: { target: 'string', value: 'number' } },
  fill: { category: 'props', duration: 1.0, protected: false, params: { target: 'string', value: 'number' } },
  highlight: { category: 'props', duration: 0.9, protected: false, params: { target: 'string' } },
  // Stage
  cameraTo: { category: 'stage', duration: 1.2, protected: false, params: { x: 'number', y: 'number', zoom: 'number', ease: 'string' } },
  focusOn: { category: 'stage', duration: 1.0, protected: false, params: { target: 'string', zoom: 'number' } },
  letterbox: { category: 'stage', duration: 0.6, protected: false, params: { amount: 'number' } },
  transition: { category: 'stage', duration: 0.5, protected: false, params: { style: ['cut', 'fade', 'wipe', 'pushMatch', 'carry'] } },
  chapterCard: { category: 'stage', duration: 1.2, protected: false, params: { number: 'number', title: 'string', subtitle: 'string' } },
  progress: { category: 'stage', duration: 0.6, protected: false, params: { value: 'number' } },
  spotlight: { category: 'stage', duration: 1.0, protected: false, params: { target: 'string' } },
  // Text
  showText: { category: 'text', duration: 0.5, protected: false, params: { text: 'string' } },
  emphasize: { category: 'text', duration: 0.8, protected: false, params: { target: 'string', word: 'string' } },
  swapText: { category: 'text', duration: 0.5, protected: false, params: { from: 'string', to: 'string' } },
  hideText: { category: 'text', duration: 0.4, protected: false, params: { target: 'string' } },
  quote: { category: 'text', duration: 0.8, protected: false, params: { text: 'string' } },
  takeaway: { category: 'text', duration: 0.8, protected: false, params: { text: 'string' } },
  // Effects
  drawStroke: { category: 'effects', duration: 1.4, protected: false, params: { target: 'string', color: 'string' } },
  particles: { category: 'effects', duration: 1.2, protected: false, params: { x: 'number', y: 'number', count: 'number', distance: 'number', rise: 'number', seed: 'number' } },
  speedLines: { category: 'effects', duration: 0.8, protected: false, params: { amount: 'number', x: 'number', y: 'number', seed: 'number' } },
  glow: { category: 'effects', duration: 0.8, protected: false, params: { target: 'string', x: 'number', y: 'number', radius: 'number', amount: 'number', color: 'string' } },
  shadow: { category: 'effects', duration: 0.8, protected: false, params: { target: 'string' } },
  impact: { category: 'effects', duration: 0.5, protected: false, params: { x: 'number', y: 'number', radius: 'number', color: 'string' } },
  confetti: { category: 'effects', duration: 1.6, protected: false, params: { x: 'number', y: 'number', count: 'number', seed: 'number' } },
  flash: { category: 'effects', duration: 0.4, protected: false, params: { color: 'string' } },
  sparkles: { category: 'effects', duration: 1.4, protected: false, params: { x: 'number', y: 'number', count: 'number', seed: 'number' } }
};

const REJECTED = new Set(['playMusic', 'playSound', 'speak', 'narrate', 'voice', 'voiceover', 'tts', 'sfx', 'audio', 'music', 'mixAudio', 'generateImage', 'generateVideo', 'eval', 'exec', 'shell']);

const defs = {};
for (const id of Object.keys(DEFINITIONS)) defs[id] = Object.assign({ id }, DEFINITIONS[id]);

function register(id, def) {
  if (!id || typeof id !== 'string') throw new Error('actions.register: id required');
  if (!def || !def.category) throw new Error('actions.register: category required');
  if (REJECTED.has(id)) throw new Error('actions.register: forbidden audio/code action ' + id);
  defs[id] = Object.assign({ id, duration: 1.0, protected: false, params: {} }, def);
  return defs[id];
}

function get(id) {
  return defs[id] || null;
}

function list() {
  return Object.keys(defs).sort();
}

function has(id) {
  return Boolean(defs[id]);
}

function isRejected(id) {
  return REJECTED.has(String(id));
}

function validateAction(action, params) {
  const errors = [];
  if (REJECTED.has(String(action))) {
    errors.push({ code: 'forbidden_action', message: 'audio/image/code action is not allowed: ' + action });
    return errors;
  }
  const def = defs[action];
  if (!def) {
    errors.push({ code: 'unknown_action', message: 'unknown action ' + action });
    return errors;
  }
  const p = params || {};
  for (const key of Object.keys(p)) {
    if (key === 'intensity') {
      if (typeof p.intensity !== 'number' || !isFinite(p.intensity)) errors.push({ code: 'bad_param', message: action + '.intensity must be a finite number' });
      continue;
    }
    const spec = def.params && def.params[key];
    if (spec === undefined) {
      errors.push({ code: 'unknown_param', message: 'action ' + action + ' has no param ' + key });
      continue;
    }
    const value = p[key];
    if (spec === 'number') {
      if (typeof value !== 'number' || !isFinite(value)) errors.push({ code: 'bad_param', message: action + '.' + key + ' must be a finite number' });
    } else if (spec === 'string') {
      if (typeof value !== 'string') errors.push({ code: 'bad_param', message: action + '.' + key + ' must be a string' });
    } else if (Array.isArray(spec)) {
      if (!spec.includes(value)) errors.push({ code: 'bad_param', message: action + '.' + key + ' must be one of ' + spec.join(',') });
    }
  }
  return errors;
}

function alternatives(action) {
  const def = defs[action];
  return (def && def.alternatives) || [];
}

function isProtected(action) {
  const def = defs[action];
  return Boolean(def && def.protected);
}

module.exports = { register, get, list, has, isRejected, validateAction, alternatives, isProtected, REJECTED, DEFINITIONS };
