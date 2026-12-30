'use strict';

const util = require('./util');
const i18n = require('./i18n');
const textLib = require('./text');
const actions = require('./registry/actions');
const propsReg = require('./registry/props');
const actorLib = require('./rig/actor');
const skeleton = require('./rig/skeleton');
const gait = require('./rig/gait');
const constraints = require('./rig/constraints');
const captions = require('./draw/captions');
const sanitize = require('./review/sanitize-text');
const timing = require('./timing');
const continuity = require('./continuity');
const themeLib = require('./theme');
const dsl = require('./scene/dsl');
const layoutLib = require('./layout');
const movement = require('./movement');
const camPlan = require('./camera-plan');
const camLib = require('./draw/camera');
const elements = require('./elements');

function activeLocales(compiled, locales) {
  if (locales && locales.length) return locales;
  const set = new Set();
  for (const cue of compiled.text || []) {
    if (cue.lang === 'both') { set.add('en'); set.add('fa'); }
    else if (cue.lang) set.add(cue.lang);
  }
  return set.size ? Array.from(set) : ['en'];
}

function intervalCoverage(intervals, duration, maxGap) {
  const list = intervals.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start);
  const gaps = [];
  let cursor = 0;
  for (const iv of list) {
    const start = Math.max(0, iv.start);
    const end = Math.min(duration, iv.end);
    if (start - cursor > maxGap) gaps.push({ from: cursor, to: start, length: start - cursor });
    cursor = Math.max(cursor, end);
  }
  if (duration - cursor > maxGap) gaps.push({ from: cursor, to: duration, length: duration - cursor });
  return gaps;
}

function principalActivityIntervals(compiled) {
  const intervals = [];
  const sceneEnd = compiled.duration;
  for (const b of compiled.beats || []) {
    if (b.kind === 'camera' || b.kind === 'pause') continue;
    if (b.action === 'pause') continue;
    if (b.kind === 'effect') {
      intervals.push({ start: b.at, end: Math.min(sceneEnd, b.at + (b.dur || 1)) });
      continue;
    }
    if (b.kind === 'text') {
      intervals.push({ start: b.at, end: Math.min(sceneEnd, b.at + 0.7) });
      continue;
    }
    intervals.push({ start: b.at, end: Math.min(sceneEnd, b.at + Math.max(0.4, b.dur || 0.8)) });
  }
  for (const item of compiled.presentation || []) {
    const rev = Math.min(0.7, item.revealDur || 0.65);
    const end = item.end !== undefined ? item.end : (item.dur !== undefined ? item.at + item.dur : sceneEnd);
    intervals.push({ start: item.at, end: Math.min(sceneEnd, item.at + rev + 0.05) });
    for (const sub of item.items || []) {
      if (sub.at !== undefined) intervals.push({ start: item.at + sub.at, end: Math.min(sceneEnd, item.at + sub.at + 0.55) });
    }
    if (!item.items && item.at + rev < end) intervals.push({ start: item.at + rev, end: Math.min(sceneEnd, item.at + rev + 0.4) });
  }
  for (const d of compiled.dialogue || []) {
    const start = d.at === undefined ? 0 : d.at;
    const end = d.end === undefined ? start + (d.dur || 3) : d.end;
    intervals.push({ start, end: Math.min(sceneEnd, end) });
  }
  for (const actor of compiled.actors || []) {
    for (const a of actor.actions || []) {
      if (a.action === 'lookAt' || a.action === 'nod' || a.action === 'shakeHead') continue;
      intervals.push({ start: a.at, end: Math.min(sceneEnd, a.at + Math.max(0.4, a.dur || 0.8)) });
    }
  }
  return intervals;
}

