'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const synth = require('./synth');
const ffmpeg = require('../render/ffmpeg');

const TARGET_LUFS = -14;
const TARGET_TP = -1.0;

function parseLoudnormJson(stderr) {
  const text = String(stderr || '');
  const start = text.lastIndexOf('{');
  if (start === -1) return null;
  // find matching close brace from the last JSON block
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(text.slice(start, i + 1)); } catch (e) { return null; }
      }
    }
  }
  return null;
}

function parseEbur128(stderr) {
  const text = String(stderr || '');
  const cap = (re) => { const m = text.match(re); return m ? Number(m[1]) : null; };
  const integrated = cap(/Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+)\s*LUFS/);
  const truePeak = cap(/True peak:\s*\n\s*Peak:\s*(-?[\d.]+)\s*dBFS/);
  const lra = cap(/Loudness range:\s*\n\s*LRA:\s*(-?[\d.]+)\s*LU/);
  return { integratedLufs: integrated, truePeakDbfs: truePeak, lra };
}

async function measureLoudness(file) {
  const bin = ffmpeg.binary('ffmpeg', 'FFMPEG');
  const args = ['-hide_banner', '-nostats', '-i', file, '-filter_complex', 'ebur128=peak=true', '-f', 'null', '-'];
  try {
    const res = await ffmpeg.run(bin, args);
    return parseEbur128(res.stderr);
  } catch (error) {
    // ffmpeg writes measurements to stderr even if exit is non-zero; try to parse
    const parsed = parseEbur128(error.stderr || String(error.message || ''));
    return parsed.integratedLufs === null ? { integratedLufs: null, truePeakDbfs: null, lra: null, error: String(error.message || error).slice(0, 200) } : parsed;
  }
}

function normalizeShort(mixed, targetLufs, targetPeak) {
  // For very short previews loudnorm is unreliable; apply clean RMS gain and a
  // smooth envelope limiter (no waveshaping) to stay under the true-peak cap.
  const n = mixed.frameCount;
  const measure = () => {
    let sum = 0, peak = 0;
    for (let i = 0; i < n; i++) {
      const l = mixed.L[i], r = mixed.R[i];
      sum += l * l + r * r;
      const p = Math.max(Math.abs(l), Math.abs(r));
      if (p > peak) peak = p;
    }
    return { rms: Math.sqrt(sum / Math.max(1, n * 2)), peak };
  };
  const targetRms = 0.105;
  const ceiling = Math.pow(10, (targetPeak - 1.2) / 20);
  let m = measure();
  if (m.rms > 1e-7) {
    let g = targetRms / m.rms;
    for (let i = 0; i < n; i++) { mixed.L[i] *= g; mixed.R[i] *= g; }
    for (let pass = 0; pass < 3; pass++) {
      let genv = 1;
      const att = 1 - Math.exp(-1 / (0.0018 * 48000));
      const rel = 1 - Math.exp(-1 / (0.11 * 48000));
      let over = false;
      for (let i = 0; i < n; i++) {
        const l = mixed.L[i], r = mixed.R[i];
        const peak = Math.max(Math.abs(l), Math.abs(r));
        const needed = peak > ceiling ? ceiling / peak : 1;
        genv += (needed < genv ? att : rel) * (needed - genv);
        if (genv < 0.9999) { mixed.L[i] = l * genv; mixed.R[i] = r * genv; over = true; }
      }
      if (!over) break;
      m = measure();
      if (m.rms > 0) {
        const g2 = targetRms / m.rms;
        for (let i = 0; i < n; i++) { mixed.L[i] *= g2; mixed.R[i] *= g2; }
      }
    }
  }
  return mixed;
}

/**
 * Render the audio plan to a loudness-normalised 48 kHz stereo 16-bit WAV.
 * @returns {{wavPath:string, measure:object, rawPath:string}}
 */
