#!/usr/bin/env node
'use strict';

// Idempotent migration/fix pass for existing sample projects after the output
// upgrade: removes low-contrast custom character colors (adaptive rule takes
// over), deduplicates on-screen text within a scene, enforces caption reading
// time max(1.2s, chars/15) and keeps brief/story durations in sync.

const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const util = require(path.join(root, 'src/video/util'));
const projectLib = require(path.join(root, 'src/video/project'));

function normalizeText(text) {
  return String(text || '')
    .replace(/[\u064A\u0649]/g, '\u06CC').replace(/\u0643/g, '\u06A9')
    .replace(/[\u200c\u200f\u200e]/g, ' ').replace(/[\u064B-\u0652]/g, '')
    .replace(/[«»"'“”‘’.,،؛;:!?؟()\[\]{}—–\-]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

function bgProxy(scene, project) {
  const setting = scene.setting || 'stage';
  const day = scene.timeOfDay === 'day';
  if (day && ['park', 'beach', 'forest', 'mountain', 'street'].includes(setting)) return '#d9eef9';
  if (day && ['home', 'bedroom', 'kitchen', 'office'].includes(setting)) return '#f6efe2';
  if (setting === 'supermarket' && scene.timeOfDay !== 'day') return '#172530';
  const themeId = scene.theme || project.theme || (project.brief && project.brief.theme) || 'midnight-glass';
  const theme = require(path.join(root, 'themes', themeId + '.json'));
  return (theme.palette && theme.palette.bg) || '#071017';
}

function fixScene(scene, project, log) {
  let changed = false;
  const proxy = bgProxy(scene, project);
  for (const a of scene.actors || []) {
    if (a.color && /^#[0-9a-fA-F]{6}$/.test(a.color) && util.contrastRatio(a.color, proxy) < 3) {
      delete a.color; changed = true; log.push(scene.id + ': removed low-contrast color from ' + a.id);
    }
  }
  // ---- deduplicate on-screen text -------------------------------------------------
  const cues = (scene.text || []).slice().map((c) => Object.assign({}, c, { _norm: normalizeText(c.text) }));
  const pops = (scene.presentation || []).map((p) => Object.assign({}, p));
  const dropCue = new Set();
  for (let i = 0; i < cues.length; i++) {
    for (let j = i + 1; j < cues.length; j++) {
      if (cues[i]._norm.length >= 8 && cues[i]._norm === cues[j]._norm) {
        dropCue.add(cues[j].id); log.push(scene.id + ': dropped duplicate cue ' + cues[j].id);
      }
    }
  }
  const cueNorms = cues.filter((c) => !dropCue.has(c.id)).map((c) => ({ id: c.id, norm: c._norm }));
  const removedPops = new Set();
  const textFields = ['title', 'body', 'text'];
  const popNorm = (p) => normalizeText(textFields.map((f) => p[f]).filter((x) => typeof x === 'string' && x.trim()).join(' '));
  const matchesCue = (norm) => cueNorms.some((c) => norm && norm.length >= 8 && (c.norm === norm || c.norm.includes(norm) || norm.includes(c.norm)));
  for (const p of pops) {
    if (!p || typeof p !== 'object') continue;
    if (p.type === 'popText' || p.text) {
      const n = normalizeText(p.text || '');
      if (n && matchesCue(n)) { removedPops.add(p.id); log.push(scene.id + ': removed duplicate popText ' + p.id); }
      continue;
    }
    for (const f of textFields) {
      if (typeof p[f] !== 'string' || !p[f].trim()) continue;
      const n = normalizeText(p[f]);
      if (!n || n.length < 8) continue;
      if (matchesCue(n)) { delete p[f]; changed = true; log.push(scene.id + ': trimmed ' + p.id + '.' + f + ' (duplicate of caption)'); }
    }
  }
  // presentation vs presentation duplicates (keep the earlier/more informative one)
  const alive = pops.filter((p) => !removedPops.has(p.id));
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], b = alive[j];
      for (const f of textFields) {
        if (typeof a[f] !== 'string' || typeof b[f] !== 'string') continue;
        const na = normalizeText(a[f]), nb = normalizeText(b[f]);
        if (!na || !nb || Math.min(na.length, nb.length) < 8) continue;
        if (na === nb || na.includes(nb) || nb.includes(na)) {
          delete b[f]; changed = true; log.push(scene.id + ': trimmed duplicate ' + b.id + '.' + f + ' (same as ' + a.id + ')');
        }
      }
    }
  }
  for (const p of alive) {
    const hasVisibleText = textFields.some((f) => typeof p[f] === 'string' && p[f].trim());
    if (!hasVisibleText && p.type !== 'image') { removedPops.add(p.id); log.push(scene.id + ': removed empty presentation ' + p.id); }
  }
  // chrome label duplicate
  const chromeLabel = normalizeText(scene.chapterTitle || '');
  const chromeDup = chromeLabel.length >= 8 && (cueNorms.some((c) => c.norm === chromeLabel || c.norm.includes(chromeLabel) || chromeLabel.includes(c.norm)) || alive.some((p) => popNorm(p).includes(chromeLabel)));
  if (chromeDup && scene.chrome !== false) { scene.chrome = false; changed = true; log.push(scene.id + ': disabled chrome (label duplicates on-screen text)'); }
  if (dropCue.size) { scene.text = scene.text.filter((c) => !dropCue.has(c.id)); changed = true; }
  if (removedPops.size) { scene.presentation = pops.filter((p) => !removedPops.has(p.id)); changed = true; }
  else scene.presentation = pops;
  if (changed && scene.text) for (const c of scene.text) delete c._norm;

  // ---- caption reading time (per language track so translations can share time) ---
  if (Array.isArray(scene.text) && scene.text.length) {
    const groups = {};
    for (const c of scene.text) {
      const key = c.lang || 'both';
      (groups[key] = groups[key] || []).push(c);
    }
    let maxEnd = 0;
    const duration = scene.duration || 0;
    for (const key of Object.keys(groups)) {
      const sorted = groups[key].sort((a, b) => (a.start || 0) - (b.start || 0));
      const needs = sorted.map((c) => {
        const chars = String(c.text || '').replace(/\s+/g, '').length;
        return {
          minRead: Math.max(1.2, chars / 15),
          hadDur: Math.max(0.2, (c.end || 0) - (c.start || 0)),
          start: c.start || 0
        };
      });
      let cursor = 0;
      for (let i = 0; i < sorted.length; i++) {
        const c = sorted[i], n = needs[i];
        if ((c.start || 0) < cursor) c.start = Math.round((cursor + 0.08) * 100) / 100;
        const need = Math.max(n.hadDur, n.minRead);
        if ((c.end || 0) - (c.start || 0) < need - 0.04) { const prevEnd = c.end; c.end = Math.round((c.start + need) * 100) / 100; if (c.end !== prevEnd) changed = true; }
        cursor = c.end + 0.05;
      }
      let trackEnd = sorted.length ? cursor : 0;
      if (trackEnd > duration - 0.2 && sorted.length) {
        // Repack more tightly inside the same scene duration instead of extending the film.
        for (const gap of [0.06, 0.02]) {
          let t = 0.3;
          for (let i = 0; i < sorted.length; i++) {
            const c = sorted[i], n = needs[i];
            const prevStart = c.start, prevEnd = c.end;
            c.start = Math.round(t * 100) / 100;
            const need = Math.max(n.hadDur, n.minRead);
            c.end = Math.round((t + need) * 100) / 100;
            if (c.start !== prevStart || c.end !== prevEnd) changed = true;
            t = c.end + gap;
          }
          trackEnd = t;
          if (trackEnd <= duration - 0.1) break;
        }
      }
      maxEnd = Math.max(maxEnd, trackEnd);
    }
    scene.text = scene.text.slice().sort((a, b) => (a.start || 0) - (b.start || 0));
    if (maxEnd > (scene.duration || 0) - 0.05) {
      const newDur = Math.ceil((maxEnd + 0.35) * 2) / 2;
      if (newDur !== scene.duration) { scene.duration = newDur; changed = true; log.push(scene.id + ': extended duration to ' + newDur + 's for caption reading time'); }
    }
  }
  return changed;
}

