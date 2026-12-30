'use strict';

// Scene linter: deterministic, machine-readable validation of the things a
// viewer notices before any pixels are rendered — schema, safe areas, text
// contrast/readability, duplicate/overlapping text, character contrast/contact,
// planted feet, reachability, joint limits and sudden pose jumps.

const util = require('./util');
const themeLib = require('./theme');
const format = require('./format');
const dsl = require('./scene/dsl');
const stage = require('./stage');
const textLib = require('./text');
const captions = require('./draw/captions');
const presentation = require('./draw/presentation');
const layout = require('./layout');
const actorLib = require('./rig/actor');
const camLib = require('./draw/camera');
const camPlan = require('./camera-plan');
const attachments = require('./attachments');

function normalizeText(text) {
  return String(text || '')
    .replace(/[\u064A\u0649]/g, '\u06CC')
    .replace(/\u0643/g, '\u06A9')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/[«»"'“”‘’.,،؛;:!?؟()\[\]{}—–\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function isBrightBackground(compiled, theme) {
  const setting = compiled.setting || 'stage';
  const daySettings = ['park', 'beach', 'forest', 'mountain', 'street'];
  if (compiled.timeOfDay !== 'night' && daySettings.includes(setting)) return true;
  if (compiled.timeOfDay === 'day' && ['home', 'bedroom', 'kitchen', 'office'].includes(setting)) return true;
  return util.luminance(theme.palette.bg) > 0.5;
}

function localBgLuminance(compiled, theme) {
  if (isBrightBackground(compiled, theme)) return 0.82;
  if (compiled.setting === 'supermarket' && compiled.timeOfDay === 'night') return util.luminance('#172530');
  return util.luminance(theme.palette.bg);
}

function effectiveBodyColor(actor, bright) {
  if (actor.variant === 'zombie') return '#c8d8cc';
  if (actor.variant === 'shadow') return '#050810';
  if (actor.color && /^#[0-9a-fA-F]{6}$/.test(actor.color)) return actor.color;
  return bright ? '#0B0F14' : '#E8E3D3';
}

function lintScene(inputScene, options) {
  const opts = options || {};
  const errors = [];
  const warnings = [];
  const checks = {};
  const seen = new Set();
  let sceneToLint = inputScene;
  if (inputScene && inputScene.direction) {
    try {
      const dirLib = require('./direction');
      const dims0 = { width: opts.width || (opts.dims && opts.dims.width) || (inputScene.stage && inputScene.stage.width) || 1920, height: opts.height || (opts.dims && opts.dims.height) || (inputScene.stage && inputScene.stage.height) || 1080 };
      sceneToLint = dirLib.resolveDirection(require('./util').clone(inputScene), { width: dims0.width, height: dims0.height, theme: opts.theme || inputScene.theme || 'storybook-bright' });
    } catch (error) {
      const errs = error.errors || [{ code: 'direction_invalid', message: error.message }];
      for (const e of errs) add('error', e.code || 'direction_invalid', e.message || 'invalid direction', { path: e.path });
      checks.schema = { ok: false, errors: errs.length };
      return { ok: false, errors, warnings, checks, summary: { errors: errors.length, warnings: warnings.length } };
    }
  }
  const add = (severity, code, message, detail) => {
    const d = Object.assign({ sceneId: (inputScene && inputScene.id) || null }, detail || {});
    const key = severity + '|' + code + '|' + JSON.stringify(d);
    if (seen.has(key)) return;
    seen.add(key);
    if (severity === 'error') errors.push(Object.assign({ code, message, severity }, d));
    else warnings.push(Object.assign({ code, message, severity }, d));
  };

  const schema = dsl.validateScene(sceneToLint || {});
  for (const e of schema.errors) add('error', e.code || 'schema_invalid', e.message || 'schema error', { path: e.path, beatId: e.beatId });
  const schemaCount = schema.errors.length;
  checks.schema = { ok: schemaCount === 0, errors: schemaCount };
  if (!sceneToLint || !Array.isArray(sceneToLint.actors) || !Array.isArray(sceneToLint.beats)) {
    return { ok: false, errors, warnings, checks, summary: { errors: errors.length, warnings: warnings.length } };
  }

  let compiled = opts.compiled;
  if (!compiled) {
    try {
      const compile = require('./scene/compile');
      const themeId = opts.theme || sceneToLint.theme || 'storybook-bright';
      const dims = opts.dims || { width: opts.width || (sceneToLint.stage && sceneToLint.stage.width) || 1920, height: opts.height || (sceneToLint.stage && sceneToLint.stage.height) || 1080 };
      compiled = compile.compileScene(sceneToLint, { fps: opts.fps || 30, width: dims.width, height: dims.height, theme: themeId });
    } catch (error) {
      add('error', 'compile_failed', error.message || 'scene failed to compile', {});
      checks.compile = { ok: false, errors: 1 };
      return { ok: false, errors, warnings, checks, summary: { errors: errors.length, warnings: warnings.length } };
    }
  }
  checks.compile = { ok: true };

  const dims = { width: compiled.width || 1920, height: compiled.height || 1080 };
  const theme = format.themeFor(themeLib.get(opts.theme || 'storybook-bright'), dims);
  const locale = opts.locale || ((compiled.text || []).find((c) => c.lang) && (compiled.text || []).find((c) => c.lang).lang) || 'en';
  const safe = stage.safeRect(theme, dims);
  const template = stage.templateFor(dims);
  const groundY = (compiled.stage && compiled.stage.groundY) || (theme.layout && theme.layout.groundY) || stage.groundPlane(theme, dims).y;

  // ---- Collect on-screen text boxes -------------------------------------------------
  const textItems = [];
  for (const cue of compiled.text || []) {
    if (cue.lang && cue.lang !== locale && cue.lang !== 'both') continue;
    let lay;
    try { lay = captions.layoutCue(null, cue, theme, locale, dims, null); } catch (e) { lay = null; }
    if (!lay) continue;
    textItems.push({ id: cue.id, kind: 'cue', role: cue.role, text: cue.text, box: lay.box, start: cue.start, end: cue.end, layout: lay });
    if (lay.overflow) add('error', 'text_overflow', 'caption exceeds its readable box', { cueId: cue.id, lines: lay.text.totalLines });
    const duration = cue.end - cue.start;
    const chars = String(cue.text || '').replace(/\s+/g, '').length;
    const minRead = Math.max(1.2, chars / 15);
    if (duration + 0.05 < minRead) add('error', 'caption_reading_time', 'caption on screen shorter than reading time', { cueId: cue.id, duration: Math.round(duration * 100) / 100, minRead: Math.round(minRead * 100) / 100 });
    if (lay.text && lay.text.totalLines > 2) add('error', 'caption_too_many_lines', 'caption has more than 2 lines', { cueId: cue.id, lines: lay.text.totalLines });
    for (const line of (lay.text && lay.text.lines) || []) {
      if (line.length > template.captionCharsPerLine + 8) add('warning', 'caption_line_long', 'caption line is long for its format', { cueId: cue.id, length: line.length, max: template.captionCharsPerLine });
    }
  }
  for (const item of compiled.presentation || []) {
    const type = item.type || 'card';
    let rect;
    try { rect = presentation.resolveRect(item, theme, type, compiled.duration, dims); } catch (e) { rect = null; }
    if (!rect) continue;
    const timing = presentation.itemTiming(item, compiled.duration);
    const txt = [item.title, item.body, item.text, item.label, item.caption, item.sublabel].filter((x) => typeof x === 'string' && x.trim()).join(' ');
    if (!txt) continue;
    let box = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
    if (type === 'popText' || item.size) {
      const glyphH = Math.min(box.h, Math.max(48, (Number(item.size) || 56) * 1.5));
      box = { x: box.x + box.w * 0.04, y: box.y + (box.h - glyphH) / 2, w: box.w * 0.92, h: glyphH };
    }
    textItems.push({ id: item.id, kind: 'presentation', role: type, text: txt, box, start: timing.at, end: timing.end });
  }
  if (compiled.chromeEnabled && compiled.chrome && compiled.chrome.label) {
    textItems.push({ id: 'chrome-label', kind: 'chrome', role: 'label', text: compiled.chrome.label, box: { x: safe.left, y: safe.top, w: dims.width - safe.left - safe.right, h: 70 }, start: 0, end: compiled.duration });
  }
  for (const d of compiled.dialogue || []) {
    if (d.lang && d.lang !== locale && d.lang !== 'both') continue;
    const start = d.at === undefined ? 0 : d.at;
    const end = d.end === undefined ? start + (d.dur || 3) : d.end;
    textItems.push({ id: d.id, kind: 'bubble', role: 'dialogue', text: d.text, box: null, start, end });
  }

  // ---- Safe areas, glyph coverage, text contrast ------------------------------------
  let safeViolations = 0;
  let glyphErrors = 0;
  for (const item of textItems) {
    if (item.box) {
      const b = item.box;
      if (b.x < safe.left - 2 || b.y < safe.top - 4 || b.x + b.w > dims.width - safe.right + 2 || b.y + b.h > dims.height - safe.bottom + 4) {
        add('error', 'safe_area_violation', 'text box leaves the safe area', { id: item.id, kind: item.kind, box: { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) }, safe });
        safeViolations++;
      }
    }
    const cov = textLib.glyphCoverage(item.text, locale);
    if (!cov.ok) { add('error', 'missing_glyphs', 'unsupported glyphs in on-screen text', { id: item.id, glyphs: cov.unsupported }); glyphErrors++; }
  }
  checks.safeArea = { ok: safeViolations === 0, errors: safeViolations };
  checks.glyphs = { ok: glyphErrors === 0, errors: glyphErrors };

  // Text contrast (against its own card / bg tokens)
  const pal = theme.palette;
  const cap = theme.caption || {};
  let contrastErrors = 0;
  const pairs = [
    ['caption', cap.ink || pal.ink, cap.background || pal.surface, 4.5],
    ['title', pal.ink, pal.bg, 3.0],
    ['body', pal.body, pal.bg, 4.5]
  ];
  for (const [name, fg, bg, min] of pairs) {
    const ratio = util.contrastRatio(fg, bg);
    if (ratio < min) { add('error', 'text_contrast_low', 'text contrast below target for ' + name, { name, ratio: Math.round(ratio * 100) / 100, min, fg, bg }); contrastErrors++; }
  }
  checks.textContrast = { ok: contrastErrors === 0, errors: contrastErrors };

  // ---- Duplicate on-screen text -----------------------------------------------------
  let duplicateCount = 0;
  const normalized = textItems.map((it) => Object.assign({}, it, { norm: normalizeText(it.text) })).filter((it) => it.norm.length >= 8);
  for (let i = 0; i < normalized.length; i++) {
    for (let j = i + 1; j < normalized.length; j++) {
      const a = normalized[i].norm;
      const b = normalized[j].norm;
      const same = a === b || (a.length >= 8 && b.includes(a)) || (b.length >= 8 && a.includes(b));
      if (!same) continue;
      add('error', 'duplicate_text', 'the same phrase appears more than once on screen in one scene', { a: normalized[i].id, b: normalized[j].id, kindA: normalized[i].kind, kindB: normalized[j].kind, phrase: (a.length <= b.length ? a : b).slice(0, 80) });
      duplicateCount++;
    }
  }
  checks.duplicateText = { ok: duplicateCount === 0, errors: duplicateCount };

  // ---- Character contrast against local background ---------------------------------
  let charContrastErrors = 0;
  const bright = isBrightBackground(compiled, theme);
  const bgLum = localBgLuminance(compiled, theme);
  const proxyBg = bright ? '#d9eef9' : (compiled.setting === 'supermarket' && compiled.timeOfDay === 'night' ? '#172530' : pal.bg);
  for (const actor of compiled.actors || []) {
    if (actor.start && actor.start.visible === false) continue;
    const body = effectiveBodyColor(actor, bright);
    const ratio = util.contrastRatio(body, proxyBg);
    const needsAdaptive = ratio < 3 && !actor.color;
    if (ratio < 3 && (!needsAdaptive || actor.color)) {
      add('error', 'character_low_contrast', 'character body has less than 3:1 contrast against the local background', { actorId: actor.id, body, bg: proxyBg, ratio: Math.round(ratio * 100) / 100, backgroundLuminance: Math.round(bgLum * 100) / 100 });
      charContrastErrors++;
    }
  }
  checks.characterContrast = { ok: charContrastErrors === 0, errors: charContrastErrors };

  // ---- Sampling actors: poses, faces, occlusion, joints, jumps ---------------------
  const actorStatesAt = (t) => (compiled.actors || []).map((a) => actorLib.evaluateActor(a, t));
  const camAt = (t, states) => camLib.evaluateCamera(compiled.camera, t, { width: dims.width, height: dims.height, duration: compiled.duration, actorStates: states });
  const sampleStep = 1 / 15;
  const sampleTimes = new Set([0, compiled.duration]);
  for (let t = 0; t <= compiled.duration + 1e-6; t += sampleStep) sampleTimes.add(Math.round(Math.min(compiled.duration, t) * 1000) / 1000);
  for (const b of compiled.beats || []) {
    sampleTimes.add(Math.max(0, b.at)); sampleTimes.add(Math.min(compiled.duration, b.at + (b.dur || 0.5)));
    sampleTimes.add(Math.min(compiled.duration, b.at + (b.dur || 0.5) * 0.5));
  }
  const times = Array.from(sampleTimes).sort((a, b) => a - b);

  let faceCoverErrors = 0;
  let jointErrors = 0;
  let poseJumps = 0;
  let occlusionIssues = 0;
  let contactErrors = 0;
  let prevJoints = new Map();
  const actorById = {};
  for (const a of compiled.actors || []) actorById[a.id] = a;
  const actionAt = (actor, t) => (actor.actions || []).find((a) => t >= a.at && t <= a.at + Math.max(0.001, a.dur || 1)) || null;

  for (const t of times) {
    const states = actorStatesAt(t);
    const cam = camAt(t, states);
    // text covering faces
    for (const item of textItems) {
      if (!item.box || t < item.start || t > item.end) continue;
      for (const st of states) {
        if (!st.visible) continue;
        const p = camPlan.projectActorState(st, cam, dims.width, dims.height);
        const head = st.solved && st.solved.head;
        if (!head) continue;
        const hx = p.x + (head.x - st.x) * (cam.zoom || 1);
        const hy = p.y + (head.y - st.y) * (cam.zoom || 1);
        const hr = head.r * (cam.zoom || 1);
        const headRect = { x: hx - hr, y: hy - hr, w: hr * 2, h: hr * 2 };
        if (layout.overlap(item.box, headRect, 0)) {
          const ratio = layout.overlapArea(item.box, headRect) / layout.areaOf(headRect);
          if (ratio > 0.22) {
            add('error', 'text_covers_face', 'on-screen text overlaps a character head', { id: item.id, actorId: st.id, t: Math.round(t * 100) / 100, ratio: Math.round(ratio * 100) / 100 });
            faceCoverErrors++;
          }
        }
      }
    }
    // character contact with ground / supporting prop
    for (const st of states) {
      if (!st.visible) continue;
      const H = st.height;
      const act = st.activeAction;
      const actionName = act && act.action;
      if (['jump', 'jumpForJoy', 'fall', 'enter', 'exit', 'runTo'].includes(actionName)) continue;
      if ((st.airborne || 0) > H * 0.02) continue;
      if (st.poseName === 'sit' || st.poseName === 'jump' || st.poseName === 'fall') continue;
      const onGround = Math.abs(st.y - groundY) <= H * 0.12;
      let onProp = false;
      let sunk = false;
      for (const prop of compiled.props || []) {
        if (prop.heldBy || prop.held) continue;
        const def = require('./registry/props').get(prop.kind);
        if (!def) continue;
        const scale = prop.scale === undefined ? 1 : prop.scale;
        const w = (prop.w || def.w || 200) * scale;
        const h = (prop.h || def.h || 200) * scale;
        const top = prop.y - h / 2;
        if (Math.abs(st.x - prop.x) <= w * 0.6 && Math.abs(st.y - top) <= H * 0.1) { onProp = true; break; }
        if (Math.abs(st.x - prop.x) <= w * 0.5 && st.y > top + H * 0.15 && st.y < groundY - H * 0.05) sunk = true;
      }
      if (!onGround && !onProp) {
        add('error', sunk ? 'contact_sunk' : 'contact_floating', sunk ? 'character sinks into a prop' : 'character floats off the ground plane', { actorId: st.id, t: Math.round(t * 100) / 100, actorY: Math.round(st.y), groundY: Math.round(groundY) });
        contactErrors++;
      }
    }
    // joint angles, pose jumps, occlusion
    for (const st of states) {
      if (!st.visible || !st.solved) continue;
      const j = st.solved.joints;
      const H = st.height;
      const angles = [
        ['elbowF', j.shoulderF, j.elbowF, j.handF],
        ['elbowB', j.shoulderB, j.elbowB, j.handB],
        ['kneeF', j.hipF, j.kneeF, j.ankleF],
        ['kneeB', j.hipB, j.kneeB, j.ankleB]
      ];
      for (const [name, a, b, c] of angles) {
        const v1 = { x: a.x - b.x, y: a.y - b.y };
        const v2 = { x: c.x - b.x, y: c.y - b.y };
        const d = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
        if (d < 1e-3) continue;
        const cos = util.clamp((v1.x * v2.x + v1.y * v2.y) / d, -1, 1);
        const deg = Math.acos(cos) * 180 / Math.PI;
        if (deg < 10) {
          add('error', 'impossible_joint_angle', 'joint is folded beyond its limit', { actorId: st.id, joint: name, angle: Math.round(deg), t: Math.round(t * 100) / 100 });
          jointErrors++;
        }
      }
      const prev = prevJoints.get(st.id);
      if (prev && prev.t > 0) {
        const dt = t - prev.t;
        const act = actionAt(actorById[st.id], t);
        const teleport = act && ['enter', 'exit', 'runTo'].includes(act.action) && t < act.at + (act.dur || 1) * 0.3;
        if (dt > 0 && dt <= 0.12 && !teleport) {
          const move = Math.hypot(j.head.x - prev.j.head.x, j.head.y - prev.j.head.y);
          const handMove = Math.hypot(j.handF.x - prev.j.handF.x, j.handF.y - prev.j.handF.y);
          const limit = H * 0.42;
          if (move > limit || handMove > limit * 1.15) {
            add('error', 'pose_jump', 'character pose jumps suddenly between frames', { actorId: st.id, t: Math.round(t * 100) / 100, headMove: Math.round(move), handMove: Math.round(handMove), limit: Math.round(limit) });
            poseJumps++;
          }
        }
      }
      prevJoints.set(st.id, { t, j });
    }
    const visibleStates = states.filter((s) => s.visible);
    for (let i = 0; i < visibleStates.length && visibleStates.length <= 2; i++) {
      for (let k = i + 1; k < visibleStates.length; k++) {
        const a = visibleStates[i], b = visibleStates[k];
        const boxA = layout.actorStateBox(a), boxB = layout.actorStateBox(b);
        const ratio = layout.overlapArea(boxA, boxB) / Math.min(layout.areaOf(boxA), layout.areaOf(boxB));
        if (ratio > 0.55 && !(a.start && a.start.contactWith) && !(b.start && b.start.contactWith)) {
          add('warning', 'ambiguous_occlusion', 'two characters overlap heavily', { a: a.id, b: b.id, t: Math.round(t * 100) / 100, ratio: Math.round(ratio * 100) / 100 });
          occlusionIssues++;
        }
      }
    }
  }
  checks.textCoversFace = { ok: faceCoverErrors === 0, errors: faceCoverErrors };
  checks.joints = { ok: jointErrors === 0, errors: jointErrors };
  checks.poseJumps = { ok: poseJumps === 0, errors: poseJumps };
  checks.occlusion = { ok: true, warnings: occlusionIssues };
  checks.contact = { ok: contactErrors === 0, errors: contactErrors };

  // ---- Planted foot drift -----------------------------------------------------------
  let footDrift = 0;
  for (const actor of compiled.actors || []) {
    for (const act of actor.actions || []) {
      if (!['walkTo', 'runTo', 'sneakTo', 'enter', 'exit'].includes(act.action)) continue;
      const dur = Math.max(0.2, act.dur || 1);
      let prev = null;
      for (let s = 0; s <= 1.0001; s += 0.06) {
        const st = actorLib.evaluateActor(actor, act.at + dur * Math.min(1, s));
        if (!st.visible || !st.solved) { prev = null; continue; }
        const pair = ['footF', 'footB'].map((key) => {
          const foot = st.pose[key] || { x: 0, y: 0 };
          const worldX = st.x + st.facing * foot.x * st.height;
          return { x: worldX, y: foot.y, planted: (foot.y || 0) <= 0.006 };
        });
        if (prev) {
          for (let idx = 0; idx < 2; idx++) {
            if (pair[idx].planted && prev[idx].planted) {
              const drift = Math.abs(pair[idx].x - prev[idx].x);
              if (drift > Math.max(7, st.height * 0.03)) {
                add('error', 'planted_foot_drift', 'planted foot slides while moving', { actorId: actor.id, action: act.action, t: Math.round((act.at + dur * s) * 100) / 100, drift: Math.round(drift) });
                footDrift++;
              }
            }
          }
        }
        prev = pair;
      }
    }
  }
  checks.plantedFeet = { ok: footDrift === 0, errors: footDrift };

  // ---- Reachability -----------------------------------------------------------------
  let reachErrors = 0;
  for (const issue of compiled.reachIssues || []) {
    add('error', issue.code || 'contact_unreachable', 'hand target is out of arm reach', issue);
    reachErrors++;
  }
  for (const t of times) {
    const states = actorStatesAt(t);
    for (const st of states) {
      if (!st.visible || !st.handTarget || !st.activeAction || !st.solved) continue;
      if (!['grab', 'place', 'press', 'push', 'pull', 'open', 'close', 'closeDoor', 'block', 'reach'].includes(st.activeAction.action)) continue;
      const act = st.activeAction;
      const u = (t - act.at) / Math.max(0.001, act.dur || 1);
      if (u < 0.25 || u > 0.85) continue;
      const targetId = act.params && act.params.target;
      const tgtProp = targetId ? (compiled.props || []).find((p) => p.id === targetId) : null;
      if (tgtProp && tgtProp.heldBy === st.id) continue;
      if (tgtProp && tgtProp.held && attachments && typeof attachments.isHeldAt === 'function' && attachments.isHeldAt(tgtProp, t)) continue;
      const err = Math.hypot(st.handTarget.x - st.solved.joints.handF.x, st.handTarget.y - st.solved.joints.handF.y);
      if (err > st.height * 0.08) {
        add('error', 'hand_target_unreachable', 'hand does not reach its target', { actorId: st.id, t: Math.round(t * 100) / 100, error: Math.round(err) });
        reachErrors++;
      }
    }
  }
  checks.reachability = { ok: reachErrors === 0, errors: reachErrors };

  // ---- Prop support contact ---------------------------------------------------------
  let propContactErrors = 0;
  for (const prop of compiled.props || []) {
    if (prop.environment || prop.background || prop.ui || prop.overlay || prop.mount === 'wall' || prop.heldBy || prop.held) continue;
    const def = require('./registry/props').get(prop.kind);
    if (!def) continue;
    const resolved = prop.resolvedSupport && prop.resolvedSupport.type;
    const scale = prop.scale === undefined ? 1 : prop.scale;
    const h = (prop.h || def.h || 200) * scale;
    const bottom = prop.y + h / 2;
    const groundedKinds = ['tree', 'bench', 'lampPost', 'table', 'chair', 'car', 'door', 'shoppingCart', 'box', 'slidingDoor', 'trafficLight', 'shoppingBag'];
    if ((resolved === 'ground' || (groundedKinds.includes(prop.kind) && !prop.allowFloat && !prop.allowOverlap)) && prop.support !== 'interaction') {
      if (bottom < groundY - h * 0.35 || bottom > groundY + h * 0.35) {
        add('error', 'prop_floating', 'ground prop does not rest on the ground plane', { propId: prop.id, kind: prop.kind, bottom: Math.round(bottom), groundY: Math.round(groundY) });
        propContactErrors++;
      }
    }
  }
  checks.propContact = { ok: propContactErrors === 0, errors: propContactErrors };

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    checks,
    summary: { errors: errors.length, warnings: warnings.length, scenes: 1 }
  };
}

function lintProject(project, scenes, options) {
  const opts = options || {};
  const results = [];
  let errors = 0;
  let warnings = 0;
  for (const sc of scenes || []) {
    const r = lintScene(sc, Object.assign({}, opts, { theme: opts.theme || (project && (project.theme || (project.brief && project.brief.theme))) || 'storybook-bright' }));
    results.push(Object.assign({ sceneId: sc.id }, r));
    errors += r.errors.length;
    warnings += r.warnings.length;
  }
  return { ok: errors === 0, errors, warnings, scenes: results };
}

module.exports = { lintScene, lintProject, normalizeText };
