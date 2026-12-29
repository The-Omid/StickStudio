'use strict';

const util = require('./util');

// Cinematography presets. Framing is expressed in screen pixels where possible
// so faces stay readable and expressions clear at every zoom level; the camera
// only transforms the world layer (characters/props/backdrop) while captions,
// titles, speech boxes and pop-ups stay in crisp screen space.
const SHOT_ALIASES = {
  wide: 'wide', establishing: 'wide', extremeWide: 'wide', stage: 'wide',
  medium: 'medium', ms: 'medium',
  mediumCloseUp: 'mediumCloseUp', mediumCloseup: 'mediumCloseUp', mcu: 'mediumCloseUp',
  closeUp: 'closeUp', closeup: 'closeUp', close: 'closeUp', cu: 'closeUp',
  face: 'face', faceCloseUp: 'face', closeFace: 'face',
  extremeCloseUp: 'extremeCloseUp', extremeCloseup: 'extremeCloseUp', ecu: 'extremeCloseUp',
  twoShot: 'twoShot', twoshot: 'twoShot', pair: 'twoShot',
  group: 'group', all: 'group', ensemble: 'group',
  overShoulder: 'overShoulder', ots: 'overShoulder',
  custom: 'custom'
};

const SHOT_PRESETS = {
  wide: { description: 'Full stage; characters small, environment visible.' },
  medium: { description: 'Head to feet with headroom for speech boxes.' },
  mediumCloseUp: { description: 'Waist-up; clear face, shoulders and hands.' },
  closeUp: { description: 'Head and shoulders; expressions remain readable.' },
  face: { description: 'Tight face close-up with safe headroom above.' },
  extremeCloseUp: { description: 'Very tight face detail for emotional beats.' },
  twoShot: { description: 'Frames two characters together, balanced on stage.' },
  group: { description: 'Frames all visible characters together.' },
  overShoulder: { description: 'Close framing offset toward a subject.' },
  custom: { description: 'Explicit x/y/zoom.' }
};

const CAMERA = {
  minZoom: 0.85,
  maxZoom: 5.5,
  defaultMove: 1.35,
  maxZoomRate: 4.0, // zoom units per second
  maxPanSpeed: 2400, // world pixels per second
  safeTop: 96,
  safeBottom: 96
};

function normalizeShotType(raw) {
  const key = String(raw || 'medium').trim();
  if (SHOT_ALIASES[key]) return SHOT_ALIASES[key];
  const lower = key.toLowerCase();
  for (const k of Object.keys(SHOT_ALIASES)) {
    if (k.toLowerCase() === lower) return SHOT_ALIASES[k];
  }
  return 'medium';
}

