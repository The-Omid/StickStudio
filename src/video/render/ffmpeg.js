'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function binary(name, envKey) {
  return process.env[envKey] || (name === 'ffmpeg' ? process.env.FFMPEG : process.env.FFPROBE) || name;
}

function redact(text) {
  return String(text || '').replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-***').replace(/Bearer\s+[A-Za-z0-9._-]+/g, 'Bearer ***').replace(/https?:\/\/[^\s"']+/g, (u) => u.replace(/\/\/[^/]+/, '//***'));
}

function run(bin, args, options) {
  const opts = options || {};
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'], cwd: opts.cwd });
    } catch (error) {
      reject(new Error('spawn_failed ' + bin + ': ' + error.message));
      return;
    }
    const out = [];
    const err = [];
    let outLen = 0;
    let errLen = 0;
    const cap = 2 * 1024 * 1024;
    child.stdout.on('data', (d) => { if (outLen < cap) { out.push(d); outLen += d.length; } });
    child.stderr.on('data', (d) => { if (errLen < cap) { err.push(d); errLen += d.length; } });
    child.on('error', (e) => reject(new Error('spawn_error ' + bin + ': ' + e.message)));
    child.on('close', (code, signal) => {
      const result = {
        code, signal,
        stdout: Buffer.concat(out).toString('utf8'),
        stderr: redact(Buffer.concat(err).toString('utf8'))
      };
      if (code === 0) resolve(result);
      else reject(Object.assign(new Error(bin + ' exited with code ' + code + (signal ? ' signal ' + signal : '') + ': ' + result.stderr.slice(-600)), { code, signal, stderr: result.stderr, stdout: result.stdout }));
    });
  });
}

async function probe(file) {
  const args = ['-v', 'error', '-count_packets', '-show_entries', 'format=duration,start_time,size,format_name:stream=index,codec_type,codec_name,width,height,pix_fmt,r_frame_rate,avg_frame_rate,nb_read_packets,duration,start_time,sample_rate,channels,bit_rate', '-of', 'json', file];
  const res = await run(binary('ffprobe', 'FFPROBE'), args);
  let data;
  try { data = JSON.parse(res.stdout); } catch (error) { throw new Error('ffprobe_invalid_json: ' + res.stdout.slice(0, 200)); }
  return data;
}

function encodeArgs(options) {
  const o = options || {};
  const codec = o.codec || 'h264';
  const base = [
    '-hide_banner', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', o.width + 'x' + o.height, '-r', String(o.fps || 30), '-i', '-',
    '-an'
  ];
  if (codec === 'vp9' || codec === 'webm-alpha') {
    return base.concat([
      '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', String(o.crf === undefined ? 30 : o.crf),
      '-row-mt', '1', '-auto-alt-ref', '0', '-r', String(o.fps || 30),
      '-y', o.outPath
    ]);
  }
  if (codec === 'prores') {
    return base.concat([
      '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0',
      '-r', String(o.fps || 30), '-y', o.outPath
    ]);
  }
  return base.concat([
    '-c:v', 'libx264', '-preset', o.preset || 'medium', '-crf', String(o.crf === undefined ? 19 : o.crf),
    '-pix_fmt', 'yuv420p', '-r', String(o.fps || 30),
    '-movflags', '+faststart',
    '-y', o.outPath
  ]);
}

async function encodeRawFrames(options, frameWriter) {
  const o = options || {};
  const ffmpeg = binary('ffmpeg', 'FFMPEG');
  const args = encodeArgs(o);
  const child = spawn(ffmpeg, args, { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (d) => { if (stderr.length < 100000) stderr += d.toString('utf8'); });
  const done = new Promise((resolve, reject) => {
    child.on('error', (e) => reject(new Error('ffmpeg_spawn_failed: ' + e.message)));
    child.on('close', (code, signal) => {
      if (code === 0) resolve({ code, stderr: redact(stderr) });
      else reject(new Error('ffmpeg_encode_failed code=' + code + ' signal=' + signal + ': ' + redact(stderr).slice(-800)));
    });
  });
  child.stdin.on('error', (e) => { /* handled by close */ });
  try {
    for (let i = 0; i < o.frameCount; i++) {
      const buffer = await frameWriter(i);
      if (!buffer || !buffer.length) throw new Error('frame_writer_empty frame=' + i);
      const ok = child.stdin.write(buffer);
      if (!ok) await new Promise((resolve) => child.stdin.once('drain', resolve));
    }
    child.stdin.end();
  } catch (error) {
    try { child.stdin.destroy(); child.kill('SIGKILL'); } catch (e) { /* ignore */ }
    throw error;
  }
  return done;
}

async function concatSegments(segmentPaths, outPath, options) {
  const o = options || {};
  const dir = path.dirname(outPath);
  fs.mkdirSync(dir, { recursive: true });
  const listPath = outPath + '.concat.txt';
  const content = segmentPaths.map((p) => "file '" + path.resolve(p).replace(/'/g, "'\\''") + "'").join('\n') + '\n';
  fs.writeFileSync(listPath, content);
  const ffmpeg = binary('ffmpeg', 'FFMPEG');
  try {
    await run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', '-an', '-movflags', '+faststart', '-y', outPath]);
  } finally {
    try { fs.unlinkSync(listPath); } catch (e) { /* ignore */ }
  }
  return outPath;
}

async function concatWithFallback(segmentPaths, outPath, options) {
  const o = options || {};
  try {
    return await concatSegments(segmentPaths, outPath, o);
  } catch (error) {
    const ffmpeg = binary('ffmpeg', 'FFMPEG');
    const dir = path.dirname(outPath);
    fs.mkdirSync(dir, { recursive: true });
    const listPath = outPath + '.concat.txt';
    fs.writeFileSync(listPath, segmentPaths.map((p) => "file '" + path.resolve(p).replace(/'/g, "'\\''") + "'").join('\n') + '\n');
    try {
      await run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listPath, '-an', '-c:v', 'libx264', '-preset', o.preset || 'medium', '-crf', String(o.crf === undefined ? 19 : o.crf), '-pix_fmt', 'yuv420p', '-r', String(o.fps || 30), '-movflags', '+faststart', '-y', outPath]);
    } finally {
      try { fs.unlinkSync(listPath); } catch (e) { /* ignore */ }
    }
    return outPath;
  }
}

module.exports = { binary, redact, run, probe, encodeArgs, encodeRawFrames, concatSegments, concatWithFallback, ffmpegPath: () => binary('ffmpeg', 'FFMPEG'), ffprobePath: () => binary('ffprobe', 'FFPROBE') };
