'use strict';

const util = require('./util');
const format = require('./format');

function overlap(a, b, pad) {
  const p = pad || 0;
  return a.x < b.x + b.w + p && a.x + a.w + p > b.x && a.y < b.y + b.h + p && a.y + a.h + p > b.y;
}

function overlapArea(a, b) {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return x * y;
}

function areaOf(r) { return Math.max(1, r.w * r.h); }

function propBox(prop) {
  const propsReg = require('./registry/props');
  const def = propsReg.get(prop.kind);
  const scale = prop.scale === undefined ? 1 : prop.scale;
  const w = ((prop.w || def.w) * scale);
  const h = ((prop.h || def.h) * scale);
  const x = (prop.x === undefined ? 960 : prop.x) - w / 2;
  const y = (prop.y === undefined ? 620 : prop.y) - h / 2;
  return { x, y, w, h };
}

function actorBox(actor, groundY) {
  const start = actor.start || actor;
  const h = start.height || actor.height || 360;
  const x = start.x === undefined ? 640 : start.x;
  const y = start.y === undefined ? (groundY || 760) : start.y;
  const w = h * 0.42;
  return { x: x - w / 2, y: y - h * 0.98, w, h: h * 0.98 };
}

function actorStateBox(st) {
  const h = st.height || 360;
  const w = h * 0.42;
  return { x: st.x - w / 2, y: st.y - h * 0.98, w, h: h * 0.98 };
}

function sceneActorTrack(scene, actor) {
  const start = actor.start || {};
  const stage = scene.stage || {};
  const stageW = stage.width || scene.width || 1920;
  const groundY = stage.groundY || scene.groundY || 760;
  const x0 = start.x === undefined ? 640 : start.x;
  const y0 = start.y === undefined ? groundY : start.y;
  const h = start.height || actor.height || 360;
  const points = [{ x: x0, y: y0, h, at: 0, end: scene.duration }];
  const beats = (scene.beats || []).filter((b) => b.kind === 'action' && (b.actor === actor.id || b.actorId === actor.id));
  for (const b of beats) {
    const p = b.params || {};
    if (['enter', 'walkTo', 'runTo', 'sneakTo', 'stepBack', 'jump', 'fall', 'exit'].includes(b.action)) {
      let x = p.x;
      if (b.action === 'enter') {
        if (x === undefined) x = x0;
        const from = p.from || 'left';
        points.push({ x: maintainOff('enter', from, stageW, h), y: p.y === undefined ? y0 : p.y, h, at: b.at, end: b.at + (b.dur || 1.4) });
        x = p.x === undefined ? x0 : p.x;
      }
      if (b.action === 'exit') {
        const to = p.to || (p.x !== undefined && p.x > x0 ? 'right' : 'left');
        x = maintainOff('exit', to, stageW, h);
      }
      if (x !== undefined) points.push({ x, y: p.y === undefined ? y0 : p.y, h, at: b.at + (b.dur || 1), end: scene.duration });
    }
  }
  return points;
}

function maintainOff(kind, dir, width, h) {
  try { return require('./movement').offscreenX(kind, dir, { width, actorHeight: h }); }
  catch (e) { return dir === 'left' ? -220 : (width || 1920) + 220; }
}

function actorBoxesAt(scene, t) {
  const boxes = [];
  const groundY = (scene.stage && scene.stage.groundY) || scene.groundY || 760;
  for (const actor of scene.actors || []) {
    const track = sceneActorTrack(scene, actor);
    let pos = track[0];
    for (const p of track) {
      if (t >= p.at && t <= p.end + 0.001) { pos = p; }
      else if (t >= p.at) pos = p;
    }
    // check whether actor has exited before t
    let visible = (actor.start || {}).visible !== false;
    for (const b of (scene.beats || []).filter((x) => x.kind === 'action' && (x.actor === actor.id || x.actorId === actor.id)).sort((a, b) => a.at - b.at)) {
      if (t >= b.at + (b.dur || 1)) {
        if (b.action === 'exit') visible = false;
        if (b.action === 'enter') visible = true;
      }
      if (b.action === 'enter' && t >= b.at && t <= b.at + (b.dur || 1.4)) visible = true;
    }
    if (!visible) continue;
    boxes.push(Object.assign({ id: actor.id }, actorBox({ start: { x: pos.x, y: pos.y, height: pos.h } }, groundY)));
  }
  return boxes;
}

