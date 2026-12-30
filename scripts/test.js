#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const tmpProjects = fs.mkdtempSync(path.join(os.tmpdir(), 'stickstudio-test-'));
process.env.STICKSTUDIO_PROJECTS_DIR = tmpProjects;

const video = require(path.join(root, 'src/video/browser-api'));
const util = video.util;
const i18n = video.i18n;
const timing = video.timing;
const parse = video.context.parse;
const normalize = video.context.normalize;
const planner = video.planner;
const compile = require(path.join(root, 'src/video/scene/compile'));
const dsl = video.scene.dsl;
const graphLib = video.scene.graph;
const validate = video.validate;
const themeLib = video.theme;
const schema = video.schema;
const actions = video.registry.actions;
const propsReg = video.registry.props;
const vector = video.draw.vector;
const ik = video.rig.ik;
const skeleton = video.rig.skeleton;
const gait = video.rig.gait;
const contacts = video.rig.contacts;
const constraints = video.rig.constraints;
const poseLib = video.rig.pose;
const actorLib = video.rig.actor;
const camPlan = require(path.join(root, 'src/video/camera-plan'));
const camLib = require(path.join(root, 'src/video/draw/camera'));
const frameMetrics = video.review.frameMetrics;
const direction = video.review.direction;
const sanitize = video.review.sanitizeText;
const wizardQuestions = video.wizard.questions;
const core = require(path.join(root, 'src/video/studio-core'));
const nodeRenderer = require(path.join(root, 'src/video/render/node'));
const verify = require(path.join(root, 'src/video/render/verify'));
const cacheLib = require(path.join(root, 'src/video/render/cache'));
const artifacts = require(path.join(root, 'src/video/review/artifacts'));

const results = [];
async function test(name, fn) {
  try { await fn(); results.push({ name, ok: true }); console.log('  ok   ' + name); }
  catch (error) { results.push({ name, ok: false, error }); console.log('  FAIL ' + name + '\n       ' + (error && error.message || error)); }
}

function sampleScene() {
  return JSON.parse(fs.readFileSync(path.join(root, 'fixtures/reference/sample-scene.json'), 'utf8'));
}
function ctxCanvas(w, h) {
  nodeRenderer.ensureFonts();
  const cv = nodeRenderer.getCanvas(w || 1920, h || 1080);
  return { canvas: cv, ctx: cv.getContext('2d') };
}

