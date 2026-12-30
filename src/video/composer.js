'use strict';

const util = require('./util');
const i18n = require('./i18n');
const timing = require('./timing');
const modes = require('./modes');
const actionsReg = require('./registry/actions');
const propsReg = require('./registry/props');
const locations = require('./locations');
const sanitize = require('./review/sanitize-text');
const movement = require('./movement');
const cameraPlan = require('./camera-plan');
const dsl = require('./scene/dsl');
const format = require('./format');
const castLib = require('./rig/cast');
const storyShapes = require('./story-shapes');
const propFit = require('./prop-fit');

const ACTION_ALIASES = {
  walk: 'walkTo', run: 'runTo', sneak: 'sneakTo', look: 'lookAt', lookat: 'lookAt', turn: 'turn',
  react: 'react', sit: 'sit', stand: 'stand', jump: 'jump', fall: 'fall', land: 'land', wave: 'wave',
  nod: 'nod', shrug: 'shrug', point: 'point', reach: 'reach', grab: 'grab', release: 'release',
  push: 'push', pull: 'pull', place: 'place', press: 'press', open: 'open', close: 'close',
  think: 'think', reflect: 'reflect', cry: 'cry', laugh: 'laugh', celebrate: 'celebrate',
  type: 'type', write: 'write', draw: 'draw', hug: 'hug', facepalm: 'facepalm', gesture: 'gesture',
  smile: 'smile', frown: 'frown', grieve: 'grieve', sigh: 'sigh', cheer: 'cheer', clap: 'clap',
  tremble: 'tremble', pace: 'pace', kneel: 'kneel', bow: 'bow', stretch: 'stretch', yawn: 'yawn',
  dance: 'dance', kick: 'kick', read: 'read', eat: 'eat', drink: 'drink', listen: 'listen',
  whisper: 'whisper', give: 'give', take: 'take', search: 'search', sleep: 'sleep', wake: 'wake',
  block: 'block', closeDoor: 'closeDoor', 'close door': 'closeDoor', jumpForJoy: 'jumpForJoy', 'jump for joy': 'jumpForJoy',
  notice: 'notice', gaze: 'gaze', 'react': 'react'
};

const EMOTION_ACTION = {
  happy: 'smile', joy: 'cheer', excited: 'cheer', excitement: 'cheer', cheer: 'cheer',
  sad: 'frown', sadness: 'grieve', grief: 'grieve', grieving: 'grieve', cry: 'cry',
  angry: 'react', anger: 'react', scared: 'tremble', fear: 'tremble', afraid: 'tremble',
  calm: 'reflect', thinking: 'think', thoughtful: 'think', surprised: 'react', curious: 'react',
  bored: 'sigh', proud: 'smile', grateful: 'bow', hopeful: 'smile', relieved: 'sigh'
};

function asNumber(value, fallback) {
  if (typeof value === 'number' && isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && isFinite(Number(value))) return Number(value);
  return fallback;
}

function cleanId(raw, prefix, index) {
  let id = String(raw || '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  if (id.length < 2) id = prefix + String(index + 1).padStart(2, '0');
  return id;
}

function shortText(text, max) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  const n = max || 90;
  return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
}

function coerceParams(action, params) {
  const def = actionsReg.get(action);
  const out = {};
  if (!def || !params || typeof params !== 'object') return out;
  for (const key of Object.keys(params)) {
    if (key === 'intensity') { const v = asNumber(params.intensity, undefined); if (v !== undefined) out.intensity = v; continue; }
    const spec = def.params && def.params[key];
    if (spec === undefined) continue;
    let value = params[key];
    if (spec === 'number') {
      value = asNumber(value, undefined);
      if (value === undefined) continue;
    } else if (spec === 'string') {
      if (value === null || value === undefined) continue;
      value = String(value);
    } else if (Array.isArray(spec)) {
      if (!spec.includes(value)) continue;
    }
    out[key] = value;
  }
  return out;
}

