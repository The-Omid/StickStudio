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
  if (videoStreams.length !== 1) errors.push({ code: 'video_stream_count', message: 'expected exactly 1 video stream, got ' + videoStreams.length, actual: videoStreams.length });
  if (audioStreams.length !== 0) errors.push({ code: 'audio_stream_present', message: 'silent film must have no audio stream', actual: audioStreams.length });
  const v = videoStreams[0] || {};
  if (v.codec_name && v.codec_name !== 'h264') errors.push({ code: 'codec', message: 'expected h264, got ' + v.codec_name, actual: v.codec_name });
  if (exp.width && Number(v.width) !== Number(exp.width)) errors.push({ code: 'width', message: 'width mismatch', expected: exp.width, actual: v.width });
  if (exp.height && Number(v.height) !== Number(exp.height)) errors.push({ code: 'height', message: 'height mismatch', expected: exp.height, actual: v.height });
  if (v.pix_fmt && v.pix_fmt !== 'yuv420p') errors.push({ code: 'pix_fmt', message: 'expected yuv420p, got ' + v.pix_fmt, actual: v.pix_fmt });
  const packets = v.nb_read_packets === undefined ? null : Number(v.nb_read_packets);
  if (exp.frameCount !== undefined) {
    if (packets === null) errors.push({ code: 'packet_count_missing', message: 'ffprobe did not return packet count' });
    else if (packets !== Number(exp.frameCount)) errors.push({ code: 'packet_count', message: 'packet count mismatch', expected: exp.frameCount, actual: packets });
  }
  const fps = parseRate(v.avg_frame_rate) || parseRate(v.r_frame_rate);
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
