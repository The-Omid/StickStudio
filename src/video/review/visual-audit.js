'use strict';

// Visual audit without human eyes: geometry, contacts, framing, rendered pixel
// contrast/blank regions, stillness duration and motion jumps. Automated checks
// are evidence only — the result never claims visual approval.

const fs = require('fs');
const path = require('path');
const util = require('../util');
const projectLib = require('../project');
const compile = require('../scene/compile');
const validate = require('../validate');
const lint = require('../lint');
const actorLib = require('../rig/actor');
const skeleton = require('../rig/skeleton');
const attachments = require('../attachments');
const camLib = require('../draw/camera');
const camPlan = require('../camera-plan');
const captions = require('../draw/captions');
const presentation = require('../draw/presentation');
const layout = require('../layout');
const format = require('../format');
const themeLib = require('../theme');
const frame = require('../render/frame');
const nodeRenderer = require('../render/node');
const frameMetrics = require('./frame-metrics');
const contentChecks = require('./content-checks');
const describeScene = require('./describe-scene');
const propFit = require('../prop-fit');
const propsReg = require('../registry/props');

function sampleTimesFor(scene, everyFrame) {
  const dur = scene.duration || 1;
  const set = new Set([0.1, Math.min(dur - 0.05, dur * 0.5), Math.max(0.1, dur - 0.15)]);
  const step = everyFrame ? 1 / ((scene.fps || 30)) : 0.5;
  for (let t = 0; t <= dur; t += step) set.add(Math.round(Math.min(dur, t) * 1000) / 1000);
  for (const b of scene.beats || []) {
    if (b.kind === 'camera') continue;
    set.add(Math.round(Math.min(dur, Math.max(0, (b.at || 0) + (b.dur || 0.5) * 0.5)) * 100) / 100);
  }
  return Array.from(set).sort((a, b) => a - b).slice(0, 90);
}

function textBoxes(scene, theme, locale, dims) {
  const boxes = [];
  for (const cue of scene.text || []) {
    if (cue.lang && cue.lang !== locale && cue.lang !== 'both') continue;
    try {
      const lay = captions.layoutCue(null, cue, theme, locale, dims, null);
      boxes.push({ id: cue.id, kind: 'caption', box: lay.box, start: cue.start, end: cue.end });
    } catch (e) { /* ignore */ }
  }
  for (const item of scene.presentation || []) {
    const type = item.type || 'card';
    let rect;
    try { rect = presentation.resolveRect(item, theme, type, scene.duration, dims); } catch (e) { rect = null; }
    if (!rect) continue;
    const timing = presentation.itemTiming(item, scene.duration);
    boxes.push({ id: item.id, kind: 'presentation', box: { x: rect.x, y: rect.y, w: rect.w, h: rect.h }, start: timing.at, end: timing.end });
  }
  return boxes;
}