async function buildAudioTrack(plan, options) {
  const opts = options || {};
  const workDir = opts.workDir || fs.mkdtempSync(path.join(os.tmpdir(), 'stickstudio-audio-'));
  fs.mkdirSync(workDir, { recursive: true });
  const duration = Math.max(0.2, Number(plan.durationSec) || 1);
  const targetLufs = opts.targetLufs === undefined ? TARGET_LUFS : Number(opts.targetLufs);
  const targetTp = opts.truePeak === undefined ? TARGET_TP : Number(opts.truePeak);
  const rawPath = opts.rawPath || path.join(workDir, 'mix-raw.wav');
  const wavPath = opts.wavPath || path.join(workDir, 'mix-final.wav');
  const mixed = synth.mixPlan(Object.assign({}, plan, { durationSec: duration }));
  // Exact length: duration * sampleRate frames.
  const exactFrames = Math.round(duration * synth.SR);
  if (mixed.frameCount !== exactFrames) {
    const adjust = (arr) => {
      const out = new Float32Array(exactFrames);
      out.set(arr.subarray(0, Math.min(arr.length, exactFrames)));
      return out;
    };
    mixed.L = adjust(mixed.L); mixed.R = adjust(mixed.R); mixed.frameCount = exactFrames;
  }
  // avoid click at the very end unless the final cue is a deliberate hit
  const tail = Math.min(exactFrames, Math.round(0.02 * synth.SR));
  for (let i = 0; i < tail; i++) {
    const k = i / Math.max(1, tail);
    mixed.L[exactFrames - 1 - i] *= k;
    mixed.R[exactFrames - 1 - i] *= k;
  }
  synth.writeWav(rawPath, mixed);
  let measure;
  if (duration < 2.2) {
    const norm = normalizeShort(mixed, targetLufs, targetTp);
    synth.writeWav(wavPath, norm);
    measure = await measureLoudness(wavPath);
  } else {
    const bin = ffmpeg.binary('ffmpeg', 'FFMPEG');
    // Pass 1: measure
    let stats = null;
    try {
      const pass1 = await ffmpeg.run(bin, ['-hide_banner', '-nostats', '-i', rawPath, '-af', 'loudnorm=I=' + targetLufs + ':TP=' + (targetTp - 0.3) + ':LRA=11:print_format=json', '-f', 'null', '-']);
      stats = parseLoudnormJson(pass1.stderr);
    } catch (error) {
      stats = parseLoudnormJson(error.stderr || String(error.message || ''));
    }
    let normalized = false;
    if (stats && Number.isFinite(stats.input_i) && Number.isFinite(stats.input_tp)) {
      const filter = 'loudnorm=I=' + targetLufs + ':TP=' + (targetTp - 0.3) + ':LRA=11' +
        ':measured_I=' + stats.input_i + ':measured_TP=' + stats.input_tp + ':measured_LRA=' + stats.input_lra +
        ':measured_thresh=' + stats.input_thresh + ':offset=' + stats.target_offset + ':linear=true';
      try {
        await ffmpeg.run(bin, ['-hide_banner', '-loglevel', 'error', '-i', rawPath, '-af', filter, '-ar', String(synth.SR), '-ac', '2', '-c:a', 'pcm_s16le', '-t', String(duration), '-y', wavPath]);
        normalized = true;
      } catch (error) { normalized = false; }
    }
    if (!normalized) {
      try {
        await ffmpeg.run(bin, ['-hide_banner', '-loglevel', 'error', '-i', rawPath, '-af', 'loudnorm=I=' + targetLufs + ':TP=' + (targetTp - 0.3) + ':LRA=11', '-ar', String(synth.SR), '-ac', '2', '-c:a', 'pcm_s16le', '-t', String(duration), '-y', wavPath]);
      } catch (error) {
        const norm = normalizeShort(mixed, targetLufs, targetTp);
        synth.writeWav(wavPath, norm);
      }
    }
    measure = await measureLoudness(wavPath);
    // If true peak still exceeds target, apply one corrective gain pass.
    if (measure && measure.truePeakDbfs !== null && measure.truePeakDbfs > targetTp - 0.05) {
      const trimDb = Math.min(0, (targetTp - 0.15) - measure.truePeakDbfs);
      try {
        await ffmpeg.run(bin, ['-hide_banner', '-loglevel', 'error', '-i', wavPath, '-af', 'volume=' + trimDb + 'dB', '-ar', String(synth.SR), '-ac', '2', '-c:a', 'pcm_s16le', '-t', String(duration), '-y', wavPath + '.trim.wav']);
        fs.renameSync(wavPath + '.trim.wav', wavPath);
        measure = await measureLoudness(wavPath);
      } catch (error) { /* keep previous */ }
    }
  }
  const out = Object.assign({}, measure || {});
  out.rawPath = rawPath;
  out.wavPath = wavPath;
  out.durationSec = duration;
  out.targetLufs = targetLufs;
  out.targetTruePeak = targetTp;
  out.bytes = fs.existsSync(wavPath) ? fs.statSync(wavPath).size : 0;
  return out;
}

async function muxAudio(videoPath, wavPath, outPath) {
  const bin = ffmpeg.binary('ffmpeg', 'FFMPEG');
  const tmp = outPath + '.mux-' + process.pid + '-' + Date.now() + '.mp4';
  const args = [
    '-hide_banner', '-loglevel', 'error',
    '-i', videoPath, '-i', wavPath,
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', String(synth.SR), '-ac', '2',
    '-movflags', '+faststart', '-shortest', '-y', tmp
  ];
  try {
    await ffmpeg.run(bin, args);
    return tmp;
  } catch (error) {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
    throw error;
  }
}

module.exports = { buildAudioTrack, muxAudio, measureLoudness, parseEbur128, normalizeShort, TARGET_LUFS, TARGET_TP };