async function main() {
  console.log('StickStudio test suite (' + results.length + ' suites pending)');
  const goldenMd = fs.readFileSync(path.join(root, 'docs/examples/childhood-amnesia.md'), 'utf8');

  await test('environment: doctor passes, fonts registered, Persian shaping detected', () => {
    const diag = require(path.join(root, 'src/video/diagnostics'));
    const d = diag.doctor();
    assert.strictEqual(d.ok, true, JSON.stringify(d.blockers));
    assert.strictEqual(d.checks.canvas.ok, true);
    assert.strictEqual(d.checks.persian.ok, true);
    assert.strictEqual(d.checks.persian.connectedShaping, true);
    assert.strictEqual(d.checks.ffmpeg.ok, true);
    assert.strictEqual(d.checks.ffprobe.ok, true);
  });

  await test('util + i18n: easing, deterministic rng, Persian digits, RTL', () => {
    assert.strictEqual(util.ease('easeOutCubic', 0), 0);
    assert.strictEqual(util.ease('easeOutCubic', 1), 1);
    const a = util.rng('seed'), b = util.rng('seed');
    assert.strictEqual(a(), b());
    assert.strictEqual(i18n.toLocaleDigits('1234', 'fa'), '۱۲۳۴');
    assert.strictEqual(i18n.isRtl('fa-IR'), true);
    assert.strictEqual(i18n.normalizeLocale('fa-IR'), 'fa');
    assert.strictEqual(util.parseTime('06:58'), 418);
    assert.strictEqual(util.contrastRatio('#ffffff', '#000000') > 20, true);
  });

  await test('themes: three style packs validate against theme schema and contrast gates', () => {
    for (const id of ['midnight-glass', 'ink-paper', 'signal-pop']) {
      const t = themeLib.get(id);
      const s = schema.validateSchema('theme', t);
      assert.strictEqual(s.ok, true, id + ': ' + JSON.stringify(s.errors));
      assert.ok(t.palette && t.character && t.typography && t.motion);
      for (const role of ['bg', 'surface', 'ink', 'body', 'accent1', 'accent2', 'accent3']) assert.ok(t.palette[role], id + ' missing ' + role);
      assert.ok(util.contrastRatio(t.caption.ink, t.caption.background) >= 4.3, id + ' caption contrast');
    }
  });

  await test('schema validator: types, required, enums, additionalProperties, refs', () => {
    const schemaDef = { type: 'object', required: ['a'], properties: { a: { type: 'integer', minimum: 1 }, b: { enum: ['x', 'y'] } }, additionalProperties: false };
    assert.strictEqual(schema.validateAgainst(schemaDef, { a: 2, b: 'x' }, { root: schemaDef }).length, 0);
    assert.ok(schema.validateAgainst(schemaDef, { a: 0 }, { root: schemaDef }).some((e) => e.code === 'minimum'));
    assert.ok(schema.validateAgainst(schemaDef, { a: 1, z: 2 }, { root: schemaDef }).some((e) => e.code === 'additionalProperties'));
    assert.ok(schema.validateAgainst({ $ref: '#/defs/x', defs: { x: { type: 'string' } } }, 3, { root: { $ref: '#/defs/x', defs: { x: { type: 'string' } } } }).some((e) => e.code === 'type'));
    const brief = { id: 'x1', rawPrompt: 'p', locale: 'en', title: 't', logline: 'l', durationSec: 60, ratio: '16:9', resolution: { width: 1920, height: 1080 }, fps: 30, stylePack: 'midnight-glass', theme: 'midnight-glass', assumptions: [], approved: true };
    assert.strictEqual(schema.validateSchema('brief', brief).ok, true);
    assert.strictEqual(schema.validateSchema('brief', Object.assign({}, brief, { audio: true })).ok, true);
    assert.strictEqual(schema.validateSchema('brief', Object.assign({}, brief, { voice_over: true })).ok, false);
    assert.strictEqual(schema.validateSchema('brief', Object.assign({}, brief, { ratio: '9:16', resolution: { width: 1080, height: 1920 } })).ok, true);
  });

  await test('text: fit/wrap for English + Persian in 2 caption lines, glyph coverage', () => {
    const { ctx } = ctxCanvas(1920, 1080);
    const en = video.text.fitText(ctx, 'A silent visual essay about why habits defeat us and how to build focus.', { theme: themeLib.get('midnight-glass'), locale: 'en', role: 'explanation', fontSize: 44, maxWidth: 1328, maxLines: 2 });
    assert.ok(en.lines.length <= 2 && en.overflow === false);
    const fa = video.text.fitText(ctx, 'این یک آزمایش فارسی برای شکستن خطوط متن در دو سطر است.', { theme: themeLib.get('ink-paper'), locale: 'fa', role: 'explanation', fontSize: 44, maxWidth: 1328, maxLines: 2 });
    assert.ok(fa.lines.length <= 2 && fa.overflow === false);
    assert.ok(fa.width > 100);
    assert.strictEqual(video.text.glyphCoverage('سلام دنیا', 'fa').ok, true);
    assert.strictEqual(video.text.glyphCoverage('hello 😀', 'en').ok, false);
  });

  await test('sanitizer: strips leaks/stage directions, rejects code/URLs', () => {
    const r = sanitize.sanitizeText('Scene: A boy walks in. [Camera pushes in]');
    assert.ok(!/Scene:/.test(r.text) && !/\[Camera/.test(r.text));
    const bad = sanitize.sanitizeText('```js\neval(process.env.SECRET)\n```');
    assert.strictEqual(bad.ok, false);
    assert.strictEqual(sanitize.sanitizeText('<script>alert(1)</script>').ok, false);
    assert.strictEqual(sanitize.sanitizeText('Visit https://example.com').ok, false);
    assert.strictEqual(sanitize.sanitizeText('Memory is not one system.').ok, true);
  });

  await test('vector props: bounded data, strict colors/kinds, scripts rejected, SVG safe subset', () => {
    const good = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/reference/vector-prop.json'), 'utf8'));
    assert.strictEqual(vector.validateVector(good).ok, true);
    const many = { layers: Array.from({ length: 60 }, () => ({ kind: 'rect', color: '#ffffff' })) };
    assert.strictEqual(vector.validateVector(many).ok, false);
    const deep = { layers: [{ kind: 'group', layers: [{ kind: 'group', layers: [{ kind: 'group', layers: [{ kind: 'rect', color: '#ffffff' }] }] }] }] };
    assert.strictEqual(vector.validateVector(deep).ok, false);
    const badColor = { layers: [{ kind: 'rect', color: 'red; animation: x' }] };
    assert.strictEqual(vector.validateVector(badColor).ok, false);
    const keys = { layers: [{ kind: 'rect', color: '#ffffff', keys: Array.from({ length: 14 }, (_, i) => ({ t: i / 14, opacity: 0.5 })) }] };
    assert.strictEqual(vector.validateVector(keys).ok, false);
    assert.strictEqual(vector.validateVector({ layers: [{ kind: 'script', color: '#ffffff' }] }).ok, false);
    const unsafeSvg = vector.svgToVector('<svg><script>alert(1)</script><rect width="10" height="10"/></svg>');
    assert.strictEqual(unsafeSvg.ok, false);
    const safeSvg = vector.svgToVector('<svg viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" fill="#5eead4"/><line x1="10" y1="50" x2="90" y2="50" stroke="#ffffff" stroke-width="3"/></svg>');
    assert.strictEqual(safeSvg.ok, true);
    assert.strictEqual(propsReg.semanticEmblem(['birthday', 'cake']), 'cake');
    assert.ok(propsReg.list().length > 20);
  });

  await test('IK + skeleton: analytic 2-bone IK clamps to reach and bone lengths hold', () => {
    const reach = ik.solveTwoBone({ x: 0, y: 0 }, { x: 80, y: 0 }, 100, 100, { pole: 1 });
    assert.strictEqual(reach.reachable, true);
    assert.ok(Math.abs(Math.hypot(reach.joint.x, reach.joint.y) - 100) < 1e-6);
    assert.ok(Math.abs(Math.hypot(reach.end.x - reach.joint.x, reach.end.y - reach.joint.y) - 100) < 1e-6);
    const far = ik.solveTwoBone({ x: 0, y: 0 }, { x: 500, y: 0 }, 100, 100, {});
    assert.strictEqual(far.reachable, false);
    assert.ok(Math.abs(far.end.x - 200) < 0.01);
    const solved = skeleton.solveSkeleton({ x: 640, y: 760, height: 360, facing: 1, pose: poseLib.getPose('stand') });
    assert.strictEqual(skeleton.validateBoneLengths(solved, 0.8).ok, true);
    assert.ok(solved.head.r > 65 && solved.head.r < 76, 'storybook head is ~39% of height: ' + solved.head.r);
    const clamped = skeleton.solveSkeleton({ x: 640, y: 760, height: 360, facing: 1, pose: { armF: { x: 0.9, y: 0 }, armB: { x: 0, y: -0.29 }, footF: { x: 0.03, y: 0 }, footB: { x: -0.04, y: 0 }, lean: 0, headTilt: 0, pelvisDrop: 0 } });
    assert.ok(clamped.clamped.includes('armF'));
    assert.strictEqual(skeleton.validateBoneLengths(clamped, 0.8).ok, true);
  });

  await test('gait: planted feet stay fixed while root advances; run/sneak modes', () => {
    for (const mode of ['walk', 'run', 'sneak']) {
      const dist = 240, H = 360;
      for (const p of [0.2, 0.37, 0.52, 0.71]) {
        const g1 = gait.gaitState({ progress: p, distance: dist, height: H, mode });
        const g2 = gait.gaitState({ progress: p + 0.004, distance: dist, height: H, mode });
        for (const foot of ['front', 'back']) {
          if (g1.feet[foot].y < 0.01 && g2.feet[foot].y < 0.01) {
            const w1 = p * dist + g1.feet[foot].x;
            const w2 = (p + 0.004) * dist + g2.feet[foot].x;
            assert.ok(Math.abs(w2 - w1) < 3.5, mode + ' foot slide ' + Math.abs(w2 - w1));
          }
        }
      }
    }
  });

  await test('contacts + constraints: reachable hand targets, separation, stage clamp', () => {
    const actor = { id: 'alex', height: 360, facing: 1, x: 560, y: 760 };
    const prop = { id: 'box1', kind: 'box', x: 668, y: 558, scale: 0.66, w: 230, h: 210 };
    const check = contacts.validateContact('press', { actor, prop, t: 0.5 });
    assert.strictEqual(check.ok, true, JSON.stringify(check.errors));
    const farProp = { id: 'box2', kind: 'box', x: 1500, y: 500, scale: 0.66 };
    const far = contacts.validateContact('press', { actor, prop: farProp, t: 0.5 });
    assert.strictEqual(far.ok, false);
    assert.ok(far.errors.some((e) => e.code === 'contact_unreachable' || e.code === 'hand_detached'));
    const sep = constraints.separateActors([{ id: 'a', x: 500, y: 760, height: 360 }, { id: 'b', x: 540, y: 760, height: 360 }]);
    const dist = Math.abs(sep.actors[1].x - sep.actors[0].x);
    assert.ok(dist > 100, 'separated ' + dist);
    assert.strictEqual(constraints.actorSeparationErrors([{ id: 'a', x: 200, y: 760 }, { id: 'b', x: 1500, y: 760 }]).length, 0);
  });

  await test('actor evaluation: enter visibility, walk facing, point, react, no NaN', () => {
    const actor = { id: 'alex', castId: 'alex', start: { x: 560, y: 760, facing: 1, pose: 'stand', height: 360, visible: false }, actions: [
      { at: 0.1, dur: 1.2, action: 'enter', params: { from: 'left', x: 560, y: 760 } },
      { at: 2.0, dur: 1.5, action: 'walkTo', params: { fromX: 560, x: 860 } },
      { at: 4.0, dur: 1.4, action: 'point', params: { x: 900, y: 500 } },
      { at: 6.0, dur: 1.0, action: 'react', params: { expression: 'surprised' } }
    ] };
    const before = actorLib.evaluateActor(actor, 0.02);
    assert.strictEqual(before.visible, false);
    const entering = actorLib.evaluateActor(actor, 0.6);
    assert.strictEqual(entering.visible, true);
    const afterEnter = actorLib.evaluateActor(actor, 1.5);
    assert.strictEqual(afterEnter.x, 560);
    const walking = actorLib.evaluateActor(actor, 2.6);
    assert.ok(walking.x > 560 && walking.x < 860 && walking.moving);
    assert.strictEqual(actorLib.evaluateActor(actor, 3.6).x, 860);
    const pointing = actorLib.evaluateActor(actor, 4.5);
    assert.ok(pointing.solved && pointing.solved.joints.handF.x > pointing.x);
    assert.strictEqual(actorLib.evaluateActor(actor, 6.4).expression, 'surprised');
    const solved = actorLib.evaluateActor(actor, 4.5).solved;
    for (const k of Object.keys(solved.joints)) assert.ok(isFinite(solved.joints[k].x) && isFinite(solved.joints[k].y), 'joint ' + k);
  });

  await test('camera: shot presets frame faces, project actors and enforce speed/framing', () => {
    const script = { title: 'Camera', locale: 'en', mode: 'dialogue', features: { bubbles: true, captions: false, popups: false }, scenes: [{
      id: 's01', setting: 'park', duration: 6,
      actors: [{ id: 'alex', name: 'Alex', x: 560, y: 760, facing: 1, visible: true, expression: 'focused' }],
      actions: [
        { actor: 'alex', action: 'gesture', at: 0.2, dur: 1.0, params: { style: 'open' } },
        { actor: 'alex', action: 'reflect', at: 1.4, dur: 1.2 },
        { actor: 'alex', action: 'smile', at: 2.8, dur: 1.0 },
        { actor: 'alex', action: 'nod', at: 4.0, dur: 0.8 }
      ],
      dialogue: [{ actor: 'alex', text: 'This close-up check keeps the head clear.', at: 0.6, dur: 3.4, style: 'box' }],
      camera: { shots: [{ shot: 'wide', at: 0, move: 0.5 }, { shot: 'closeUp', target: 'alex', at: 1.0, move: 1.2 }, { shot: 'face', target: 'alex', at: 3.2, move: 1.2 }] }
    }] };
    const brief = { title: 'Camera', locale: 'en', durationSec: 6, fps: 30, resolution: { width: 1920, height: 1080 }, theme: 'midnight-glass', mode: 'dialogue', features: { bubbles: true }, approved: true, autoMode: true };
    const res = planner.planDirectorProject(brief, script, {});
    assert.strictEqual(res.validation.ok, true, JSON.stringify(res.validation.errors.slice(0, 4)));
    assert.strictEqual(res.validation.checks.camera.ok, true);
    assert.strictEqual(res.scenes[0].camera.shots.length, 3);
    const compiled = res.compiled[0];
    const states = compiled.actors.map((a) => actorLib.evaluateActor(a, 2.3));
    const cam = camLib.evaluateCamera(compiled.camera, 2.3, { width: 1920, height: 1080, duration: 6, actorStates: states });
    assert.ok(cam.zoom > 1.9 && cam.zoom < 3.4, 'close-up zoom ' + cam.zoom);
    const head = camPlan.projectPoint(cam, states[0].solved.head, 1920, 1080);
    assert.ok(head.x > 500 && head.x < 1400 && head.y > 250 && head.y < 700, 'projected head ' + JSON.stringify(head));
    // Too-fast camera move is rejected by the camera gate.
    const fast = util.clone(script);
    fast.scenes[0].camera.shots = [{ shot: 'wide', at: 0, move: 0.2 }, { shot: 'face', target: 'alex', at: 0.2, move: 0.2 }];
    const fastRes = planner.planDirectorProject(brief, fast, {});
    assert.strictEqual(fastRes.validation.ok, false);
    assert.ok(fastRes.validation.errors.some((e) => e.code === 'camera_too_fast'));
  });

  await test('dsl: rejects audio/code/unknown actions; detects and repairs repeated gestures', () => {
    const scene = sampleScene();
    assert.strictEqual(dsl.validateScene(scene).ok, true);
    const withAudio = util.clone(scene); withAudio.music = { track: 'x' };
    assert.ok(dsl.validateScene(withAudio).errors.some((e) => e.code === 'audio_shape_invalid'));
    assert.strictEqual(dsl.validateScene(Object.assign({}, scene, { audio: { music: [{ name: 'tension', at: 0, dur: 2 }], sfx: [{ name: 'glassKnockThree', at: 1 }], ambience: ['room'] } })).ok, true);
    assert.ok(dsl.validateScene(Object.assign({}, scene, { audio: { sfx: [{ name: 'voiceLine' }] } })).errors.some((e) => e.code === 'voice_not_allowed'));
    const withVoice = util.clone(scene); withVoice.beats[0].params.voice = 'hello';
    assert.ok(dsl.validateScene(withVoice).errors.length > 0);
    const withCode = util.clone(scene); withCode.code = 'console.log(1)';
    assert.ok(dsl.validateScene(withCode).errors.some((e) => e.code === 'forbidden_code_field'));
    const badAction = util.clone(scene); badAction.beats.push({ id: 'bx', at: 1, dur: 1, kind: 'action', actor: 'alex', action: 'playMusic', params: {}, description: 'bad' });
    assert.ok(dsl.validateScene(badAction).errors.some((e) => e.code === 'forbidden_action' || e.code === 'unknown_action'));
    const repeated = util.clone(scene);
    repeated.beats = repeated.beats.filter((b) => b.id === 'b1');
    repeated.beats.push({ id: 'r1', at: 2.0, dur: 1.0, kind: 'action', actor: 'alex', action: 'shrug', params: {}, description: 'A' });
    repeated.beats.push({ id: 'r2', at: 3.2, dur: 1.0, kind: 'action', actor: 'alex', action: 'shrug', params: {}, description: 'B' });
    repeated.beats.push({ id: 'r3', at: 4.4, dur: 1.0, kind: 'action', actor: 'alex', action: 'shrug', params: {}, description: 'C' });
    const rep = dsl.validateScene(repeated);
    assert.ok(rep.errors.some((e) => e.code === 'repeated_gesture'));
    const fixed = dsl.repairRepetition(repeated);
    assert.ok(fixed.repairs >= 1);
    assert.strictEqual(fixed.scene.beats.some((b) => b.repaired), true);
    const protectedScene = util.clone(repeated);
    protectedScene.beats.forEach((b) => { b.protected = true; });
    assert.strictEqual(dsl.validateScene(protectedScene).errors.some((e) => e.code === 'repeated_gesture'), false);
  });

  await test('textless scenes: allow zero on-screen text and suppress chrome overlays', () => {
    const scene = sampleScene();
    scene.text = [];
    scene.presentation = [];
    scene.beats = scene.beats.filter((b) => b.kind !== 'text');
    let compiled = compile.compileScene(scene, { fps: 30, width: 1920, height: 1080 });
    let res = validate.validateCompiledScene(compiled, { theme: 'midnight-glass', locales: ['en'] });
    assert.ok(res.errors.some((e) => e.code === 'empty_scene'), 'regular scenes still require on-screen text');
    scene.textless = true;
    compiled = compile.compileScene(scene, { fps: 30, width: 1920, height: 1080 });
    res = validate.validateCompiledScene(compiled, { theme: 'midnight-glass', locales: ['en'] });
    assert.strictEqual(res.ok, true, JSON.stringify(res.errors));
    assert.strictEqual(compiled.textless, true);
    const { canvas, ctx } = ctxCanvas(1920, 1080);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 1920, 1080);
    const before = canvas.toBuffer('image/png');
    video.render.frame.drawChrome(ctx, compiled, themeLib.get('midnight-glass'), 'en', 2, { width: 1920, height: 1080 });
    const after = canvas.toBuffer('image/png');
    assert.strictEqual(before.equals(after), true, 'textless scenes draw no chrome progress bar or label');
  });

  await test('scene graph: stable unique IDs, time recompute, migration, registry sync, roundtrip', () => {
    const g = graphLib.buildGraph(sampleScene());
    assert.strictEqual(g.errors.length, 0);
    assert.strictEqual(g.schemaVersion, 1);
    for (const name of graphLib.TRACK_NAMES) assert.ok(Array.isArray(g.tracks[name]), name);
    g.tracks.Text[0].end = 9;
    const re = graphLib.recomputeTimes(g);
    assert.ok(re.duration >= 9);
    const legacy = { schemaVersion: 0, tracks: { Scenes: [], Characters: [], Objects: [], Backgrounds: [], Animations: [], Camera: [], Lighting: [], VFX: [], Transitions: [], Presentation: [], Dialogue: [{ id: 'd1', text: 'hi' }], Music: [{ id: 'm1' }], SFX: [{ id: 's1' }] } };
    const migrated = graphLib.migrateGraph(legacy);
    assert.strictEqual(migrated.schemaVersion, 1);
    assert.ok(migrated.tracks.Text.length === 1);
    assert.strictEqual(migrated.tracks.Music, undefined);
    const sync = graphLib.syncRegistries(g, { theme: 'midnight-glass' });
    assert.strictEqual(sync.missing.length, 0);
    assert.strictEqual(JSON.stringify(graphLib.roundtrip(g)), JSON.stringify(g));
  });

  await test('context guide parser: golden fixture 8 scenes / 418s / en+fa / all directions', () => {
    const guide = parse.parseContextGuide(goldenMd);
    const golden = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/context-guide/childhood-amnesia.json'), 'utf8'));
    assert.strictEqual(guide.validation.ok, true, JSON.stringify(guide.validation.errors));
    assert.strictEqual(guide.scenes.length, 8);
    assert.strictEqual(guide.durationSec, 418);
    assert.deepStrictEqual(guide.locales, ['en', 'fa']);
    assert.strictEqual(guide.title, golden.title);
    assert.strictEqual(guide.scenes.reduce((n, s) => n + s.directions.length, 0), 53);
    assert.strictEqual(guide.scenes.reduce((n, s) => n + s.directions.reduce((k, d) => k + d.subitems.length, 0), 0), 12);
    assert.strictEqual(guide.scenes.every((s) => s.directions.length > 0 && s.goal && Object.keys(s.textByLocale).length === 2), true);
    assert.strictEqual(guide.scenes[0].startSec, 0);
    assert.strictEqual(guide.scenes[7].endSec, 418);
    assert.strictEqual(guide.global.format.width, 1920);
    assert.strictEqual(guide.global.format.silent, true);
    for (let i = 0; i < guide.scenes.length; i++) {
      assert.strictEqual(guide.scenes[i].name, golden.scenes[i].name);
      assert.strictEqual(guide.scenes[i].goal, golden.scenes[i].goal);
      assert.strictEqual(guide.scenes[i].textByLocale.en, golden.scenes[i].textByLocale.en);
    }
    // partial guide tolerance
    const partial = parse.parseContextGuide('# My Guide\n\n## 1. Start\n### English\n```text\nA single sentence.\n```\n### Animation direction\n- Show a door.\n');
    assert.strictEqual(partial.scenes.length, 1);
    assert.strictEqual(partial.validation.errors.some((e) => e.code === 'guide_no_scenes'), false);
  });

  await test('context signals: fixture keywords detected per scene', () => {
    const guide = parse.parseContextGuide(goldenMd);
    const sigs = guide.scenes.map((s) => video.context.signals.extractSceneSignals(s).propKinds.join(','));
    assert.ok(sigs[0].includes('cake') && sigs[0].includes('photos'), sigs[0]);
    assert.ok(sigs[1].includes('box'), sigs[1]);
    assert.ok(sigs[2].includes('brain') && sigs[2].includes('library'), sigs[2]);
    assert.ok(sigs[3].includes('timeline') && sigs[3].includes('hardDrive'), sigs[3]);
    assert.ok(sigs[4].includes('tree') && sigs[4].includes('bird') && sigs[4].includes('hand'), sigs[4]);
    assert.ok(sigs[5].includes('mirror'), sigs[5]);
    assert.ok(sigs[6].includes('puzzle'), sigs[6]);
    assert.ok(sigs[7].includes('hand'), sigs[7]);
    const norm = normalize.normalizeContext(goldenMd, { auto: true, locale: 'en' });
    assert.strictEqual(norm.briefSeed.durationSec, 418);
    assert.strictEqual(norm.briefSeed.fromContextGuide, true);
    assert.strictEqual(norm.sceneSeeds.length, 8);
    assert.ok(norm.briefSeed.logline.indexOf('*') === -1);
  });

  await test('context guide coverage: every direction bullet mapped to concrete targets', () => {
    const norm = normalize.normalizeContext(goldenMd, { auto: true, locale: 'en', stylePack: 'ink-paper' });
    const res = planner.planContextGuide(norm.briefSeed, norm, {});
    assert.strictEqual(res.validation.ok, true, JSON.stringify(res.validation.errors.slice(0, 3)));
    let total = 0, covered = 0, unmapped = 0;
    for (const sc of res.scenes) {
      const cov = sc.context.coverage;
      assert.ok(cov, sc.id + ' has coverage');
      total += cov.total; covered += cov.covered; unmapped += cov.unmapped;
      assert.strictEqual(cov.unmapped, 0, sc.id + ' unmapped');
    }
    assert.strictEqual(total, 53);
    assert.strictEqual(covered, 53);
    assert.strictEqual(unmapped, 0);
    assert.strictEqual(res.scenes.length, 8);
    assert.strictEqual(res.compiled.reduce((s, c) => s + c.duration, 0), 418);
  });

  await test('context reconciliation: expand 418→600 and compress 418→360 preserve anchors and sum exactly', () => {
    const n1 = normalize.normalizeContext(goldenMd, { auto: true, locale: 'en', stylePack: 'ink-paper', durationSec: 600 });
    n1.briefSeed.durationSec = 600;
    const exp = planner.planContextGuide(n1.briefSeed, n1, {});
    assert.strictEqual(exp.validation.ok, true, JSON.stringify(exp.validation.errors.slice(0, 3)));
    assert.strictEqual(exp.compiled.reduce((s, c) => s + c.duration, 0), 600);
    assert.strictEqual(exp.scenes.length > 8, true);
    assert.strictEqual(exp.reconciliation.action, 'expand');
    assert.strictEqual(exp.reconciliation.mapping.filter((m) => m.status === 'preserved').length, 8);
    assert.ok(exp.reconciliation.mapping.some((m) => m.status === 'added'));
    for (let i = 0; i < 8; i++) assert.strictEqual(exp.scenes[i].id, 's0' + (i + 1));
    const n2 = normalize.normalizeContext(goldenMd, { auto: true, locale: 'en', stylePack: 'ink-paper', durationSec: 360 });
    n2.briefSeed.durationSec = 360;
    const comp = planner.planContextGuide(n2.briefSeed, n2, {});
    assert.strictEqual(comp.validation.ok, true, JSON.stringify(comp.validation.errors.slice(0, 3)));
    assert.strictEqual(comp.compiled.reduce((s, c) => s + c.duration, 0), 360);
    assert.strictEqual(comp.scenes.length, 8);
    assert.strictEqual(comp.reconciliation.action, 'compress');
    assert.strictEqual(comp.scenes.every((s) => s.context.coverage.unmapped === 0), true);
  });

  await test('mock prompt planner: 10m = 600s exact, 24+ scenes, zero validation errors, no audio', () => {
    const brief = { id: 'test10', rawPrompt: 'Why habits defeat us and how to build focus', title: 'Why habits defeat us', topic: 'Why habits defeat us and how to build focus', logline: 'A visual essay about habits and focus.', locale: 'en', secondaryLocale: null, durationSec: 600, ratio: '16:9', resolution: { width: 1920, height: 1080 }, fps: 30, stylePack: 'midnight-glass', theme: 'midnight-glass', assumptions: [], approved: true };
    const res = planner.planPrompt(brief);
    assert.strictEqual(res.validation.ok, true, JSON.stringify(res.validation.errors.slice(0, 5)));
    const total = res.compiled.reduce((s, c) => s + c.duration, 0);
    assert.strictEqual(total, 600);
    assert.ok(res.scenes.length >= 24);
    assert.strictEqual(res.validation.checks.motion.ok, true);
    assert.strictEqual(res.validation.checks.text.ok, true);
    assert.strictEqual(res.validation.checks.ik.ok, true);
    assert.strictEqual(res.validation.checks.continuity.ok, true);
    for (const sc of res.scenes) {
      assert.strictEqual(sc.text.every((c) => c.role && c.lang === 'en'), true);
      assert.strictEqual(sc.presentation.length > 0, true);
      assert.ok(sc.beats.some((b) => b.kind === 'action'));
    }
    const durations = planner.planPrompt(Object.assign({}, brief, { id: 'test20', durationSec: 1200 }));
    assert.strictEqual(durations.compiled.reduce((s, c) => s + c.duration, 0), 1200);
    assert.ok(durations.scenes.length >= 40);
  });

  await test('direction selection: anti-duplicate candidates, memory, frame-hash path, locked scenes', () => {
    const base = sampleScene();
    const c1 = direction.selectDirection(base, { memory: [] });
    assert.strictEqual(c1.locked, false);
    assert.ok(c1.candidates.length >= 3);
    const c2 = direction.selectDirection(base, { memory: c1.memory });
    assert.ok(c2.chosen.id !== c1.chosen.id || c2.chosen.score <= c1.chosen.score, 'second identical scene should change staging or flag duplicate');
    assert.ok(c2.memory.length >= 2);
    const locked = direction.selectDirection(Object.assign({}, base, { locked: true }), { memory: [] });
    assert.strictEqual(locked.locked, true);
    assert.strictEqual(locked.chosen.id, 'locked');
    let called = 0;
    const sampled = direction.selectDirection(base, { memory: [], renderSample: (scene, t) => { called++; const b = Buffer.alloc(64 * 36 * 4, 30); return { pixels: b, width: 64, height: 36 }; } });
    assert.strictEqual(called > 0, true);
    assert.ok(sampled.chosen.samples && sampled.chosen.samples.length >= 1);
  });

  await test('wizard questions: prompt parsing, cap 4, defaults/why/allowAuto, context guide asks nothing', () => {
    const fa = wizardQuestions.parsePrompt('مفهوم اصلی: چرا عادت‌ها ما را شکست می‌دهند؟ یک انیمیشن ۱۲ دقیقه‌ای بساز');
    assert.strictEqual(fa.durationSec, 720);
    assert.strictEqual(fa.locale, 'fa');
    assert.ok(/عادت/.test(fa.topic));
    const en = wizardQuestions.parsePrompt('Make an animation about habits');
    assert.strictEqual(en.locale, 'en');
    const qs = wizardQuestions.buildQuestions({ rawPrompt: 'Hi', locale: null, durationSec: null, stylePack: null, audience: null, fromContextGuide: false }, { cap: 4 });
    assert.ok(qs.length > 0 && qs.length <= 4);
    for (const q of qs) {
      assert.ok(q.id && q.prompt && q.type && q.options.length >= 2 && q.default !== undefined && q.why && q.allowAuto === true);
      assert.ok(q.options.some((o) => o.value === 'auto'));
    }
    assert.strictEqual(qs[0].id, 'duration');
    const guide = parse.parseContextGuide(goldenMd);
    const gqs = wizardQuestions.buildQuestions({ rawPrompt: '', durationSec: guide.durationSec, locale: 'en', stylePack: 'ink-paper', fromContextGuide: true });
    assert.strictEqual(gqs.length, 0);
  });

  await test('wizard flow: minimal questions, answer, confirm, plan via temp project', async () => {
    const created = await core.create({ id: 'wiz-test', prompt: 'A short film about attention', auto: false, locale: 'en', durationSec: 300 });
    assert.strictEqual(created.needsAnswers, true);
    assert.ok(created.questions.length <= 4);
    const ids = created.questions.map((q) => q.id);
    assert.strictEqual(ids.includes('duration'), false, 'duration already known from options');
    const ans = {};
    for (const q of created.questions) ans[q.id] = q.default;
    const answered = await core.answer('wiz-test', ans);
    assert.strictEqual(answered.needsAnswers, false);
    assert.strictEqual(answered.needsConfirmation, true);
    const brief = answered.brief;
    assert.strictEqual(brief.approved, false);
    assert.ok(brief.durationSec === 300);
    const confirmed = await core.confirmBrief('wiz-test', { title: 'Attention, Not Willpower', durationSec: 300 }, {});
    assert.strictEqual(confirmed.brief.approved, true);
    assert.strictEqual(confirmed.brief.title, 'Attention, Not Willpower');
    const planned = await core.planProject('wiz-test', { auto: true });
    assert.strictEqual(planned.ok, true, JSON.stringify(planned.validation.errors.slice(0, 3)));
    assert.strictEqual(planned.durationSec, 300);
    const status = core.status('wiz-test');
    assert.ok(fs.existsSync(status.files.brief) && fs.existsSync(status.files.story) && fs.existsSync(status.files.storyboard));
    assert.strictEqual(fs.existsSync(path.join(tmpProjects, 'wiz-test', 'project.json')), true);
    assert.strictEqual(fs.existsSync(path.join(tmpProjects, 'wiz-test', 'checkpoint.json')), true);
  });

  await test('auto create + preview (1s) + review packet + preview gate + revise scene', async () => {
    const r = await core.create({ id: 'auto-test', prompt: 'Why habits defeat us', auto: true, durationSec: 600, stylePack: 'signal-pop' });
    assert.strictEqual(r.ok, true);
    assert.strictEqual(r.brief.durationSec, 600);
    assert.strictEqual(r.brief.approved, true);
    assert.ok(r.brief.assumptions.length >= 1);
    const pv = await core.preview('auto-test', { seconds: 1, workers: 1, accept: true });
    assert.strictEqual(pv.ok, true, JSON.stringify(pv.errors || pv));
    assert.strictEqual(pv.verification.ok, true);
    assert.strictEqual(pv.verification.info.audioStreams, 1);
    assert.strictEqual(pv.verification.info.audioCodec, 'aac');
    assert.ok(pv.verification.info.loudness && Math.abs(pv.verification.info.loudness.integratedLufs + 14) <= 1.7, 'preview loudness near -14 LUFS: ' + JSON.stringify(pv.verification.info.loudness));
    assert.ok(pv.verification.info.loudness.truePeakDbfs <= -0.9);
    assert.strictEqual(pv.verification.info.codec, 'h264');
    assert.strictEqual(pv.verification.info.width, 1920);
    assert.strictEqual(pv.verification.info.height, 1080);
    assert.ok(fs.existsSync(pv.review.html) && fs.existsSync(pv.review.json));
    const reviewJson = JSON.parse(fs.readFileSync(pv.review.json, 'utf8'));
    assert.strictEqual(reviewJson.evaluation_mode, 'metadata_and_frames');
    assert.ok(reviewJson.frames.frames.length >= 1);
    assert.ok(reviewJson.honest_limits.length >= 2);
    // Preview gate on a non-auto project without preview
    await core.confirmBrief('wiz-test', { }, {});
    const bundle = core.load('wiz-test');
    bundle.project.pipeline.preview = null; bundle.project.pipeline.autoMode = false;
    require(path.join(root, 'src/video/project')).saveBundle(bundle, { cleanScenes: false });
    const blocked = await core.render('wiz-test', { workers: 1 });
    assert.strictEqual(blocked.ok, false);
    assert.strictEqual(blocked.code, 'preview_required');
    // Revise one scene only
    const before = core.load('auto-test');
    const target = before.scenes[2];
    const revised = await core.reviseScene('auto-test', target.id, { camera: Object.assign({}, target.camera, { start: { x: 960, y: 540, zoom: 1.02 } }) });
    assert.strictEqual(revised.ok, true, JSON.stringify(revised.errors || []));
    const after = core.load('auto-test');
    assert.strictEqual(after.scenes[2].camera.start.zoom, 1.02);
    assert.strictEqual(JSON.stringify(after.scenes[1]) === JSON.stringify(before.scenes[1]), true);
    const regen = await core.regenerateScene('auto-test', target.id, {});
    assert.strictEqual(regen.ok, true, JSON.stringify(regen.errors || []));
  });

  await test('full node render of 6s reference scene + ffprobe verification + review packet', async () => {
    const compiled = compile.compileScene(sampleScene(), { fps: 30, width: 1920, height: 1080 });
    const local = validate.validateCompiledScene(compiled, { theme: 'midnight-glass', locales: ['en'] });
    assert.strictEqual(local.ok, true, JSON.stringify(local.errors));
    const outDir = path.join(tmpProjects, '_render');
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, 'ref.mp4');
    const render = await nodeRenderer.renderProject({ compiledScenes: [compiled], theme: 'midnight-glass', locale: 'en', outPath, projectDir: outDir, cacheDir: path.join(outDir, 'cache'), workers: 1, preset: 'ultrafast', crf: 26 });
    assert.strictEqual(render.verification.ok, true, JSON.stringify(render.verification.errors));
    assert.strictEqual(render.expected.frameCount, 180);
    assert.strictEqual(render.verification.info.packetCount, 180);
    assert.strictEqual(render.verification.info.audioStreams, 0);
    assert.strictEqual(render.verification.info.codec, 'h264');
    assert.strictEqual(render.verification.info.pixFmt, 'yuv420p');
    assert.strictEqual(render.verification.info.width, 1920);
    assert.strictEqual(render.verification.info.height, 1080);
    assert.ok(Math.abs(render.verification.info.fps - 30) < 0.05);
    // Wrong packet count must fail verification
    const wrong = await verify.verifyVideo(outPath, { width: 1920, height: 1080, fps: 30, frameCount: 181 });
    assert.strictEqual(wrong.ok, false);
    assert.ok(wrong.errors.some((e) => e.code === 'packet_count'));
    // Truncated file fails
    const trunc = path.join(outDir, 'trunc.mp4');
    fs.writeFileSync(trunc, fs.readFileSync(outPath).slice(0, 2048));
    const truncRes = await verify.verifyVideo(trunc, { width: 1920, height: 1080, fps: 30, frameCount: 180 });
    assert.strictEqual(truncRes.ok, false);
    // Atomic replace refuses invalid candidate and leaves good destination
    const dest = path.join(outDir, 'dest.mp4');
    fs.copyFileSync(outPath, dest);
    const beforeHash = cacheLib.fileHash(dest);
    const refused = await verify.verifyAndReplace(trunc, dest, { width: 1920, height: 1080, fps: 30, frameCount: 180 });
    assert.strictEqual(refused.ok, false);
    assert.strictEqual(cacheLib.fileHash(dest), beforeHash);
    // Review packet from reference film (1 sample)
    const review = artifacts.buildReviewPacket({
      project: { id: 'ref', theme: 'midnight-glass', render: { width: 1920, height: 1080, fps: 30 }, directions: [] },
      brief: { title: 'Reference Scene', locale: 'en' }, story: null, scenes: [sampleScene()], compiledScenes: [compiled],
      locale: 'en', theme: 'midnight-glass', outputPath: outPath, reviewDir: outDir, mode: 'film', renderResult: render,
      validation: validate.validateProject({ brief: { title: 'Reference Scene', durationSec: 6 }, theme: 'midnight-glass' }, [compiled], { theme: 'midnight-glass', locales: ['en'] })
    });
    assert.ok(fs.existsSync(review.reviewHtml) && fs.existsSync(review.reviewJson));
    assert.ok(review.keyframes.length >= 1 && fs.existsSync(review.keyframes[0]), 'review keeps individual keyframes');
    const rr = JSON.parse(fs.readFileSync(review.reviewJson, 'utf8'));
    assert.strictEqual(rr.output.verification.ok, true);
    assert.ok(rr.frames.summary.meanActivity > 0.01);
    assert.ok(rr.frames.summary.meanContrast > 4);
  });

  await test('frame metrics: real frame passes, blank canvas flagged, safe-area crowding flagged, fingerprints differ', () => {
    const c1 = ctxCanvas(320, 180);
    c1.ctx.fillStyle = '#101a30'; c1.ctx.fillRect(0, 0, 320, 180);
    c1.ctx.fillStyle = '#f4f0e6'; c1.ctx.fillRect(40, 40, 100, 100);
    c1.ctx.fillStyle = '#5eead4'; c1.ctx.font = '24px "SS-Display"'; c1.ctx.fillText('Hi', 180, 100);
    const m1 = frameMetrics.analyzeFramePixels(c1.canvas.data(), 320, 180, { step: 2 });
    assert.ok(m1.contrastStd > 4.5 && m1.activityRatio > 0.015);
    assert.ok(!m1.issues.includes('empty_canvas') && !m1.issues.includes('flat_or_empty_frame'));
    const blank = ctxCanvas(320, 180); blank.ctx.fillStyle = '#101a30'; blank.ctx.fillRect(0, 0, 320, 180);
    const mb = frameMetrics.analyzeFramePixels(blank.canvas.data(), 320, 180, { step: 2 });
    assert.ok(mb.issues.includes('flat_or_empty_frame') || mb.issues.includes('empty_canvas'));
    const crowd = ctxCanvas(320, 180);
    crowd.ctx.fillStyle = '#101a30'; crowd.ctx.fillRect(0, 0, 320, 180);
    crowd.ctx.fillStyle = '#ffffff'; crowd.ctx.fillRect(0, 156, 320, 24);
    const mc = frameMetrics.analyzeFramePixels(crowd.canvas.data(), 320, 180, { step: 1 });
    assert.ok(mc.bottomSafeRatio > 0.8);
    const c2 = ctxCanvas(320, 180);
    c2.ctx.fillStyle = '#101a30'; c2.ctx.fillRect(0, 0, 320, 180);
    c2.ctx.fillStyle = '#fbbf24'; c2.ctx.fillRect(200, 20, 90, 120);
    const m2 = frameMetrics.analyzeFramePixels(c2.canvas.data(), 320, 180, { step: 2 });
    assert.notStrictEqual(m1.frameHash, m2.frameHash);
    const noFrames = frameMetrics.evaluateFrames([]);
    assert.strictEqual(noFrames.evaluation_mode, 'metadata_only');
  });

  await test('registries are extensible without engine edits (theme, action, prop, provider)', () => {
    themeLib.register('test-theme', { id: 'test-theme', name: 'Test Theme', palette: themeLib.get('midnight-glass').palette, character: themeLib.get('midnight-glass').character, typography: themeLib.get('midnight-glass').typography, layout: themeLib.get('midnight-glass').layout, caption: themeLib.get('midnight-glass').caption, motion: themeLib.get('midnight-glass').motion, line: themeLib.get('midnight-glass').line, effects: themeLib.get('midnight-glass').effects });
    assert.strictEqual(themeLib.has('test-theme'), true);
    actions.register('customWave', { category: 'acting', duration: 1.2, params: { intensity: 'number' }, protected: false });
    assert.strictEqual(actions.validateAction('customWave', { intensity: 2 }).length, 0);
    assert.ok(actions.list().includes('customWave'));
    const vec = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/reference/vector-prop.json'), 'utf8'));
    propsReg.register('customProp', { vector: vec, w: 200, h: 200, anchors: { hand: [0.5, 0.5] } });
    assert.strictEqual(propsReg.get('customProp').id, 'customProp');
    assert.throws(() => propsReg.register('badProp', { vector: { layers: [{ kind: 'script' }] } }));
    const providers = video.registry.providers;
    providers.llmProviders.register('custom-test', { description: 'x', create: () => ({ name: 'custom-test' }) });
    assert.strictEqual(providers.llmProviders.get('custom-test').id, 'custom-test');
    assert.strictEqual(providers.llmProviders.list().includes('custom-test'), true);
  });

  await test('LLM adapter: mock provider + fake HTTP server, JSON extraction, schema validation, retry', async () => {
    const mock = require(path.join(root, 'src/video/wizard/mock-provider')).create({});
    const mr = await mock.complete({ system: 'TASK:outline', messages: [{ role: 'user', content: 'go' }] });
    assert.strictEqual(mr.ok, true);
    assert.ok(mr.json && mr.json.chapters);
    const llm = require(path.join(root, 'src/video/wizard/llm'));
    let calls = 0;
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (d) => body += d);
      req.on('end', () => {
        calls++;
        const parsed = JSON.parse(body);
        if (calls === 1) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ choices: [{ message: { content: 'not json at all' } }], usage: { prompt_tokens: 5, completion_tokens: 2, total_tokens: 7 } }));
          return;
        }
        const content = '```json\n' + JSON.stringify({ title: 'Fake Title', ok: true }) + '\n```';
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 11, completion_tokens: 7, total_tokens: 18 } }));
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const port = server.address().port;
      const provider = llm.createProvider({ baseUrl: 'http://127.0.0.1:' + port + '/v1', apiKey: 'sk-test-secret-12345678', model: 'fake-model', timeoutMs: 3000 });
      assert.strictEqual(provider.configured, true);
      const res = await provider.complete({ prompt: 'hi', schema: { type: 'object', required: ['title', 'ok'], properties: { title: { type: 'string' }, ok: { type: 'boolean' } } } });
      assert.strictEqual(res.ok, true);
      assert.strictEqual(res.json.title, 'Fake Title');
      assert.strictEqual(res.attempts, 2);
      assert.strictEqual(calls, 2);
      assert.ok(provider.stats.calls >= 2);
      assert.ok(provider.stats.totalTokens >= 25);
      assert.ok(!/sk-test-secret/.test(provider.redact('Authorization: Bearer sk-test-secret-12345678')));
      assert.strictEqual(llm.extractJson('prefix {"a":1} suffix').value.a, 1);
    } finally { await new Promise((resolve) => server.close(resolve)); }
  });

  await test('timing: chunking, scheduling inside bounds, reading-time validation, no overlaps', () => {
    const chunks = timing.splitChunks('Try to remember your third birthday. Not the photos. Not the story your family keeps telling. The actual day.', 'en');
    assert.ok(chunks.length >= 2 && chunks.length <= 4);
    const cues = timing.planSceneCues('This is a test of the reading time model. It should split into readable captions and fit inside the scene.', { locale: 'en', start: 0.5, end: 12, idPrefix: 't' });
    assert.ok(cues.length >= 2);
    assert.ok(cues.every((c) => c.start >= 0.5 - 1e-6 && c.end <= 12 + 1e-6 && c.end > c.start));
    for (let i = 1; i < cues.length; i++) assert.ok(cues[i].start >= cues[i - 1].end - 1e-6);
    const rt = timing.validateReadingTime(cues, 'en');
    assert.strictEqual(rt.ok, true, JSON.stringify(rt.errors));
    const tooFast = timing.validateReadingTime([{ id: 'x', text: 'one two three four five six seven eight nine ten', start: 0, end: 1.2 }], 'en');
    assert.strictEqual(tooFast.ok, false);
    assert.ok(tooFast.errors.some((e) => e.code === 'reading_time_too_fast'));
  });

  await test('localization: bilingual guide switches locale without replanning; single-language project reports missing locale', async () => {
    const g = await core.create({ id: 'loc-test', contextPath: path.join(root, 'docs/examples/childhood-amnesia.md'), auto: true, stylePack: 'ink-paper' });
    assert.strictEqual(g.ok, true);
    const loc = await core.localize('loc-test', { locale: 'fa' });
    assert.strictEqual(loc.ok, true);
    assert.strictEqual(core.status('loc-test').activeLocale || 'fa', 'fa');
    const p = await core.create({ id: 'loc-prompt', prompt: 'A film about focus', mode: 'presentation', auto: true, durationSec: 300 });
    const bad = await core.localize('loc-prompt', { locale: 'fa' });
    assert.strictEqual(bad.ok, false);
    assert.strictEqual(bad.code, 'missing_locale_text');
  });

  await test('CLI: doctor, parse-context, list, status, check-docs', () => {
    const cli = path.join(root, 'scripts', 'studio.js');
    const env = Object.assign({}, process.env, { STICKSTUDIO_PROJECTS_DIR: tmpProjects });
    const doc = spawnSync(process.execPath, [cli, 'doctor', '--json'], { encoding: 'utf8', env });
    assert.strictEqual(doc.status, 0, doc.stderr);
    assert.strictEqual(JSON.parse(doc.stdout).ok, true);
    const pc = spawnSync(process.execPath, [cli, 'parse-context', path.join(root, 'docs/examples/childhood-amnesia.md'), '--json'], { encoding: 'utf8', env });
    assert.strictEqual(pc.status, 0, pc.stderr);
    const parsed = JSON.parse(pc.stdout);
    assert.strictEqual(parsed.scenes, 8);
    assert.strictEqual(parsed.durationSec, 418);
    assert.strictEqual(parsed.topLevelDirections, 53);
    const st = spawnSync(process.execPath, [cli, 'status', 'auto-test', '--json'], { encoding: 'utf8', env });
    assert.strictEqual(st.status, 0, st.stderr);
    assert.strictEqual(JSON.parse(st.stdout).id, 'auto-test');
    const ls = spawnSync(process.execPath, [cli, 'list', '--json'], { encoding: 'utf8', env });
    assert.strictEqual(ls.status, 0, ls.stderr);
    assert.ok(JSON.parse(ls.stdout).some((p) => p.id === 'auto-test'));
    const docs = spawnSync(process.execPath, [path.join(root, 'scripts', 'check-docs.js')], { encoding: 'utf8', env });
    assert.strictEqual(docs.status, 0, docs.stdout + docs.stderr);
  });

  await test('HTTP studio server: health, studio.html, project payload, jobs API shape', async () => {
    const serve = require(path.join(root, 'scripts/serve.js'));
    await new Promise((resolve) => serve.server.listen(0, '127.0.0.1', resolve));
    const port = serve.server.address().port;
    const get = (p) => new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: p }, (res) => { let data = ''; res.on('data', (d) => data += d); res.on('end', () => resolve({ status: res.statusCode, body: data })); }).on('error', reject);
    });
    try {
      const health = await get('/api/health');
      assert.strictEqual(health.status, 200);
      assert.strictEqual(JSON.parse(health.body).ok, true);
      const studio = await get('/studio');
      assert.strictEqual(studio.status, 200);
      assert.ok(/Animation Wizard/.test(studio.body) && /StickStudio\.video/.test(studio.body));
      const proj = await get('/api/project/auto-test');
      assert.strictEqual(proj.status, 200);
      const data = JSON.parse(proj.body);
      assert.strictEqual(data.ok, true);
      assert.ok(data.compiledScenes.length > 0);
      assert.strictEqual(data.compiledScenes[0].duration > 0, true);
      const bad = await get('/api/job/nope');
      assert.strictEqual(bad.status, 404);
      const index = await get('/');
      assert.strictEqual(index.status, 200);
      assert.ok(/Open Animation Wizard/.test(index.body));
    } finally { await new Promise((resolve) => serve.server.close(resolve)); }
  });

  await test('fixtures: reference scene compile + validate, vector fixture loads, no-audio metadata', () => {
    const scene = sampleScene();
    const compiled = compile.compileScene(scene, { fps: 30, width: 1920, height: 1080 });
    const local = validate.validateCompiledScene(compiled, { theme: 'midnight-glass', locales: ['en'] });
    assert.strictEqual(local.ok, true, JSON.stringify(local.errors));
    assert.strictEqual(compiled.frames, 180);
    assert.strictEqual(compiled.actors[0].actions.some((a) => a.action === 'press'), true);
    assert.strictEqual(compiled.props[0].actions.some((a) => a.action === 'open'), true);
    const report = validate.validateProject({ brief: { title: 'Ref', durationSec: 6 }, theme: 'midnight-glass' }, [compiled], { theme: 'midnight-glass', locales: ['en'] });
    assert.strictEqual(report.ok, true, JSON.stringify(report.errors));
    assert.strictEqual(report.checks.ffprobe.not_checked, true);
    assert.strictEqual(report.checks.evaluation_mode, 'metadata_only');
  });


  await test('props: held items follow the hand, directional assets aim by facing, shelf items rest on shelves, floating props are rejected', () => {
    const composer = require(path.join(root, 'src/video/composer'));
    const attach = require(path.join(root, 'src/video/attachments'));
    const actorLib = require(path.join(root, 'src/video/rig/actor'));
    const propsReg = require(path.join(root, 'src/video/registry/props'));
    const makeScene = (facing) => ({
      locale: 'en', theme: 'midnight-glass', scenes: [{
        id: 's01', duration: 3, setting: 'stage', fillMotion: false,
        cast: [{ id: 'alex', name: 'Alex', x: 500, y: 1236, height: 560, visible: true, facing }],
        props: [
          { id: 'torch', kind: 'flashlight', x: 500, y: 900, scale: 0.6, heldBy: 'alex', heldFrom: 0, holdHand: 'handF' },
          { id: 'shelf', kind: 'shelf', x: 180, y: 1015, scale: 0.85, z: 2, support: 'ground' },
          { id: 'snack', kind: 'can', x: 200, y: 900, scale: 0.38, z: 4, on: 'shelf', row: 1, col: 2 }
        ],
        beats: [{ actor: 'alex', action: 'walkTo', at: 0.2, dur: 1.2, params: { x: facing > 0 ? 620 : 380 }, description: 'Alex walks while holding the torch.' }]
      }]
    });
    const compiledRight = compile.compileScene(composer.compileDirector(makeScene(1), {}).scenes[0], { fps: 30, width: 1080, height: 1920, theme: 'midnight-glass' });
    const alex = compiledRight.actors[0];
    const torch = compiledRight.props.find((p) => p.id === 'torch');
    const torchDef = propsReg.get('flashlight');
    const t0 = 0.35, t1 = 1.1;
    const s0 = actorLib.evaluateActor(alex, t0), s1 = actorLib.evaluateActor(alex, t1);
    const p0 = attach.heldPropTransform(torch, s0, torchDef, t0), p1 = attach.heldPropTransform(torch, s1, torchDef, t1);
    assert.ok(Math.hypot(p1.x - p0.x, p1.y - p0.y) > 20, 'held prop must move with the hand');
    const grip = torch.grip || torchDef.grip;
    const dims = attach.propDims(torch, torchDef);
    const handAt = (tr, h) => {
      const ang = tr.rotate * Math.PI / 180;
      const lx = (grip[0] - 0.5) * dims.w, ly = (grip[1] - 0.5) * dims.h;
      return { x: tr.x + lx * Math.cos(ang) - ly * Math.sin(ang), y: tr.y + lx * Math.sin(ang) + ly * Math.cos(ang) };
    };
    const gripPt = handAt(p1, s1);
    assert.ok(Math.hypot(gripPt.x - s1.solved.joints.handF.x, gripPt.y - s1.solved.joints.handF.y) < 0.5, 'grip point stays in the hand');
    const fwdOf = (tr) => { const a = tr.rotate * Math.PI / 180; return { x: Math.cos(a), y: Math.sin(a) }; };
    assert.ok(fwdOf(p1).x > 0.5, 'right-facing torch aims right');
    const compiledLeft = compile.compileScene(composer.compileDirector(makeScene(-1), {}).scenes[0], { fps: 30, width: 1080, height: 1920, theme: 'midnight-glass' });
    const alexL = compiledLeft.actors[0];
    const torchL = compiledLeft.props.find((p) => p.id === 'torch');
    const sL = actorLib.evaluateActor(alexL, 0.4);
    const pL = attach.heldPropTransform(torchL, sL, torchDef, 0.4);
    assert.ok(fwdOf(pL).x < -0.2, 'left-facing torch aims left, not backwards');
    // Shelf support: bottom of the item rests on the shelf board line.
    const snack = compiledRight.props.find((p) => p.id === 'snack');
    const shelf = compiledRight.props.find((p) => p.id === 'shelf');
    assert.strictEqual(snack.resolvedSupport && snack.resolvedSupport.type, 'shelf');
    const shelfDef = propsReg.get('shelf');
    const shelfDims = attach.propDims(shelf, shelfDef);
    const boardY = shelf.y - shelfDims.h / 2 + shelfDef.surfaces.rows[1] * shelfDims.h;
    const snackDims = attach.propDims(snack, propsReg.get('can'));
    assert.ok(Math.abs((snack.y + snackDims.h / 2) - boardY) < 0.5, 'shelf item sits on the board');
    // Car proportions are natural and sized relative to the character.
    const car = propsReg.get('car');
    assert.ok(car.w / car.h > 1.8 && car.w / car.h < 2.4, 'car aspect ratio');
    assert.ok(car.h >= 240, 'car is large enough relative to the stickman');
    // Unsupported floating prop is rejected by validation.
    const floating = {
      id: 's02', duration: 3, setting: 'stage', textless: true,
      actors: [{ id: 'alex', castId: 'alex', name: 'Alex', start: { x: 500, y: 760, facing: 1, pose: 'stand', expression: 'calm', height: 360, scale: 1, z: 5, visible: true }, accessories: {}, actions: [{ at: 0.2, dur: 1, action: 'walkTo', params: { x: 560 } }] }],
      props: [{ id: 'can', kind: 'can', x: 500, y: 500, scale: 1, z: 4 }],
      beats: [{ id: 'b1', kind: 'action', at: 0.2, dur: 1, action: 'walkTo', actor: 'alex', params: { x: 560 }, description: 'Alex walks.' }],
      duration: 3, setting: 'stage'
    };
    const fc = compile.compileScene(floating, { fps: 30, width: 1920, height: 1080, theme: 'midnight-glass' });
    const fv = validate.validateCompiledScene(fc, { theme: 'midnight-glass', locales: ['en'] });
    assert.ok(fv.errors.some((e) => e.code === 'unsupported_prop' || e.code === 'floating_prop'), 'floating prop must be rejected');
  });

  await test('stage, safe areas, typography canon and phrase-level highlight', () => {
    const stageLib = require(path.join(root, 'src/video/stage'));
    const formatLib = require(path.join(root, 'src/video/format'));
    const bidi = require(path.join(root, 'src/video/bidi'));
    const portrait = formatLib.themeFor(themeLib.get('midnight-glass'), { width: 1080, height: 1920 });
    const safe = stageLib.safeRect(portrait, { width: 1080, height: 1920 });
    assert.strictEqual(Math.round(safe.left), 65);
    assert.strictEqual(Math.round(safe.right), 130);
    assert.strictEqual(Math.round(safe.top), 192);
    assert.strictEqual(Math.round(safe.bottom), 384);
    const landscape = formatLib.themeFor(themeLib.get('midnight-glass'), { width: 1920, height: 1080 });
    assert.ok(landscape.layout.safeLeft >= 96 && landscape.layout.safeRight >= 96);
    assert.strictEqual(portrait.typography.sizes.title.en, 96);
    assert.ok(portrait.typography.sizes.body.en >= 48 && portrait.typography.sizes.body.en <= 56);
    assert.ok(portrait.typography.sizes.label.en >= 32);
    assert.ok(portrait.typography.lineHeights.explanation >= 1.35 && portrait.typography.lineHeights.explanation <= 1.5);
    assert.ok(stageLib.characterHeightRange({ width: 1920, height: 1080 }, 'medium').min >= Math.round(1080 * 0.5));
    assert.ok(stageLib.characterHeightRange({ width: 1080, height: 1920 }, 'medium').min >= Math.round(1920 * 0.38));
    const layoutStub = { words: ['تمام', 'ورودی‌ها', 'رو', 'مسدود', 'کن'], line: 'تمام ورودی‌ها رو مسدود کن' };
    const hot = Array.from(bidi.emphasizedWordIndices(layoutStub, ['ورودی‌ها رو مسدود'])).sort((a, b) => a - b);
    assert.deepStrictEqual(hot, [1, 2, 3]);
    assert.ok(fs.existsSync(path.join(root, 'assets/fonts/OFL-Vazirmatn.txt')), 'Vazirmatn OFL license bundled');
    const ds = require(path.join(root, 'src/video/scene/dsl'));
    assert.ok(ds.TEXT_ROLES.size > 0);
  });

  await test('character canon: proportions, adaptive colors, hands, gaze and ground shadows', () => {
    const charLib = require(path.join(root, 'src/video/rig/character'));
    const lighting = require(path.join(root, 'src/video/draw/lighting'));
    const solved = skeleton.solveSkeleton({ x: 0, y: 0, height: 400, facing: 1, pose: poseLib.getPose('stand') });
    assert.ok(Math.abs((solved.head.r * 2) / 400 - 0.38) < 0.006, 'adult head diameter 38% of height');
    assert.strictEqual(skeleton.RIG.legWidth, 0.03);
    assert.ok(skeleton.RIG.outlineRatio >= 0.005 && skeleton.RIG.outlineRatio <= 0.007);
    const dark = charLib.colors(themeLib.get('midnight-glass'), 0.1);
    const light = charLib.colors(themeLib.get('midnight-glass'), 0.9);
    assert.strictEqual(dark.head, '#F6F1E4');
    assert.strictEqual(light.head, '#F6F1E4');
    assert.strictEqual(dark.outline, '#1B1B1F');
    const castLib = require(path.join(root, 'src/video/rig/cast'));
    assert.ok(castLib.list().length >= 8);
    const ages = new Set(castLib.list().map((c) => c.ageGroup));
    assert.ok(ages.has('adult') && ages.has('child') && ages.has('elderly'));
    const childSolved = skeleton.solveSkeleton({ x: 0, y: 0, height: 240, facing: 1, bodyType: 'child', pose: poseLib.getPose('stand') });
    assert.ok((childSolved.head.r * 2) / 240 >= 0.43 && (childSolved.head.r * 2) / 240 <= 0.45, 'child head ~44%');
    const adultHead = skeleton.solveSkeleton({ x: 0, y: 0, height: 360, facing: 1, bodyType: 'adult', pose: poseLib.getPose('stand') });
    assert.ok(Math.abs(adultHead.joints.chest.y - adultHead.joints.neck.y) > 10, 'visible neck gap');
    assert.ok(require(path.join(root, 'src/video/rig/expressions')).STORYBOOK_REQUIRED.every((k) => require(path.join(root, 'src/video/rig/expressions')).EXPRESSIONS[k]));
    const actor = { id: 'a', start: { x: 400, y: 760, height: 540, facing: 1, pose: 'stand', expression: 'calm', visible: true }, actions: [
      { at: 0.2, dur: 1.2, action: 'point', params: { x: 700, y: 500 } },
      { at: 1.6, dur: 1.2, action: 'notice', params: { x: 700, y: 500 } }
    ] };
    const pointState = actorLib.evaluateActor(actor, 1.0);
    assert.strictEqual(pointState.handFShape, 'point');
    assert.ok(Math.abs(pointState.gazeX) > 0.1);
    const noticeState = actorLib.evaluateActor(actor, 2.3);
    assert.strictEqual(noticeState.expression, 'surprised');
    const calls = [];
    const ctxStub = { save() {}, restore() {}, beginPath() {}, ellipse(x, y, rx) { calls.push({ x, y, rx }); }, fill() {}, fillStyle: '' };
    lighting.drawContactShadow(ctxStub, { x: 100, groundY: 760, height: 500, airborne: 0, opacity: 0.3 });
    lighting.drawContactShadow(ctxStub, { x: 100, groundY: 760, height: 500, airborne: 300, opacity: 0.3 });
    assert.strictEqual(calls.length, 2);
    assert.strictEqual(calls[0].y, calls[1].y, 'shadow stays on the ground during a jump');
    assert.ok(calls[1].rx < calls[0].rx, 'shadow shrinks as height grows');
    const hCanon = require(path.join(root, 'src/video/rig/canon'));
    assert.strictEqual(hCanon.CHARACTER_CANON_VERSION, 2);
    assert.strictEqual(hCanon.handStyleOf({ start: {} }), 'simple');
    const defaultActor = { id: 'a2', start: { x: 400, y: 760, height: 540, facing: 1, pose: 'stand', expression: 'calm', visible: true }, actions: [{ at: 0.2, dur: 1.0, action: 'point', params: {} }] };
    assert.strictEqual(actorLib.evaluateActor(defaultActor, 0.7).handStyle, 'simple');
    const fingerActor = { id: 'a3', start: { x: 400, y: 760, height: 540, facing: 1, pose: 'stand', handStyle: 'fingers', visible: true }, actions: [] };
    assert.strictEqual(actorLib.evaluateActor(fingerActor, 0.1).handStyle, 'fingers');
    // simple hand draw: no extra finger/thumb strokes by default; opt-in fingers draw them
    const handCalls = [];
    const ctxSpy = { save() {}, restore() {}, beginPath() {}, arc(x, y, r) { handCalls.push(['arc', r]); }, fill() {}, stroke() { handCalls.push(['stroke']); }, moveTo() {}, lineTo() {}, set lineWidth(v) {}, set strokeStyle(v) {}, set lineCap(v) {}, set lineJoin(v) {}, set fillStyle(v) {}, set globalAlpha(v) {} };
    charLib.drawMitten(ctxSpy, { x: 10, y: 10 }, { x: 0, y: 10 }, 'point', '#E8E3D3', { outline: '#0B0F14' }, 3, 500, 'simple');
    assert.ok(handCalls.length >= 2, 'simple hand is a rounded mitten with thumb');
    handCalls.length = 0;
    charLib.drawMitten(ctxSpy, { x: 10, y: 10 }, { x: 0, y: 10 }, 'point', '#E8E3D3', { outline: '#0B0F14' }, 3, 500, 'fingers');
    assert.ok(handCalls.length >= 2, 'finger opt-in still available');
    // schema/DSL: LLM cannot request finger poses for a simple-hand character
    const ds = require(path.join(root, 'src/video/scene/dsl'));
    const baseScene = {
      schemaVersion: 1, id: 'hand-test', chapterId: 'c', title: 'Hands', duration: 4, summary: 'test', setting: 'stage',
      actors: [{ id: 'alex', castId: 'Alex', name: 'Alex', start: { x: 500, y: 760, height: 540, facing: 1, pose: 'stand', expression: 'calm', visible: true } }],
      props: [], text: [], presentation: [],
      beats: [{ id: 'b1', at: 0.2, dur: 1.2, kind: 'action', actor: 'alex', action: 'gesture', params: { style: 'open', hand: 'point' }, description: 'Alex gestures with finger pose.' }]
    };
    const rejected = ds.validateScene(baseScene);
    assert.ok(rejected.errors.some((e) => e.code === 'unsupported_hand_pose'), 'simple hands reject finger pose');
    const optIn = JSON.parse(JSON.stringify(baseScene)); optIn.actors[0].start.handStyle = 'fingers';
    assert.ok(!ds.validateScene(optIn).errors.some((e) => e.code === 'unsupported_hand_pose'), 'finger-capable actor opts in');
    const badStyle = JSON.parse(JSON.stringify(baseScene)); badStyle.actors[0].start.handStyle = 'claws';
    assert.ok(ds.validateScene(badStyle).errors.some((e) => e.code === 'unsupported_hand_style'));
  });

  await test('scene linter catches baseline defects and all samples are clean', () => {
    const lint = require(path.join(root, 'src/video/lint'));
    const clone = (x) => JSON.parse(JSON.stringify(x));
    const p1 = JSON.parse(fs.readFileSync(path.join(root, 'projects/example-preview-fa/scenes/s01.json'), 'utf8'));
    const p2 = JSON.parse(fs.readFileSync(path.join(root, 'projects/example-persian-family-fa/scenes/s01.json'), 'utf8'));
    const p3 = JSON.parse(fs.readFileSync(path.join(root, 'projects/example-persian-family-fa/scenes/s02.json'), 'utf8'));
    for (const [sc, dims] of [[p1, { width: 1920, height: 1080 }], [p2, { width: 1080, height: 1920 }], [p3, { width: 1080, height: 1920 }]]) {
      const r = lint.lintScene(sc, { theme: 'midnight-glass', dims, locale: 'fa' });
      assert.strictEqual(r.errors.length, 0, sc.id + ' lints clean: ' + JSON.stringify(r.errors.slice(0, 2)));
    }
    const dup = clone(p1);
    dup.text[0].text = dup.text[1].text;
    assert.ok(lint.lintScene(dup, { theme: 'midnight-glass', dims: { width: 1920, height: 1080 }, locale: 'fa' }).errors.some((e) => e.code === 'duplicate_text'));
    const low = clone(p2); low.actors[0].color = '#141a26'; low.mood = 'night'; low.timeOfDay = 'night';
    assert.ok(lint.lintScene(low, { theme: 'midnight-glass', dims: { width: 1080, height: 1920 }, locale: 'fa' }).errors.some((e) => e.code === 'character_low_contrast'));
    const float = clone(p3);
    float.props.push({ id: 'floater', kind: 'box', x: 900, y: 300, scale: 1 });
    assert.ok(lint.lintScene(float, { theme: 'midnight-glass', dims: { width: 1080, height: 1920 }, locale: 'fa' }).errors.some((e) => e.code === 'prop_floating'));
    const shortCue = clone(p1);
    shortCue.text.push({ id: 'fast', lang: 'fa', text: 'این یک جمله بسیار طولانی برای آزمون زمان خواندن است.', role: 'explanation', start: 7.65, end: 7.95, emphasis: [], layout: 'auto' });
    assert.ok(lint.lintScene(shortCue, { theme: 'midnight-glass', dims: { width: 1920, height: 1080 }, locale: 'fa' }).errors.some((e) => e.code === 'caption_reading_time'));
    const unsafe = clone(p1);
    Object.assign(unsafe.text[0], { x: 0, y: 10, w: 1200, h: 200 });
    const unsafeErr = lint.lintScene(unsafe, { theme: 'midnight-glass', dims: { width: 1920, height: 1080 }, locale: 'fa' }).errors;
    assert.ok(unsafeErr.some((e) => e.code === 'safe_area_violation' || e.code === 'text_overflow'));
    // every sample project compiles, validates and lints clean
    const projectLib = require(path.join(root, 'src/video/project'));
    const prevDir = process.env.STICKSTUDIO_PROJECTS_DIR;
    delete process.env.STICKSTUDIO_PROJECTS_DIR;
    try {
      const ids = fs.readdirSync(path.join(root, 'projects')).filter((id) => id.startsWith('example-'));
      assert.ok(ids.length >= 13);
      for (const id of ids) {
        const b = projectLib.loadBundle(id);
        const dims = { width: b.project.render.width, height: b.project.render.height };
        const themeId = b.project.theme || b.brief.theme;
        const locale = b.project.activeLocale || b.brief.locale || 'en';
        const lr = lint.lintProject(b.project, b.scenes, { theme: themeId, dims, locale });
        assert.strictEqual(lr.errors, 0, id + ' lint errors: ' + JSON.stringify(lr.scenes.flatMap((s) => s.errors).slice(0, 2)));
        const compiled = compile.compileScenes(b.scenes, { fps: b.project.render.fps || 30, width: dims.width, height: dims.height, theme: themeId, assetsBase: b.paths.root });
        const vr = validate.validateProject({ theme: themeId, brief: b.brief, story: b.story }, compiled, { theme: themeId, locales: [locale] });
        assert.strictEqual(vr.ok, true, id + ' validation errors: ' + JSON.stringify(vr.errors.slice(0, 2)));
      }
    } finally {
      if (prevDir === undefined) delete process.env.STICKSTUDIO_PROJECTS_DIR; else process.env.STICKSTUDIO_PROJECTS_DIR = prevDir;
    }
  });

  await test('semantic direction layer: 10 recorded requests resolve to valid, linter-clean scenes', () => {
    const dirLib = require(path.join(root, 'src/video/direction'));
    const lint = require(path.join(root, 'src/video/lint'));
    const composer = require(path.join(root, 'src/video/composer'));
    const data = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/direction/requests.json'), 'utf8'));
    assert.ok(data.requests.length >= 10);
    for (const row of data.requests) {
      const scene = JSON.parse(JSON.stringify(row.scene));
      const dims = { width: scene.width || 1920, height: scene.height || 1080 };
      const resolved = dirLib.resolveDirection(scene, { width: dims.width, height: dims.height, theme: 'midnight-glass' });
      assert.ok(resolved.duration >= 2 && resolved.beats.length >= 1, scene.id + ' resolved');
      const compiled = compile.compileScene(resolved, { width: dims.width, height: dims.height, theme: 'midnight-glass', fps: 30 });
      assert.strictEqual(validate.validateCompiledScene(compiled, { theme: 'midnight-glass', locales: ['en'] }).ok, true, scene.id + ' validates');
      assert.strictEqual(lint.lintScene(resolved, { theme: 'midnight-glass', dims, locale: 'en' }).ok, true, scene.id + ' lints');
      const desc = dirLib.describeResolvedScene(compiled);
      assert.ok(desc.indexOf('Actor alex') !== -1 && desc.indexOf('Text') !== -1, scene.id + ' description mentions actor and text');
      if (scene.direction.propInteraction && scene.direction.propInteraction.prop) {
        assert.ok(desc.indexOf(scene.direction.propInteraction.prop) !== -1, scene.id + ' description mentions touched prop');
      }
    }
    const bad = dirLib.validateDirection({ verb: 'teleport' }, { actors: [], props: [] });
    assert.ok(bad.length && /allowed:/.test(bad[0].message), 'unknown values explain allowed list');
    const vocab = dirLib.promptVocabulary();
    const allow = dirLib.allowed();
    for (const shot of Object.keys(camPlan.SHOT_PRESETS)) assert.ok(vocab.indexOf(shot) !== -1, 'prompt vocabulary lists shot ' + shot);
    assert.ok(vocab.indexOf('editorial') !== -1 && allow.lightingMood.indexOf('night') !== -1);
    assert.ok(vocab.indexOf(themeLib.list()[0]) !== -1 && allow.verb.indexOf('notice') !== -1);
    assert.ok(composer.describeTools().some((t) => t.name === 'direction'), 'direction tool exposed');
  });

  await test('export: hardware profile, supersampling, transparent still, codec args and harness compare', async () => {
    const hardware = require(path.join(root, 'src/video/render/hardware'));
    const ffmpegLib = require(path.join(root, 'src/video/render/ffmpeg'));
    const harness = require(path.join(root, 'scripts/harness'));
    const { createCanvas, loadImage } = require('@napi-rs/canvas');
    const hw = hardware.detect();
    assert.ok(hw.cpus >= 1 && hw.recommended.workers >= 1 && typeof hw.gpu === 'boolean');
    const prof = hardware.applyRenderProfile({ draft: true });
    assert.strictEqual(prof.preset, 'ultrafast');
    assert.strictEqual(prof.ssaa, 1);
    const vp9 = ffmpegLib.encodeArgs({ outPath: 'x.webm', codec: 'vp9', width: 320, height: 180, crf: 30 });
    assert.ok(vp9.includes('libvpx-vp9') && vp9.includes('yuva420p'));
    const prores = ffmpegLib.encodeArgs({ outPath: 'x.mov', codec: 'prores', width: 320, height: 180 });
    assert.ok(prores.includes('prores_ks') && prores.includes('4444'));
    const p3 = JSON.parse(fs.readFileSync(path.join(root, 'projects/example-persian-family-fa/scenes/s02.json'), 'utf8'));
    const compiled = compile.compileScene(p3, { width: 270, height: 480, theme: 'midnight-glass', fps: 30 });
    const seq = await nodeRenderer.renderPngSequence({ compiled, theme: 'midnight-glass', locale: 'fa', width: 270, height: 480, fps: 30, frameCount: 1, outDir: path.join(tmpProjects, 'seq'), ssaa: 2, transparent: true });
    assert.strictEqual(seq.ok, true);
    const file = path.join(tmpProjects, 'seq', 'frame-00000.png');
    const img = await loadImage(file);
    assert.strictEqual(img.width, 270);
    assert.strictEqual(img.height, 480);
    const c = createCanvas(270, 480); const cctx = c.getContext('2d'); cctx.drawImage(img, 0, 0);
    assert.strictEqual(cctx.getImageData(0, 0, 1, 1).data[3], 0, 'transparent export has a clear background');
    const a = createCanvas(120, 80); const actx = a.getContext('2d'); actx.fillStyle = '#112233'; actx.fillRect(0, 0, 120, 80);
    const b = createCanvas(120, 80); const bctx = b.getContext('2d'); bctx.fillStyle = '#556677'; bctx.fillRect(0, 0, 120, 80);
    const ap = path.join(tmpProjects, 'a.png'), bp = path.join(tmpProjects, 'b.png');
    fs.writeFileSync(ap, a.toBuffer('image/png')); fs.writeFileSync(bp, b.toBuffer('image/png'));
    const chain = await harness.cmdCompare([ap, bp], { out: path.join(tmpProjects, 'diff.png') });
    assert.strictEqual(chain, 0);
    const report = JSON.parse(fs.readFileSync(path.join(tmpProjects, 'diff.json'), 'utf8'));
    assert.ok(report.changedRatio > 0.5 && report.visualRegression === true);
  });

  await test('audio: clean master (no clipping, linear loudness, true peak <= -1 dBTP)', async () => {
    const synth = require(path.join(root, 'src/video/audio/synth'));
    const mix = require(path.join(root, 'src/video/audio/mix'));
    const plan = {
      durationSec: 6,
      cues: [
        { layer: 'music', name: 'tension', at: 0, dur: 6, gain: 0.5, params: { intensity: 1 } },
        { layer: 'ambience', name: 'supermarket', at: 0, dur: 6, gain: 0.6 },
        { layer: 'sfx', name: 'glassKnockThree', at: 1.2, gain: 0.8 },
        { layer: 'sfx', name: 'doorSlam', at: 3.1, gain: 0.8 },
        { layer: 'sfx', name: 'impact', at: 4.6, gain: 0.75 }
      ]
    };
    const raw = synth.mixPlan(plan);
    assert.ok(raw.peak <= 0.55, 'raw master peak kept below 0.55: ' + raw.peak);
    assert.ok(raw.rms > 0.06, 'raw master loudness is not crushed: ' + raw.rms);
    const built = await mix.buildAudioTrack(plan, { workDir: path.join(tmpProjects, 'audio-test-work'), rawPath: path.join(tmpProjects, 'audio-raw.wav'), wavPath: path.join(tmpProjects, 'audio-final.wav') });
    assert.ok(built.integratedLufs !== null && Math.abs(built.integratedLufs + 14) <= 1.2, 'integrated near -14 LUFS: ' + built.integratedLufs);
    assert.ok(built.truePeakDbfs !== null && built.truePeakDbfs <= -0.95, 'true peak <= -1 dBTP: ' + built.truePeakDbfs);
    const pcm = spawnSync('ffmpeg', ['-v', 'error', '-i', built.wavPath, '-f', 's16le', '-acodec', 'pcm_s16le', '-ac', '2', '-ar', '48000', '-'], { maxBuffer: 1024 * 1024 * 60 });
    assert.strictEqual(pcm.status, 0);
    const buf = pcm.stdout;
    let clipped = 0;
    for (let i = 0; i + 1 < buf.length; i += 2) if (Math.abs(buf.readInt16LE(i)) >= 32767) clipped++;
    assert.strictEqual(clipped, 0, 'no clipped samples in rendered audio');
  });

  await test('scripts: four localized scenario scripts validate (EN/FA) and keep readable pacing', () => {
    const composer = require(path.join(root, 'src/video/composer'));
    const files = ['zombie-supermarket-en', 'zombie-supermarket-fa', 'last-human-en', 'last-human-fa'];
    for (const f of files) {
      const script = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/directors', f + '.json'), 'utf8'));
      const result = composer.compileDirector(script, { theme: 'midnight-glass', format: '9:16' });
      assert.ok(result.scenes && result.scenes.length >= 6, f + ' scenes');
      const total = result.scenes.reduce((n, s) => n + s.duration, 0);
      assert.ok(total > 40 && total < 170, f + ' fits Shorts length: ' + total);
      for (const sc of script.scenes) {
        for (const cue of sc.text || []) {
          const d = cue.end - cue.start;
          assert.ok(d >= 1.15, f + ' cue hold too short: ' + cue.text);
          const words = i18n.wordCount(cue.text);
          const maxWps = (i18n.getLocale(script.locale).wordsPerMinute / 60) * 1.55;
          assert.ok(words / d <= maxWps + 0.05, f + ' cue too fast: ' + cue.text);
        }
      }
    }
  });


  await test('refined style: no head wraps, lighter lines, landmark proportions, simple hair and diverse data-driven cast', () => {
    const castLib = require(path.join(root, 'src/video/rig/cast'));
    const outfits = require(path.join(root, 'src/video/rig/outfits'));
    const skel = require(path.join(root, 'src/video/rig/skeleton'));
    const lineStyle = require(path.join(root, 'src/video/rig/line-style')).LINE_STYLE;
    const charLib = require(path.join(root, 'src/video/rig/character'));
    const poseLib = require(path.join(root, 'src/video/rig/pose'));
    const propsFit = require(path.join(root, 'src/video/prop-fit'));
    const allCast = castLib.list();
    assert.ok(allCast.length >= 8, 'cast size');
    assert.strictEqual(allCast.filter((c) => c.main).length >= 4, true, 'main story characters');
    for (const c of allCast) {
      assert.ok(!/scarf|wrap|hood|hijab/i.test(String(c.hair) + ' ' + String(c.accessory) + ' ' + String(c.profession)), c.id + ' has no head covering');
    }
    for (const o of outfits.listOutfits()) {
      assert.ok(!/scarf|wrap|hood|hijab/i.test(String(o.clothing.style) + JSON.stringify(o.accessories || {})) && o.clothing.style !== 'hoodie', o.id + ' has no wrap/hood');
    }
    assert.strictEqual(outfits.normaliseHair('headscarf'), 'bob');
    assert.strictEqual(outfits.normaliseClothingStyle('hoodie'), 'sweater');
    assert.strictEqual(castLib.HAIR_STYLES.includes('headscarf'), false);
    assert.strictEqual(castLib.CLOTHING_STYLES.includes('hoodie'), false);
    assert.strictEqual(allCast.every((c) => c.skinTone === 'white'), true, 'one universal white character fill');
    assert.strictEqual(outfits.listPacks().length, 1, 'one universal outfit pack');
    const profs = outfits.listProfessions();
    assert.ok(profs.length >= 15);
    for (const pack of outfits.listPacks()) {
      for (const p of profs) assert.ok(pack.outfits.some((o) => o.profession === p), pack.id + ' covers ' + p);
    }
    assert.strictEqual(outfits.resolveAppearance(castLib.get('mira'), { cast: castLib.get('mira') }).skin, '#FFFFFF');
    const styleSettings = require(path.join(root, 'src/video/rig/style-settings'));
    styleSettings.setHairEnabled(false);
    assert.strictEqual(styleSettings.hairEnabled(), false);
    styleSettings.setHairEnabled(true);
    // Outfits swap independently from character identity.
    const mira = castLib.get('mira');
    const outA = outfits.resolveAppearance(mira, { cast: mira, profession: 'teacher' }).outfit.id;
    const outB = outfits.resolveAppearance(mira, { cast: mira, profession: 'doctor' }).outfit.id;
    assert.notStrictEqual(outA, outB, 'outfit swaps by profession');
    const customPack = outfits.registerPack({ id: 'test-pack', label: 'Test', outfits: [{ id: 'testFit', profession: 'artist', clothing: { style: 'shirt', top: '#123456' } }] });
    assert.ok(customPack.outfits.some((o) => o.id === 'test-pack:testFit'));
    assert.strictEqual(outfits.hasOutfit('test-pack:testFit'), true);
    // Line weight is one setting; no thickset canon.
    assert.ok(lineStyle.outlineRatio >= 0.005 && lineStyle.outlineRatio <= 0.007);
    assert.ok(lineStyle.headOutlineRatio > lineStyle.outlineRatio && lineStyle.detailRatio < lineStyle.outlineRatio);
    assert.strictEqual(skel.RIG.outlineRatio, lineStyle.outlineRatio);
    // Proportions table.
    const adult = skel.solveSkeleton({ x: 0, y: 0, height: 1000, facing: 1, bodyType: 'adult', pose: poseLib.getPose('stand') });
    const child = skel.solveSkeleton({ x: 0, y: 0, height: 1000, facing: 1, bodyType: 'child', pose: poseLib.getPose('stand') });
    assert.ok(Math.abs((adult.head.r * 2) / 1000 - 0.38) < 0.005);
    assert.ok(Math.abs((adult.joints.chest.y - adult.joints.neck.y) / 1000 - 0.04) < 0.01);
    assert.ok(Math.abs((adult.joints.pelvis.y - adult.joints.chest.y) / 1000 - 0.31) < 0.005);
    assert.ok(Math.abs(-adult.joints.pelvis.y / 1000 - 0.27) < 0.005);
    assert.ok(Math.abs((child.head.r * 2) / 1000 - 0.44) < 0.005);
    assert.ok(Math.abs((child.joints.chest.y - child.joints.neck.y) / 1000 - 0.03) < 0.01);
    assert.ok(Math.abs((child.joints.pelvis.y - child.joints.chest.y) / 1000 - 0.30) < 0.005);
    assert.ok(Math.abs(-child.joints.pelvis.y / 1000 - 0.23) < 0.005);
    // Every hairstyle draws with head tilts and leaves eye-white pixels visible.
    const { createCanvas } = require('@napi-rs/canvas');
    const theme = require(path.join(root, 'src/video/theme')).get('storybook-bright');
    for (const style of castLib.HAIR_STYLES) {
      for (const tilt of [-0.25, 0, 0.3]) {
        const c = createCanvas(360, 360); const ctx = c.getContext('2d');
        ctx.fillStyle = '#7FC8E8'; ctx.fillRect(0, 0, 360, 360);
        const lookCast = Object.assign({}, castLib.get('mira'), { hair: style });
        const st = { x: 180, y: 340, facing: 1, height: 300, castId: 'mira', cast: lookCast, expression: 'neutral', pose: Object.assign(poseLib.getPose('stand'), { headTilt: tilt }), visible: true };
        charLib.drawCharacter(ctx, st, theme, { time: 0.4, seed: 2 });
        const data = ctx.getImageData(125, 82, 110, 44).data;
        let white = 0, dark = 0;
        for (let i = 0; i < data.length; i += 4) { if (data[i] > 250 && data[i + 1] > 250 && data[i + 2] > 250) white++; if (data[i] < 60 && data[i + 1] < 60 && data[i + 2] < 70) dark++; }
        assert.ok(white > 20 && dark > 10, style + ' tilt ' + tilt + ' keeps eyes visible (w=' + white + ', d=' + dark + ')');
      }
    }
    // Landmark sizing + prop checks cover all five failure classes.
    assert.ok(propsFit.recommendedScale('chair', 240, 360) < 0.6);
    const base = { width: 1920, height: 1080, groundY: 760, actorHeight: 360, actors: [{ box: { x: 700, y: 400, w: 160, h: 360 }, headBox: { x: 760, y: 400, w: 140, h: 140 } }], surfaces: [] };
    assert.ok(propsFit.propChecks({ id: 'p', kind: 'box' }, { x: 100, y: 200, w: 80, h: 80 }, base).includes('prop_floating'));
    assert.ok(propsFit.propChecks({ id: 'p', kind: 'box' }, { x: 1900, y: 700, w: 100, h: 100 }, base).includes('prop_offscreen'));
    assert.ok(propsFit.propChecks({ id: 'p', kind: 'chair' }, { x: 100, y: 400, w: 100, h: 360 }, base).includes('prop_out_of_scale'));
    assert.ok(propsFit.propChecks({ id: 'p', kind: 'box' }, { x: 730, y: 500, w: 150, h: 220 }, base).includes('prop_intersects_actor'));
    assert.ok(propsFit.propChecks({ id: 'p', kind: 'book' }, { x: 780, y: 430, w: 100, h: 100 }, base).includes('prop_face_blocking'));
    assert.ok(!propsFit.propChecks({ id: 'p', kind: 'clock', mount: 'wall' }, { x: 300, y: 200, w: 120, h: 120 }, base).includes('prop_floating'));
    // Validation exposes packs/outfits/professions and rejects unknowns.
    const ds = require(path.join(root, 'src/video/scene/dsl'));
    const badActor = JSON.parse(JSON.stringify(sampleScene()));
    badActor.actors[0].profession = 'wizard';
    assert.ok(ds.validateScene(badActor).errors.some((e) => e.code === 'unknown_profession'));
    badActor.actors[0].profession = 'doctor'; badActor.actors[0].pack = 'iranian';
    assert.ok(!ds.validateScene(badActor).errors.some((e) => e.code === 'unknown_profession' || e.code === 'unknown_pack'));
  });

  await test('content safeguards: word reveal, stillness, safety, story shapes, describe, prepublish and no contact sheets', () => {
    const narration = require(path.join(root, 'src/video/narration'));
    const captions = require(path.join(root, 'src/video/draw/captions'));
    const checks = require(path.join(root, 'src/video/review/content-checks'));
    const shapes = require(path.join(root, 'src/video/story-shapes'));
    const desc = require(path.join(root, 'src/video/review/describe-scene'));
    const prepub = require(path.join(root, 'src/video/review/prepublish'));
    const wt = narration.wordTimingsFor('one two three', 1, 4);
    assert.strictEqual(wt.length, 3);
    assert.ok(wt[0].start === 1 && wt[2].end === 4 && wt[0].end <= wt[1].start + 0.001);
    const stateAt = captions.wordTimingState(wt, 1.1);
    assert.strictEqual(stateAt(0), 'current');
    assert.strictEqual(stateAt(2), 'hidden');
    const stateLater = captions.wordTimingState(wt, 3.9);
    assert.strictEqual(stateLater(0), 'done');
    const written = require(path.join(root, 'scripts/create-samples'));
    const script = written.SCRIPTS['example-word-reveal-en'];
    void script;
    const still = checks.stillnessReport([{ id: 's1', duration: 10, beats: [{ at: 0.5, dur: 1, kind: 'action', action: 'wave' }], camera: { keyframes: [{ at: 0, zoom: 1 }, { at: 10, zoom: 1.2 }] } }], { maxGap: 3.5 });
    assert.strictEqual(still.ok, false);
    assert.ok(still.longestStillSec > 3.5, 'camera-only motion does not count');
    assert.strictEqual(checks.safetyReview([{ id: 's', text: [{ text: 'a gentle walk' }], summary: 'ok' }]).ok, true);
    assert.strictEqual(checks.safetyReview([{ id: 's', text: [{ text: 'explicit porn scene' }] }]).ok, false);
    assert.ok(shapes.list().length >= 10);
    assert.strictEqual(shapes.choose('a gentle night mystery').id, 'mystery');
    const compiled = compile.compileScenes([sampleScene()], { width: 1920, height: 1080 });
    const dtext = desc.describeCompiledSceneText(compiled[0], { locale: 'en' });
    assert.ok(/actors:/.test(dtext) && /t=/.test(dtext));
    const oldRoot = process.env.STICKSTUDIO_PROJECTS_DIR;
    process.env.STICKSTUDIO_PROJECTS_DIR = path.join(root, 'projects');
    const prep = prepub.buildPrepublishReport('example-preview-fa', {});
    process.env.STICKSTUDIO_PROJECTS_DIR = oldRoot;
    assert.ok(prep.originalityQuestion && prep.stillness && prep.sameness && prep.safety && prep.assetLicenses && prep.madeForKidsReminder && prep.aiDisclosureReminder);
    assert.ok(Array.isArray(prep.warnings) && typeof prep.ok === 'boolean');
    // No contact-sheet mechanism or artifacts anywhere in the tracked tree.
    const walk = (dir, out) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (['node_modules', '.git', 'cache', 'temp', 'tmp'].includes(e.name)) continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full, out);
        else if (/contact[-_]?sheet/i.test(e.name)) out.push(full);
      }
      return out;
    };
    assert.deepStrictEqual(walk(root, []), [], 'no contact sheet files');
  });

  await test('visual audit: all samples pass geometry/prop checks on sampled frames', () => {
    const va = require(path.join(root, 'src/video/review/visual-audit'));
    const oldRoot2 = process.env.STICKSTUDIO_PROJECTS_DIR;
    process.env.STICKSTUDIO_PROJECTS_DIR = path.join(root, 'projects');
    const ids = fs.readdirSync(path.join(root, 'projects')).filter((id) => id.startsWith('example-') && fs.existsSync(path.join(root, 'projects', id, 'project.json')));
    for (const id of ids) {
      const res = va.auditProject(id, { previewSeconds: 0 });
      assert.strictEqual(res.report.geometry.ok, true, id + ' geometry: ' + JSON.stringify(res.report.geometry.scenes.flatMap((s) => s.errors).slice(0, 3)));
      assert.strictEqual(res.report.validation.ok, true, id + ' validation: ' + JSON.stringify(res.report.validation.errors.slice(0, 2)));
      assert.strictEqual(res.report.lint.ok, true, id + ' lint: ' + JSON.stringify(res.report.lint.errors.slice(0, 2)));
    }
    process.env.STICKSTUDIO_PROJECTS_DIR = oldRoot2;
  });

  const failed = results.filter((r) => !r.ok);
  console.log('\n' + (failed.length ? 'FAILED' : 'PASSED') + ': ' + (results.length - failed.length) + '/' + results.length + ' tests');
  if (failed.length) {
    for (const f of failed) console.log('  - ' + f.name + ': ' + (f.error && f.error.message || f.error));
  }
  try { fs.rmSync(tmpProjects, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((error) => { console.error(error); try { fs.rmSync(tmpProjects, { recursive: true, force: true }); } catch (e) {} process.exit(1); });