function auditGeometry(compiled, theme, locale, dims, options) {
  const opts = options || {};
  const errors = [];
  const warnings = [];
  const groundY = format.layoutFor(theme, dims).groundY || (compiled.stage && compiled.stage.groundY) || Math.round(dims.height * 0.7);
  const boxes = textBoxes(compiled, theme, locale, dims);
  const times = sampleTimesFor(compiled, opts.everyFrame);
  let maxGripError = 0;
  let minFaceGap = Infinity;
  let detached = 0;
  let feetIssues = 0;
  let faceTextIssues = 0;
  let sizeIssues = 0;
  const propCounts = { floating: 0, offscreen: 0, outOfScale: 0, intersect: 0, faceBlock: 0 };
  for (const t of times) {
    const states = (compiled.actors || []).map((a) => actorLib.evaluateActor(a, t));
    const cam = camLib.evaluateCamera(compiled.camera, t, { width: dims.width, height: dims.height, duration: compiled.duration, actorStates: states });
    const visible = states.filter((s) => s.visible !== false);
    // Prop placement checks on this frame: floating, intersecting, off-screen,
    // out-of-scale and face-blocking (background/scenery props are exempt).
    const groundNow = visible.length ? Math.max(...visible.map((st) => st.y)) : (dims.height > dims.width ? 1236 : 760);
    const actorH = visible.length ? Math.max(...visible.map((st) => st.height)) : 360;
    const evalProps = [];
    for (const prop of compiled.props || []) {
      const pst = frame.evaluateProp(prop, t);
      if (!pst.visible || pst.opacity <= 0.02) continue;
      const def = propsReg.get(prop.kind) || { w: 160, h: 160 };
      const w = (prop.w || def.w || 160) * pst.scale;
      const h = (prop.h || def.h || 160) * pst.scale;
      evalProps.push({ prop, def, pst, box: { x: pst.x - w / 2, y: pst.y - h / 2, w, h } });
    }
    const touchIds = new Set();
    for (const b of compiled.beats || []) {
      if (b.kind === 'prop' && (b.target || b.propId)) touchIds.add(b.target || b.propId);
      if (b.params && b.params.target) touchIds.add(b.params.target);
    }
    for (const ep of evalProps) {
      if (attachments.isHeldAt(ep.prop, t)) continue;
      const surfaces = evalProps.filter((o) => o !== ep && !o.prop.background && !o.prop.environment && o.prop.kind !== 'closed').map((o) => ({ y: o.box.y, x: o.box.x + o.box.w / 2, w: o.box.w }));
      const issues = propFit.propChecks(ep.prop, ep.box, {
        width: dims.width, height: dims.height, groundY: groundNow, actorHeight: actorH,
        held: false, touchProp: touchIds.has(ep.prop.id), surfaces,
        actors: visible.map((st) => {
          const ah = st.height;
          const hb = st.solved && st.solved.head ? { x: st.solved.head.x - st.solved.head.r, y: st.solved.head.y - st.solved.head.r, w: st.solved.head.r * 2, h: st.solved.head.r * 2 } : null;
          return { id: st.id, box: { x: st.x - ah * 0.22, y: st.y - ah * 0.98, w: ah * 0.44, h: ah * 0.98 }, headBox: hb };
        })
      });
      for (const code of issues) {
        if (code === 'prop_floating') propCounts.floating++;
        else if (code === 'prop_offscreen') propCounts.offscreen++;
        else if (code === 'prop_out_of_scale') propCounts.outOfScale++;
        else if (code === 'prop_intersects_actor') propCounts.intersect++;
        else if (code === 'prop_face_blocking') propCounts.faceBlock++;
        errors.push({ code, propId: ep.prop.id, kind: ep.prop.kind, t: Math.round(t * 100) / 100 });
      }
    }
    for (const st of visible) {
      const solved = st.solved;
      if (!solved) { errors.push({ code: 'missing_rig', actorId: st.id, t }); continue; }
      const bones = skeleton.validateBoneLengths(solved, 1.2);
      if (!bones.ok) { detached++; errors.push({ code: 'bone_length', actorId: st.id, t, bone: bones.errors[0].bone }); }
      for (const key of Object.keys(solved.joints)) {
        const p = solved.joints[key];
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) { detached++; errors.push({ code: 'non_finite_joint', actorId: st.id, joint: key, t }); break; }
      }
      const ratio = (solved.head.r * 2) / st.height;
      if (ratio < 0.32 || ratio > 0.49) { sizeIssues++; errors.push({ code: 'character_head_ratio', actorId: st.id, t, ratio: Math.round(ratio * 1000) / 1000, message: 'Head/height ratio outside storybook range (35-45%).' }); }
      // Feet on the defined ground (unless airborne, moving off/on, sitting, landing).
      const actName = st.activeAction && st.activeAction.action;
      if (!['jump', 'jumpForJoy', 'fall', 'enter', 'exit', 'sit', 'sleep'].includes(actName) && !(st.airborne > st.height * 0.02) && st.poseName !== 'sit') {
        const gy = st.groundY === undefined ? st.y : st.groundY;
        const onGround = Math.abs(gy - groundY) <= st.height * 0.14;
        let onProp = false;
        for (const prop of compiled.props || []) {
          if (prop.heldBy || prop.held) continue;
          const def = require('../registry/props').get(prop.kind);
          if (!def) continue;
          const scale = prop.scale === undefined ? 1 : prop.scale;
          const w = (prop.w || def.w || 200) * scale, h = (prop.h || def.h || 200) * scale;
          if (Math.abs(st.x - prop.x) <= w * 0.6 && Math.abs(gy - (prop.y - h / 2)) <= st.height * 0.14) { onProp = true; break; }
        }
        if (!onGround && !onProp) { feetIssues++; errors.push({ code: 'feet_not_grounded', actorId: st.id, t, y: Math.round(st.y), groundY: Math.round(groundY) }); }
      }
    }
    // Overlapping faces (heads) are never acceptable.
    for (let i = 0; i < visible.length; i++) {
      for (let k = i + 1; k < visible.length; k++) {
        const ha = visible[i].solved && visible[i].solved.head, hb = visible[k].solved && visible[k].solved.head;
        if (!ha || !hb) continue;
        const gap = Math.hypot(ha.x - hb.x, ha.y - hb.y) - (ha.r + hb.r) * 0.74;
        minFaceGap = Math.min(minFaceGap, gap);
        if (gap < 0) errors.push({ code: 'faces_overlap', a: visible[i].id, b: visible[k].id, t, overlap: Math.round(-gap) });
      }
    }
    // Held props stay in the hand (grip point meets the hand joint).
    for (const prop of compiled.props || []) {
      if (!attachments.isHeldAt(prop, t)) continue;
      const holder = visible.find((s) => s.id === attachments.holderId(prop));
      if (!holder) continue;
      const def = require('../registry/props').get(prop.kind);
      const tr = attachments.heldPropTransform(prop, holder, def, t);
      if (!tr) continue;
      const grip = prop.grip || def.grip || [0.5, 0.5];
      const pd = attachments.propDims(prop, def);
      const ang = (tr.rotate || 0) * Math.PI / 180;
      const lx = (grip[0] - 0.5) * pd.w, ly = (grip[1] - 0.5) * pd.h;
      const gx = tr.x + lx * Math.cos(ang) - ly * Math.sin(ang);
      const gy2 = tr.y + lx * Math.sin(ang) + ly * Math.cos(ang);
      const hand = holder.solved.joints[prop.holdHand || (prop.held && prop.held.hand) || 'handF'] || holder.solved.joints.handF;
      const err = Math.hypot(gx - hand.x, gy2 - hand.y);
      maxGripError = Math.max(maxGripError, err);
      if (err > 2.5) errors.push({ code: 'hand_does_not_meet_prop', propId: prop.id, actorId: holder.id, t, error: Math.round(err) });
    }
    // No text covering a face.
    for (const item of boxes) {
      if (t < item.start || t > item.end) continue;
      for (const st of visible) {
        if (!st.solved || !st.solved.head) continue;
        const p = camPlan.projectActorState(st, cam, dims.width, dims.height);
        const hx = p.x + (st.solved.head.x - st.x) * (cam.zoom || 1);
        const hy = p.y + (st.solved.head.y - st.y) * (cam.zoom || 1);
        const hr = st.solved.head.r * (cam.zoom || 1);
        const headRect = { x: hx - hr, y: hy - hr, w: hr * 2, h: hr * 2 };
        if (layout.overlap(item.box, headRect, 0)) {
          const ratio = layout.overlapArea(item.box, headRect) / layout.areaOf(headRect);
          if (ratio > 0.2) { faceTextIssues++; errors.push({ code: 'text_covers_face', id: item.id, actorId: st.id, t, ratio: Math.round(ratio * 100) / 100 }); }
        }
      }
    }
  }
  // Framing: main character should fill ~40-60% of frame height in medium shots.
  const frameIssues = [];
  for (const sh of (compiled.camera && compiled.camera.shots) || []) {
    const type = String(sh.shot || '').toLowerCase();
    if (!['medium', 'twoshot', 'two-shot', 'mediumcloseup', 'mediumclose-up'].includes(type)) continue;
    const t = Math.max(0, (sh.at || 0) + (sh.move || 0));
    const states = (compiled.actors || []).map((a) => actorLib.evaluateActor(a, t));
    const cam = camLib.evaluateCamera(compiled.camera, t, { width: dims.width, height: dims.height, duration: compiled.duration, actorStates: states });
    const boxesSubject = camPlan.shotSubjectBoxes(sh, { width: dims.width, height: dims.height, actorStates: states });
    for (const b of boxesSubject) {
      const st = states.find((s) => s.id === b.id);
      if (!st || st.visible === false) continue;
      const heightPx = st.height * (cam.zoom || 1);
      const ratio = heightPx / dims.height;
      if (type === 'medium' && (ratio < 0.34 || ratio > 0.72)) frameIssues.push({ code: 'medium_shot_framing', shotAt: sh.at || 0, actorId: st.id, ratio: Math.round(ratio * 100) / 100 });
    }
  }
  for (const f of frameIssues) warnings.push(f);
  const dedupe = (list) => {
    const seen = new Set();
    return list.filter((e) => { const k = e.code + '|' + (e.actorId || '') + '|' + (e.id || '') + '|' + (e.propId || ''); if (seen.has(k)) return false; seen.add(k); return true; });
  };
  const mergedErrors = dedupe(errors);
  return {
    ok: mergedErrors.length === 0,
    samples: times.length,
    maxHeldGripErrorPx: Math.round(maxGripError * 100) / 100,
    minFaceGapPx: Number.isFinite(minFaceGap) ? Math.round(minFaceGap) : null,
    counts: { detached, feetIssues, faceTextIssues, sizeIssues, ...propCounts },
    errors: mergedErrors.slice(0, 40),
    warnings: frameIssues.slice(0, 20)
  };
}

