#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '..');
const verify = require(path.join(root, 'src/video/render/verify'));

function run(label, cmd, args) {
  process.stdout.write(label + ' ... ');
  const res = spawnSync(cmd, args, { cwd: root, encoding: 'utf8', timeout: 240000 });
  if (res.status === 0) { console.log('OK'); return { ok: true }; }
  console.log('FAIL');
  console.log((res.stdout || '').slice(-1500));
  console.log((res.stderr || '').slice(-1500));
  return { ok: false };
}

async function main() {
  const failures = [];
  const checks = [];
  const record = (name, ok, detail) => { checks.push({ name, ok, detail }); if (!ok) failures.push(name + (detail ? ': ' + detail : '')); };

  const tests = run('npm test', 'npm', ['test']);
  record('npm test', tests.ok, tests.ok ? '' : 'see above');
  const docs = run('check-docs', process.execPath, [path.join(root, 'scripts', 'check-docs.js')]);
  record('check-docs', docs.ok, docs.ok ? '' : 'see above');

  const sampleDir = path.join(root, 'projects');
  const required = [
    'example-animation-en', 'example-agent-en', 'example-explainer-en', 'example-agent-fa',
    'example-preview-en', 'example-preview-fa', 'example-childhood-amnesia',
    'example-word-reveal-en', 'example-persian-family-fa', 'example-child-adventure-en',
    'example-night-mystery-en', 'example-story-continuity', 'example-action-showcase'
  ];
  for (const id of required) {
    const dir = path.join(sampleDir, id);
    const projectFile = path.join(dir, 'project.json');
    record('project ' + id + ' exists', fs.existsSync(projectFile), projectFile);
    if (!fs.existsSync(projectFile)) continue;
    const project = JSON.parse(fs.readFileSync(projectFile, 'utf8'));
    const brief = JSON.parse(fs.readFileSync(path.join(dir, 'brief.json'), 'utf8'));
    record(id + ' brief audio=' + (brief.audio !== false) + ', no voice', brief.audio !== false && brief.voice_over === false, '');
    record(id + ' render audio=' + (project.render.audio !== false) + ', no voice', project.render && project.render.audio !== false && project.render.voice_over === false, '');
    record(id + ' storyboard exists', fs.existsSync(path.join(dir, 'storyboard.html')), '');
    record(id + ' validation exists', fs.existsSync(path.join(dir, 'review', 'validation.json')), '');
    const val = JSON.parse(fs.readFileSync(path.join(dir, 'review', 'validation.json'), 'utf8'));
    record(id + ' validation ok', val.ok === true, val.errors && val.errors.length ? val.errors.length + ' errors' : '');
    const preview = project.pipeline && project.pipeline.preview;
    if (preview && preview.output) {
      record(id + ' preview file exists', fs.existsSync(preview.output), preview.output);
      if (fs.existsSync(preview.output)) {
        const pv = await verify.verifyVideo(preview.output, Object.assign({ width: project.render.width, height: project.render.height, fps: project.render.fps, audio: brief.audio !== false }, brief.audio !== false ? { loudness: { targetLufs: -14, truePeak: -1, lufsTolerance: 1.6 } } : {}));
        record(id + ' preview ffprobe valid', pv.ok, pv.ok ? pv.info.packetCount + ' frames, ' + pv.info.audioStreams + ' audio' : pv.errors.map((e) => e.code).join(','));
      }
      record(id + ' preview review html', fs.existsSync(path.join(dir, 'review', 'preview-review.html')), '');
    } else {
      record(id + ' has preview', false, 'no preview recorded');
    }
    record(id + ' prepublish report exists', fs.existsSync(path.join(dir, 'review', 'prepublish.json')), '');
    if (id === 'example-childhood-amnesia') {
      const guide = project.contextGuide;
      const valCoverage = val.scenes ? val.scenes.map((s) => s.checks.contextCoverage).filter(Boolean) : [];
      record(id + ' guide coverage all mapped', valCoverage.length === 8 && valCoverage.every((c) => c.ok && c.unmapped === 0), JSON.stringify(valCoverage.map((c) => [c.covered, c.unmapped])));
      record(id + ' guide 8 scenes', project.sceneIds.length === 8, String(project.sceneIds.length));
      record(id + ' guide 418s', Math.abs(val.summary.durationSec - 418) < 0.01, String(val.summary.durationSec));
    }
  }
  for (const id of required) {
    const poster = path.join(root, 'docs', 'previews', id + '.jpg');
    record('README poster ' + id, fs.existsSync(poster), poster);
  }
  if (fs.existsSync(path.join(sampleDir, 'example-preview-fa', 'brief.json'))) {
    const faBrief = JSON.parse(fs.readFileSync(path.join(sampleDir, 'example-preview-fa', 'brief.json'), 'utf8'));
    record('Persian sample locale fa', faBrief.locale === 'fa', faBrief.locale);
  }
  if (fs.existsSync(path.join(sampleDir, 'example-childhood-amnesia', 'output', 'preview-fa.mp4'))) {
    const pfa = JSON.parse(fs.readFileSync(path.join(sampleDir, 'example-childhood-amnesia', 'project.json'), 'utf8'));
    const fv = await verify.verifyVideo(path.join(sampleDir, 'example-childhood-amnesia', 'output', 'preview-fa.mp4'), { width: 1920, height: 1080, fps: 30, audio: true, loudness: { targetLufs: -14, truePeak: -1, lufsTolerance: 1.6 } });
    record('amnesia Persian preview valid', fv.ok, fv.ok ? fv.info.packetCount + ' packets' : fv.errors.map((e) => e.code).join(','));
  }

  record('cast lineup image exists', fs.existsSync(path.join(root, 'docs', 'previews', 'cast-lineup.png')), 'docs/previews/cast-lineup.png');
  console.log('\nverify:done — ' + (failures.length ? 'FAIL' : 'PASS') + ' (' + checks.filter((c) => c.ok).length + '/' + checks.length + ' checks)');
  for (const c of checks) if (!c.ok) console.log('  FAIL ' + c.name + (c.detail ? ' — ' + c.detail : ''));
  if (failures.length) {
    console.log('Failures:');
    for (const f of failures) console.log(' - ' + f);
  }
  process.exitCode = failures.length ? 1 : 0;
}

main().catch((error) => { console.error(error); process.exit(1); });
