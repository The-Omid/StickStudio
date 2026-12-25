'use strict';

const util = require('./util');
const i18n = require('./i18n');

function readingRate(locale) {
  const loc = i18n.getLocale(locale);
  return loc.wordsPerMinute / 60;
}

function holdForText(text, locale, options) {
  const opts = options || {};
  const loc = i18n.getLocale(locale);
  const words = i18n.wordCount(text);
  const rate = readingRate(locale);
  const base = words / rate;
  const raw = base * (opts.speedFactor || 1.1) + (opts.pause || 0.35);
  const min = opts.minHold === undefined ? loc.minHold : opts.minHold;
  const max = opts.maxHold === undefined ? loc.maxHold : opts.maxHold;
  return util.clamp(raw, min, max);
}

function splitSentences(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const out = [];
  let current = '';
  for (let i = 0; i < clean.length; i++) {
    current += clean[i];
    const ch = clean[i];
    if (/[.!?؟…]/.test(ch)) {
      const next = clean[i + 1];
      if (!next || /\s/.test(next)) {
        out.push(current.trim());
        current = '';
      }
    } else if (ch === '؟' || ch === '۔') {
      out.push(current.trim());
      current = '';
    }
  }
  if (current.trim()) out.push(current.trim());
  return out.filter(Boolean);
}

function splitClauses(sentence) {
  const parts = String(sentence).split(/\s*[,،;؛:—–]\s*/).map((s) => s.trim()).filter(Boolean);
  return parts.length > 1 ? parts : [sentence];
}

