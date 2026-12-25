#!/usr/bin/env node
'use strict';
const path = require('path');
const root = path.resolve(__dirname, '..');
const planner = require(path.join(root, 'src/video/planner'));
const nodeRenderer = require(path.join(root, 'src/video/render/node'));
const brief = { id: 'bench', rawPrompt: 'Why habits defeat us and how to build focus', title: 'Benchmark', logline: 'x', topic: 'habit loop', locale: 'en', durationSec: 600, ratio: '16:9', resolution: { width: 1920, height: 1080 }, fps: 30, stylePack: 'midnight-glass', theme: 'midnight-glass', assumptions: [], approved: true };
(async () => {
  const res = planner.planPrompt(brief);
  const frames = Number((process.argv.find((a) => a.startsWith('--frames=')) || '--frames=60').split('=')[1]);
  const out = await nodeRenderer.benchmark({ compiled: res.compiled[0], frames, width: 1920, height: 1080, theme: 'midnight-glass', locale: 'en' });
  console.log(JSON.stringify(out, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