function asNum(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeShot(raw, index, duration) {
  const s = typeof raw === 'string' ? { shot: raw } : Object.assign({}, raw || {});
  const shot = normalizeShotType(s.shot || s.type || s.preset || s.name || 'medium');
  let target = s.target !== undefined ? s.target : (s.actor !== undefined ? s.actor : (s.subject !== undefined ? s.subject : null));
  if (typeof target === 'string' && /^stage$|^wide$|^scene$/i.test(target)) target = null;
  if (target && typeof target === 'string' && target.includes(',')) target = target.split(',').map((x) => x.trim()).filter(Boolean);
  const at = Math.max(0, asNum(s.at, 0));
  const move = Math.max(0.28, asNum(s.move !== undefined ? s.move : s.transition, CAMERA.defaultMove));
  const out = {
    id: s.id || ('shot-' + (index + 1)),
    shot, at: Math.round(at * 1000) / 1000,
    move: Math.round(move * 1000) / 1000,
    target,
    follow: s.follow === undefined ? true : Boolean(s.follow),
    ease: s.ease || 'easeInOutSine',
    normalized: true
  };
  if (s.zoom !== undefined && Number.isFinite(Number(s.zoom))) out.zoom = util.clamp(Number(s.zoom), CAMERA.minZoom, CAMERA.maxZoom);
  if (s.x !== undefined && Number.isFinite(Number(s.x))) out.x = Number(s.x);
  if (s.y !== undefined && Number.isFinite(Number(s.y))) out.y = Number(s.y);
  if (s.push !== undefined && Number.isFinite(Number(s.push))) out.push = util.clamp(Number(s.push), 0.8, 1.12);
  if (s.offsetX !== undefined && Number.isFinite(Number(s.offsetX))) out.offsetX = Number(s.offsetX);
  if (s.offsetY !== undefined && Number.isFinite(Number(s.offsetY))) out.offsetY = Number(s.offsetY);
  if (s.hold !== undefined) out.hold = asNum(s.hold, move);
  return out;
}

function normalizeShots(shots, duration) {
  if (!Array.isArray(shots) || !shots.length) return [];
  const out = shots.map((s, i) => (s && s.normalized ? s : normalizeShot(s, i, duration)));
  out.sort((a, b) => a.at - b.at || String(a.id).localeCompare(String(b.id)));
  // Clamp transition duration to the remaining scene time. A shot's move is
  // the transition INTO that shot starting at shot.at, so it must not be
  // shortened by the gap to the following shot.
  const end = duration && duration > 0 ? duration : Infinity;
  for (let i = 0; i < out.length; i++) {
    const remaining = end - out[i].at;
    if (Number.isFinite(remaining) && remaining > 0 && out[i].move > remaining) {
      out[i].move = Math.max(0.28, Math.round((remaining - 0.02) * 1000) / 1000);
    }
  }
  return out;
}

function actorInfo(st) {
  const h = st.height || 360;
  const solvedHead = st.solved && st.solved.head;
  const headR = solvedHead && solvedHead.r ? solvedHead.r : h * 0.105;
  const head = solvedHead && solvedHead.x !== undefined
    ? { x: solvedHead.x, y: solvedHead.y }
    : { x: st.x || 0, y: (st.y || 0) - h * 0.91 };
  return { x: st.x || 0, y: st.y || 0, h, head, headR, top: head.y - headR, facing: st.facing || 1 };
}

function findActors(target, actorStates) {
  const list = actorStates || [];
  if (Array.isArray(target)) {
    return target.map((id) => list.find((a) => a.id === id)).filter(Boolean);
  }
  if (target && typeof target === 'object' && target.x !== undefined) return [];
  if (typeof target === 'string') {
    const hit = list.find((a) => a.id === target);
    return hit ? [hit] : [];
  }
  return [];
}

function framingForShot(shot, ctx) {
  const W = ctx.width || 1920;
  const H = ctx.height || 1080;
  const states = ctx.actorStates || [];
  const visible = states.filter((s) => s.visible !== false);
  const pool = visible.length ? visible : states;
  const targetActors = findActors(shot.target, pool);
  const targetPoint = shot.target && typeof shot.target === 'object' && shot.target.x !== undefined ? shot.target : null;

  const pick = (arr) => arr.length ? arr : pool.slice(0, 2);
  let fr = { x: W / 2, y: H / 2, zoom: 1 };

  const portrait = H > W * 1.05;
  // Goals are expressed as fractions of the frame height so vertical framing is
  // composed for a phone (larger heads/figures) instead of being a crop.
  const single = (st, mode) => {
    const info = actorInfo(st);
    if (mode === 'medium') {
      const zoom = util.clamp((H * 0.5556) / (1.015 * info.h), 1.18, portrait ? 2.1 : 1.9);
      return { x: info.x, y: info.y - info.h * 0.34, zoom };
    }
    if (mode === 'mediumCloseUp') {
      const zoom = util.clamp((H * 0.648) / (1.015 * info.h), 1.6, 2.9);
      return { x: info.x, y: info.head.y + info.h * 0.1, zoom };
    }
    if (mode === 'closeUp') {
      const zoom = util.clamp((H * 0.1852) / (0.21 * info.h), 2.25, 3.4);
      const targetScreenY = H * 0.40;
      return { x: info.head.x, y: info.head.y + (H / 2 - targetScreenY) / zoom, zoom };
    }
    if (mode === 'face') {
      const zoom = util.clamp((H * 0.2778) / (0.21 * info.h), 2.4, 4.6);
      const targetScreenY = H * 0.44;
      return { x: info.head.x, y: info.head.y + (H / 2 - targetScreenY) / zoom, zoom };
    }
    if (mode === 'extremeCloseUp') {
      const zoom = util.clamp((H * 0.352) / (0.21 * info.h), 3.2, 5.2);
      const targetScreenY = H * 0.45;
      return { x: info.head.x, y: info.head.y + (H / 2 - targetScreenY) / zoom, zoom };
    }
    if (mode === 'overShoulder') {
      const zoom = util.clamp(2.0 * (360 / info.h), 1.7, 2.8);
      return { x: info.x + info.facing * info.h * 0.12, y: info.head.y + info.h * 0.16, zoom };
    }
    return { x: W / 2, y: H / 2, zoom: 1 };
  };

  if (shot.shot === 'wide') {
    fr = { x: W / 2, y: H / 2, zoom: 1 };
  } else if (shot.shot === 'twoShot') {
    let arr = targetActors.length >= 2 ? targetActors.slice(0, 2) : pick(pool);
    if (arr.length === 1) fr = single(arr[0], 'medium');
    else if (arr.length >= 2) {
      const i1 = actorInfo(arr[0]); const i2 = actorInfo(arr[1]);
      const avgH = (i1.h + i2.h) / 2;
      const span = Math.abs(i1.x - i2.x) + avgH * 0.96;
      const zoom = util.clamp((W * (portrait ? 0.86 : 0.72)) / Math.max(1, span), 1.0, 1.85);
      fr = { x: (i1.x + i2.x) / 2, y: (i1.y + i2.y) / 2 - avgH * 0.40, zoom };
    }
  } else if (shot.shot === 'group') {
    const arr = targetActors.length >= 2 ? targetActors : (pool.length ? pool : targetActors);
    if (arr.length === 1) fr = single(arr[0], 'medium');
    else if (arr.length >= 2) {
      const infos = arr.map(actorInfo);
      const xs = infos.map((i) => i.x);
      const ys = infos.map((i) => i.y);
      const avgH = infos.reduce((n, i) => n + i.h, 0) / infos.length;
      const span = Math.max(...xs) - Math.min(...xs) + avgH * 1.0;
      const zoom = util.clamp((W * (portrait ? 0.86 : 0.74)) / Math.max(1, span), 1.0, 1.55);
      fr = { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 - avgH * 0.40, zoom };
    }
  } else if (targetPoint) {
    const zoom = shot.zoom !== undefined ? shot.zoom : 1.6;
    fr = { x: targetPoint.x, y: targetPoint.y, zoom };
  } else if (shot.shot === 'custom') {
    fr = { x: shot.x !== undefined ? shot.x : W / 2, y: shot.y !== undefined ? shot.y : H / 2, zoom: shot.zoom !== undefined ? shot.zoom : 1 };
  } else {
    const st = targetActors[0] || pool[0];
    if (st) fr = single(st, shot.shot);
    else fr = { x: W / 2, y: H / 2, zoom: shot.shot === 'wide' ? 1 : 1.35 };
  }

  if (shot.x !== undefined) fr.x = shot.x;
  if (shot.y !== undefined) fr.y = shot.y;
  if (shot.zoom !== undefined) fr.zoom = shot.zoom;
  if (shot.offsetX !== undefined) fr.x += shot.offsetX;
  if (shot.offsetY !== undefined) fr.y += shot.offsetY;
  fr.zoom = util.clamp(fr.zoom, CAMERA.minZoom, CAMERA.maxZoom);
  return fr;
}

function clampCameraState(state, width, height) {
  const W = width || 1920;
  const H = height || 1080;
  const zoom = util.clamp(state.zoom === undefined ? 1 : state.zoom, CAMERA.minZoom, CAMERA.maxZoom);
  const halfW = W / (2 * zoom);
  const halfH = H / (2 * zoom);
  const x = halfW >= W / 2 ? W / 2 : util.clamp(state.x === undefined ? W / 2 : state.x, halfW, W - halfW);
  const y = halfH >= H / 2 ? H / 2 : util.clamp(state.y === undefined ? H / 2 : state.y, halfH, H - halfH);
  return { x, y, zoom };
}

function actorsAtFromOptions(options, fallback) {
  const o = options || {};
  if (typeof o.actorsAt === 'function') return o.actorsAt;
  if (o.actorStates) return () => o.actorStates;
  return () => fallback || [];
}

function shotFramingAt(shot, t, options) {
  const o = options || {};
  const width = o.width || 1920;
  const height = o.height || 1080;
  let states = o.actorStates || [];
  if (shot.follow === false && shot.target) {
    try { states = actorsAtFromOptions(o)(Math.max(0, shot.at)); } catch (e) { states = o.actorStates || []; }
  }
  return framingForShot(shot, { width, height, actorStates: states });
}

function evaluateShots(shotsInput, t, options) {
  const o = options || {};
  const W = o.width || 1920;
  const H = o.height || 1080;
  const duration = o.duration || 0;
  const shots = normalizeShots(shotsInput, duration);
  if (!shots.length) return null;
  let idx = 0;
  for (let i = 0; i < shots.length; i++) if (shots[i].at <= t) idx = i;
  const curShot = shots[idx];
  const cur = shotFramingAt(curShot, t, o);
  if (idx === 0) {
    if (curShot.at > 0.001 && t < curShot.at + curShot.move) {
      const initial = o.camera && o.camera.start ? { x: o.camera.start.x, y: o.camera.start.y, zoom: o.camera.start.zoom || 1 } : { x: W / 2, y: H / 2, zoom: 1 };
      const k = util.ease(curShot.ease || 'easeInOutSine', util.clamp01((t - curShot.at) / Math.max(0.001, curShot.move)));
      return clampCameraState({ x: util.lerp(initial.x, cur.x, k), y: util.lerp(initial.y, cur.y, k), zoom: util.lerp(initial.zoom, cur.zoom, k) }, W, H);
    }
    return clampCameraState(cur, W, H);
  }
  const prevShot = shots[idx - 1];
  const moveStart = curShot.at;
  const moveEnd = curShot.at + Math.max(0.05, curShot.move);
  if (t < moveEnd) {
    const prev = shotFramingAt(prevShot, t, o);
    const k = util.ease(curShot.ease || 'easeInOutSine', util.clamp01((t - moveStart) / Math.max(0.001, curShot.move)));
    return clampCameraState({ x: util.lerp(prev.x, cur.x, k), y: util.lerp(prev.y, cur.y, k), zoom: util.lerp(prev.zoom, cur.zoom, k) }, W, H);
  }
  return clampCameraState(cur, W, H);
}

function projectPoint(cam, point, width, height) {
  const W = width || 1920;
  const H = height || 1080;
  const z = cam && cam.zoom ? cam.zoom : 1;
  return {
    x: ((point.x || 0) - (cam ? cam.x : W / 2)) * z + W / 2,
    y: ((point.y || 0) - (cam ? cam.y : H / 2)) * z + H / 2
  };
}

function projectActorState(st, cam, width, height) {
  const W = width || 1920;
  const H = height || 1080;
  const z = cam && cam.zoom ? cam.zoom : 1;
  const out = Object.assign({}, st);
  out.x = ((st.x || 0) - (cam ? cam.x : W / 2)) * z + W / 2;
  out.y = ((st.y || 0) - (cam ? cam.y : H / 2)) * z + H / 2;
  out.height = (st.height || 360) * z;
  if (st.solved) {
    const sh = st.solved.head;
    if (sh) {
      out.solved = Object.assign({}, st.solved, {
        head: {
          x: (sh.x - (cam ? cam.x : W / 2)) * z + W / 2,
          y: (sh.y - (cam ? cam.y : H / 2)) * z + H / 2,
          r: (sh.r || 0) * z
        }
      });
    }
  }
  return out;
}

function shotSubjectBoxes(shot, options) {
  const o = options || {};
  const W = o.width || 1920;
  const H = o.height || 1080;
  if (shot.shot === 'wide' || shot.shot === 'custom' || !shot.target) return [];
  const states = o.actorStates || [];
  const targets = findActors(shot.target, states);
  return targets.map((st) => {
    const info = actorInfo(st);
    return { id: st.id, x: info.x, y: info.y, height: info.h, head: info.head, headR: info.headR, facing: info.facing };
  });
}

function cameraSpeedInfo(prev, cur, dt) {
  if (!prev || !cur || dt <= 0) return { zoomRate: 0, panSpeed: 0 };
  const zoomRate = Math.abs(cur.zoom - prev.zoom) / dt;
  const panSpeed = Math.hypot(cur.x - prev.x, cur.y - prev.y) / dt;
  return { zoomRate, panSpeed };
}

module.exports = {
  SHOT_PRESETS, SHOT_ALIASES, CAMERA, normalizeShotType, normalizeShot, normalizeShots,
  actorInfo, findActors, framingForShot, clampCameraState, evaluateShots, projectPoint,
  projectActorState, shotSubjectBoxes, cameraSpeedInfo
};
