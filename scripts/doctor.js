#!/usr/bin/env node
'use strict';
const path = require('path');
const root = path.resolve(__dirname, '..');
const { doctor } = require(path.join(root, 'src/video/diagnostics'));
const report = doctor();
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log('StickStudio doctor — ' + (report.ok ? 'READY' : 'NOT READY'));
  for (const key of Object.keys(report.checks)) {
    const c = report.checks[key];
    if (key === 'fonts') { console.log('  fonts:        ' + (c.ok ? 'OK' : 'MISSING') + ' — ' + c.inventory.map((f) => f.alias + (f.present ? '' : '(missing)')).join(', ')); continue; }
    if (key === 'persian') { console.log('  persian:      ' + (c.ok ? 'OK' : 'FAIL') + ' — connected shaping=' + c.connectedShaping + ', ink=' + c.inkPixels + ', width=' + c.fullWidth + ' vs isolated=' + c.isolatedCharWidthSum); continue; }
    if (key === 'system') { console.log('  system:       ' + c.cpus + ' cpus · ' + c.memoryGB + ' GB RAM · ' + (c.diskFreeGB || '?') + ' GB free'); continue; }
    if (key === 'stack') { console.log('  stack:        ' + c.renderer + ' · audio=false · voice_over=false'); continue; }
    console.log('  ' + key.padEnd(12) + ' ' + (c.ok ? 'OK' : 'FAIL') + ' — ' + String(c.version || c.ok).slice(0, 110));
  }
  if (report.blockers.length) console.log('Blockers: ' + report.blockers.join('; '));
}
process.exitCode = report.ok ? 0 : 1;