function actorBoxesInRange(scene, from, to, step) {
  const boxes = [];
  const a = Math.max(0, from);
  const b = Math.max(a, to);
  const st = Math.max(0.22, step || 0.35);
  const seen = new Set();
  for (let t = a; t <= b + 0.001; t += st) {
    for (const box of actorBoxesAt(scene, Math.min(t, b))) {
      const key = box.id + '|' + Math.round(box.x / 14) + '|' + Math.round(box.y / 14);
      if (seen.has(key)) continue;
      seen.add(key);
      boxes.push(box);
    }
  }
  boxes.push(...actorBoxesAt(scene, b));
  return boxes;
}

function activeAt(item, t, duration) {
  const at = item.at === undefined ? 0 : item.at;
  let end = item.end;
  if (end === undefined) end = item.dur !== undefined ? at + item.dur : duration;
  return t >= at - 0.015 && t <= Math.min(duration, end) + 0.015;
}

function captionBand(theme, dims) {
  const L = theme.layout || {};
  const H = dims.height || 1080;
  const top = L.captionTop || (H - 304);
  return { top, bottom: H - (L.safeBottom || 72) };
}

function safeRect(theme, dims) {
  const L = theme.layout || {};
  const W = dims.width || 1920;
  const H = dims.height || 1080;
  const sx = L.safeX || 96;
  const sl = L.safeLeft !== undefined ? L.safeLeft : sx;
  const sr = L.safeRight !== undefined ? L.safeRight : sx;
  const st = L.safeTop || 72;
  const sb = L.safeBottom || 72;
  return { x: sl, y: st, w: W - sl - sr, h: H - st - sb };
}

function presentationItems(scene, theme, duration, dims) {
  const presentation = require('./draw/presentation');
  return (scene.presentation || []).map((item) => {
    const rect = presentation.resolveRect(item, theme, item.type || 'card', duration, dims);
    const at = item.at === undefined ? 0 : item.at;
    let end = item.end;
    if (end === undefined) end = item.dur !== undefined ? at + item.dur : duration;
    return { item, rect: { x: rect.x, y: rect.y, w: rect.w, h: rect.h }, at, end: Math.min(duration, end) };
  });
}

function moveCandidates(rect, theme, dims) {
  const W = dims.width || 1920;
  const H = dims.height || 1080;
  const L = theme.layout || {};
  const safeX = L.safeX || 96;
  const safeTop = Math.max(80, L.safeTop || 72);
  const captionTop = L.captionTop || (H - 304);
  const maxBottom = captionTop - 16;
  const options = [
    { x: W - rect.x - rect.w, y: rect.y },
    { x: rect.x, y: safeTop + 120 },
    { x: safeX, y: rect.y },
    { x: Math.min(W - safeX - rect.w, Math.max(safeX, rect.x)), y: safeTop + 60 },
    { x: rect.x, y: Math.max(safeTop, maxBottom - rect.h) },
    { x: safeX, y: safeTop },
    { x: W - safeX - rect.w, y: safeTop },
    { x: Math.round((W - rect.w) / 2), y: safeTop + 90 }
  ];
  // grid fallback: 3 columns x 4 rows inside safe picture zone
  const colX = [safeX, Math.round((W - rect.w) / 2), W - safeX - rect.w];
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    const y = safeTop + Math.round((Math.max(0, maxBottom - safeTop - rect.h) * r) / Math.max(1, rows - 1));
    for (let c = 0; c < colX.length; c++) options.push({ x: colX[c], y });
  }
  return options.map((o) => ({
    x: util.clamp(o.x, safeX, Math.max(safeX, W - safeX - rect.w)),
    y: util.clamp(o.y, safeTop, Math.max(safeTop, maxBottom - rect.h))
  }));
}