function fixTextFaceOverlap(scene, project, locale, dims, log) {
  const lint = require(path.join(root, 'src/video/lint'));
  let changed = false;
  for (let pass = 0; pass < 3; pass++) {
    const report = lint.lintScene(scene, { theme: project.theme || (project.brief && project.brief.theme) || 'midnight-glass', dims, width: dims.width, height: dims.height, locale });
    const covers = report.errors.filter((e) => e.code === 'text_covers_face');
    if (!covers.length) break;
    const ids = Array.from(new Set(covers.map((e) => e.id)));
    let maxEnd = 0;
    for (const id of ids) {
      const item = (scene.presentation || []).find((p) => p.id === id);
      if (item) maxEnd = Math.max(maxEnd, (item.at || 0) + (item.dur === undefined ? 2.5 : item.dur));
    }
    if (!maxEnd) maxEnd = Math.min(scene.duration, 4);
    const lead = (scene.actors && scene.actors[0] && scene.actors[0].id) || 'alex';
    const shots = [{ id: 'shot-1', shot: 'wide', at: 0.05, move: 0.5, target: null, follow: false, ease: 'easeInOutSine' }];
    if (scene.duration > maxEnd + 1.2) {
      shots.push({ id: 'shot-2', shot: 'medium', at: Math.round((maxEnd + 0.2) * 100) / 100, move: 0.9, target: lead, follow: true, ease: 'easeInOutSine' });
    }
    scene.camera = { start: { x: Math.round(dims.width / 2), y: Math.round(dims.height / 2), zoom: 1 }, shots };
    changed = true;
    log.push(scene.id + ': kept camera wide during top text (' + ids.join(',') + '), medium after ' + maxEnd.toFixed(2) + 's');
  }
  return changed;
}

