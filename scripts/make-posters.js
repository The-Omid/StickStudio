#!/usr/bin/env node
'use strict';

// Generate clean 16:9 README posters from compiled sample projects.
// Usage: node scripts/make-posters.js [--out docs/previews]

const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const src = path.join(root, 'src', 'video');
const compile = require(path.join(src, 'scene', 'compile'));
const projectLib = require(path.join(src, 'project'));
const nodeRenderer = require(path.join(src, 'render', 'node'));
const validate = require(path.join(src, 'validate'));
const { createCanvas } = require('@napi-rs/canvas');

const DEFAULT_SAMPLES = [
  { id: 'example-child-adventure-en', scene: 's01', time: 3.2, locale: 'en' },
  { id: 'example-night-mystery-en', scene: 's01', time: 4.0, locale: 'en' },
  { id: 'example-persian-family-fa', scene: 's01', time: 3.0, locale: 'fa' },
  { id: 'example-word-reveal-en', scene: 's01', time: 6.0, locale: 'en' },
  { id: 'example-agent-en', scene: 's01', time: 4.2, locale: 'en' },
  { id: 'example-explainer-en', scene: 's02', time: 2.4, locale: 'en' },
  { id: 'example-animation-en', scene: 's01', time: 3.0, locale: 'en' },
  { id: 'example-agent-fa', scene: 's01', time: 2.4, locale: 'fa' },
  { id: 'example-preview-en', scene: 's01', time: 2.4, locale: 'en' },
  { id: 'example-preview-fa', scene: 's01', time: 2.4, locale: 'fa' },
  { id: 'example-childhood-amnesia', scene: 's01', time: 2.4, locale: 'en' },
  { id: 'example-story-continuity', scene: 's02', time: 2.0, locale: 'en' },
  { id: 'example-action-showcase', scene: 's02', time: 2.2, locale: 'en' }
];

function parseArgs(argv) {
  const out = { dir: path.join(root, 'docs', 'previews'), width: 1280, height: 720 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out' && argv[i + 1]) out.dir = path.resolve(argv[++i]);
    else if (argv[i] === '--width' && argv[i + 1]) out.width = Number(argv[++i]);
    else if (argv[i] === '--height' && argv[i + 1]) out.height = Number(argv[++i]);
  }
  return out;
}

async function renderPoster(sample, opts) {
  const bundle = projectLib.loadBundle(sample.id);
  if (!bundle) throw new Error('sample not found: ' + sample.id);
  const project = bundle.project;
  const brief = bundle.brief;
  const theme = project.theme || brief.theme || 'storybook-bright';
  const locale = sample.locale || brief.locale || 'en';
  const compiled = compile.compileScenes(bundle.scenes, { fps: project.render.fps, width: project.render.width, height: project.render.height, assetsBase: bundle.paths.root });
  const scene = compiled.find((s) => s.sceneId === sample.scene) || compiled[0];
  const localScene = bundle.scenes.find((s) => s.id === scene.sceneId);
  if (!localScene) throw new Error('scene not found: ' + sample.scene);
  const imagesMap = await nodeRenderer.preloadSceneImages([scene]);
  const cache = nodeRenderer.prepareSceneCache(scene, theme, project.render.width, project.render.height, imagesMap.get(scene.sceneId));
  const frameCanvas = createCanvas(project.render.width, project.render.height);
  const fctx = frameCanvas.getContext('2d');
  const t = Math.min(Number(sample.time) || 0, scene.duration - 0.05);
  nodeRenderer.renderFrameToCanvas(fctx, scene, t, theme, locale, cache, { width: project.render.width, height: project.render.height });
  // Keep portrait (9:16) posters portrait instead of squashing them into 16:9.
  const portrait = project.render.height > project.render.width * 1.05;
  const outW = portrait ? Math.round(opts.height * project.render.width / project.render.height) : opts.width;
  const outH = opts.height;
  const poster = createCanvas(outW, outH);
  const pctx = poster.getContext('2d');
  pctx.imageSmoothingEnabled = true;
  pctx.imageSmoothingQuality = 'high';
  pctx.drawImage(frameCanvas, 0, 0, outW, outH);
  const outPath = path.join(opts.dir, sample.id + '.jpg');
  fs.mkdirSync(opts.dir, { recursive: true });
  fs.writeFileSync(outPath, poster.toBuffer('image/jpeg', 86));
  return { id: sample.id, outPath, sceneId: scene.sceneId, t, locale, theme, bytes: fs.statSync(outPath).size };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const results = [];
  for (const sample of DEFAULT_SAMPLES) {
    if (!fs.existsSync(path.join(root, 'projects', sample.id, 'project.json'))) continue;
    results.push(await renderPoster(sample, opts));
  }
  for (const r of results) console.log('poster ' + r.id + ' -> ' + path.relative(root, r.outPath) + ' (' + Math.round(r.bytes / 1024) + ' KB, ' + r.locale + ', s=' + r.sceneId + ' t=' + r.t + ')');
  console.log('Generated ' + results.length + ' poster(s).');
}

main().catch((error) => { console.error(error); process.exit(1); });
