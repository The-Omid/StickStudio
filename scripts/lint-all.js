#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const projectLib = require(path.join(root, 'src/video/project'));
const lint = require(path.join(root, 'src/video/lint'));

const ids = process.argv.slice(2).filter((a) => !a.startsWith('-')).length
  ? process.argv.slice(2).filter((a) => !a.startsWith('-'))
  : fs.readdirSync(path.join(root, 'projects')).filter((id) => fs.existsSync(path.join(root, 'projects', id, 'project.json')));

let errors = 0;
let warnings = 0;
for (const id of ids) {
  const bundle = projectLib.loadBundle(id);
  const dims = { width: bundle.project.render.width || 1920, height: bundle.project.render.height || 1080 };
  const report = lint.lintProject(bundle.project, bundle.scenes, {
    theme: bundle.project.theme || bundle.brief.theme || 'midnight-glass',
    dims,
    locale: bundle.project.activeLocale || bundle.brief.locale || 'en'
  });
  errors += report.errors;
  warnings += report.warnings;
  try {
    fs.mkdirSync(bundle.paths.reviewDir, { recursive: true });
    fs.writeFileSync(path.join(bundle.paths.reviewDir, 'lint.json'), JSON.stringify(report, null, 2));
  } catch (e) { /* ignore */ }
  const by = {};
  for (const sc of report.scenes) for (const e of sc.errors) by[e.code] = (by[e.code] || 0) + 1;
  console.log((report.ok ? 'PASS' : 'FAIL') + ' ' + id + ' — ' + report.scenes.length + ' scenes · errors ' + report.errors + ' · warnings ' + report.warnings + (report.errors ? ' ' + JSON.stringify(by) : ''));
  for (const sc of report.scenes) for (const e of sc.errors.slice(0, 5)) console.log('  ERROR ' + sc.sceneId + ' ' + e.code + ': ' + (e.message || ''));
}
console.log('lint-all: ' + (errors === 0 ? 'PASS' : 'FAIL') + ' · ' + ids.length + ' projects · ' + errors + ' errors · ' + warnings + ' warnings');
process.exitCode = errors ? 1 : 0;
