'use strict';

// Sameness check: compare a project against the creator's previous projects
// (topic, title, opening, structure, sets, shot order, ending, thumbnail cue).
// Advisory only: it surfaces repetition so the creator can vary the episode.

const fs = require('fs');
const path = require('path');

function tokens(text) {
  return Array.from(new Set(String(text || '').toLowerCase().replace(/[\u200c\u200f\u200e]/g, ' ').replace(/[^\p{L}\p{N}\s]+/gu, ' ').split(/\s+/).filter((w) => w.length > 2)));
}

function jaccard(a, b) {
  if (!a.length && !b.length) return 0;
  const sa = new Set(a), sb = new Set(b);
  let inter = 0;
  for (const x of sa) if (sb.has(x)) inter++;
  return inter / Math.max(1, sa.size + sb.size - inter);
}

function signatureFrom(bundle) {
  const { project, brief, story, scenes } = bundle;
  const list = scenes || [];
  const first = list[0] || {};
  const last = list[list.length - 1] || {};
  const scenesOrder = list.map((s) => s.id);
  const settings = Array.from(new Set(list.map((s) => s.setting || 'stage')));
  const shotOrder = list.flatMap((s) => ((s.camera && s.camera.shots) || []).map((sh) => sh.shot || 'custom'));
  const firstCue = list.flatMap((s) => s.text || [])[0];
  const lastCue = list.flatMap((s) => s.text || []).slice(-1)[0];
  const firstActor = first.actors && first.actors[0];
  return {
    id: project.id,
    title: brief.title || project.storyTitle || '',
    topic: String((brief.topic || brief.logline || brief.rawPrompt || '')).slice(0, 240),
    opening: String((first.summary || (firstCue && firstCue.text) || '')).slice(0, 240),
    ending: String((last.summary || (lastCue && lastCue.text) || story && story.acts && story.acts[story.acts.length - 1] && story.acts[story.acts.length - 1].chapters.slice(-1)[0] && story.acts[story.acts.length - 1].chapters.slice(-1)[0].payoff || '')).slice(0, 240),
    structure: (story && (story.storyShape || (story.thesis ? '' : ''))) || (brief.storyShape || '') || '',
    sceneCount: list.length,
    settings,
    shotOrder,
    sceneOrder: scenesOrder,
    castIds: Array.from(new Set(list.flatMap((s) => (s.actors || []).map((a) => a.castId || a.id)))),
    mood: Array.from(new Set(list.map((s) => s.mood || ''))).sort().join('|'),
    thumbnailCue: [first.setting || 'stage', first.mood || '', firstActor ? (firstActor.castId || firstActor.id) : '', (firstCue && firstCue.text ? String(firstCue.text).slice(0, 40) : '')].join('|')
  };
}

function similarity(a, b) {
  const topic = jaccard(tokens(a.topic), tokens(b.topic));
  const title = jaccard(tokens(a.title), tokens(b.title));
  const opening = jaccard(tokens(a.opening), tokens(b.opening));
  const ending = jaccard(tokens(a.ending), tokens(b.ending));
  const sets = jaccard(a.settings, b.settings);
  const shots = a.shotOrder.length && b.shotOrder.length
    ? 1 - (function () { let same = 0; const n = Math.min(a.shotOrder.length, b.shotOrder.length); for (let i = 0; i < n; i++) if (a.shotOrder[i] === b.shotOrder[i]) same++; return same / Math.max(a.shotOrder.length, b.shotOrder.length); })()
    : 0;
  const structure = (a.structure && b.structure && a.structure === b.structure ? 0.5 : 0) + (a.sceneCount === b.sceneCount ? 0.25 : 0) + (a.castIds.slice().sort().join(',') === b.castIds.slice().sort().join(',') ? 0.25 : 0);
  const thumb = jaccard(tokens(a.thumbnailCue), tokens(b.thumbnailCue));
  return {
    topic: Math.round(topic * 100) / 100,
    title: Math.round(title * 100) / 100,
    opening: Math.round(opening * 100) / 100,
    structure: Math.round(structure * 100) / 100,
    sets: Math.round(sets * 100) / 100,
    shotOrder: Math.round(shots * 100) / 100,
    ending: Math.round(ending * 100) / 100,
    thumbnail: Math.round(thumb * 100) / 100
  };
}

function loadPrevious(referenceId, projectsRoot, explicit) {
  if (explicit && Array.isArray(explicit)) return explicit;
  if (!projectsRoot || !fs.existsSync(projectsRoot)) return [];
  const out = [];
  for (const name of fs.readdirSync(projectsRoot)) {
    if (name === referenceId) continue;
    const dir = path.join(projectsRoot, name);
    const pf = path.join(dir, 'project.json');
    if (!fs.existsSync(pf)) continue;
    try {
      const project = JSON.parse(fs.readFileSync(pf, 'utf8'));
      const read = (f, fb) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { return fb; } };
      const brief = read('brief.json', project.brief || {});
      const story = read('story.json', null);
      const scenes = [];
      for (const sid of project.sceneIds || []) {
        const sc = read(path.join('scenes', sid + '.json'), null);
        if (sc) scenes.push(sc);
      }
      if (!scenes.length) continue;
      out.push(signatureFrom({ project, brief, story, scenes }));
    } catch (e) { /* ignore unreadable project */ }
  }
  return out;
}

function samenessReport(bundle, options) {
  const opts = options || {};
  const signature = signatureFrom(bundle);
  const previous = loadPrevious(bundle.project.id, opts.projectsRoot, opts.previous);
  const thresholds = { topic: 0.5, title: 0.65, opening: 0.55, structure: 0.8, sets: 0.85, shotOrder: 0.75, ending: 0.55, thumbnail: 0.75 };
  const matches = [];
  for (const prev of previous) {
    const sim = similarity(signature, prev);
    const flags = [];
    for (const key of Object.keys(thresholds)) {
      if (sim[key] >= thresholds[key] && !(key === 'sets' && signature.settings.length < 2)) flags.push({ dimension: key, similarity: sim[key] });
    }
    if (flags.length) matches.push({ projectId: prev.id, title: prev.title, flags, similarity: sim });
  }
  const warnings = [];
  for (const m of matches) {
    for (const f of m.flags) warnings.push({
      code: 'sameness_' + f.dimension, severity: 'warning', otherProject: m.projectId, dimension: f.dimension, similarity: f.similarity,
      message: 'This project is similar to "' + m.projectId + '" on ' + f.dimension + ' (' + Math.round(f.similarity * 100) + '%). Vary the ' + f.dimension + ' so episodes feel distinct.'
    });
  }
  return { ok: warnings.length === 0, checkedProjects: previous.length, reference: signature, matches, warnings, thresholds, evaluation_mode: 'metadata_only' };
}

module.exports = { tokens, jaccard, signatureFrom, similarity, loadPrevious, samenessReport };
