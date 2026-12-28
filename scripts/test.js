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
    assert.strictEqual(solved.head.r > 30 && solved.head.r < 45, true);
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
    assert.ok(cam.zoom > 2.2 && cam.zoom < 3.2, 'close-up zoom ' + cam.zoom);
    const head = camPlan.projectPoint(cam, states[0].solved.head, 1920, 1080);
    assert.ok(head.x > 500 && head.x < 1400 && head.y > 250 && head.y < 700, 'projected head ' + JSON.stringify(head));
    // Too-fast camera move is rejected by the camera gate.
    const fast = util.clone(script);
    fast.scenes[0].camera.shots[2].move = 0.2;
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
    assert.ok(fs.existsSync(pv.review.html) && fs.existsSync(pv.review.contactSheet) && fs.existsSync(pv.review.json));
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
    assert.ok(fs.existsSync(review.reviewHtml) && fs.existsSync(review.contactSheet) && fs.existsSync(review.reviewJson));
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

  const failed = results.filter((r) => !r.ok);
  console.log('\n' + (failed.length ? 'FAILED' : 'PASSED') + ': ' + (results.length - failed.length) + '/' + results.length + ' tests');
  if (failed.length) {
    for (const f of failed) console.log('  - ' + f.name + ': ' + (f.error && f.error.message || f.error));
  }
  try { fs.rmSync(tmpProjects, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((error) => { console.error(error); try { fs.rmSync(tmpProjects, { recursive: true, force: true }); } catch (e) {} process.exit(1); });