function splitChunks(text, locale, options) {
  const opts = options || {};
  const loc = i18n.getLocale(locale);
  const maxWords = opts.maxWords || (loc.code === 'fa' ? 12 : 12);
  const sentences = splitSentences(text);
  const parts = [];
  for (const sentence of sentences) {
    if (i18n.wordCount(sentence) <= maxWords) {
      parts.push(sentence);
      continue;
    }
    for (const clause of splitClauses(sentence)) {
      const words = clause.split(/\s+/).filter(Boolean);
      if (i18n.wordCount(clause) <= maxWords) parts.push(clause);
      else {
        for (let i = 0; i < words.length; i += maxWords) parts.push(words.slice(i, i + maxWords).join(' '));
      }
    }
  }
  const chunks = [];
  let buf = '';
  for (const part of parts) {
    const candidate = buf ? buf + ' ' + part : part;
    if (!buf || i18n.wordCount(candidate) <= maxWords) {
      buf = candidate;
    } else {
      chunks.push(buf.trim());
      buf = part;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks.filter(Boolean);
}

function scheduleCues(chunks, options) {
  const opts = options || {};
  const locale = opts.locale || 'en';
  const start = opts.start === undefined ? 0 : opts.start;
  const end = opts.end === undefined ? start + 20 : opts.end;
  const total = Math.max(0.5, end - start);
  const gap = opts.gap === undefined ? 0.22 : opts.gap;
  const items = chunks.map((text) => ({ text, words: i18n.wordCount(text) || 1 }));
  const minHold = opts.minHold === undefined ? i18n.getLocale(locale).minHold : opts.minHold;
  const rawDurations = items.map((it) => holdForText(it.text, locale, { pause: opts.pause, speedFactor: opts.speedFactor }));
  const gapsTotal = Math.max(0, items.length - 1) * gap;
  const available = Math.max(0.3, total - gapsTotal);
  let durations = rawDurations.slice();
  let sum = durations.reduce((a, b) => a + b, 0);
  if (sum > available) {
    const totalWords = items.reduce((a, b) => a + b.words, 0) || 1;
    const floor = Math.min(1.18, (available / items.length) * 0.9);
    durations = items.map((it) => Math.max(floor, (available * it.words) / totalWords));
    sum = durations.reduce((a, b) => a + b, 0);
    if (sum > available) {
      let excess = sum - available;
      const reducible = durations.reduce((acc, d) => acc + Math.max(0, d - floor), 0);
      if (reducible > 0) {
        durations = durations.map((d) => Math.max(floor, d - excess * (Math.max(0, d - floor) / reducible)));
      }
      sum = durations.reduce((a, b) => a + b, 0);
      if (sum > available) durations = durations.map((d) => d * (available / sum));
      sum = Math.min(available, durations.reduce((a, b) => a + b, 0));
    }
  } else if (sum < available) {
    const extra = available - sum;
    const per = extra / durations.length;
    durations = durations.map((d, i) => d + (extra * (durations[i] / sum)));
    sum = available;
  }
  const cues = [];
  let cursor = start;
  for (let i = 0; i < items.length; i++) {
    const dur = Math.max(0.35, durations[i]);
    const cueStart = cursor;
    let cueEnd = cursor + dur;
    if (i === items.length - 1) cueEnd = end;
    if (cueEnd > end) cueEnd = end;
    cues.push({ index: i, text: items[i].text, start: util.clamp(cueStart, start, end), end: util.clamp(cueEnd, cueStart + 0.15, end) });
    cursor = cueEnd + gap;
    if (cursor >= end - 0.2 && i < items.length - 1) {
      // collapse remaining chunks into the last cue to stay inside the scene
      const rest = items.slice(i + 1).map((it) => it.text).join(' ');
      if (rest.trim()) cues[cues.length - 1].text += ' ' + rest;
      break;
    }
  }
  return cues;
}

function planSceneCues(text, options) {
  const opts = options || {};
  const chunks = splitChunks(text, opts.locale, { maxWords: opts.maxWords });
  const scheduled = scheduleCues(chunks, opts);
  const prefix = opts.idPrefix || 't';
  return scheduled.map((cue, i) => ({
    id: prefix + (i + 1),
    text: cue.text,
    start: Math.round(cue.start * 1000) / 1000,
    end: Math.round(cue.end * 1000) / 1000,
    words: i18n.wordCount(cue.text)
  }));
}

function validateReadingTime(cues, locale, options) {
  const opts = options || {};
  const loc = i18n.getLocale(locale);
  const errors = [];
  const warnings = [];
  const minHold = opts.minHold === undefined ? 1.15 : opts.minHold;
  const maxWps = opts.maxWps === undefined ? loc.wordsPerMinute / 60 * 1.55 : opts.maxWps;
  for (const cue of cues || []) {
    if (!cue || !cue.text) continue;
    if (cue.lang && cue.lang !== locale && cue.lang !== 'both') continue;
    const dur = cue.end - cue.start;
    const words = i18n.wordCount(cue.text);
    if (dur < minHold) errors.push({ code: 'reading_time_too_short', cueId: cue.id, duration: dur, minHold });
    const wps = dur > 0 ? words / dur : 999;
    if (wps > maxWps) {
      const wait = words / (loc.wordsPerMinute / 60 * 1.25);
      errors.push({ code: 'reading_time_too_fast', cueId: cue.id, wordsPerSecond: wps, maxWps, suggestedHold: wait });
    }
    if (words > (opts.maxWords || loc.maxCueWords)) warnings.push({ code: 'cue_dense', cueId: cue.id, words });
    if (cue.start < -0.01) errors.push({ code: 'cue_negative_start', cueId: cue.id });
  }
  return { ok: errors.length === 0, errors, warnings };
}

function motionBeatsForCues(cues, options) {
  const opts = options || {};
  const maxGap = opts.maxGap || 2.2;
  const beats = [];
  for (const cue of cues || []) {
    if (cue.end - cue.start > maxGap) {
      const mid = (cue.start + cue.end) / 2;
      beats.push({ at: mid, dur: 0.8 });
    }
  }
  return beats;
}

module.exports = { readingRate, holdForText, splitSentences, splitClauses, splitChunks, scheduleCues, planSceneCues, validateReadingTime, motionBeatsForCues };
