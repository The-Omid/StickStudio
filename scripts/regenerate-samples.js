#!/usr/bin/env node
'use strict';

// Regenerate every sample project's preview (and review packet) with the final
// engine. Usage: node scripts/regenerate-samples.js [--seconds 20] [--workers 2]
// [--preset veryfast] [--no-accept] [id ...]

const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const core = require(path.join(root, 'src/video/studio-core'));

function parse(argv) {
  const flags = {};
  const ids = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const n = argv[i + 1];
      if (n !== undefined && !n.startsWith('--')) { flags[k] = n; i++; } else flags[k] = true;
    } else ids.push(a);
  }
  return { flags, ids };
}

async function main() {
  const { flags, ids } = parse(process.argv.slice(2));
  const list = ids.length ? ids : fs.readdirSync(path.join(root, 'projects')).filter((id) => fs.existsSync(path.join(root, 'projects', id, 'project.json'))).sort();
  const opts = {
    seconds: flags.seconds ? Number(flags.seconds) : 20,
    workers: flags.workers ? Number(flags.workers) : 2,
    preset: flags.preset || 'veryfast',
    accept: flags['no-accept'] ? false : true,
    auto: true
  };
  let failed = 0;
  for (const id of list) {
    process.stdout.write('PREVIEW ' + id + ' ... ');
    const t0 = Date.now();
    try {
      const res = await core.preview(id, opts);
      if (!res.ok) {
        failed++;
        console.log('FAIL stage=' + res.stage + ' ' + (res.message || '') + ' ' + JSON.stringify((res.errors || []).slice(0, 3)));
      } else {
        const info = res.verification && res.verification.info ? res.verification.info : {};
        console.log('OK ' + res.durationSec + 's · ' + res.frames + ' frames · ' + info.audioStreams + ' audio · ' + ((Date.now() - t0) / 1000).toFixed(1) + 's wall');
      }
    } catch (error) {
      failed++;
      console.log('ERROR ' + (error && error.message || error));
    }
  }
  console.log('regenerate-samples: ' + (failed ? 'FAIL (' + failed + ')' : 'PASS') + ' · ' + list.length + ' projects');
  process.exitCode = failed ? 1 : 0;
}

if (require.main === module) main().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