function scoreRect(rect, obstacles, captionTop, theme, dims, actorBoxes) {
  let score = 0;
  const area = areaOf(rect);
  for (const ob of obstacles) {
    if (!overlap(rect, ob.rect, 12)) continue;
    score += 1000 + (overlapArea(rect, ob.rect) / Math.min(area, areaOf(ob.rect))) * 5000;
  }
  if (captionTop && rect.y + rect.h > captionTop - 8) score += 2000;
  for (const ab of actorBoxes || []) {
    if (overlap(rect, ab, 16)) score += 1200 + (overlapArea(rect, ab) / areaOf(ab)) * 4000;
  }
  const safe = safeRect(theme, dims);
  if (rect.x < safe.x - 1 || rect.x + rect.w > safe.x + safe.w + 1) score += 800;
  if (rect.y < safe.y - 1 || rect.y + rect.h > safe.y + safe.h + 1) score += 400;
  return score;
}


function pseudoActorStatesAt(scene, t) {
  const boxes = actorBoxesAt(scene, t);
  return boxes.map((b) => {
    const h = b.h / 0.98;
    return { id: b.id, x: b.x + b.w / 2, y: b.y + b.h, height: h, visible: true };
  });
}

function sceneCameraAt(scene, t, dims) {
  try {
    const camLib = require('./draw/camera');
    const states = pseudoActorStatesAt(scene, t);
    const cache = new Map();
    const actorsAt = (time) => {
      const key = Math.round(time * 1000);
      if (!cache.has(key)) cache.set(key, pseudoActorStatesAt(scene, time));
      return cache.get(key);
    };
    return camLib.evaluateCamera(scene.camera, t, { width: dims.width, height: dims.height, duration: scene.duration || 20, actorStates: states, actorsAt });
  } catch (e) { return { x: dims.width / 2, y: dims.height / 2, zoom: 1 }; }
}

function projectWorldRect(rect, cam, dims) {
  if (!cam) return rect;
  const z = cam.zoom || 1;
  return {
    x: (rect.x - cam.x) * z + dims.width / 2,
    y: (rect.y - cam.y) * z + dims.height / 2,
    w: rect.w * z,
    h: rect.h * z
  };
}

function sceneActorScreenBoxes(scene, from, to, step, dims) {
  const camPlan = require('./camera-plan');
  const out = [];
  const a = Math.max(0, from);
  const b = Math.max(a, to);
  const stp = Math.max(0.22, step || 0.35);
  const seen = new Set();
  for (let t = a; t <= b + 0.001; t += stp) {
    const tt = Math.min(t, b);
    const cam = sceneCameraAt(scene, tt, dims);
    const boxes = actorBoxesAt(scene, tt);
    for (const box of boxes) {
      const z = cam.zoom || 1;
      const rect = { x: (box.x - cam.x) * z + dims.width / 2, y: (box.y - cam.y) * z + dims.height / 2, w: box.w * z, h: box.h * z };
      const key = box.id + '|' + Math.round(rect.x / 14) + '|' + Math.round(rect.y / 14) + '|' + Math.round(rect.w / 14);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ id: box.id, x: rect.x, y: rect.y, w: rect.w, h: rect.h });
    }
  }
  return out;
}