function validateCompiledScene(compiled, options) {
  const opts = options || {};
  const theme = themeLib.get(opts.theme || 'storybook-bright');
  const dims = { width: compiled.width || 1920, height: compiled.height || 1080 };
  const errors = [];
  const warnings = [];
  const checks = {};
  const pushErr = (code, message, extra) => errors.push(Object.assign({ code, message, sceneId: compiled.sceneId }, extra || {}));
  const pushWarn = (code, message, extra) => warnings.push(Object.assign({ code, message, sceneId: compiled.sceneId }, extra || {}));

  // Reach issues from compile
  for (const issue of compiled.reachIssues || []) pushErr(issue.code, 'contact target unreachable', issue);
  checks.contact = { ok: (compiled.reachIssues || []).length === 0, issues: (compiled.reachIssues || []).length };

  // Actor IK / stage / NaN / separation / gait
  let ikErrors = 0;
  let gaitErrors = 0;
  let separationErrors = 0;
  const contactWith = {};
  for (const a of compiled.actors || []) contactWith[a.id] = a.start && a.start.contactWith;
  const sampleTimes = new Set([0, compiled.duration]);
  for (let t = 0; t <= compiled.duration + 0.001; t += 0.75) sampleTimes.add(Math.round(t * 1000) / 1000);
  for (const actor of compiled.actors || []) {
    for (const a of actor.actions || []) {
      sampleTimes.add(Math.max(0, a.at));
      sampleTimes.add(Math.min(compiled.duration, a.at + a.dur / 2));
      sampleTimes.add(Math.min(compiled.duration, a.at + a.dur));
    }
  }
  for (const t of Array.from(sampleTimes).sort((a, b) => a - b)) {
    const states = [];
    for (const actor of compiled.actors || []) {
      const st = actorLib.evaluateActor(actor, t);
      if (!isFinite(st.x) || !isFinite(st.y)) { pushErr('nan_position', 'actor position is not finite', { actorId: actor.id, t }); ikErrors++; }
      const solved = st.solved;
      for (const key of Object.keys(solved.joints)) {
        const p = solved.joints[key];
        if (!isFinite(p.x) || !isFinite(p.y)) { pushErr('nan_joint', 'joint is not finite', { actorId: actor.id, joint: key, t }); ikErrors++; break; }
      }
      const bones = skeleton.validateBoneLengths(solved, 1.0);
      if (!bones.ok) { pushErr('bone_length', 'bone length changed', { actorId: actor.id, t, bone: bones.errors[0].bone }); ikErrors++; }
      if (st.visible) {
        const b = solved.bounds;
        if (b.maxX < -350 || b.minX > dims.width + 350 || b.maxY < 0 || b.minY > dims.height + 200) {
          pushErr('actor_stage_bounds', 'actor completely outside safe stage', { actorId: actor.id, t, bounds: b });
          ikErrors++;
        }
      }
      states.push({ id: actor.id, x: st.x, y: st.y, height: st.height, visible: st.visible, contactWith: contactWith[actor.id] });
      const heldIds = new Set((compiled.props || []).filter((pr) => pr.heldBy || pr.held).map((pr) => pr.id));
      const contactTarget = st.activeAction && st.activeAction.params && st.activeAction.params.target;
      if (contactTarget && st.handTarget && st.activeAction && ['grab', 'place', 'press'].includes(st.activeAction.action) && !heldIds.has(contactTarget)) {
        const act = st.activeAction;
        const u = (t - act.at) / Math.max(0.001, act.dur || 1);
        if (u >= 0.25 && u <= 0.85) {
          const hand = solved.joints.handF;
          const err = Math.hypot(st.handTarget.x - hand.x, st.handTarget.y - hand.y);
          if (err > 12) pushErr('hand_detached', 'hand is detached from contact target', { actorId: actor.id, t, error: Math.round(err), action: act.action });
        }
      }
    }
    if (states.length > 1) {
      const vis = states.filter((s) => s.visible);
      const sepErrs = constraints.actorSeparationErrors(vis, { width: dims.width });
      for (const e of sepErrs) {
        if (e.distance < e.min * 0.75) {
          pushErr('actor_overlap', 'actors overlap unintentionally', { t, a: e.a, b: e.b, distance: Math.round(e.distance), min: Math.round(e.min) });
          separationErrors++;
        }
      }
    }
  }
  checks.ik = { ok: ikErrors === 0, errors: ikErrors };
  checks.actorSeparation = { ok: separationErrors === 0, errors: separationErrors };

  // Gait foot planting checks for movement actions
  for (const actor of compiled.actors || []) {
    for (const a of actor.actions || []) {
      if (!['walkTo', 'runTo', 'sneakTo', 'enter', 'exit'].includes(a.action)) continue;
      const p = a.params || {};
      let dist = 0;
      if (a.action === 'enter') dist = Math.abs((p.x === undefined ? actor.start.x : p.x) - (p.from === 'right' ? 2140 : -220));
      else if (a.action === 'exit') dist = Math.abs((p.to === 'left' ? -240 : 2160) - (p.fromX === undefined ? actor.start.x : p.fromX));
      else if (p.fromX !== undefined && p.x !== undefined) dist = Math.abs(p.x - p.fromX);
      if (dist < 10) continue;
      const mode = a.action === 'runTo' ? 'run' : (a.action === 'sneakTo' ? 'sneak' : 'walk');
      for (const prog of [0.2, 0.4, 0.6, 0.8]) {
        const g1 = gait.gaitState({ progress: prog, distance: dist, height: actor.start.height || 360, mode });
        const g2 = gait.gaitState({ progress: prog + 0.006, distance: dist, height: actor.start.height || 360, mode });
        const root1 = prog * dist;
        const root2 = (prog + 0.006) * dist;
        for (const foot of ['front', 'back']) {
          if (g1.feet[foot].y < 0.01 && g2.feet[foot].y < 0.01) {
            const world1 = root1 + g1.feet[foot].x;
            const world2 = root2 + g2.feet[foot].x;
            const slide = Math.abs(world2 - world1);
            if (slide > Math.max(4, (root2 - root1) * 0.55)) {
              pushErr('foot_slide', 'planted foot slides', { actorId: actor.id, action: a.action, progress: prog, slide: Math.round(slide * 100) / 100 });
              gaitErrors++;
            }
          }
        }
      }
    }
  }
  checks.gait = { ok: gaitErrors === 0, errors: gaitErrors };
  // Movement speed gate: sampled actor displacement while walking/running/sneaking
  // must never exceed the central speed contract (no teleporting / fast-then-slow).
  let movementErrors = 0;
  const sampleStep = 1 / 15;
  for (const actor of compiled.actors || []) {
    let prev = null;
    for (let tt = 0; tt <= compiled.duration + 1e-6; tt += sampleStep) {
      const st = actorLib.evaluateActor(actor, Math.min(compiled.duration, tt));
      if (prev && prev.visible && st.visible && (prev.motion && prev.motion.moving || st.motion && st.motion.moving) && st.y === prev.y) {
        const dx = Math.abs(st.x - prev.x);
        const dt = Math.min(compiled.duration, tt) - prev.t;
        const cap = movement.speedFor((st.motion && st.motion.mode) || (prev.motion && prev.motion.mode) || 'walk', st.height, true) * 1.28;
        if (dt > 0 && dx / dt > cap + 1) {
          pushErr('movement_too_fast', 'actor moves faster than the movement speed contract', { actorId: actor.id, t: Math.round(tt * 100) / 100, speed: Math.round(dx / dt), cap: Math.round(cap) });
          movementErrors++;
          break;
        }
      }
      prev = { t: Math.min(compiled.duration, tt), x: st.x, y: st.y, visible: st.visible, motion: st.motion };
    }
  }
  checks.movement = { ok: movementErrors === 0, errors: movementErrors };
  // Camera gate: finite state, bounded zoom, controlled pan/zoom speed and
  // targeted subjects framed after each shot transition settles.
  let cameraErrors = 0;
  let cameraWarnings = 0;
  const camStep = Math.max(0.14, Math.min(0.7, (compiled.duration || 1) / 70));
  const camTimes = new Set();
  for (let tt = 0; tt <= compiled.duration + 0.001; tt += camStep) camTimes.add(Math.round(Math.min(compiled.duration, tt) * 100) / 100);
  camTimes.add(0); camTimes.add(compiled.duration);
  const shotsForCheck = ((compiled.camera && compiled.camera.shots) || []);
  for (const sh of shotsForCheck) { camTimes.add(Math.round((sh.at || 0) * 100) / 100); camTimes.add(Math.round(((sh.at || 0) + (sh.move || 0)) * 100) / 100); }
  for (const d of compiled.dialogue || []) { camTimes.add(Math.round((d.at || 0) * 100) / 100); camTimes.add(Math.round((d.end === undefined ? (d.at || 0) + (d.dur || 3) : d.end) * 100) / 100); }
  const camSorted = Array.from(camTimes).sort((a, b) => a - b);
  const camStateCache = new Map();
  const camActorsAt = (time) => {
    const key = Math.round(time * 1000);
    if (!camStateCache.has(key)) camStateCache.set(key, (compiled.actors || []).map((a) => actorLib.evaluateActor(a, time)));
    return camStateCache.get(key);
  };
  let prevCam = null;
  for (const tt of camSorted) {
    const states = camActorsAt(tt);
    const cam = camLib.evaluateCamera(compiled.camera, tt, { width: compiled.width, height: compiled.height, duration: compiled.duration, actorStates: states, actorsAt: camActorsAt });
    if (![cam.x, cam.y, cam.zoom].every(Number.isFinite) || cam.zoom < camPlan.CAMERA.minZoom - 0.01 || cam.zoom > camPlan.CAMERA.maxZoom + 0.01) {
      pushErr('camera_invalid', 'camera state is not finite or out of bounds', { t: tt });
      cameraErrors++;
    }
    if (prevCam) {
      const dt = tt - prevCam.t;
      if (dt > 0.001) {
        const info = camPlan.cameraSpeedInfo(prevCam.cam, cam, dt);
        if (info.zoomRate > camPlan.CAMERA.maxZoomRate * 1.08 || info.panSpeed > camPlan.CAMERA.maxPanSpeed * 1.08) {
          pushErr('camera_too_fast', 'camera moves faster than the controlled-speed contract', { t: Math.round(tt * 100) / 100, zoomRate: Math.round(info.zoomRate * 100) / 100, panSpeed: Math.round(info.panSpeed) });
          cameraErrors++;
        }
      }
    }
    prevCam = { t: tt, cam };
    if (shotsForCheck.length) {
      let active = null;
      for (const sh of shotsForCheck) if ((sh.at || 0) <= tt + 1e-6) active = sh;
      if (active && active.target && tt >= (active.at || 0) + (active.move || 0) - 0.06) {
        const boxes = camPlan.shotSubjectBoxes(active, { width: compiled.width, height: compiled.height, actorStates: states });
        for (const b of boxes) {
          const st = states.find((s) => s.id === b.id);
          if (!st || st.visible === false) continue;
          const p = camPlan.projectPoint(cam, b.head, compiled.width, compiled.height);
          const r = b.headR * cam.zoom;
          const inside = p.x > 12 && p.x < compiled.width - 12 && p.y - r * 0.75 > 8 && p.y + r * 0.75 < compiled.height - 8;
          if (!inside) {
            pushErr('camera_subject_offscreen', 'camera target is not framed after the shot transition', { t: Math.round(tt * 100) / 100, shotId: active.id, actorId: b.id });
            cameraErrors++;
            break;
          }
        }
      }
    }
  }
  checks.camera = { ok: cameraErrors === 0, errors: cameraErrors, warnings: cameraWarnings, shots: shotsForCheck.length };

  // Text checks per locale
  const locales = activeLocales(compiled, opts.locales);
  let textErrors = 0;
  let readingErrors = 0;
  for (const locale of locales) {
    const cues = (compiled.text || []).filter((c) => c.lang === locale || c.lang === 'both');
    const rt = timing.validateReadingTime(cues, locale, opts.reading || {});
    for (const e of rt.errors) { pushErr(e.code, 'reading time violation', Object.assign({ locale }, e)); readingErrors++; }
    for (const w of rt.warnings) pushWarn(w.code, 'reading time warning', Object.assign({ locale }, w));
    for (const cue of cues) {
      const clean = sanitize.sanitizeText(cue.text);
      if (!clean.ok) { pushErr('text_rejected', 'on-screen text rejected: ' + clean.reason, { cueId: cue.id, locale }); textErrors++; }
      const cov = textLib.glyphCoverage(cue.text, locale);
      if (!cov.ok) { pushErr('glyph_coverage', 'unsupported glyphs in text', { cueId: cue.id, locale, glyphs: cov.unsupported }); textErrors++; }
      const layout = captions.layoutCue(null, cue, theme, locale, dims, null);
      if (layout.overflow) { pushErr('text_overflow', 'cue exceeds readable layout box', { cueId: cue.id, locale, lines: layout.text.totalLines }); textErrors++; }
      if (!layout.safe) { pushWarn('text_safe_area', 'cue near safe-area boundary', { cueId: cue.id, locale }); }
    }
  }
  checks.text = { ok: textErrors === 0, errors: textErrors };
  // dialogue bubbles: sanitize + readability
  let dialogueErrors = 0;
  for (const d of compiled.dialogue || []) {
    if (d.lang && d.lang !== 'both' && !locales.includes(d.lang)) continue;
    const clean = sanitize.sanitizeText(d.text);
    if (!clean.ok) { pushErr('dialogue_rejected', 'dialogue text rejected: ' + clean.reason, { dialogueId: d.id }); dialogueErrors++; }
    const dur = (d.end === undefined ? (d.at || 0) + (d.dur || 3) : d.end) - (d.at || 0);
    const words = i18n.wordCount(d.text);
    const wpm = dur > 0 ? (words / dur) * 60 : 9999;
    const dloc = d.lang && d.lang !== 'both' ? d.lang : (locales[0] || 'en');
    const maxWpm = i18n.getLocale(dloc).wordsPerMinute * 1.5;
    if (dur < 0.6) { pushErr('dialogue_too_short', 'dialogue bubble too short to read', { dialogueId: d.id, dur }); dialogueErrors++; }
    else if (wpm > maxWpm) pushWarn('dialogue_dense', 'dialogue bubble is dense for its duration', { dialogueId: d.id, wpm: Math.round(wpm) });
  }
  checks.dialogue = { ok: dialogueErrors === 0, errors: dialogueErrors };
  checks.readingTime = { ok: readingErrors === 0, errors: readingErrors };

  // Contrast
  const pal = theme.palette;
  const cap = theme.caption || {};
  const contrastPairs = [
    ['ink_on_bg', pal.ink, pal.bg],
    ['body_on_bg', pal.body, pal.bg],
    ['caption_ink_on_bg', cap.ink || pal.ink, cap.background || pal.surface],
    ['accent1_on_bg', pal.accent1, pal.bg]
  ];
  let contrastErrors = 0;
  for (const [name, fg, bg] of contrastPairs) {
    const ratio = util.contrastRatio(fg, bg);
    const minRatio = name === 'accent1_on_bg' ? 2.4 : 4.3;
    if (ratio < minRatio) { pushErr('contrast_low', 'contrast too low for ' + name, { ratio: Math.round(ratio * 100) / 100, minRatio, fg, bg }); contrastErrors++; }
  }
  checks.contrast = { ok: contrastErrors === 0, errors: contrastErrors };

  // Vector safety
  let vectorErrors = 0;
  for (const prop of compiled.props || []) {
    if (prop.vector) {
      const check = require('./draw/vector').validateVector(prop.vector);
      if (!check.ok) { pushErr('vector_invalid', check.errors[0].message, { propId: prop.id }); vectorErrors++; }
    }
  }
  checks.vector = { ok: vectorErrors === 0, errors: vectorErrors };

  // Motion / static gate
  const maxStatic = opts.maxStaticGap === undefined ? 4.5 : opts.maxStaticGap;
  const intervals = principalActivityIntervals(compiled);
  // Camera moves are intentional visual progress during quiet establishing holds.
  for (const sh of (compiled.camera && compiled.camera.shots) || []) {
    if (sh && sh.at !== undefined && sh.move > 0.3) intervals.push({ start: sh.at, end: Math.min(compiled.duration, sh.at + sh.move) });
    if (sh && sh.follow) intervals.push({ start: sh.at === undefined ? 0 : sh.at, end: compiled.duration });
  }
  const gaps = intervalCoverage(intervals, compiled.duration, maxStatic);
  const hasPrincipalAction = (compiled.beats || []).some((b) => ['action', 'contact'].includes(b.kind) && b.action !== 'pause') || (compiled.presentation || []).length > 0 || (compiled.props || []).length > 0 || (compiled.dialogue || []).length > 0;
  if (!hasPrincipalAction) pushErr('no_motion_source', 'scene has no action, prop, or presentation motion source');
  for (const gap of gaps) pushErr('static_section', 'no principal picture progress for ' + gap.length.toFixed(2) + 's', { from: Math.round(gap.from * 100) / 100, to: Math.round(gap.to * 100) / 100, length: Math.round(gap.length * 100) / 100 });
  const cameraOnly = (compiled.beats || []).length > 0 && (compiled.beats || []).every((b) => b.kind === 'camera');
  if (cameraOnly) pushErr('camera_only_motion', 'camera movement alone is not principal motion');
  checks.motion = { ok: gaps.length === 0 && hasPrincipalAction && !cameraOnly, maxStaticGap: maxStatic, gaps: gaps.map((g) => ({ from: Math.round(g.from * 100) / 100, to: Math.round(g.to * 100) / 100, length: Math.round(g.length * 100) / 100 })), activityIntervals: intervals.length };

  // Timeline coverage / duration
  let maxEnd = 0;
  for (const b of compiled.beats || []) maxEnd = Math.max(maxEnd, b.at + (b.dur || 0));
  for (const c of compiled.text || []) maxEnd = Math.max(maxEnd, c.end);
  for (const p of compiled.presentation || []) {
    const end = p.end !== undefined ? p.end : (p.dur !== undefined ? p.at + p.dur : p.at + 0.6);
    maxEnd = Math.max(maxEnd, end);
  }
  for (const a of compiled.actors || []) for (const act of a.actions || []) maxEnd = Math.max(maxEnd, act.at + act.dur);
  for (const d of compiled.dialogue || []) maxEnd = Math.max(maxEnd, d.end === undefined ? (d.at || 0) + (d.dur || 3) : d.end);
  if (maxEnd > compiled.duration + 0.6) pushErr('timeline_overflow', 'content extends past scene duration', { maxEnd: Math.round(maxEnd * 100) / 100, duration: compiled.duration });
  const cuesWordCount = (compiled.text || []).reduce((n, c) => n + i18n.wordCount(c.text), 0);
  const bubbleWordCount = (compiled.dialogue || []).reduce((n, d) => n + i18n.wordCount(d.text), 0);
  const presWordCount = (compiled.presentation || []).reduce((n, p) => {
    let c = 0;
    for (const key of ['title', 'body', 'text', 'label', 'subtitle', 'topText', 'bottomText', 'caption', 'sublabel']) if (typeof p[key] === 'string') c += i18n.wordCount(p[key]);
    return n + c;
  }, 0);
  if ((compiled.duration || 0) > 4 && cuesWordCount + bubbleWordCount + presWordCount === 0 && !compiled.textless) pushErr('empty_scene', 'scene has no on-screen text');
  checks.timeline = { ok: maxEnd <= compiled.duration + 0.6, maxContentEnd: Math.round(maxEnd * 100) / 100, duration: compiled.duration, wordCount: cuesWordCount };

  // Story: causal action presence
  const causal = (compiled.beats || []).some((b) => ['action', 'contact'].includes(b.kind) && !['pause', 'nod', 'shakeHead'].includes(b.action));
  if (!causal) pushErr('no_causal_action', 'scene must contain at least one visible causal action');
  checks.story = { ok: causal, hasCausalAction: causal, beats: (compiled.beats || []).length, presentation: (compiled.presentation || []).length };

  // Sanitizer leak scan across text fields
  let leaks = 0;
  const strings = [];
  for (const c of compiled.text || []) strings.push({ where: 'text:' + c.id, text: c.text });
  for (const d of compiled.dialogue || []) strings.push({ where: 'dialogue:' + d.id, text: d.text });
  for (const p of compiled.presentation || []) {
    for (const key of ['title', 'body', 'text', 'label', 'subtitle', 'attribution', 'caption', 'sublabel', 'topText', 'bottomText']) if (typeof p[key] === 'string') strings.push({ where: 'presentation:' + p.id + '.' + key, text: p[key] });
  }
  for (const a of compiled.assets || []) {
    for (const key of ['alt', 'caption', 'label']) if (typeof a[key] === 'string') strings.push({ where: 'asset:' + a.id + '.' + key, text: a[key] });
  }
  for (const s of strings) {
    const clean = sanitize.sanitizeText(s.text);
    if (!clean.ok) { pushErr('sanitize_leak', 'sanitizer rejected content in ' + s.where, { where: s.where, reason: clean.reason }); leaks++; }
  }
  checks.sanitize = { ok: leaks === 0, errors: leaks };

  // Anti-repetition
  const repErr = dsl.validateScene({
    schemaVersion: 1, id: compiled.sceneId, chapterId: compiled.chapterId, title: compiled.title, duration: compiled.duration,
    summary: compiled.summary, setting: compiled.setting, mood: compiled.mood, camera: compiled.camera,
    actors: compiled.actors.map((a) => ({ id: a.id, castId: a.castId, start: a.start })), props: compiled.props,
    beats: compiled.beats, text: compiled.text, presentation: compiled.presentation
  });
  const rep = repErr.errors.filter((e) => e.code === 'repeated_gesture');
  for (const e of rep) pushErr(e.code, e.message, { beatId: e.beatId });
  checks.antiRepetition = { ok: rep.length === 0, errors: rep.length };

  // Collision-free layout gate (sampled)
  let layoutErrors = 0;
  let layoutWarnings = 0;
  const layoutIssues = layoutLib.locateIssues(compiled, { theme: theme.id, locale: locales[0] || 'en' });
  for (const issue of layoutIssues) {
    if (issue.severity === 'warning') { pushWarn(issue.code, 'layout collision: ' + issue.kind, issue); layoutWarnings++; }
    else { pushErr(issue.code, 'layout collision: ' + issue.kind, issue); layoutErrors++; }
  }
  checks.layout = { ok: layoutErrors === 0, errors: layoutErrors, warnings: layoutWarnings, issues: layoutIssues.length };

  // Audio spec validation (sound on by default; no human voice)
  let audioErrors = 0;
  if (compiled.audio !== undefined && compiled.audio !== null) {
    const ac = require('./audio/registry').normalizeAudioSpec(compiled.audio, compiled.duration);
    if (!ac.ok) for (const e of ac.errors) { pushErr(e.code, e.message, { layer: e.layer }); audioErrors++; }
  }
  checks.audio = { ok: audioErrors === 0, errors: audioErrors };

  // Composition: one-of-a-kind single source, stacking, frame bounds, controls, floating props (whole timeline)
  const compIssues = elements.compositionIssues(compiled, { theme: theme.id });
  let compErrors = 0;
  let compWarnings = 0;
  for (const issue of compIssues) {
    if (issue.severity === 'warning') { pushWarn(issue.code, issue.message || 'composition issue', issue); compWarnings++; }
    else { pushErr(issue.code, issue.message || 'composition issue', issue); compErrors++; }
  }
  checks.composition = { ok: compErrors === 0, errors: compErrors, warnings: compWarnings, issues: compIssues.length, elementFixes: (compiled.elementFixes || []).length };

  checks.schema = { ok: true };
  checks.contextCoverage = compiled.context && compiled.context.coverage ? { ok: compiled.context.coverage.unmapped === 0 || !opts.strictCoverage, covered: compiled.context.coverage.covered, unmapped: compiled.context.coverage.unmapped } : { ok: true, not_applicable: !compiled.context };

  return { ok: errors.length === 0, errors, warnings, checks };
}