function auditPixels(compiledScenes, theme, locale, dims, options) {
  const opts = options || {};
  nodeRenderer.ensureFonts();
  const maxSeconds = opts.previewSeconds || 12;
  const total = compiledScenes.reduce((n, s) => n + s.duration, 0);
  const endT = Math.min(total, maxSeconds);
  const samples = [];
  const frames = [];
  const cacheMap = new Map();
  const imagesMap = opts.imagesMap || new Map();
  const fpsSample = 3;
  let globalT = 0;
  let sceneStarts = compiledScenes.map((c) => { const s = globalT; globalT += c.duration; return s; });
  for (let t = 0; t < endT; t += 1 / fpsSample) {
    let idx = compiledScenes.findIndex((c, i) => t >= sceneStarts[i] && t < sceneStarts[i] + c.duration);
    if (idx === -1) idx = compiledScenes.length - 1;
    const scene = compiledScenes[idx];
    const localT = Math.max(0, Math.min(scene.duration - 0.05, t - sceneStarts[idx]));
    if (!cacheMap.has(scene.sceneId)) cacheMap.set(scene.sceneId, nodeRenderer.prepareSceneCache(scene, theme, dims.width, dims.height, imagesMap.get(scene.sceneId)));
    const cache = cacheMap.get(scene.sceneId);
    const canvas = nodeRenderer.getCanvas(dims.width, dims.height);
    const ctx = canvas.getContext('2d');
    nodeRenderer.renderFrameToCanvas(ctx, scene, localT, cache.theme, locale, cache, dims);
    const image = canvas.data();
    const m = frameMetrics.analyzeFramePixels(image, dims.width, dims.height, { step: 6 });
    const bucket = { t: Math.round(t * 100) / 100, sceneId: scene.sceneId, meanLuma: m.meanLuma, contrastStd: m.contrastStd, activityRatio: m.activityRatio, issues: m.issues, frameHash: m.frameHash, fingerprint: m.fingerprint };
    frames.push(bucket);
    samples.push({ t: bucket.t, frameHash: m.frameHash, fingerprint: m.fingerprint });
  }
  const issues = [];
  for (const f of frames) for (const issue of f.issues || []) issues.push({ t: f.t, sceneId: f.sceneId, issue });
  const stillness = contentChecks.stillnessFromSamples(samples, { maxGap: opts.maxGap || 3.5 });
  // Motion jumps: large pixel fingerprint change between adjacent samples inside one scene.
  const jumps = [];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    if (a.sceneId && b.sceneId && a.sceneId !== b.sceneId) continue;
    if (a.fingerprint && b.fingerprint) {
      let diff = 0;
      const n = Math.min(a.fingerprint.length, b.fingerprint.length);
      for (let k = 0; k < n; k++) if (a.fingerprint[k] !== b.fingerprint[k]) diff++;
      const ratio = n ? diff / n : 0;
      if (ratio > 0.7) jumps.push({ t: b.t, ratio: Math.round(ratio * 100) / 100 });
    }
  }
  const mean = (k) => frames.length ? Math.round((frames.reduce((s, f) => s + (f[k] || 0), 0) / frames.length) * 100) / 100 : 0;
  const minContrast = frames.length ? Math.min(...frames.map((f) => f.contrastStd)) : 0;
  const minLuma = frames.length ? Math.min(...frames.map((f) => f.meanLuma)) : 0;
  const maxLuma = frames.length ? Math.max(...frames.map((f) => f.meanLuma)) : 0;
  return {
    ok: issues.length === 0 && stillness.ok,
    evaluation_mode: 'metadata_and_frames',
    framesSampled: frames.length,
    windowSec: Math.round(endT * 100) / 100,
    meanLuma: mean('meanLuma'), meanContrast: mean('contrastStd'), meanActivity: mean('activityRatio'),
    minContrast: Math.round(minContrast * 100) / 100, minLuma: Math.round(minLuma * 100) / 100, maxLuma: Math.round(maxLuma * 100) / 100,
    frameIssues: issues,
    stillness,
    motionJumps: jumps,
    distinctFrames: new Set(frames.map((f) => f.frameHash)).size,
    note: 'Pixel statistics check contrast, blank frames, stillness and jumps; pairs of consecutive frames are compared only within a scene.'
  };
}

