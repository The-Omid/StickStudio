#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const va = require(path.join(root, 'src/video/review/visual-audit'));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(root, 'projects')).filter((id) => id.startsWith('example-') && fs.existsSync(path.join(root, 'projects', id, 'project.json')));
let bad = 0;
for (const id of ids) {
  const res = va.auditProject(id, { previewSeconds: 0, everyFrame: true });
  const out = va.writeVisualAudit(res.report, res.bundle.paths.reviewDir);
  const g = res.report.geometry.ok;
  const failing = res.report.geometry.scenes.flatMap((s) => s.errors.map((e) => s.sceneId + ':' + e.code + '/' + (e.propId || e.actorId || e.id || ''))).slice(0, 8);
  console.log((g && res.report.validation.ok && res.report.lint.ok ? 'OK   ' : 'FAIL ') + id + ' · frames audited (every frame) · ' + out + (failing.length ? ' · ' + failing.join(', ') : ''));
  if (!g || !res.report.validation.ok || !res.report.lint.ok) bad++;
}
process.exitCode = bad ? 1 : 0;