function resolveAssetPath(file) {
  const raw = String(file || '').replace(/\\/g, '/').replace(/^\.\//, '');
  if (!raw || /^[a-z]+:|^\/\//i.test(raw) || /(^|\/)\.\.(\/|$)/.test(raw)) return null;
  return raw;
}

class SceneBuilder {
  constructor(options) {
    const o = options || {};
    this.locale = i18n.normalizeLocale(o.locale || 'en');
    this.mode = modes.normalizeMode(o.mode || 'explainer');
    this.features = modes.resolveFeatures(this.mode, o.features || o);
    this.id = cleanId(o.id, 's', o.index || 0);
    this.chapterId = o.chapterId || 'ch01';
    this.chapterNumber = o.chapterNumber || 1;
    this.chapterTitle = o.chapterTitle || '';
    this.title = o.title || (this.locale === 'fa' ? 'صحنه' : 'Scene');
    this.summary = o.summary || this.title;
    this.duration = asNumber(o.duration, null);
    this.seed = o.seed === undefined ? util.seedFrom(this.id, this.title, o.topic || '') : o.seed;
    this.mood = o.mood || 'bright';
    this.pack = o.pack || null;
    this.storyShape = o.storyShape || null;
    this.symbol = o.symbol || null;
    this.archetype = o.archetype || 'character-stage';
    this.setting = locations.normalizeLocation(o.setting || o.location || 'stage');
    this.environment = o.environment === undefined ? true : o.environment;
    this.weather = o.weather || null;
    this.timeOfDay = o.timeOfDay || null;
    this.chrome = o.chrome;
    this.textless = o.textless;
    this.font = o.font || null;
    this.format = format.formatFrom(o.format || o.resolution || (o.width && o.height ? { width: o.width, height: o.height } : (o.ratio || null)));
    this.noEnvironment = o.environment === false;
    this.fillMotion = o.fillMotion !== false;
    this.stage = format.stageDefaults(this.format);
    this.audioSpec = o.audio && typeof o.audio === 'object' ? util.clone(o.audio) : null;
    this.actors = [];
    this.props = [];
    this.beats = [];
    this.text = [];
    this.dialogue = [];
    this.presentation = [];
    this.assets = [];
    this.effects = [];
    this.cameraSpec = o.camera || null;
    this.directionSpec = o.direction || null;
    this.lightingSpec = o.lighting || null;
    this.transitionIn = o.transitionIn || { type: 'fade', dur: o.isFirst ? 0.45 : 0.3 };
    this.transitionOut = o.transitionOut || { type: 'fade', dur: 0.28 };
    this._seq = 0;
    this._beatSeq = 0;
    this._presSeq = 0;
    this._propSeq = 0;
    this._textSeq = 0;
    this._dialogueSeq = 0;
    this.warnings = [];
    this.warnings = [];
  }

  idFor(prefix) { return this.id + '-' + prefix + (++this._seq); }

  setSetting(name, opts) {
    const o = opts || {};
    this.setting = locations.normalizeLocation(name || this.setting);
    if (o.environment !== undefined) this.environment = o.environment;
    if (o.weather !== undefined) this.weather = o.weather;
    if (o.timeOfDay !== undefined) this.timeOfDay = o.timeOfDay;
    return this;
  }

  location(name, opts) { return this.setSetting(name, opts); }
  weatherSet(w) { this.weather = w; return this; }
  timeOfDaySet(t) { this.timeOfDay = t; return this; }

  addActor(spec) {
    const s = typeof spec === 'string' ? { id: spec } : Object.assign({}, spec || {});
    const idx = this.actors.length;
    const id = cleanId(s.id || s.name || ('actor-' + (idx + 1)), 'a', idx);
    if (this.actors.some((a) => a.id === id)) return this.actors.find((a) => a.id === id);
    const fa = this.locale === 'fa';
    const st = this.stage;
    const pair = this.actors.length > 0 || idx > 0;
    const nonFaX = pair ? (idx === 0 ? st.pairLeadX : st.pairSupportX) : st.leadX;
    const defaultX = fa ? Math.round(st.width - nonFaX) : nonFaX;
    const defaultFacing = idx === 0 ? (fa ? -1 : 1) : (fa ? 1 : -1);
    const castKey = s.castId || s.cast || s.name || id;
    const castMember = castLib.resolve(castKey, s.name, id);
    const baseStageHeight = idx === 0 ? st.actorHeight : st.supportHeight;
    const defaultHeight = castMember && castMember.height ? Math.round(baseStageHeight * (castMember.height / 360)) : baseStageHeight;
    const actor = {
      id,
      castId: castKey,
      name: s.name || castMember.name || id,
      role: s.role || (idx === 0 ? 'lead' : 'support'),
      start: {
        x: asNumber(s.x, defaultX),
        y: asNumber(s.y, st.groundY),
        facing: s.facing === -1 || s.facing === 'left' ? -1 : (s.facing === 1 || s.facing === 'right' ? 1 : defaultFacing),
        pose: s.pose || 'stand',
        expression: s.expression || s.emotion || 'calm',
        height: asNumber(s.height, defaultHeight),
        scale: asNumber(s.scale, 1),
        z: asNumber(s.z, idx === 0 ? 5 : 4),
        visible: s.visible === undefined ? (s.enter === false) : s.visible
      },
      accessories: Object.assign({ scarf: false, hair: true, bag: false }, s.accessories || {})
    };
    const handStyle = s.handStyle || (s.start && s.start.handStyle);
    if (handStyle) actor.start.handStyle = handStyle;
    if (s.outfit !== undefined) actor.outfit = s.outfit;
    if (s.profession) actor.profession = s.profession;
    if (s.pack) actor.pack = s.pack;
    else if (this.pack) actor.pack = this.pack;
    if (s.variant || s.kind === 'zombie' || s.zombie) actor.variant = 'zombie';
    if (s.color && /^#[0-9a-fA-F]{6}$/.test(s.color)) actor.color = s.color;
    this.actors.push(actor);
    return actor;
  }

  actor(id, spec) {
    const found = this.actors.find((a) => a.id === id);
    if (found) return found;
    return this.addActor(Object.assign({ id }, spec || {}));
  }

  addProp(spec) {
    const s = typeof spec === 'string' ? { kind: spec } : Object.assign({}, spec || {});
    const idx = this._propSeq++;
    const kind = propsReg.resolveKind(s.kind || s.prop || s.name || 'orb');
    const id = cleanId(s.id || (kind + '-' + (idx + 1)), 'p', idx);
    if (this.props.some((p) => p.id === id)) return this.props.find((p) => p.id === id);
    const def = propsReg.get(kind);
    const pos = s.x === undefined || s.y === undefined ? this._freePropSlot(def, s) : null;
    const actorH = (this.actors[0] && this.actors[0].start && this.actors[0].start.height) || (this.actors[1] && this.actors[1].start && this.actors[1].start.height) || this.stage.actorHeight || 360;
    const autoScale = s.scale === undefined ? propFit.recommendedScale(kind, def.h, actorH) : null;
    const prop = {
      id, kind,
      x: asNumber(s.x, pos ? pos.x : this.stage.propX),
      y: asNumber(s.y, pos ? pos.y : this.stage.propY),
      scale: asNumber(s.scale, autoScale !== null && autoScale !== undefined ? autoScale : (pos ? pos.scale : 1)),
      z: asNumber(s.z, 4),
      at: s.at === undefined ? undefined : asNumber(s.at, 0)
    };
    if (s.color) prop.color = s.color;
    if (s.vector) prop.vector = s.vector;
    if (s.rotate !== undefined) prop.rotate = asNumber(s.rotate, 0);
    if (s.allowOverlap) prop.allowOverlap = true;
    if (s.allowFloat) prop.allowFloat = true;
    if (s.environment) prop.environment = true;
    if (s.background) prop.background = true;
    if (s.lit !== undefined) prop.lit = Boolean(s.lit);
    if (s.w !== undefined || s.h !== undefined) { prop.w = asNumber(s.w, def.w); prop.h = asNumber(s.h, def.h); }
    if (s.label) prop.label = String(s.label);
    if (Array.isArray(s.actions)) prop.actions = util.clone(s.actions);
    for (const key of ['text', 'lines', 'title', 'subtitle', 'pages', 'day', 'icon', 'source', 'license', 'attribution', 'creator', 'variant', 'opacity', 'glow', 'press', 'closed', 'screen', 'handprint', 'flicker', 'locked', 'open', 'openAmount', 'shadow', 'labelColor', 'headerColor', 'paper', 'crossed', 'locale', 'litColor', 'shadowAt', 'handAt', 'handprint', 'fade', 'lean', 'size', 'colorRole', 'tint', 'allowFloat', 'heldBy', 'heldFrom', 'heldTo', 'holdHand', 'grip', 'forward', 'holdUpright', 'holdTilt', 'holdOffset', 'holdRotate', 'aim', 'row', 'col', 'on', 'support', 'supportOn', 'mount', 'ui', 'overlay', 'hideAfterHold', 'handleAt', 'floating', 'attachedTo', 'restOn', 'dropAt', 'dropX', 'dropY', 'rollToX', 'dropDur', 'rollDur', 'rollSpin']) if (s[key] !== undefined) prop[key] = util.clone(s[key]);
    this.props.push(prop);
    return prop;
  }

  _freePropSlot(def, spec) {
    const fa = this.locale === 'fa';
    const st = this.stage;
    const W = st.width, H = st.height;
    const ground = st.groundY;
    const baseY = spec && spec.onGround === false ? Math.round(H * (H > W ? 0.34 : 0.28)) : ground - Math.round(H * (H > W ? 0.07 : 0.11));
    let cands;
    if (H > W * 1.05) {
      cands = [
        { x: Math.round(W * 0.68), y: ground - 110 }, { x: Math.round(W * 0.30), y: ground - 110 },
        { x: Math.round(W * 0.5), y: ground - 150 }, { x: Math.round(W * 0.5), y: Math.round(H * 0.5) },
        { x: Math.round(W * 0.72), y: Math.round(H * 0.36) }
      ];
    } else {
      cands = fa
        ? [{ x: 760, y: 650 }, { x: 300, y: 640 }, { x: 1600, y: 640 }, { x: 1100, y: 650 }, { x: 1640, y: 320 }]
        : [{ x: 1160, y: 650 }, { x: 1620, y: 640 }, { x: 300, y: 640 }, { x: 820, y: 650 }, { x: 280, y: 320 }];
    }
    const layout = require('./layout');
    const actors = (this.actors || []).map((a) => layout.actorBox(a));
    const existing = (this.props || []).map((p) => layout.propBox(p));
    const w = (def.w || 200), h = (def.h || 200);
    for (const c of cands) {
      const box = { x: c.x - w / 2, y: c.y - h / 2, w, h };
      if (!actors.some((a) => layout.overlap(box, a, 18)) && !existing.some((p) => layout.overlap(box, p, 18))) return { x: c.x, y: c.y };
    }
    return { x: fa ? Math.round(W * 0.62) : Math.round(W * 0.68), y: baseY };
  }

  addAsset(spec) {
    const s = typeof spec === 'string' ? { file: spec } : Object.assign({}, spec || {});
    const id = cleanId(s.id || s.name || ('asset-' + (this.assets.length + 1)), 'asset', this.assets.length);
    if (this.assets.some((a) => a.id === id)) return this.assets.find((a) => a.id === id);
    const file = resolveAssetPath(s.file || s.src);
    if (!file) { this.warnings.push('asset path rejected: ' + (s.file || s.src)); return null; }
    const asset = { id, file, alt: s.alt ? String(s.alt) : (s.description ? String(s.description) : '') };
    if (s.width) asset.width = asNumber(s.width, undefined);
    if (s.height) asset.height = asNumber(s.height, undefined);
    if (s.source) asset.source = String(s.source);
    if (s.license) asset.license = String(s.license);
    if (s.creator) asset.creator = String(s.creator);
    this.assets.push(asset);
    return asset;
  }

  addImage(spec) {
    const s = Object.assign({}, spec || {});
    let assetId = s.asset;
    if (!assetId && (s.file || s.src)) {
      const a = this.addAsset({ id: s.assetId, file: s.file || s.src, alt: s.alt || s.label || '' });
      assetId = a && a.id;
    }
    const item = Object.assign({ id: this.idFor('img'), type: 'image', asset: assetId, at: s.at === undefined ? 0.4 : asNumber(s.at, 0.4) }, s);
    delete item.file; delete item.src;
    item.id = s.id || item.id;
    item.type = 'image';
    this.presentation.push(item);
    return item;
  }

  image(spec) { return this.addImage(spec); }

  act(actorId, action, options) {
    const o = options || {};
    const aid = typeof actorId === 'object' ? actorId.actor : actorId;
    const rawAction = typeof actorId === 'object' ? actorId.action : action;
    const opts = typeof actorId === 'object' ? (options || {}) : o;
    if (!this.actors.some((a) => a.id === aid)) this.addActor({ id: aid });
    let actionName = String(rawAction || 'gesture');
    if (ACTION_ALIASES[actionName]) actionName = ACTION_ALIASES[actionName];
    if (!actionsReg.has(actionName)) {
      if (EMOTION_ACTION[actionName]) actionName = EMOTION_ACTION[actionName];
      else { this.warnings.push('unknown action skipped: ' + rawAction); return null; }
    }
    const def = actionsReg.get(actionName);
    const params = coerceParams(actionName, Object.assign({}, opts.params || {}));
    if (opts.expression && def.params && def.params.expression) params.expression = opts.expression;
    if (opts.target && def.params && def.params.target) params.target = opts.target;
    if (actionName === 'say') {
      return this.say(aid, (opts.params && opts.params.text) || opts.text || '', opts);
    }
    const at = Math.max(0, asNumber(opts.at, 0.3));
    let dur = Math.max(0.12, asNumber(opts.dur, def.duration || 1.0));
    if (movement.isTravel(actionName)) {
      const actor = this.actors.find((a) => a.id === aid);
      const h = (actor && actor.start && actor.start.height) || 360;
      const stateX = actor && actor.start ? actor.start.x : 640;
      const nominal = movement.travelDuration(actionName, params, h, stateX);
      const minDur = movement.minTravelDuration(actionName, params, h, stateX);
      dur = opts.dur === undefined ? nominal : Math.max(dur, minDur);
    }
    const beat = {
      id: opts.id || (this.id + '-b' + (++this._beatSeq)),
      at: Math.round(at * 1000) / 1000,
      dur: Math.round(dur * 1000) / 1000,
      kind: opts.kind || (actionName === 'say' ? 'action' : 'action'),
      actor: aid,
      action: actionName,
      params,
      description: opts.description || (aid + ' ' + actionName + 's' + (params.target ? ' toward ' + params.target : ''))
    };
    if (beat.description.length < 3) beat.description = aid + ' ' + actionName;
    if (opts.protected) beat.protected = true;
    if (opts.intentional_repeat) beat.intentional_repeat = true;
    if (opts.continuous_action) beat.continuous_action = true;
    this.beats.push(beat);
    return beat;
  }

  emote(actorId, expression, options) {
    const o = options || {};
    const actionName = EMOTION_ACTION[expression] || 'react';
    if (actionName === 'react' || actionName === 'smile' || actionName === 'frown' || actionName === 'grieve' || actionName === 'tremble' || actionName === 'cheer') {
      if (actionName === 'react') return this.act(actorId, 'react', Object.assign({}, o, { expression, params: Object.assign({}, o.params || {}, { expression }) }));
      return this.act(actorId, actionName, o);
    }
    if (actionsReg.has(actionName)) return this.act(actorId, actionName, o);
    return this.act(actorId, 'react', Object.assign({}, o, { params: { expression: String(expression) } }));
  }

  say(actorId, text, options) {
    const o = options || {};
    const aid = typeof actorId === 'object' ? actorId.actor : actorId;
    const raw = typeof actorId === 'object' ? actorId.text : text;
    const opts = typeof actorId === 'object' ? (options || {}) : o;
    if (!this.actors.some((a) => a.id === aid)) this.addActor({ id: aid });
    const clean = sanitize.sanitizeText(String(raw || '')).text;
    if (!clean) { this.warnings.push('dialogue text rejected or empty'); return null; }
    const style = opts.bubble || opts.style || 'box';
    let at = opts.at;
    if (at === undefined) {
      const prev = this.dialogue.reduce((m, d) => Math.max(m, d.end === undefined ? d.at + d.dur : d.end), 0);
      at = prev > 0 ? prev + 0.22 : (this.beats.some((b) => b.action === 'enter') ? 1.35 : 0.5);
    }
    const dur = opts.dur !== undefined ? asNumber(opts.dur, 2.4) : (opts.end !== undefined ? Math.max(0.8, Number(opts.end) - at) : timing.holdForText(clean, this.locale, { pause: 0.15, speedFactor: 1.02 }));
    const d = {
      id: opts.id || (this.id + '-d' + (++this._dialogueSeq)),
      actor: aid,
      text: clean,
      at: Math.round(Math.max(0, at) * 1000) / 1000,
      end: Math.round((Number(opts.end) || (at + dur)) * 1000) / 1000,
      lang: opts.lang || this.locale,
      style,
      bubble: style
    };
    if (opts.maxWidth) d.maxWidth = asNumber(opts.maxWidth, undefined);
    if (opts.size) d.size = asNumber(opts.size, undefined);
    if (opts.font) d.font = String(opts.font);
    if (opts.x !== undefined) d.x = asNumber(opts.x, undefined);
    if (opts.y !== undefined) d.y = asNumber(opts.y, undefined);
    this.dialogue.push(d);
    return d;
  }

  dialogueSay(actorId, text, options) { return this.say(actorId, text, options); }

  textCue(text, options) {
    const o = options || {};
    const clean = sanitize.sanitizeText(String(text || '')).text;
    if (!clean) { this.warnings.push('text cue rejected or empty'); return null; }
    const role = dsl.TEXT_ROLES.has(o.role) ? o.role : 'explanation';
    const layout = dsl.TEXT_LAYOUTS.has(o.layout) ? o.layout : (o.pop ? 'pop' : 'auto');
    let start = o.start !== undefined ? asNumber(o.start, 0) : asNumber(o.at, 0.5);
    let end = o.end !== undefined ? asNumber(o.end, start + 3) : (o.dur !== undefined ? start + asNumber(o.dur, 3) : start + timing.holdForText(clean, this.locale, { pause: 0.2 }));
    if (end <= start) end = start + 2;
    const cue = {
      id: o.id || (this.id + '-t' + (++this._textSeq)),
      lang: o.lang || this.locale,
      text: clean,
      role: role === 'pop' ? 'keyword' : role,
      start: Math.round(start * 1000) / 1000,
      end: Math.round(end * 1000) / 1000,
      emphasis: Array.isArray(o.emphasis) ? o.emphasis.map(String) : [],
      layout
    };
    for (const key of ['x', 'y', 'w', 'h', 'size']) if (o[key] !== undefined) cue[key] = asNumber(o[key], undefined);
    if (o.align) cue.align = o.align;
    if (o.color) cue.color = o.color;
    if (o.style) cue.style = o.style;
    if (o.wordReveal !== undefined) cue.wordReveal = Boolean(o.wordReveal);
    if (o.reveal !== undefined) cue.reveal = String(o.reveal);
    if (Array.isArray(o.wordTimings)) cue.wordTimings = o.wordTimings.map((wt) => ({ start: Number(wt.start), end: Number(wt.end) }));
    if (o.timingSource !== undefined) cue.timingSource = String(o.timingSource);
    this.text.push(cue);
    return cue;
  }

  text(text, options) { return this.textCue(text, options); }

  popText(text, options) {
    const o = options || {};
    const clean = sanitize.sanitizeText(String(text || '')).text;
    if (!clean) return null;
    if (o.role || o.style === 'subtitle') return this.textCue(clean, Object.assign({}, o, { layout: 'pop', role: o.role || 'keyword' }));
    const item = Object.assign({
      id: o.id || this.idFor('pop'),
      type: 'popText',
      at: asNumber(o.at, 0.5),
      dur: o.dur === undefined ? Math.max(1.5, Math.min(3.2, timing.holdForText(clean, this.locale, { pause: 0.1 }))) : asNumber(o.dur, 2.5),
      text: clean
    }, o);
    if (o.start !== undefined && o.at === undefined) item.at = asNumber(o.start, 0.5);
    item.type = 'popText';
    if (item.size) item.size = asNumber(item.size, 96);
    this.presentation.push(item);
    return item;
  }

  popup(typeOrSpec, fields) {
    const spec = typeof typeOrSpec === 'string' ? Object.assign({ type: typeOrSpec }, fields || {}) : Object.assign({}, typeOrSpec || {});
    let type = spec.type || 'card';
    if (!dsl.PRESENTATION_TYPES.has(type)) { this.warnings.push('unknown presentation type skipped: ' + type); return null; }
    if (type === 'image' || spec.asset || spec.image) return this.addImage(spec);
    if (type === 'popText') return this.popText(spec.text || spec.title || '', spec);
    spec.id = spec.id || (this.id + '-p' + (++this._presSeq));
    spec.at = asNumber(spec.at, 0.5);
    if (spec.dur !== undefined) spec.dur = asNumber(spec.dur, 2.5);
    if (spec.text && !spec.title && !spec.body && !['quote', 'takeawayStrip', 'popText', 'banner', 'stat'].includes(type)) spec.body = spec.text;
    this.presentation.push(spec);
    return spec;
  }

  presentationItem(typeOrSpec, fields) { return this.popup(typeOrSpec, fields); }

  effect(type, options) {
    const o = options || {};
    const fx = Object.assign({ type, at: asNumber(o.at, 0.4), dur: asNumber(o.dur, 1.0) }, o);
    fx.type = type;
    this.effects.push(fx);
    return fx;
  }

  audio(spec) {
    if (!spec) { this.audioSpec = null; return this; }
    this.audioSpec = Object.assign({}, this.audioSpec || {}, typeof spec === 'object' ? spec : { mood: String(spec) });
    return this;
  }

  camera(spec, fields) {
    this.cameraSpec = typeof spec === 'string' ? Object.assign({ preset: spec }, fields || {}) : Object.assign({}, spec || {});
    return this;
  }

  direction(spec) {
    this.directionSpec = Object.assign({}, this.directionSpec || {}, typeof spec === 'string' ? { verb: spec } : (spec || {}));
    return this;
  }

  lighting(spec) {
    this.lightingSpec = Object.assign({}, this.lightingSpec || {}, typeof spec === 'string' ? { mood: spec } : (spec || {}));
    return this;
  }

  shot(shotType, target, options) {
    const o = options || {};
    if (!this.cameraSpec || typeof this.cameraSpec !== 'object') this.cameraSpec = {};
    if (!Array.isArray(this.cameraSpec.shots)) this.cameraSpec.shots = [];
    const shot = Object.assign({
      id: 'shot-' + (this.cameraSpec.shots.length + 1),
      shot: shotType || 'medium',
      target: target === undefined ? null : target,
      at: asNumber(o.at, 0),
      move: o.move === undefined ? undefined : asNumber(o.move, 1.35)
    }, o);
    shot.shot = shotType || shot.shot || 'medium';
    shot.id = o.id || ('shot-' + (this.cameraSpec.shots.length + 1));
    if (shot.move === undefined) delete shot.move;
    this.cameraSpec.shots.push(shot);
    return this;
  }

  shots(list) {
    if (!Array.isArray(list)) return this;
    if (!this.cameraSpec || typeof this.cameraSpec !== 'object') this.cameraSpec = {};
    this.cameraSpec.shots = list.map((s, i) => (typeof s === 'string' ? { id: 'shot-' + (i + 1), shot: s } : Object.assign({ id: 'shot-' + (i + 1) }, s)));
    return this;
  }

  focus(target, options) {
    const o = options || {};
    this.beats.push({
      id: this.id + '-b' + (++this._beatSeq),
      at: asNumber(o.at, 0.5), dur: asNumber(o.dur, 1.1), kind: 'camera', action: 'focusOn',
      params: coerceParams('focusOn', { target, zoom: asNumber(o.zoom, 1.25), x: o.x === undefined ? undefined : asNumber(o.x, 0), y: o.y === undefined ? undefined : asNumber(o.y, 0) }),
      description: 'Camera focuses on ' + target + '.'
    });
    return this;
  }

  transition(spec) {
    if (!spec) return this;
    if (spec.in) this.transitionIn = typeof spec.in === 'string' ? { type: spec.in, dur: 0.4 } : Object.assign({ type: 'fade', dur: 0.4 }, spec.in);
    if (spec.out) this.transitionOut = typeof spec.out === 'string' ? { type: spec.out, dur: 0.3 } : Object.assign({ type: 'fade', dur: 0.3 }, spec.out);
    return this;
  }

  addDialogue(spec) {
    const s = typeof spec === 'string' ? { text: spec } : Object.assign({}, spec || {});
    return this.say(s.actor || (this.actors[0] && this.actors[0].id) || 'alex', s.text, s);
  }

  computeDuration() {
    let end = 0;
    for (const b of this.beats) end = Math.max(end, b.at + b.dur);
    for (const d of this.dialogue) end = Math.max(end, d.end);
    for (const c of this.text) end = Math.max(end, c.end);
    for (const p of this.presentation) end = Math.max(end, p.at + (p.dur === undefined ? Math.min(2.5, this.duration || 2.5) : p.dur));
    for (const fx of this.effects) end = Math.max(end, fx.at + fx.dur);
    return end;
  }

  _addEnvironmentProps() {
    if (!this.environment || this.environment === false) return;
    const lead = this.actors[0] || null;
    const envs = this.noEnvironment ? [] : locations.environmentProps(this.setting, { lead: lead ? { x: lead.start.x, y: lead.start.y, facing: lead.start.facing } : null });
    const existingKinds = new Set(this.props.map((p) => p.kind));
    const existingIds = new Set(this.props.map((p) => p.id));
    for (const item of envs) {
      if (existingKinds.has(item.kind)) continue;
      let id = 'env-' + item.id;
      if (existingIds.has(id)) id = id + '-' + (this.props.length + 1);
      if (existingIds.has(id)) continue;
      this.props.push(Object.assign({}, item, { id }));
      existingIds.add(id);
      existingKinds.add(item.kind);
    }
  }

  _fillMotion(duration) {
    if (this.fillMotion === false) return;
    const actors = this.actors;
    if (!actors.length) return;
    const lead = actors[0].id;
    const causal = this.beats.filter((b) => b.kind === 'action' && !['pause', 'nod', 'shakeHead'].includes(b.action));
    if (!causal.length) {
      const hasEnter = this.beats.some((b) => b.action === 'enter');
      if (!hasEnter) this.act(lead, 'enter', { at: 0.15, dur: 1.2, params: { x: actors[0].start.x, y: actors[0].start.y, from: actors[0].start.facing === -1 ? 'right' : 'left' }, description: (actors[0].name || lead) + ' enters the scene.' });
      else this.act(lead, 'gesture', { at: 0.4, dur: 1.2, params: { style: 'open' }, description: (actors[0].name || lead) + ' opens the moment with a clear gesture.' });
    }
    // Fill gaps > 2.15s with subtle, varied actor actions (never text/popups).
    const activity = [];
    for (const b of this.beats) {
      if (b.kind === 'camera' || b.kind === 'pause') continue;
      activity.push({ start: b.at, end: b.at + Math.max(0.4, b.dur) });
    }
    for (const d of this.dialogue) activity.push({ start: d.at, end: d.end });
    for (const p of this.presentation) activity.push({ start: p.at, end: p.at + 0.75 });
    for (const fx of this.effects) activity.push({ start: fx.at, end: fx.at + fx.dur });
    activity.sort((a, b) => a.start - b.start);
    const gaps = [];
    let cursor = 0;
    for (const iv of activity) {
      if (iv.start - cursor > 2.15) gaps.push({ from: cursor, to: iv.start });
      cursor = Math.max(cursor, iv.end);
    }
    if (duration - cursor > 2.15) gaps.push({ from: cursor, to: duration });
    const cycle = ['lookAt', 'gesture', 'nod', 'react', 'smile', 'reflect', 'shrug', 'frown', 'gesture', 'cheer', 'think', 'clap'];
    const styles = ['explain', 'open', 'consider', 'offer'];
    const exprs = ['curious', 'focused', 'thinking', 'determined', 'calm', 'relieved'];
    let ci = 0;
    let last = '';
    let run = 0;
    for (const gap of gaps) {
      const times = [];
      let t = gap.from + 0.5;
      while (t < gap.to - 0.6) { times.push(t); t += 3.2; }
      if (!times.length) times.push((gap.from + gap.to) / 2);
      for (const at of times) {
        let action = cycle[ci % cycle.length];
        ci++;
        if (action === last) { run++; if (run >= 2) { action = cycle[ci % cycle.length]; ci++; run = 0; } } else { run = 0; }
        last = action;
        const params = {};
        if (action === 'gesture') params.style = styles[ci % styles.length];
        if (action === 'lookAt' || action === 'point') {
          const other = actors[ci % actors.length];
          const prop = this.props.find((p) => !p.environment);
          params.target = other && other.id !== lead ? other.id : (prop ? prop.id : undefined);
          if (!params.target) { const a = actors[ci % actors.length]; params.x = a.start.x + (a.start.facing === -1 ? -80 : 80); params.y = a.start.y - a.start.height * 0.6; }
          if (params.target === undefined) delete params.target;
        }
        if (action === 'react') params.expression = exprs[ci % exprs.length];
        const actor = actors[ci % actors.length];
        this.act(actor.id, action, { at, dur: 1.1, params, description: (actor.name || actor.id) + ' ' + action + 's as the scene continues.' });
        ci++;
      }
    }
  }

  _buildCamera(duration) {
    const spec = this.cameraSpec || {};
    const W = this.stage.width;
    const H = this.stage.height;
    if (Array.isArray(spec.shots) && spec.shots.length) {
      const out = { start: Object.assign({ x: W / 2, y: H / 2, zoom: 1 }, spec.start || {}), shots: cameraPlan.normalizeShots(spec.shots, duration) };
      if (spec.shake) out.shake = { amount: asNumber(spec.shake, 4) || 4, seed: this.seed };
      if (spec.auto === false) out.auto = false;
      return out;
    }
    if (spec.start || spec.keyframes || spec.keys) {
      return { start: Object.assign({ x: W / 2, y: H / 2, zoom: 1 }, spec.start || {}), keyframes: spec.keyframes || spec.keys || [] };
    }
    const zoom = asNumber(spec.zoom, 1.0);
    const push = asNumber(spec.push, 1.035);
    const start = { x: W / 2 + asNumber(spec.panX, 0), y: H / 2 + asNumber(spec.panY, 0), zoom };
    const keys = [
      { at: 0, x: start.x, y: start.y, zoom, ease: 'linear' },
      { at: duration, x: start.x, y: start.y, zoom: zoom * push, ease: 'easeInOutSine' }
    ];
    const cam = { start, keyframes: keys };
    if (spec.shake) cam.shake = { amount: asNumber(spec.shake, 4), seed: this.seed };
    return cam;
  }

  build() {
    if (!this.actors.length) {
      // allow prop-only? validation requires causal action; create a lead actor.
      this.addActor({ id: 'alex' });
    }
    // resolve dialogue ordering and duration
    const computed = this.computeDuration();
    let duration = this.duration !== null ? this.duration : Math.max(4, Math.ceil(computed + 0.55));
    if (computed > duration + 0.45) duration = Math.ceil(computed + 0.45);
    duration = Math.max(2, Math.min(600, duration));
    this.duration = duration;
    // Environment props
    this._addEnvironmentProps();
    // ensure actors enter unless explicitly visible start
    if (!this.beats.some((b) => b.action === 'enter') && this.actors.some((a) => a.start.visible === false)) {
      for (const a of this.actors.filter((x) => x.start.visible === false)) {
        const from = a.start.facing === -1 ? 'right' : 'left';
        this.act(a.id, 'enter', { at: 0.15, dur: 1.3, params: { from, x: a.start.x, y: a.start.y }, description: (a.name || a.id) + ' enters the scene.' });
      }
    }
    this._fillMotion(duration);
    // clamp timings inside duration
    for (const b of this.beats) {
      b.at = Math.round(util.clamp(b.at, 0, Math.max(0, duration - 0.3)) * 1000) / 1000;
      b.dur = Math.round(Math.min(b.dur, Math.max(0.2, duration - b.at - 0.05)) * 1000) / 1000;
    }
    for (const d of this.dialogue) {
      d.at = Math.round(util.clamp(d.at, 0, Math.max(0, duration - 0.6)) * 1000) / 1000;
      d.end = Math.round(util.clamp(d.end, d.at + 0.5, duration) * 1000) / 1000;
    }
    for (const c of this.text) {
      c.start = Math.round(util.clamp(c.start, 0, Math.max(0, duration - 0.7)) * 1000) / 1000;
      c.end = Math.round(util.clamp(c.end, c.start + 0.6, duration) * 1000) / 1000;
    }
    for (const p of this.presentation) {
      p.at = Math.round(util.clamp(p.at, 0, Math.max(0, duration - 0.5)) * 1000) / 1000;
      if (p.dur !== undefined) p.dur = Math.max(0.4, Math.min(p.dur, duration - p.at));
      if (p.end !== undefined) p.end = Math.min(p.end, duration);
    }
    for (const fx of this.effects) {
      fx.at = Math.round(util.clamp(fx.at, 0, Math.max(0, duration - 0.3)) * 1000) / 1000;
      fx.dur = Math.max(0.2, Math.min(fx.dur, duration - fx.at));
    }
    const hasCues = this.text.length > 0;
    const hasBubbles = this.dialogue.length > 0;
    const hasPopText = this.presentation.some((p) => p.type === 'popText' || p.title || p.body || p.text);
    let textless = this.textless;
    if (textless === undefined) textless = !hasCues && !hasBubbles && !hasPopText;
    const chrome = this.chrome === undefined ? (this.mode === 'presentation' ? this.features.chrome : false) : Boolean(this.chrome);
    const scene = {
      schemaVersion: 1,
      id: this.id,
      chapterId: this.chapterId,
      chapterNumber: this.chapterNumber,
      chapterTitle: this.chapterTitle,
      title: this.title,
      duration,
      summary: this.summary,
      setting: this.setting,
      mood: this.mood,
      pack: this.pack || 'international',
      storyShape: this.storyShape || null,
      symbol: this.symbol || null,
      archetype: this.archetype,
      seed: this.seed,
      locked: false,
      mode: this.mode,
      features: this.features,
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      chrome,
      textless,
      font: this.font,
      environment: this.environment !== false,
      camera: this._buildCamera(duration),
      actors: this.actors,
      props: this.props,
      beats: this.beats.slice().sort((a, b) => a.at - b.at),
      text: this.text.slice().sort((a, b) => a.start - b.start),
      dialogue: this.dialogue.slice().sort((a, b) => a.at - b.at),
      assets: this.assets,
      presentation: this.presentation.slice().sort((a, b) => (a.at || 0) - (b.at || 0)),
      effects: this.effects,
      transitionIn: this.transitionIn,
      transitionOut: this.transitionOut,
      continuity: {},
      motif: null
    };
    if (this.audioSpec) scene.audio = this.audioSpec;
    if (this.directionSpec) scene.direction = this.directionSpec;
    if (this.lightingSpec) scene.lighting = this.lightingSpec;
    return scene;
  }
}

function buildSceneFromSpec(spec, options) {
  const o = options || {};
  const s = spec || {};
  const locale = i18n.normalizeLocale(s.locale || o.locale || 'en');
  const mode = modes.normalizeMode(s.mode || o.mode || 'explainer');
  const features = modes.resolveFeatures(mode, Object.assign({}, o.features || {}, s.features || {}));
  const sceneFormat = format.formatFrom(s.format || s.resolution || (s.width && s.height ? { width: s.width, height: s.height } : null) || s.ratio || o.format || null);
  const builder = new SceneBuilder({
    id: s.id || ('s' + String((o.index || 0) + 1).padStart(2, '0')),
    index: o.index || 0,
    chapterId: s.chapterId || o.chapterId || 'ch01',
    chapterNumber: s.chapterNumber || o.chapterNumber || 1,
    chapterTitle: s.chapterTitle || o.chapterTitle || '',
    title: s.title || s.name || (locale === 'fa' ? 'صحنه ' + (o.number || ((o.index || 0) + 1)) : 'Scene ' + (o.number || ((o.index || 0) + 1))),
    summary: s.summary || s.goal || '',
    duration: s.duration,
    locale, mode, features,
    topic: o.topic || '',
    seed: s.seed,
    mood: s.mood || o.mood,
    pack: s.pack || o.pack || null,
    storyShape: s.storyShape || o.storyShape || null,
    symbol: s.symbol || o.symbol || null,
    archetype: s.archetype,
    setting: s.setting || s.location || o.setting || 'stage',
    environment: s.environment === undefined ? (o.environment === undefined ? true : o.environment) : s.environment,
    weather: s.weather || o.weather,
    timeOfDay: s.timeOfDay || o.timeOfDay,
    chrome: s.chrome,
    textless: s.textless,
    font: s.font || o.font || null,
    camera: s.camera || o.camera,
    transitionIn: s.transitionIn,
    transitionOut: s.transitionOut,
    environment: s.environment !== false && s.noEnvironment !== true,
    fillMotion: s.fillMotion !== false,
    format: sceneFormat,
    audio: s.audio && typeof s.audio === 'object' ? s.audio : (o.audio && typeof o.audio === 'object' ? null : null),
    isFirst: o.isFirst
  });
  if (s.environment === false || s.noEnvironment === true) builder.noEnvironment = true;
  if (s.audio && typeof s.audio === 'object') builder.audioSpec = util.clone(s.audio);
  if (s.sound && typeof s.sound === 'object') builder.audioSpec = Object.assign({}, builder.audioSpec || {}, util.clone(s.sound));
  if (s.mood) builder.mood = s.mood;
  if (s.storyShape) builder.storyShape = s.storyShape;
  if (s.pack) builder.pack = s.pack;
  if (s.symbol !== undefined) builder.symbol = s.symbol;
  if (s.archetype) builder.archetype = s.archetype;
  if (s.title) builder.title = s.title;

  // assets before images
  for (const asset of s.assets || []) builder.addAsset(asset);

  // actors
  const cast = Array.isArray(s.cast) ? s.cast : [];
  for (const a of cast.concat(s.actors || [])) {
    if (typeof a === 'string') builder.addActor({ id: a });
    else builder.addActor(a);
  }
  if (s.cast && !Array.isArray(s.cast) && s.cast.actors) for (const a of s.cast.actors) builder.addActor(a);
  if (!builder.actors.length) {
    const first = (o.script && o.script.cast && o.script.cast[0]) || { id: 'alex', name: 'Alex' };
    builder.addActor(first);
  }

  // props
  for (const p of s.props || []) builder.addProp(p);

  // beats / actions / sequence
  const rawActions = s.beats || s.actions || s.sequence || [];
  for (const b of rawActions) {
    if (!b || typeof b !== 'object') continue;
    if (b.kind === 'prop' || b.kind === 'camera' || b.kind === 'effect' || b.kind === 'stage' || b.kind === 'text' || b.kind === 'pause') {
      const beat = Object.assign({ id: b.id || (builder.id + '-b' + (++builder._beatSeq)), params: b.params || {}, description: b.description || ('Stage beat: ' + (b.action || b.kind)) }, b);
      if (beat.description.length < 3) beat.description = 'Stage beat.';
      builder.beats.push(beat);
      continue;
    }
    const actorId = b.actor || b.actorId || (b.params && b.params.actor) || builder.actors[0].id;
    const actionRaw = b.action || (b.emotion ? (EMOTION_ACTION[b.emotion] || 'react') : null) || (b.expression ? 'react' : null) || 'gesture';
    const opts = {
      at: b.at, dur: b.dur, params: Object.assign({}, b.params || {}), description: b.description,
      expression: b.expression || (actionRaw === 'react' ? b.emotion : (b.expression || undefined)),
      target: b.target, protected: b.protected, intentional_repeat: b.intentional_repeat, continuous_action: b.continuous_action
    };
    if (b.emotion && b.expression === undefined) opts.expression = b.emotion;
    if (actionRaw === 'say' || (b.action === 'say' && b.text) || (b.action === 'dialogue')) {
      builder.say(actorId, b.text || opts.params.text || '', { at: b.at, dur: b.dur, style: b.style || b.bubble, lang: b.lang });
      continue;
    }
    builder.act(actorId, actionRaw, opts);
  }

  // emotes shorthand
  for (const e of s.emotes || s.reactions || []) {
    if (!e || typeof e !== 'object') continue;
    const actorId = e.actor || builder.actors[0].id;
    builder.emote(actorId, e.emotion || e.expression || 'happy', { at: e.at, dur: e.dur, description: e.description });
  }

  // dialogue
  for (const d of s.dialogue || s.lines || []) {
    if (typeof d === 'string') builder.say(builder.actors[builder.dialogue.length % builder.actors.length].id, d);
    else builder.addDialogue(d);
  }

  // effects shorthand
  if (typeof s.effect === 'string') builder.effect(s.effect, s.effectOptions || {});
  for (const fx of s.effects || []) {
    if (typeof fx === 'string') builder.effect(fx, {});
    else builder.effect(fx.type || fx.action, fx);
  }

  // text cues
  for (const cue of s.text || s.captions || []) {
    if (typeof cue === 'string') builder.textCue(cue, {});
    else {
      const c = Object.assign({}, cue);
      const value = c.text || c.value || '';
      if (c.pop) c.layout = 'pop';
      if (c.role === 'pop') { c.role = 'keyword'; c.layout = 'pop'; }
      builder.textCue(value, c);
    }
  }

  // popups / presentation / images
  for (const p of s.presentation || s.popups || []) {
    if (typeof p === 'string') builder.popText(p, {});
    else if (p.image || (p.src && !p.type) || (p.file && !p.type)) builder.addImage(p);
    else {
      const item = Object.assign({}, p);
      if (!item.type) item.type = item.text ? 'popText' : (item.title || item.body ? 'card' : 'card');
      builder.popup(item);
    }
  }
  for (const pop of s.popTexts || []) {
    if (typeof pop === 'string') builder.popText(pop, {});
    else builder.popText(pop.text || pop.value || '', pop);
  }
  for (const img of s.images || []) builder.addImage(img);

  if (s.direction) builder.direction(s.direction);
  if (s.lighting) builder.lighting(s.lighting);
  if (s.audio && typeof s.audio === 'object') builder.audioSpec = util.clone(s.audio);
  if (s.camera) builder.camera(s.camera);
  if (s.shots && !(s.camera && s.camera.shots)) builder.shots(s.shots);
  if (s.focus) {
    if (Array.isArray(s.focus)) for (const f of s.focus) builder.focus(f.target, f);
    else builder.focus(s.focus.target || s.focus, s.focus);
  }
  for (const b of builder.beats.filter((x) => x.kind === 'camera')) { /* already present */ }

  if (s.transitions) builder.transition(s.transitions);
  if (s.chapterTitle && !builder.chapterTitle) builder.chapterTitle = s.chapterTitle;
  const built = builder.build();
  if (s.storyShape || o.storyShape) built.storyShape = s.storyShape || o.storyShape;
  if (s.symbol !== undefined) built.symbol = s.symbol;
  return built;
}

function buildStory(scenes, meta) {
  const locale = i18n.normalizeLocale(meta.locale || 'en');
  const groups = [];
  for (const sc of scenes) {
    let g = groups.find((x) => x.id === sc.chapterId);
    if (!g) { g = { id: sc.chapterId || ('ch' + String(groups.length + 1).padStart(2, '0')), title: sc.chapterTitle || sc.title, sceneIds: [], durationSec: 0, first: sc }; groups.push(g); }
    g.sceneIds.push(sc.id);
    g.durationSec += sc.duration;
  }
  const chapters = groups.map((g) => ({
    id: g.id,
    title: g.title,
    hook: g.first.summary || g.first.title,
    summary: g.first.summary || g.first.title,
    beats: scenes.filter((s) => s.chapterId === g.id).map((s) => s.title).slice(0, 5),
    payoff: (scenes.filter((s) => s.chapterId === g.id).slice(-1)[0] || g.first).summary || g.title,
    transitionOut: 'fade',
    sceneIds: g.sceneIds,
    durationSec: g.durationSec,
    guideSceneId: null
  }));
  const actors = [];
  for (const sc of scenes) for (const a of sc.actors || []) {
    if (!actors.some((x) => x.castId === a.castId)) actors.push({ id: a.id, castId: a.castId, name: a.name || a.id, role: a.role || 'lead', height: a.start.height, accessories: a.accessories });
  }
  const props = Array.from(new Set(scenes.flatMap((s) => (s.props || []).filter((p) => !p.environment).map((p) => p.kind))));
  const locations = Array.from(new Set(scenes.map((s) => s.setting)));
  const total = scenes.reduce((n, s) => n + s.duration, 0);
  return {
    schemaVersion: 1,
    title: meta.title || (locale === 'fa' ? 'فیلم بی‌صدا' : 'Silent Film'),
    thesis: meta.thesis || meta.logline || (locale === 'fa' ? 'روایتی بصری و بی‌صدا.' : 'A silent visual story.'),
    hook: chapters[0] ? chapters[0].hook : '',
    throughline: meta.throughline || meta.logline || '',
    motifs: meta.motifs || [],
    characters: actors,
    acts: [{ id: 'act1', title: locale === 'fa' ? 'پرده اول' : 'Act I', goal: meta.logline || '', durationSec: total, chapters }],
    castStatePlan: actors.map((c) => ({ castId: c.castId, height: c.height, accessories: c.accessories })),
    props, locations,
    continuityNotes: [],
    reconciliation: null,
    blueprint: meta.blueprint || 'director',
    storyShape: meta.storyShape || null,
    mode: meta.mode || null,
    features: meta.features || null
  };
}

function compileDirector(input, options) {
  const opts = options || {};
  const script = typeof input === 'string' ? JSON.parse(input) : util.clone(input || {});
  const scriptFormat = format.formatFrom(script.format || script.resolution || script.ratio || opts.format || null, format.FORMATS['16:9']);
  const locale = i18n.normalizeLocale(script.locale || opts.locale || 'en');
  const mode = modes.normalizeMode(script.mode || opts.mode || 'explainer');
  const features = modes.resolveFeatures(mode, Object.assign({}, opts.features || {}, script.features || {}));
  const warnings = [];
  const rawScenes = script.scenes || script.shots || [];
  if (!Array.isArray(rawScenes) || !rawScenes.length) throw new Error('director: script.scenes must be a non-empty array');
  const scenes = [];
  for (let i = 0; i < rawScenes.length; i++) {
    const rs = Object.assign({}, rawScenes[i]);
    if (script.features && !rs.features) rs.features = script.features;
    if (script.mode && !rs.mode) rs.mode = script.mode;
    if (script.font && !rs.font) rs.font = script.font;
    if (script.pack && !rs.pack) rs.pack = script.pack;
    const scene = buildSceneFromSpec(rs, {
      locale, mode, features, index: i, topic: script.topic || script.title || '',
      storyShape: rs.storyShape || script.storyShape || null,
      chapterId: rs.chapterId || ('ch' + String(i + 1).padStart(2, '0')),
      chapterNumber: rs.chapterNumber || (i + 1),
      chapterTitle: rs.chapterTitle || script.title || '',
      isFirst: i === 0,
      format: rs.format || rs.resolution || (rs.width && rs.height ? { width: rs.width, height: rs.height } : null) || scriptFormat,
      audio: script.audio && typeof script.audio === 'object' && !rs.audio ? script.audio : undefined,
      script
    });
    if (Array.isArray(script.assets)) {
      scene.assets = scene.assets || [];
      for (const a of script.assets) {
        if (!a || !a.id) continue;
        if (!scene.assets.some((x) => x.id === a.id)) scene.assets.push(Object.assign({}, a));
      }
    }
    if (scene.direction) {
      try {
        const directionLib = require('./direction');
        const dirFormat = scene.format || {
          width: scene.width || (script.format && script.format.width) || 1920,
          height: scene.height || (script.format && script.format.height) || 1080
        };
        directionLib.resolveDirection(scene, { width: dirFormat.width || 1920, height: dirFormat.height || 1080, theme: script.theme || opts.theme || 'midnight-glass' });
      } catch (error) {
        warnings.push(scene.id + ': ' + (error.message || String(error)));
      }
    }
    scenes.push(scene);
  }
  // inherit chapter metadata when scenes belong to same chapter
  const scriptShape = storyShapes.choose([script.title, script.logline, script.topic].filter(Boolean).join(' '), { shape: script.storyShape });
  for (const sc of scenes) if (!sc.storyShape) sc.storyShape = scriptShape.id;
  const story = script.story && script.story.acts ? script.story : buildStory(scenes, {
    title: script.title, logline: script.logline || script.description, locale, mode, features,
    blueprint: 'director', storyShape: scriptShape.id
  });
  if (story && !story.storyShape) story.storyShape = scriptShape.id;
  if (!story.acts || !story.acts.length) {
    const rebuilt = buildStory(scenes, { title: script.title, logline: script.logline, locale, mode, features });
    Object.assign(story, rebuilt);
  }
  return {
    script,
    title: script.title || (locale === 'fa' ? 'فیلم بی‌صدا' : 'Silent Film'),
    logline: script.logline || script.description || '',
    topic: script.topic || script.title || '',
    locale,
    mode,
    features,
    theme: script.theme || script.style || script.stylePack || opts.theme || null,
    format: scriptFormat,
    audio: script.audio && typeof script.audio === 'object' ? script.audio : null,
    scenes,
    story,
    warnings
  };
}

const TOOLS = {
  direction: 'scene.direction = {character, verb, emotion, intensity, gesture, gaze, stance, locomotion, propInteraction:{prop,interaction,approach}, beats, shot, cameraMove, lightingMood, transition, caption, emphasis, duration:"auto"|seconds} — semantic direction; a deterministic resolver computes poses, IK, contact, camera and light. Allowed values are generated from engine code (see promptVocabulary).',
  actor: 'SceneBuilder.addActor({id,cast,outfit,profession,pack,x,y,height,facing,pose,expression,accessories,color,handStyle:"simple"|"fingers"}) — place a layered storybook character. Character ids: mira, dara, setareh, parvin (main story cast), niloofar, kian, hossein, tara, omid, rana, sahar, reza. Outfits/professions are separate data (outfit id, profession: everyday|doctor|nurse|teacher|student|chef|shopkeeper|officeWorker|farmer|builder|driver|policeOfficer|firefighter|scientist|artist|athlete). Every character has the same plain white fill; no skin-tone settings, ethnic features or culture-specific designs. No head coverings, wraps or hoods exist; hats sit only on top of the head. Hair styles: sidepart, crop, quiff, childtuft, ponytail, topbun, pigtails, bob, elder (global setting turns hair off). Adults: head 38%, neck 4%, torso 31%, legs 27%; children: 44/3/30/23. Hands are rounded mittens with a thumb (fingers opt-in).',
  setting: 'SceneBuilder.location(name,{weather,timeOfDay}) — park, office, cafe, home, bedroom, classroom/school, library, street, supermarket/shop, gym, beach, forest, mountain, space, studio, kitchen, hospital, transit, explainer (clean white), stage. Scene mood sets the palette: bright (default), warm-evening, night, dramatic, clean. Adds layered background props sized from character landmarks (chair near knee, table hip/waist, door taller than an adult).',
  prop: 'SceneBuilder.addProp({kind,x,y,scale,color}) — bench, lampPost, monitor, laptop, keyboard, chair, table, sofa, bed, whiteboard, cup, ball, mountain, sun, moon, building, sign, guitar, microphone, trophy, flag, umbrella, backpack, tree, box, lightbulb, heart, clock, target, chart, book, phone, plant, car, house, door, window, etc.',
  act: 'SceneBuilder.act(actorId, action, {at,dur,params,expression,description}) — locomotion/acting/emotion actions: enter, exit, walkTo, runTo, jump, sit, stand, lookAt, point, gesture, reach, grab, push, pull, press, open, close, react, smile, frown, grieve, sigh, cheer, clap, tremble, pace, kneel, bow, stretch, dance, read, eat, drink, listen, whisper, give, take, celebrate, think, reflect, facepalm, cry, laugh, type, write, draw, etc.',
  say: 'SceneBuilder.say(actorId, text, {at,dur,style:"cloud|round|speech|thought",lang}) — speech bubble above the speaker with mouth animation.',
  textCue: 'SceneBuilder.textCue(text, {role,layout,at,start,end,emphasis,wordReveal,wordTimings,x,y,pop}) — on-screen caption/title; layout:"pop" renders large pop-styled text. wordReveal:true reveals each word on its wordTimings (on-the-word narration reveal).',
  popText: 'SceneBuilder.popText(text,{at,dur,size,color,x,y,align}) — big pop-styled text overlay.',
  popup: 'SceneBuilder.popup(type, fields) — card, callout, quote, counter, bar, timeline, diagram, icon, split, image, popText, takeawayStrip, etc. Only add when the brief asks for pop-ups/presentation.',
  image: 'SceneBuilder.addImage({asset,at,dur,x,y,w,h,fit:"cover|contain",filter:{grayscale,sepia,brightness,contrast,saturate,blur,hue},duotone,tint,frame:"polaroid|photo|none",shape:"rounded|circle|arch|rect",kenBurns:{zoomFrom,zoomTo,panX,panY},caption,topText,bottomText,label,reveal}) — image/asset with cinematic processing.',
  asset: 'SceneBuilder.addAsset({id,file,alt,source,license,creator}) — register a local downloaded image under project assets/ (no remote URL at render time).',
  effect: 'SceneBuilder.effect("confetti|flash|sparkles|particles|speedLines|impact|glow", {at,dur,...}) — visual accent.',
  camera: 'SceneBuilder.camera({zoom,push,panX,panY,shake,shots}) / .shot(type,target,{at,move,zoom,follow,offsetX,offsetY}) / .shots([...]) / .focus(target,{at,zoom}). Shot presets: wide (full stage), medium, mediumCloseUp (waist-up), closeUp (head+shoulders, readable face), face (tight face close-up with headroom), extremeCloseUp, twoShot (two actors), group (all actors), overShoulder, custom {x,y,zoom}. target: actor id, array of ids, "all", or {x,y}. at = when the move starts; move = transition seconds (default 1.35, speed-validated); follow=true tracks the actor. Captions/titles/speech boxes stay crisp in screen space; the world/backdrop move under camera.',
  dialogue: 'dialogue:[{actor,text,at,dup? ,end,style}] or dialogue:[{actor,text}] — alternating conversation; bubbles are scheduled sequentially when at is omitted.',
  text: 'text:[{text,role,start,end,layout,emphasis,x,y}] — subtitles/captions.',
  assets: 'assets:[{id,file:"assets/photo.png",alt,source,license}] + images:[{asset,at,dur,frame,filter,kenBurns}] — downloaded/local imagery.',
  transitions: 'transitionIn/transitionOut:{type:"cut|fade|wipe|pushMatch",dur} or transitions:{in,out}.',
  scene: 'scene fields: setting, mood (bright|warm-evening|night|dramatic|clean), storyShape (' + storyShapes.list().map((x) => x.id).join('|') + '), symbol (string or {kind,label,icon}), reveal:"word" captions with wordTimings, camera.shots, lightingMood. Describe intent; the engine computes positions.'
};

function describeTools() {
  const tools = Object.keys(TOOLS).map((k) => ({ name: k, description: TOOLS[k] }));
  try {
    const directionLib = require('./direction');
    tools.push({ name: 'direction_vocabulary', description: directionLib.promptVocabulary() });
  } catch (e) { /* direction layer optional in legacy bundles */ }
  return tools;
}

module.exports = { SceneBuilder, buildSceneFromSpec, compileDirector, buildStory, TOOLS, describeTools, ACTION_ALIASES, EMOTION_ACTION, coerceParams };