function resolveSceneLayout(inputScene, options) {
  const opts = options || {};
  const rawTheme = require('./theme').get(opts.theme || 'midnight-glass');
  const dims = { width: opts.width || 1920, height: opts.height || 1080 };
  const theme = format.themeFor(rawTheme, dims);
  const scene = util.clone(inputScene);
  const duration = scene.duration || 20;
  const moves = [];
  const L = theme.layout || {};
  const captionTop = L.captionTop || (dims.height - 304);
  scene.stage = scene.stage || { width: dims.width, height: dims.height, groundY: L.groundY };
  if (scene.stage.groundY === undefined) scene.stage.groundY = L.groundY;

  // --- presentation items: resolve overlaps with each other, actors, caption band
  const items = presentationItems(scene, theme, duration, dims);
  const placed = [];
  for (let i = 0; i < items.length; i++) {
    const cur = items[i];
    if (!cur.item || cur.item.layout === false || cur.item.type === 'connector' || cur.item.type === 'spotlight' || cur.item.type === 'progress') { placed.push(cur); continue; }
    const activePlaced = placed.filter((p) => p.item && p.at < cur.end && p.end > cur.at && p.item.type !== 'connector' && p.item.type !== 'spotlight' && p.item.type !== 'progress');
    const actorBoxes = sceneActorScreenBoxes(scene, cur.at, cur.end, 0.35, dims);
    const baseObstacles = activePlaced.map((p) => ({ rect: p.rect, item: p.item }));
    let current = { x: cur.rect.x, y: cur.rect.y, w: cur.rect.w, h: cur.rect.h };
    let baseScore = scoreRect(current, baseObstacles, cur.item.type === 'takeawayStrip' ? null : captionTop, theme, dims, actorBoxes);
    if (baseScore > 0 && ((cur.item.lockedLayout !== true && cur.item.manualLayout !== true) || opts.resolveLocked)) {
      const cands = moveCandidates(current, theme, dims);
      let best = { rect: current, score: baseScore, moved: false };
      for (const c of cands) {
        const cand = { x: c.x, y: c.y, w: current.w, h: current.h };
        const s = scoreRect(cand, baseObstacles, cur.item.type === 'takeawayStrip' ? null : captionTop, theme, dims, actorBoxes);
        if (s < best.score - 0.001) best = { rect: cand, score: s, moved: true };
      }
      if (best.moved) {
        moves.push({ kind: 'presentation', id: cur.item.id, from: { x: current.x, y: current.y }, to: { x: best.rect.x, y: best.rect.y }, reason: 'collision' });
        cur.rect = best.rect;
        cur.item.x = best.rect.x; cur.item.y = best.rect.y;
        if (cur.item.w === undefined) cur.item.w = best.rect.w;
        if (cur.item.h === undefined) cur.item.h = best.rect.h;
        current = best.rect;
      }
    }
    placed.push(cur);
  }

  // --- custom-positioned cues: avoid presentation boxes and each other
  const fixedTexts = [];
  for (const cue of scene.text || []) {
    if (cue.x === undefined || cue.y === undefined || (cue.lockedLayout === true && !opts.resolveLocked)) continue;
    const rect = { x: cue.x, y: cue.y, w: cue.w || 900, h: cue.h || 150 };
    const obstacles = placed.filter((p) => p.item && p.at < (cue.end || duration) && p.end > (cue.start || 0)).map((p) => ({ rect: p.rect, item: p.item })).concat(fixedTexts.map((r) => ({ rect: r, item: null })));
    const cueActors = sceneActorScreenBoxes(scene, cue.start || 0, cue.end || duration, 0.5, dims);
    if (scoreRect(rect, obstacles, null, theme, dims, cueActors) > 0) {
      // nudge vertically within safe area
      for (let step = 0; step < 8; step++) {
        const cand = { x: rect.x, y: util.clamp(rect.y + 110, 80, captionTop - rect.h - 8), w: rect.w, h: rect.h };
        if (scoreRect(cand, obstacles, null, theme, dims, cueActors) < scoreRect(rect, obstacles, null, theme, dims, cueActors)) { rect.y = cand.y; break; }
      }
      cue.y = rect.y; cue.x = rect.x;
    }
    fixedTexts.push(rect);
  }

  // --- props: avoid actors (except contact props / environment) and each other
  const contactProps = new Set();
  for (const b of scene.beats || []) {
    if (b.kind === 'prop' && (b.target || b.propId)) contactProps.add(b.target || b.propId);
    const params = b.params || {};
    if (params.target) contactProps.add(params.target);
  }
  const placedProps = [];
  for (const prop of scene.props || []) {
    const box = propBox(prop);
    if (prop.environment || prop.background || prop.allowOverlap || ((prop.lockedLayout || prop.manualLayout) && !opts.resolveLocked) || contactProps.has(prop.id)) { placedProps.push({ prop, box }); continue; }
    const actors = actorBoxesInRange(scene, 0, duration, Math.max(0.4, duration / 40));
    const obstacles = placedProps.filter((p) => !p.prop.environment && !p.prop.background).map((p) => ({ rect: p.box, item: null }));
    const collision = (r) => actors.some((a) => overlap(r, a, 14)) || obstacles.some((o) => overlap(r, o.rect, 14));
    if (collision(box)) {
      const offsets = [prop.x + 160, prop.x - 160, prop.x + 280, prop.x - 280, prop.x + 420, prop.x - 420];
      let moved = false;
      for (const nx of offsets) {
        const candBox = { x: nx - box.w / 2, y: box.y, w: box.w, h: box.h };
        if (!collision(candBox)) {
          moves.push({ kind: 'prop', id: prop.id, from: { x: prop.x, y: prop.y }, to: { x: nx, y: prop.y }, reason: 'collision' });
          prop.x = nx; moved = true;
          placedProps.push({ prop, box: candBox });
          break;
        }
      }
      if (!moved) placedProps.push({ prop, box });
    } else {
      placedProps.push({ prop, box });
    }
  }

  return { scene, moves, theme, dims };
}

