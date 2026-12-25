#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const docs = ['docs/README.md', 'docs/quickstart.md', 'docs/concepts.md', 'docs/context-guide.md', 'docs/api.md', 'docs/design.md', 'docs/architecture.md', 'docs/quality.md'];
const errors = [];
const warnings = [];
for (const rel of docs) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) { errors.push('missing doc: ' + rel); continue; }
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n').length;
  const limits = { 'docs/README.md': 60, 'docs/quickstart.md': 140, 'docs/concepts.md': 140, 'docs/context-guide.md': 170, 'docs/api.md': 170, 'docs/design.md': 170, 'docs/architecture.md': 170, 'docs/quality.md': 140 };
  if (limits[rel] && lines > limits[rel]) warnings.push(rel + ' is ' + lines + ' lines (target <= ' + limits[rel] + ')');
  const linkRe = /\[[^\]]+\]\(([^)]+)\)/g;
  let m;
  while ((m = linkRe.exec(text))) {
    const target = m[1];
    if (/^https?:|^mailto:|^#/.test(target)) continue;
    const clean = target.split('#')[0];
    if (!clean) continue;
    const resolved = path.resolve(path.dirname(file), clean);
    if (!fs.existsSync(resolved)) errors.push(rel + ' links to missing path: ' + target);
  }
  const cmdRe = /`(npm run [a-z0-9:_ -]+|npm test|node scripts\/[a-z0-9._-]+(?: [^`]*)?)`/gi;
  while ((m = cmdRe.exec(text))) {
    const cmd = m[1].trim();
    const scriptName = cmd.startsWith('node scripts/') ? path.join(root, cmd.split(/\s+/)[1]) : null;
    if (scriptName && !fs.existsSync(scriptName)) errors.push(rel + ' references missing script: ' + cmd);
  }
}
const readme = path.join(root, 'docs/README.md');
if (fs.existsSync(readme)) {
  const index = fs.readFileSync(readme, 'utf8');
  for (const rel of docs.slice(1)) {
    const base = path.basename(rel);
    if (!index.includes(base)) warnings.push('docs/README.md does not list ' + base);
  }
}
console.log('check-docs: ' + (errors.length ? 'FAIL' : 'OK') + ' (' + docs.length + ' docs, ' + warnings.length + ' warnings)');
for (const w of warnings) console.log('  warning: ' + w);
for (const e of errors) console.log('  error: ' + e);
process.exitCode = errors.length ? 1 : 0;
