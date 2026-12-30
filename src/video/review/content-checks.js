'use strict';

// Content checks that warn the creator before publishing. They are advisory:
// no check can guarantee monetization or legal safety.

const SAFETY_TERMS = {
  sexual: [/\b(?:porn|pornography|nsfw|nude|nudes|naked|explicit sex|rape|incest|sexual assault)\b/i, /(?:پورن|برهنه|جنسی صریح|تجاوز جنسی)/],
  gore: [/\b(?:gore|gory|dismember\w*|decapitat\w*|disembowel\w*|torture\w*|mutilat\w*)\b/i, /(?:سلاخی|مثله|شکنجه|خون‌ریزی شدید)/],
  shock: [/\b(?:shock clip|disturbing|graphic footage|dead bod(?:y|ies)|corpse|suicide|self[- ]harm)\b/i, /(?:صحنه وحشتناک|جسد|خودکشی|آسیب به خود)/],
  distort: [/\b(?:body shame|fat shaming|public humiliation|humiliat\w+ (?:a|the) (?:child|person)|scare tactics)\b/i, /(?:تحقیر|شرمساری بدن|ترساندن کودکان)/]
};

const CLICKBAIT_RE = /\b(?:shocking|you won't believe|gone wrong|exposed|insane|destroyed|must see|unbelievable)\b|(?:باورنکردنی|شوکه|افشا|فاجعه)/i;

function sceneTexts(scene) {
  const out = [];
  const push = (kind, value, id) => { if (typeof value === 'string' && value.trim()) out.push({ kind, id, text: value }); };
  push('summary', scene.summary, scene.id);
  for (const cue of scene.text || []) push('caption', cue.text, cue.id);
  for (const d of scene.dialogue || []) push('dialogue', d.text, d.id);
  for (const item of scene.presentation || []) {
    for (const key of ['title', 'subtitle', 'body', 'text', 'label', 'caption', 'sublabel']) push('presentation', item[key], item.id);
  }
  return out;
}

function safetyReview(input, options) {
  const opts = options || {};
  const scenes = Array.isArray(input) ? input : (input && input.scenes) || [];
  const extra = opts.title ? [{ kind: 'title', text: opts.title }] : [];
  const findings = [];
  for (const scene of scenes) {
    for (const item of sceneTexts(scene)) {
      for (const category of Object.keys(SAFETY_TERMS)) {
        for (const re of SAFETY_TERMS[category]) {
          if (re.test(item.text)) {
            findings.push({
              code: 'sensitive_' + category,
              severity: category === 'sexual' ? 'error' : 'warning',
              category, sceneId: scene.id || null, kind: item.kind, itemId: item.id || null,
              message: 'Potentially disallowed ' + category + ' content (' + category + '). Safe default: omit or replace with a non-explicit, story-serving treatment.',
              excerpt: String(item.text).slice(0, 100)
            });
            break;
          }
        }
      }
    }
  }
  for (const item of extra) {
    if (CLICKBAIT_RE.test(item.text)) findings.push({ code: 'clickbait_title', severity: 'warning', category: 'honest-title', kind: item.kind, message: 'Title uses sensational wording; make sure the title and thumbnail honestly match the video.', excerpt: item.text });
  }
  return {
    ok: findings.every((f) => f.severity !== 'error'),
    evaluation_mode: 'metadata_only',
    safeDefaults: 'No sexual, gory, shocking or manipulative-distress content. Checks advise only; they do not guarantee policy compliance.',
    findings,
    errors: findings.filter((f) => f.severity === 'error'),
    warnings: findings.filter((f) => f.severity === 'warning')
  };
}

function isCameraLike(b) {
  if (!b) return true;
  if (b.kind === 'camera' || b.kind === 'pause') return true;
  if (b.action === 'pause' || b.action === 'cameraTo' || b.action === 'focusOn') return true;
  if (b.kind === 'effect') return !['particles', 'speedLines', 'impact', 'spotlight', 'sparkles', 'confetti', 'flash'].includes(b.action || b.type);
  return false;
}

function meaningfulIntervals(scene) {
  const dur = scene.duration || 0;
  const intervals = [];
  const add = (at, end, label) => {
    const s0 = Math.max(0, Number(at) || 0);
    const e0 = Math.min(dur, Math.max(s0 + 0.25, Number(end === undefined ? s0 + 0.5 : end)));
    if (e0 > s0) intervals.push({ start: s0, end: e0, label: label || 'change' });
  };
  for (const b of scene.beats || []) {
    if (isCameraLike(b)) continue;
    if (b.kind === 'text') { add(b.at, b.at + 0.55, 'text'); continue; }
    add(b.at, b.at + Math.max(0.45, b.dur || 0.8), b.action || b.kind);
  }
  for (const a of scene.actors || []) {
    for (const act of a.actions || []) {
      if (['lookAt', 'nod', 'shakeHead', 'pause'].includes(act.action)) continue;
      add(act.at, act.at + Math.max(0.45, act.dur || 0.8), 'actor:' + act.action);
    }
  }
  for (const p of scene.props || []) {
    for (const act of p.actions || []) add(act.at, act.at + Math.max(0.4, act.dur || 0.7), 'prop:' + act.action);
  }
  for (const item of scene.presentation || []) {
    const rev = Math.min(0.7, item.revealDur || 0.6);
    add(item.at, (item.at || 0) + rev + 0.15, 'presentation:' + (item.type || 'item'));
    for (const sub of item.items || []) {
      if (sub && sub.at !== undefined) add((item.at || 0) + sub.at, (item.at || 0) + sub.at + 0.5, 'presentation-item');
    }
    if (item.at !== undefined && item.dur !== undefined && !(item.items || []).length) add((item.at || 0) + rev * 0.5, (item.at || 0) + item.dur, 'presentation-hold');
  }
  for (const d of scene.dialogue || []) {
    const start = d.at === undefined ? 0 : d.at;
    const end = d.end === undefined ? start + (d.dur || 3) : d.end;
    add(start, end, 'dialogue');
  }
  for (const cue of scene.text || []) {
    if (Array.isArray(cue.wordTimings) && cue.wordTimings.length && (cue.wordReveal || cue.reveal === 'word')) {
      let last = -10;
      for (const wt of cue.wordTimings) {
        if ((wt.start || 0) - last >= 0.35) { add(wt.start, wt.start + 0.35, 'word'); last = wt.start || 0; }
      }
    } else {
      add(cue.start, cue.start + 0.55, 'caption');
    }
  }
  return intervals.sort((a, b) => a.start - b.start);
}

function stillnessReport(input, options) {
  const opts = options || {};
  const maxGap = opts.maxGap === undefined ? 3.5 : opts.maxGap;
  const scenes = Array.isArray(input) ? input : (input && input.scenes) || [];
  const sceneReports = [];
  let worst = 0;
  for (const scene of scenes) {
    const dur = scene.duration || 0;
    const intervals = meaningfulIntervals(scene);
    const gaps = [];
    let cursor = 0;
    for (const iv of intervals) {
      const start = Math.max(0, iv.start);
      const end = Math.min(dur, iv.end);
      if (start - cursor > maxGap) gaps.push({ from: Math.round(cursor * 100) / 100, to: Math.round(start * 100) / 100, length: Math.round((start - cursor) * 100) / 100 });
      cursor = Math.max(cursor, end);
    }
    if (dur - cursor > maxGap) gaps.push({ from: Math.round(cursor * 100) / 100, to: Math.round(dur * 100) / 100, length: Math.round((dur - cursor) * 100) / 100 });
    const longest = gaps.reduce((m, g) => Math.max(m, g.length), 0);
    worst = Math.max(worst, longest);
    sceneReports.push({
      sceneId: scene.id || scene.sceneId || null,
      duration: dur,
      maxStillnessSec: Math.round(longest * 100) / 100,
      gaps,
      okay: gaps.length === 0
    });
  }
  const warnings = [];
  for (const s of sceneReports) for (const gap of s.gaps) warnings.push({
    code: 'stillness_gap', severity: 'warning', sceneId: s.sceneId, from: gap.from, to: gap.to, length: gap.length,
    message: 'No meaningful picture change for ' + gap.length + 's (camera drift and filters do not count). Add an action, prop beat, presentation reveal or on-the-word text reveal.'
  });
  return {
    ok: warnings.length === 0,
    maxGapSec: maxGap,
    longestStillSec: Math.round(worst * 100) / 100,
    scenes: sceneReports,
    warnings,
    evaluation_mode: 'timeline_and_motion'
  };
}

// Pixel-level stillness check from sampled frames. `samples` is an array of
// { t, fingerprint, frameHash, pixels?, width?, height? } ordered by time.
function stillnessFromSamples(samples, options) {
  const opts = options || {};
  const maxGap = opts.maxGap === undefined ? 3.5 : opts.maxGap;
  const distFn = opts.distance || null;
  const list = (samples || []).slice().sort((a, b) => a.t - b.t);
  let lastChange = list.length ? list[0].t : 0;
  let longest = 0;
  let longestRange = null;
  let prev = list[0] || null;
  for (let i = 1; i < list.length; i++) {
    const cur = list[i];
    let changed = false;
    if (prev) {
      if (cur.frameHash && prev.frameHash && cur.frameHash !== prev.frameHash) changed = true;
      if (!changed && cur.fingerprint && prev.fingerprint && cur.fingerprint !== prev.fingerprint) {
        let diff = 0;
        const n = Math.min(cur.fingerprint.length, prev.fingerprint.length);
        for (let k = 0; k < n; k++) if (cur.fingerprint[k] !== prev.fingerprint[k]) diff++;
        changed = n > 0 && diff / n > 0.06;
      }
      if (!changed && distFn) changed = distFn(prev, cur) > 0.015;
    }
    if (changed) {
      const still = cur.t - lastChange;
      if (still > longest) { longest = still; longestRange = { from: lastChange, to: cur.t }; }
      lastChange = cur.t;
    }
    prev = cur;
  }
  const lastT = list.length ? list[list.length - 1].t : 0;
  if (lastT - lastChange > longest) { longest = lastT - lastChange; longestRange = { from: lastChange, to: lastT }; }
  return {
    ok: longest <= maxGap,
    maxGapSec: maxGap,
    longestStillSec: Math.round(longest * 100) / 100,
    range: longestRange,
    samples: list.length,
    warnings: longest > maxGap ? [{ code: 'stillness_pixels', severity: 'warning', length: Math.round(longest * 100) / 100, message: 'Rendered frames change little for ' + (Math.round(longest * 100) / 100) + 's.' }] : [],
    evaluation_mode: 'metadata_and_frames'
  };
}

module.exports = { safetyReview, stillnessReport, stillnessFromSamples, meaningfulIntervals, sceneTexts, SAFETY_TERMS };