function auditProject(id, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const locale = opts.locale || bundle.project.activeLocale || (bundle.brief && bundle.brief.locale) || 'en';
  const themeId = bundle.project.theme || (bundle.brief && bundle.brief.theme) || 'midnight-glass';
  const dims = { width: (bundle.project.render && bundle.project.render.width) || 1920, height: (bundle.project.render && bundle.project.render.height) || 1080 };
  const compiled = compile.compileScenes(bundle.scenes, { fps: (bundle.project.render && bundle.project.render.fps) || 30, width: dims.width, height: dims.height, assetsBase: bundle.paths.root });
  const validation = validate.validateProject({ brief: bundle.brief, theme: themeId, story: bundle.story, contextGuide: bundle.project.contextGuide || bundle.guide }, compiled, { theme: themeId, locales: [locale], strictCoverage: false });
  const lintReport = lint.lintProject(bundle.project, bundle.scenes, { theme: themeId, dims, locale });
  const theme = themeLib.get(themeId);
  const geometry = compiled.map((c) => ({ sceneId: c.sceneId, ...auditGeometry(c, theme, locale, dims, { everyFrame: opts.everyFrame }) }));
  const pixelInput = opts.previewSeconds === 0 ? [] : compiled;
  const pixels = pixelInput.length ? auditPixels(pixelInput, theme, locale, dims, { previewSeconds: opts.previewSeconds === undefined ? 8 : opts.previewSeconds }) : { ok: true, not_checked: true, note: 'pixel audit skipped' };
  const timelineStillness = contentChecks.stillnessReport(compiled, { maxGap: opts.maxGap });
  const geometryOk = geometry.every((g) => g.ok);
  const lintErrors = lintReport.scenes.flatMap((s) => s.errors.map((e) => Object.assign({ sceneId: s.sceneId }, e)));
  const report = {
    schemaVersion: 1,
    projectId: id,
    generatedAt: new Date().toISOString(),
    evaluation_mode: 'metadata_and_frames',
    honestNote: 'Visual quality is awaiting human review. Automated geometry and pixel checks are evidence, not approval.',
    ok: geometryOk && validation.ok && lintReport.ok && (pixels.ok !== false),
    geometry: { ok: geometryOk, scenes: geometry },
    pixels,
    timelineStillness,
    validation: { ok: validation.ok, errors: validation.errors, warnings: validation.warnings, summary: validation.summary },
    lint: { ok: lintReport.ok, errors: lintErrors.slice(0, 30), warnings: lintReport.warnings },
    descriptions: compiled.map((c) => ({ sceneId: c.sceneId, text: describeScene.describeCompiledSceneText(c, { locale }) }))
  };
  return { report, bundle, compiled, dims, locale, themeId };
}

function writeVisualAudit(report, reviewDir) {
  fs.mkdirSync(reviewDir, { recursive: true });
  const outPath = path.join(reviewDir, 'visual-audit.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  return outPath;
}

module.exports = { auditProject, auditGeometry, auditPixels, writeVisualAudit, textBoxes };