function fillStaticGaps(scene, project, locale, dims, log) {
  const compileLib = require(path.join(root, 'src/video/scene/compile'));
  const validateLib = require(path.join(root, 'src/video/validate'));
  let changed = false;
  const theme = project.theme || (project.brief && project.brief.theme) || 'midnight-glass';
  const lead = (scene.actors && scene.actors[0] && scene.actors[0].id) || 'alex';
  const actions = [
    { action: 'gesture', params: { style: 'open' } },
    { action: 'react', params: { expression: 'curious' } },
    { action: 'think', params: {} },
    { action: 'reflect', params: {} },
    { action: 'gesture', params: { style: 'explain' } },
    { action: 'react', params: { expression: 'focused' } },
    { action: 'point', params: {} },
    { action: 'smile', params: {} }
  ];
  for (let pass = 0; pass < 4; pass++) {
    let compiled;
    try { compiled = compileLib.compileScene(scene, { width: dims.width, height: dims.height, theme, fps: 30 }); } catch (e) { break; }
    const rep = validateLib.validateCompiledScene(compiled, { theme, locales: [locale] });
    const gaps = rep.errors.filter((e) => e.code === 'static_section');
    if (!gaps.length) break;
    let idx = 0;
    for (const gap of gaps) {
      let t = Math.max(0.4, gap.from + 0.45);
      const end = Math.min((scene.duration || 0) - 0.9, gap.to - 0.7);
      while (t < end) {
        const a = actions[idx % actions.length];
        idx++;
        scene.beats.push({
          id: (scene.id || 's') + '-fill-' + (scene._fillSeq = (scene._fillSeq || 0) + 1),
          at: Math.round(t * 1000) / 1000,
          dur: 1.2,
          kind: 'action',
          actor: lead,
          action: a.action,
          params: Object.assign({}, a.params),
          description: 'Alex keeps the moment alive with a clear, readable action.'
        });
        t += 3.0;
      }
    }
    delete scene._fillSeq;
    changed = true;
    log.push((scene.id || '?') + ': filled static picture gaps with sustaining actions (' + gaps.length + ')');
  }
  return changed;
}

function main() {
  const ids = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const projects = ids.length ? ids : fs.readdirSync(path.join(root, 'projects')).filter((id) => id.startsWith('example-'));
  const log = [];
  for (const id of projects) {
    const bundle = projectLib.loadBundle(id);
    if (!bundle) continue;
    let any = false;
    let totalDur = 0;
    for (const scene of bundle.scenes) {
      const file = path.join(bundle.paths.scenesDir || path.join(bundle.paths.root, 'scenes'), scene.id + '.json');
      let did = fixScene(scene, bundle.project, log);
      const dims = { width: bundle.project.render.width || 1920, height: bundle.project.render.height || 1080 };
      const locale = bundle.project.activeLocale || (bundle.brief && bundle.brief.locale) || 'en';
      if (fixTextFaceOverlap(scene, bundle.project, locale, dims, log)) did = true;
      if (fillStaticGaps(scene, bundle.project, locale, dims, log)) did = true;
      if (did) {
        fs.writeFileSync(file, JSON.stringify(scene, null, 2) + '\n');
        any = true;
      }
      totalDur += scene.duration || 0;
    }
    if (any) {
      const briefPath = path.join(bundle.paths.root, 'brief.json');
      if (fs.existsSync(briefPath)) {
        const brief = JSON.parse(fs.readFileSync(briefPath, 'utf8'));
        const rounded = Math.round(totalDur * 100) / 100;
        if (Math.abs((brief.durationSec || 0) - rounded) > 0.5) { brief.durationSec = rounded; fs.writeFileSync(briefPath, JSON.stringify(brief, null, 2) + '\n'); log.push(id + ': brief duration updated to ' + rounded); }
      }
      const storyPath = path.join(bundle.paths.root, 'story.json');
      if (fs.existsSync(storyPath)) {
        const story = JSON.parse(fs.readFileSync(storyPath, 'utf8'));
        for (const act of story.acts || []) for (const ch of act.chapters || []) {
          const dur = (ch.sceneIds || []).reduce((sum, sid) => { const sc = bundle.scenes.find((s) => s.id === sid); return sum + (sc ? sc.duration : 0); }, 0);
          if (dur) ch.durationSec = dur;
        }
        fs.writeFileSync(storyPath, JSON.stringify(story, null, 2) + '\n');
      }
      log.push(id + ': updated');
    }
  }
  console.log(log.join('\n') || 'No changes needed.');
}

if (require.main === module) main();
module.exports = { fixScene, normalizeText };