function activePresentationAt(compiled, theme, t, dims) {
  dims = dims || { width: compiled.width || 1920, height: compiled.height || 1080 };
  const presentation = require('./draw/presentation');
  const out = [];
  for (const item of compiled.presentation || []) {
    if (['connector', 'spotlight', 'progress'].includes(item.type)) continue;
    const timing = presentation.itemTiming(item, compiled.duration);
    if (t < timing.at - 0.015 || t > timing.end + 0.015) continue;
    const rect = presentation.resolveRect(item, theme, item.type || 'card', compiled.duration, dims);
    out.push({ id: item.id, type: item.type, rect: { x: rect.x, y: rect.y, w: rect.w, h: rect.h } });
  }
  return out;
}

function locateIssues(compiled, options) {
  const opts = options || {};
  const dims = { width: compiled.width || 1920, height: compiled.height || 1080 };
  const theme = format.themeFor(require('./theme').get(opts.theme || 'midnight-glass'), dims);
  const locale = opts.locale || 'en';
  const actorLib = require('./rig/actor');
  const bubbles = require('./draw/bubbles');
  const captions = require('./draw/captions');
  const frame = require('./render/frame');
  const durations = [0, compiled.duration];
  for (const item of compiled.presentation || []) {
    const at = item.at === undefined ? 0 : item.at;
    durations.push(at, at + 0.35);
    if (item.dur !== undefined) durations.push(at + item.dur);
    if (item.end !== undefined) durations.push(item.end);
  }
  for (const cue of compiled.text || []) durations.push(cue.start, cue.end);
  for (const d of compiled.dialogue || []) durations.push(d.at || 0, d.end === undefined ? (d.at || 0) + (d.dur || 3) : d.end);
  for (const a of compiled.actors || []) for (const act of a.actions || []) durations.push(act.at, act.at + act.dur, act.at + act.dur * 0.5);
  for (const shot of ((compiled.camera && compiled.camera.shots) || [])) durations.push(shot.at || 0, (shot.at || 0) + (shot.move || 0));
  const step = Math.max(0.3, Math.min(2.5, compiled.duration / 48));
  for (let t = 0; t <= compiled.duration + 0.001; t += step) durations.push(Math.round(t * 100) / 100);
  const times = Array.from(new Set(durations.map((t) => Math.round(util.clamp(t, 0, compiled.duration) * 100) / 100))).sort((a, b) => a - b);
  const issues = [];
  const seen = new Set();
  const addIssue = (code, severity, detail) => {
    const key = code + '|' + (detail.a || '') + '|' + (detail.b || '') + '|' + (detail.kind || '');
    if (seen.has(key)) return;
    seen.add(key);
    issues.push(Object.assign({ code, severity: severity || 'error' }, detail));
  };
  const camPlan = require('./camera-plan');
  const camLib = require('./draw/camera');
  for (const t of times) {
    const actorStates = (compiled.actors || []).map((a) => actorLib.evaluateActor(a, t));
    const cacheAct = new Map(); cacheAct.set(Math.round(t * 1000), actorStates);
    const actorsAt = (time) => {
      const key = Math.round(time * 1000);
      if (!cacheAct.has(key)) cacheAct.set(key, (compiled.actors || []).map((a) => actorLib.evaluateActor(a, time)));
      return cacheAct.get(key);
    };
    const cam = camLib.evaluateCamera(compiled.camera, t, { width: dims.width, height: dims.height, duration: compiled.duration, actorStates, actorsAt });
    const projectedStates = actorStates.map((st) => camPlan.projectActorState(st, cam, dims.width, dims.height));
    const actors = projectedStates.filter((s) => s.visible).map((s) => ({ id: s.id, rect: actorStateBox(s) }));
    const pres = activePresentationAt(compiled, theme, t, dims);
    const cues = (compiled.text || []).filter((c) => (c.lang === locale || c.lang === 'both') && t >= c.start && t <= c.end).map((c) => {
      const lay = captions.layoutCue(null, c, theme, locale, dims, null);
      return { id: c.id, rect: lay.box };
    });
    const bubbleLayouts = bubbles.layoutBubbles(null, compiled, t, theme, locale, dims, null, actorStates, cam);
    const bubbleItems = bubbleLayouts.map((b) => ({ id: b.id, actor: b.actor, rect: b.box, head: b.head, tail: b.tail }));
    // Speech boxes/tails must never cover the speaker's own head (camera-projected).
    for (const b of bubbleItems) {
      if (!b.head) continue;
      const headRect = { x: b.head.x - b.head.r, y: b.head.top, w: b.head.r * 2, h: b.head.r * 2 };
      if (overlap(b.rect, headRect, 2)) addIssue('layout_overlap', 'error', { t, kind: 'bubble-head', a: b.id, b: b.actor });
      if (b.tail && b.tail.tip) {
        const d = Math.hypot(b.tail.tip.x - b.head.x, b.tail.tip.y - b.head.y);
        if (d < b.head.r + 2) addIssue('layout_overlap', 'error', { t, kind: 'bubble-tail-head', a: b.id, b: b.actor });
      }
    }
    // presentation vs presentation
    for (let i = 0; i < pres.length; i++) for (let j = i + 1; j < pres.length; j++) {
      if (overlap(pres[i].rect, pres[j].rect, 8)) {
        const ratio = overlapArea(pres[i].rect, pres[j].rect) / Math.min(areaOf(pres[i].rect), areaOf(pres[j].rect));
        if (ratio > 0.12) addIssue('layout_overlap', 'error', { t, kind: 'presentation-presentation', a: pres[i].id, b: pres[j].id, ratio: Math.round(ratio * 100) / 100 });
      }
    }
    // presentation vs captions
    for (const p of pres) for (const c of cues) {
      if (overlap(p.rect, c.rect, 6)) {
        const ratio = overlapArea(p.rect, c.rect) / areaOf(c.rect);
        if (ratio > 0.08) addIssue('layout_overlap', 'error', { t, kind: 'presentation-caption', a: p.id, b: c.id, ratio: Math.round(ratio * 100) / 100 });
      }
    }
    // presentation vs bubbles
    for (const p of pres) for (const b of bubbleItems) {
      if (overlap(p.rect, b.rect, 6)) addIssue('layout_overlap', 'error', { t, kind: 'presentation-bubble', a: p.id, b: b.id, ratio: Math.round(overlapArea(p.rect, b.rect) / areaOf(b.rect) * 100) / 100 });
    }
    // bubble vs bubble
    for (let i = 0; i < bubbleItems.length; i++) for (let j = i + 1; j < bubbleItems.length; j++) {
      if (overlap(bubbleItems[i].rect, bubbleItems[j].rect, 6)) addIssue('layout_overlap', 'error', { t, kind: 'bubble-bubble', a: bubbleItems[i].id, b: bubbleItems[j].id });
    }
    // bubble vs caption
    for (const b of bubbleItems) for (const c of cues) {
      if (overlap(b.rect, c.rect, 6)) addIssue('layout_overlap', 'error', { t, kind: 'bubble-caption', a: b.id, b: c.id });
    }
    // bubble vs other actors
    for (const b of bubbleItems) for (const a of actors) {
      if (a.id === b.actor) continue;
      if (overlap(b.rect, a.rect, 8) && overlapArea(b.rect, a.rect) > areaOf(b.rect) * 0.1) addIssue('layout_overlap', 'error', { t, kind: 'bubble-actor', a: b.id, b: a.id });
    }
    // presentation vs actor (excluding full-bleed backgrounds / chapter cards? keep strict but tolerant)
    for (const p of pres) for (const a of actors) {
      const ratio = overlapArea(p.rect, a.rect) / areaOf(a.rect);
      if (ratio > 0.35) addIssue('layout_overlap', 'error', { t, kind: 'presentation-actor', a: p.id, b: a.id, ratio: Math.round(ratio * 100) / 100 });
    }
    // props overlap: non-environment props
    const contactPropIds = new Set();
    for (const b of compiled.beats || []) {
      if (b.kind === 'prop' && (b.target || b.propId)) contactPropIds.add(b.target || b.propId);
      if (b.params && b.params.target) contactPropIds.add(b.params.target);
    }
    const realProps = (compiled.props || []).filter((p) => !p.environment && !p.background && !p.allowOverlap).map((p) => {
      let st;
      try { st = frame.evaluateProp(p, t); } catch (e) { st = { x: p.x, y: p.y, scale: p.scale || 1, visible: true }; }
      if (!st.visible) return null;
      const worldBox = propBox({ id: p.id, kind: p.kind, x: st.x, y: st.y, scale: st.scale, w: p.w, h: p.h });
      return { id: p.id, contact: contactPropIds.has(p.id) || p.lockedLayout === true, rect: projectWorldRect(worldBox, cam, dims) };
    }).filter(Boolean);
    // prop vs actor (skip environment/contact/locked props)
    for (const p of realProps) {
      if (p.contact) continue;
      for (const a of actors) {
        const ratio = overlapArea(p.rect, a.rect) / areaOf(a.rect);
        if (ratio > 0.4) addIssue('layout_overlap', 'error', { t, kind: 'prop-actor', a: p.id, b: a.id, ratio: Math.round(ratio * 100) / 100 });
      }
    }
    for (let i = 0; i < realProps.length; i++) for (let j = i + 1; j < realProps.length; j++) {
      if (overlap(realProps[i].rect, realProps[j].rect, 10)) {
        const ratio = overlapArea(realProps[i].rect, realProps[j].rect) / Math.min(areaOf(realProps[i].rect), areaOf(realProps[j].rect));
        if (ratio > 0.25) addIssue('layout_overlap', 'warning', { t, kind: 'prop-prop', a: realProps[i].id, b: realProps[j].id, ratio: Math.round(ratio * 100) / 100 });
      }
    }
  }
  return issues;
}

module.exports = {
  overlap, overlapArea, areaOf, propBox, actorBox, actorStateBox, actorBoxesAt,
  safeRect, captionBand, resolveSceneLayout, locateIssues, activePresentationAt,
  activeAt, presentationItems
};
