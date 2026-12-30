'use strict';

const fs = require('fs');
const path = require('path');
const util = require('./util');

function projectsRoot() {
  return process.env.STICKSTUDIO_PROJECTS_DIR || path.join(__dirname, '..', '..', 'projects');
}

function projectPaths(id) {
  const dir = path.join(projectsRoot(), id);
  return {
    root: dir,
    project: path.join(dir, 'project.json'),
    brief: path.join(dir, 'brief.json'),
    story: path.join(dir, 'story.json'),
    scenesDir: path.join(dir, 'scenes'),
    scene: (sceneId) => path.join(dir, 'scenes', sceneId + '.json'),
    context: path.join(dir, 'context-guide.json'),
    questions: path.join(dir, 'questions.json'),
    checkpoint: path.join(dir, 'checkpoint.json'),
    reviewDir: path.join(dir, 'review'),
    outputDir: path.join(dir, 'output'),
    cacheDir: path.join(dir, 'cache'),
    storyboard: path.join(dir, 'storyboard.html')
  };
}

function slugify(text) {
  let s = String(text || 'film')
    .toLowerCase()
    .replace(/[\u0600-\u06FF]+/g, (m) => m)
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  if (!s) s = 'film';
  if (/[\u0600-\u06FF]/.test(s)) s = 'film-' + util.hashString(String(text)).toString(16).slice(0, 6);
  return s;
}

function newProjectId(prefix, exists) {
  const base = slugify(prefix);
  let id = base;
  let n = 2;
  const taken = exists || ((candidate) => fs.existsSync(path.join(projectsRoot(), candidate)));
  while (taken(id)) {
    id = base + '-' + n;
    n++;
  }
  return id;
}

function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

function readJsonFile(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback === undefined ? null : fallback; }
}

function ensureDirs(id) {
  const p = projectPaths(id);
  for (const d of [p.root, p.scenesDir, p.reviewDir, p.outputDir, p.cacheDir]) fs.mkdirSync(d, { recursive: true });
  return p;
}

function cleanScenesDir(id, keepIds) {
  const p = projectPaths(id);
  if (!fs.existsSync(p.scenesDir)) return;
  const keep = new Set((keepIds || []).map((s) => s + '.json'));
  for (const f of fs.readdirSync(p.scenesDir)) {
    if (f.endsWith('.json') && !keep.has(f)) {
      try { fs.unlinkSync(path.join(p.scenesDir, f)); } catch (e) { /* ignore */ }
    }
  }
}

function buildProject(args) {
  const { id, brief } = args;
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id,
    createdAt: now,
    updatedAt: now,
    brief,
    theme: brief.theme || brief.stylePack || 'storybook-bright',
    stylePack: brief.stylePack || brief.theme || 'storybook-bright',
    cast: [],
    locations: [],
    props: [],
    chapters: [],
    sceneIds: [],
    render: {
      width: (brief.resolution && brief.resolution.width) || 1920,
      height: (brief.resolution && brief.resolution.height) || 1080,
      fps: brief.fps || 30,
      ratio: brief.ratio || '16:9',
      audio: brief.audio !== false,
      sound: brief.sound || { enabled: brief.audio !== false, music: true, sfx: true, ambience: true, musicVolume: 0.8, sfxVolume: 0.9, ambienceVolume: 0.75, targetLufs: -14 },
      voice_over: false,
      codec: 'h264',
      codec_audio: 'aac',
      pix_fmt: 'yuv420p',
      crf: 19,
      preset: 'medium',
      movflags: '+faststart',
      ffmpeg_audio_flag: brief.audio === false ? '-an' : '-c:a aac'
    },
    pipeline: {
      stage: 'brief',
      autoMode: Boolean(args.autoMode),
      preview: null,
      film: null,
      localizations: {},
      lastError: null
    },
    hashes: {},
    directions: [],
    validation: null,
    contextGuide: args.contextGuide || null,
    provider: null
  };
}

function saveBundle(bundle, options) {
  const opts = options || {};
  const { project, brief, story, scenes } = bundle;
  const id = project.id;
  const p = ensureDirs(id);
  project.updatedAt = new Date().toISOString();
  project.brief = brief;
  project.theme = brief.theme || brief.stylePack || project.theme;
  project.stylePack = brief.stylePack || project.theme;
  if (story) {
    project.chapters = (story.acts || []).flatMap((a) => (a.chapters || []).map((c) => ({ id: c.id, title: c.title, actId: a.id, sceneIds: c.sceneIds, durationSec: c.durationSec })));
    project.sceneIds = (scenes || []).map((s) => s.id);
    project.cast = story.castStatePlan || [];
    project.locations = story.locations || [];
    project.props = story.props || [];
    project.storyTitle = story.title;
  }
  if (bundle.guide) project.contextGuide = bundle.guide;
  writeJsonAtomic(p.brief, brief);
  if (story) writeJsonAtomic(p.story, story);
  if (scenes) {
    for (const scene of scenes) writeJsonAtomic(p.scene(scene.id), scene);
    if (opts.cleanScenes !== false) cleanScenesDir(id, scenes.map((s) => s.id));
  }
  if (bundle.questions) writeJsonAtomic(p.questions, bundle.questions);
  if (bundle.guide) writeJsonAtomic(p.context, bundle.guide);
  if (opts.validation) {
    writeJsonAtomic(path.join(p.reviewDir, 'validation.json'), opts.validation);
    project.validation = {
      ok: opts.validation.ok, errors: opts.validation.errors.length, warnings: opts.validation.warnings.length,
      summary: opts.validation.summary, checks: opts.validation.checks
    };
  }
  writeJsonAtomic(p.project, project);
  return { project, paths: p };
}

function loadBundle(id) {
  const p = projectPaths(id);
  if (!fs.existsSync(p.project)) {
    const err = new Error('Project not found: ' + id);
    err.code = 'project_not_found';
    throw err;
  }
  const project = readJsonFile(p.project);
  const brief = readJsonFile(p.brief, project.brief);
  const story = readJsonFile(p.story, null);
  const scenes = [];
  for (const sid of project.sceneIds || []) {
    const sc = readJsonFile(p.scene(sid), null);
    if (sc) scenes.push(sc);
  }
  const questions = readJsonFile(p.questions, null);
  const guide = project.contextGuide || readJsonFile(p.context, null);
  return { project, brief, story, scenes, questions, guide, paths: p };
}

function listProjects() {
  const root = projectsRoot();
  if (!fs.existsSync(root)) return [];
  const out = [];
  for (const name of fs.readdirSync(root)) {
    const p = path.join(root, name, 'project.json');
    if (!fs.existsSync(p)) continue;
    const project = readJsonFile(p, null);
    if (!project) continue;
    const stat = fs.statSync(p);
    out.push({
      id: project.id || name,
      title: project.brief && project.brief.title || name,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt || stat.mtime.toISOString(),
      theme: project.theme,
      locale: project.brief && project.brief.locale,
      durationSec: project.brief && project.brief.durationSec,
      scenes: (project.sceneIds || []).length,
      stage: project.pipeline && project.pipeline.stage,
      validationOk: project.validation ? project.validation.ok : null
    });
  }
  return out.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

function projectExists(id) {
  return fs.existsSync(projectPaths(id).project);
}

module.exports = { projectsRoot, projectPaths, slugify, newProjectId, writeJsonAtomic, readJsonFile, ensureDirs, cleanScenesDir, buildProject, saveBundle, loadBundle, listProjects, projectExists };