function validateProject(project, compiledScenes, options) {
  const opts = options || {};
  const errors = [];
  const warnings = [];
  const sceneReports = [];
  for (const scene of compiledScenes) {
    const rep = validateCompiledScene(scene, { theme: opts.theme || project.theme, locales: opts.locales, maxStaticGap: opts.maxStaticGap, strictCoverage: opts.strictCoverage });
    sceneReports.push({ sceneId: scene.sceneId, ok: rep.ok, errors: rep.errors, warnings: rep.warnings, checks: rep.checks });
    for (const e of rep.errors) errors.push(Object.assign({ sceneId: scene.sceneId }, e));
    for (const w of rep.warnings) warnings.push(Object.assign({ sceneId: scene.sceneId }, w));
  }
  const cont = continuity.validateContinuity(compiledScenes);
  for (const e of cont.errors) errors.push(e);
  for (const w of cont.warnings) warnings.push(w);

  const totalDuration = compiledScenes.reduce((s, c) => s + c.duration, 0);
  const target = project && project.brief ? project.brief.durationSec : (project && project.durationSec);
  const durationOk = target === undefined || Math.abs(totalDuration - target) <= Math.max(1.0, target * 0.005);
  if (!durationOk) errors.push({ code: 'duration_mismatch', message: 'timeline duration does not match target', actual: totalDuration, target });

  if (project && project.story) {
    const story = project.story;
    const sceneIdSet = new Set(compiledScenes.map((s) => s.sceneId));
    for (const act of story.acts || []) {
      for (const ch of act.chapters || []) {
        if (!ch.hook || !ch.payoff) errors.push({ code: 'chapter_arc_missing', message: 'chapter needs hook and payoff', chapterId: ch.id });
        for (const sid of ch.sceneIds || []) if (!sceneIdSet.has(sid)) errors.push({ code: 'chapter_scene_missing', message: 'chapter references missing scene', chapterId: ch.id, sceneId: sid });
        if (!(ch.sceneIds || []).length) errors.push({ code: 'chapter_empty', message: 'chapter has no scenes', chapterId: ch.id });
      }
    }
  }
  if (project && project.contextGuide && compiledScenes.length) {
    const guide = project.contextGuide;
    const guideScenes = guide.scenes || [];
    if (opts.strictCoverage) {
      const reconciled = Boolean(guide.reconciliation && guide.reconciliation.action && guide.reconciliation.action !== 'honor');
      if (compiledScenes.length !== guideScenes.length && !reconciled) errors.push({ code: 'guide_scene_count', message: 'scene count differs from context guide', expected: guideScenes.length, actual: compiledScenes.length });
      for (let i = 0; i < Math.min(guideScenes.length, compiledScenes.length); i++) {
        const gs = guideScenes[i];
        const cs = compiledScenes[i];
        if (Math.abs((cs.duration) - (gs.endSec - gs.startSec)) > 1.2 && !reconciled) {
          errors.push({ code: 'guide_timing_mismatch', message: 'scene timing differs from guide', guideScene: gs.id, expected: gs.endSec - gs.startSec, actual: cs.duration });
        }
        const cov = cs.context && cs.context.coverage;
        if (!cov && gs && !(guide.reconciliation && guide.reconciliation.added)) errors.push({ code: 'guide_coverage_missing', message: 'no direction coverage recorded', sceneId: cs.sceneId });
        else if (cov && cov.unmapped > 0) errors.push({ code: 'guide_unmapped_directions', message: 'unmapped context-guide direction bullets', sceneId: cs.sceneId, unmapped: cov.unmapped });
      }
    }
  }
  const checks = {};
  const merge = (name) => { checks[name] = { ok: sceneReports.every((r) => !r.checks[name] || r.checks[name].ok), scenes: sceneReports.length }; };
  ['schema', 'ik', 'contact', 'gait', 'movement', 'camera', 'text', 'readingTime', 'contrast', 'motion', 'vector', 'sanitize', 'antiRepetition', 'story', 'timeline', 'layout', 'dialogue', 'composition', 'audio'].forEach(merge);
  checks.continuity = { ok: cont.ok, errors: cont.errors.length, warnings: cont.warnings.length };
  checks.contextCoverage = { ok: sceneReports.every((r) => !r.checks.contextCoverage || r.checks.contextCoverage.ok), scenes: sceneReports.length };
  checks.duration = { ok: durationOk, actual: Math.round(totalDuration * 100) / 100, target };
  checks.chapterCoverage = { ok: !errors.some((e) => ['chapter_arc_missing', 'chapter_scene_missing', 'chapter_empty'].includes(e.code)) };
  checks.ffprobe = { ok: null, not_checked: true, reason: 'ffprobe runs during render verification' };
  checks.hashes = { ok: null, not_checked: true, reason: 'hashes recorded at render time' };
  checks.evaluation_mode = 'metadata_only';
  return {
    ok: errors.length === 0,
    strict: Boolean(opts.strict),
    errors,
    warnings,
    checks,
    scenes: sceneReports,
    continuity: cont,
    summary: {
      scenes: compiledScenes.length,
      durationSec: Math.round(totalDuration * 100) / 100,
      targetSec: target,
      errors: errors.length,
      warnings: warnings.length,
      generatedAt: opts.now || new Date().toISOString()
    }
  };
}

module.exports = { validateCompiledScene, validateProject, principalActivityIntervals, intervalCoverage, activeLocales };
