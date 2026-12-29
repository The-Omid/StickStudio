'use strict';

const fs = require('fs');
const path = require('path');
const nodeRenderer = require('../src/video/render/node');
const verify = require('../src/video/render/verify');

function send(msg) {
  if (process.send) process.send(msg);
}

process.on('message', async (msg) => {
  if (!msg || msg.type === 'shutdown') {
    process.exit(0);
    return;
  }
  if (msg.type !== 'task') return;
  const task = msg.task;
  try {
    const expected = { width: task.width, height: task.height, fps: task.fps, frameCount: task.frameCount };
    if (task.transparent) { expected.codec = task.codec === 'vp9' ? 'vp9' : 'prores'; expected.pixFmt = task.codec === 'vp9' ? ['yuva420p'] : ['yuva444p10le']; }
    if (task.reuseCache && await verify.isSegmentValid(task.cachePath, expected)) {
      send({ type: 'result', ok: true, result: { ok: true, outPath: task.cachePath, cached: true, frames: task.frameCount } });
      return;
    }
    fs.mkdirSync(require('path').dirname(task.cachePath), { recursive: true });
    const ext = task.codec && task.codec !== 'h264' ? (task.codec === 'vp9' ? '.webm' : '.mov') : '.mp4';
    const tmp = task.cachePath + '.tmp-worker-' + process.pid + ext;
    const res = await nodeRenderer.renderSegment({
      compiled: task.compiled, theme: task.theme, locale: task.locale,
      width: task.width, height: task.height, fps: task.fps,
      startFrame: task.startFrame, frameCount: task.frameCount,
      outPath: tmp, crf: task.crf, preset: task.preset, ssaa: task.ssaa, draft: task.draft, transparent: task.transparent, codec: task.codec
    });
    const verified = await verify.verifyVideo(tmp, expected);
    if (!verified.ok) {
      try { fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
      send({ type: 'result', ok: false, error: 'segment verification failed: ' + verified.errors.map((e) => e.code).join(',') });
      return;
    }
    fs.renameSync(tmp, task.cachePath);
    send({ type: 'result', ok: true, result: { ok: true, outPath: task.cachePath, frames: task.frameCount, elapsedMs: res.elapsedMs } });
  } catch (error) {
    send({ type: 'result', ok: false, error: String(error && error.message || error) });
  }
});

process.on('uncaughtException', (error) => {
  send({ type: 'result', ok: false, error: 'worker_uncaught: ' + (error && error.message) });
  process.exit(1);
});
