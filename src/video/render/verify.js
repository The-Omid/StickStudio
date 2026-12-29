'use strict';

const fs = require('fs');
const path = require('path');
const ffmpeg = require('./ffmpeg');

function parseRate(rate) {
  if (!rate) return 0;
  const parts = String(rate).split('/');
  if (parts.length === 2) return Number(parts[0]) / Number(parts[1] || 1);
  return Number(rate);
}

async function verifyVideo(file, expected, options) {
  const exp = expected || {};
  const errors = [];
  const warnings = [];
  if (!file || !fs.existsSync(file)) return { ok: false, errors: [{ code: 'missing_file', message: 'video file does not exist: ' + file }], warnings };
  const stat = fs.statSync(file);
  if (stat.size < 1000) errors.push({ code: 'too_small', message: 'video file is suspiciously small', bytes: stat.size });
  let info;
  try {
    info = await ffmpeg.probe(file);
  } catch (error) {
    return { ok: false, errors: [{ code: 'ffprobe_failed', message: error.message }], warnings };
  }
  const streams = info.streams || [];
  const videoStreams = streams.filter((s) => s.codec_type === 'video');
  const audioStreams = streams.filter((s) => s.codec_type === 'audio');
  const wantAudio = exp.audio === true;
  if (videoStreams.length !== 1) errors.push({ code: 'video_stream_count', message: 'expected exactly 1 video stream, got ' + videoStreams.length, actual: videoStreams.length });
  if (wantAudio) {
    if (audioStreams.length !== 1) errors.push({ code: 'audio_stream_count', message: 'expected exactly 1 audio stream, got ' + audioStreams.length, actual: audioStreams.length });
  } else if (audioStreams.length !== 0) {
    errors.push({ code: 'audio_stream_present', message: 'project is set to silent; expected no audio stream', actual: audioStreams.length });
  }
  const a = audioStreams[0] || {};
  if (wantAudio && a.codec_name && a.codec_name !== 'aac') errors.push({ code: 'audio_codec', message: 'expected AAC audio, got ' + a.codec_name, actual: a.codec_name });
  if (wantAudio && a.sample_rate && Number(a.sample_rate) !== Number(exp.sampleRate || 48000)) errors.push({ code: 'audio_sample_rate', message: 'expected 48 kHz audio', actual: a.sample_rate });
  if (wantAudio && a.channels && Number(a.channels) !== Number(exp.channels || 2)) errors.push({ code: 'audio_channels', message: 'expected stereo audio', actual: a.channels });
  const v = videoStreams[0] || {};
  const wantCodec = exp.codec;
  if (wantCodec) {
    const allowed = Array.isArray(wantCodec) ? wantCodec : [wantCodec];
    if (v.codec_name && !allowed.includes(v.codec_name)) errors.push({ code: 'codec', message: 'expected ' + allowed.join('|') + ', got ' + v.codec_name, actual: v.codec_name });
  } else if (v.codec_name && v.codec_name !== 'h264') errors.push({ code: 'codec', message: 'expected h264, got ' + v.codec_name, actual: v.codec_name });
  if (exp.width && Number(v.width) !== Number(exp.width)) errors.push({ code: 'width', message: 'width mismatch', expected: exp.width, actual: v.width });
  if (exp.height && Number(v.height) !== Number(exp.height)) errors.push({ code: 'height', message: 'height mismatch', expected: exp.height, actual: v.height });
  if (exp.pixFmt) {
    const allowedPix = Array.isArray(exp.pixFmt) ? exp.pixFmt : [exp.pixFmt];
    if (v.pix_fmt && !allowedPix.includes(v.pix_fmt)) errors.push({ code: 'pix_fmt', message: 'expected ' + allowedPix.join('|') + ', got ' + v.pix_fmt, actual: v.pix_fmt });
  } else if (v.pix_fmt && v.pix_fmt !== 'yuv420p') errors.push({ code: 'pix_fmt', message: 'expected yuv420p, got ' + v.pix_fmt, actual: v.pix_fmt });
  const packets = v.nb_read_packets === undefined ? null : Number(v.nb_read_packets);
  if (exp.frameCount !== undefined) {
    if (packets === null) errors.push({ code: 'packet_count_missing', message: 'ffprobe did not return packet count' });
    else if (packets !== Number(exp.frameCount)) errors.push({ code: 'packet_count', message: 'packet count mismatch', expected: exp.frameCount, actual: packets });
  }
  // Trust the nominal stream rate for CFR output; avg_frame_rate can drift
  // slightly when an AAC track and container edit list are muxed.
  const fps = parseRate(v.r_frame_rate) || parseRate(v.avg_frame_rate);
  if (exp.fps && Math.abs(fps - exp.fps) > 0.05) errors.push({ code: 'fps', message: 'frame rate mismatch', expected: exp.fps, actual: Math.round(fps * 1000) / 1000 });
  const duration = Number(info.format && info.format.duration) || Number(v.duration) || 0;
  if (exp.frameCount !== undefined && exp.fps) {
    const expectedDur = exp.frameCount / exp.fps;
    if (Math.abs(duration - expectedDur) > Math.max(0.25, 2.5 / exp.fps)) {
      errors.push({ code: 'duration', message: 'duration mismatch', expected: Math.round(expectedDur * 1000) / 1000, actual: Math.round(duration * 1000) / 1000 });
    }
  } else if (exp.duration !== undefined && Math.abs(duration - exp.duration) > 0.6) {
    errors.push({ code: 'duration', message: 'duration mismatch', expected: exp.duration, actual: Math.round(duration * 1000) / 1000 });
  }
  const audioDuration = Number(a.duration) || 0;
  if (wantAudio && audioDuration > 0) {
    const expectedAud = exp.frameCount !== undefined && exp.fps ? exp.frameCount / exp.fps : duration;
    if (Math.abs(audioDuration - expectedAud) > Math.max(0.22, 2.5 / (exp.fps || 30))) {
      errors.push({ code: 'audio_duration', message: 'audio duration is out of sync with video', expected: Math.round(expectedAud * 1000) / 1000, actual: Math.round(audioDuration * 1000) / 1000 });
    }
  }
  let loudness = null;
  if (exp.loudness) {
    try {
      const mix = require('../audio/mix');
      loudness = await mix.measureLoudness(file);
      const targetLufs = (exp.loudness && exp.loudness.targetLufs !== undefined) ? exp.loudness.targetLufs : -14;
      const targetTp = (exp.loudness && exp.loudness.truePeak !== undefined) ? exp.loudness.truePeak : -1;
      const tol = (exp.loudness && exp.loudness.lufsTolerance !== undefined) ? exp.loudness.lufsTolerance : 1.6;
      if (loudness.integratedLufs === null || Math.abs(loudness.integratedLufs - targetLufs) > tol) {
        errors.push({ code: 'loudness_out_of_range', message: 'integrated loudness outside target range', expected: targetLufs, actual: loudness.integratedLufs, tolerance: tol });
      }
      if (loudness.truePeakDbfs === null || loudness.truePeakDbfs > targetTp + 0.1) {
        errors.push({ code: 'true_peak_exceeded', message: 'true peak exceeds limit', limit: targetTp, actual: loudness.truePeakDbfs });
      }
    } catch (error) {
      errors.push({ code: 'loudness_measure_failed', message: String(error.message || error).slice(0, 200) });
    }
  }
  const startTime = Number(info.format && info.format.start_time);
  if (isFinite(startTime) && Math.abs(startTime) > 0.25) errors.push({ code: 'start_time', message: 'unexpected start_time', actual: startTime });
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    file,
    bytes: stat.size,
    info: {
      format: info.format || {},
      video: v,
      audioStreams: audioStreams.length,
      audioCodec: a.codec_name || null,
      audioSampleRate: a.sample_rate ? Number(a.sample_rate) : null,
      audioChannels: a.channels ? Number(a.channels) : null,
      audioDuration: audioDuration || null,
      loudness,
      packetCount: packets,
      fps: Math.round(fps * 1000) / 1000,
      duration: Math.round(duration * 1000) / 1000,
      startTime: isFinite(startTime) ? startTime : null,
      width: Number(v.width) || null,
      height: Number(v.height) || null,
      codec: v.codec_name || null,
      pixFmt: v.pix_fmt || null
    }
  };
}

async function isSegmentValid(file, expected) {
  if (!file || !fs.existsSync(file)) return false;
  try {
    const res = await verifyVideo(file, expected);
    return res.ok;
  } catch (error) {
    return false;
  }
}

async function verifyAndReplace(tmpPath, destPath, expected) {
  const result = await verifyVideo(tmpPath, expected);
  if (!result.ok) {
    return result;
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  try {
    fs.renameSync(tmpPath, destPath);
  } catch (error) {
    fs.copyFileSync(tmpPath, destPath);
    fs.unlinkSync(tmpPath);
  }
  result.replaced = true;
  result.destination = destPath;
  return result;
}

function atomicReplaceVerified(tmpPath, destPath, expected) {
  return verifyAndReplace(tmpPath, destPath, expected);
}

module.exports = { verifyVideo, isSegmentValid, verifyAndReplace, atomicReplaceVerified, parseRate };
