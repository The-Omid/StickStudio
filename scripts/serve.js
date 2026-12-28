'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const root = path.resolve(__dirname, '..');
const StickStudio = require(path.join(root, 'index.js'));
const core = StickStudio.studio;
const video = StickStudio.video;
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';

const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.miobject': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.bmp': 'image/bmp', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8'
};

const jobs = {};
let jobSeq = 0;

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type || 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
  res.end(body);
}
function sendJson(res, status, obj) { send(res, status, JSON.stringify(obj), 'application/json; charset=utf-8'); }

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 4 * 1024 * 1024) { reject(new Error('body_too_large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try { resolve(JSON.parse(text)); } catch (e) { reject(new Error('invalid_json')); }
    });
    req.on('error', reject);
  });
}

function startJob(label, args) {
  const id = 'job-' + (++jobSeq) + '-' + Date.now().toString(36);
  const job = { id, label, status: 'running', startedAt: new Date().toISOString(), output: '', error: '', result: null, args };
  jobs[id] = job;
  const cli = path.join(root, 'scripts', 'studio.js');
  const child = spawn(process.execPath, [cli].concat(args, ['--json']), { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => { out += d.toString('utf8'); if (out.length > 2 * 1024 * 1024) out = out.slice(-1024 * 1024); });
  child.stderr.on('data', (d) => { err += d.toString('utf8'); if (err.length > 200000) err = err.slice(-100000); });
  child.on('close', (code) => {
    job.output = out;
    job.error = err;
    job.code = code;
    job.status = code === 0 ? 'done' : 'failed';
    job.finishedAt = new Date().toISOString();
    let parsed = null;
    try { parsed = JSON.parse(out.trim()); } catch (e) {
      const idx = out.lastIndexOf('\n{');
      if (idx !== -1) { try { parsed = JSON.parse(out.slice(idx + 1)); } catch (e2) { /* ignore */ } }
    }
    job.result = parsed || { rawOutput: out.slice(-2000), stderr: err.slice(-2000), exitCode: code };
  });
  return job;
}

function projectPayload(id) {
  const bundle = core.load(id);
  const { project, brief, story, scenes } = bundle;
  const fps = (project.render && project.render.fps) || 30;
  const width = (project.render && project.render.width) || 1920;
  const height = (project.render && project.render.height) || 1080;
  let compiledScenes = [];
  try { compiledScenes = video.scene.compile.compileScenes(scenes, { fps, width, height, assetsBase: bundle.paths.root }); } catch (error) { compiledScenes = []; }
  const relUrl = (p) => p && fs.existsSync(p) ? '/projects/' + id + '/' + path.relative(bundle.paths.root, p).replace(/\\/g, '/') : null;
  const reviewFiles = {};
  if (fs.existsSync(bundle.paths.reviewDir)) {
    for (const f of fs.readdirSync(bundle.paths.reviewDir)) reviewFiles[f] = relUrl(path.join(bundle.paths.reviewDir, f));
  }
  return {
    id,
    project,
    brief,
    story,
    scenes,
    sceneSummaries: scenes.map((s) => ({ id: s.id, title: s.title, chapterId: s.chapterId, chapterTitle: s.chapterTitle, duration: s.duration, summary: s.summary, setting: s.setting, mode: s.mode, textless: s.textless, context: s.context && s.context.coverage ? { coverage: s.context.coverage } : null })),
    compiledScenes,
    mode: project.mode || brief.mode || null,
    features: project.features || brief.features || null,
    inputType: project.inputType || brief.inputType || null,
    assets: (project.assets || []).map((a) => Object.assign({}, a, { url: relUrl(path.join(bundle.paths.root, a.file)) })),
    theme: project.theme || brief.theme,
    activeLocale: project.activeLocale || brief.locale,
    locales: [brief.locale].concat(brief.secondaryLocale ? [brief.secondaryLocale] : []),
    validation: project.validation || null,
    pipeline: project.pipeline || null,
    directions: project.directions || [],
    contextGuide: project.contextGuide ? { scenes: (project.contextGuide.scenes || []).length, durationSec: project.contextGuide.durationSec, reconciliation: project.contextGuide.reconciliation || null } : null,
    outputs: {
      preview: project.pipeline && project.pipeline.preview ? Object.assign({ url: relUrl(project.pipeline.preview.output) }, project.pipeline.preview) : null,
      film: project.pipeline && project.pipeline.film ? Object.assign({ url: relUrl(project.pipeline.film.output) }, project.pipeline.film) : null
    },
    review: {
      index: relUrl(path.join(bundle.paths.reviewDir, 'index.html')),
      preview: relUrl(path.join(bundle.paths.reviewDir, 'preview-review.html')),
      film: relUrl(path.join(bundle.paths.reviewDir, 'film-review.html')),
      validation: relUrl(path.join(bundle.paths.reviewDir, 'validation.json')),
      files: reviewFiles
    },
    storyboard: relUrl(bundle.paths.storyboard)
  };
}

async function handleApi(req, res, pathname) {
  if (req.method === 'POST') {
    let body;
    try { body = await readBody(req); } catch (error) { return sendJson(res, 400, { ok: false, error: error.message }); }
    try {
      if (pathname === '/api/create') {
        const opts = {
          prompt: body.prompt, context: body.context, contextPath: body.contextPath, auto: Boolean(body.auto),
          locale: body.locale || body.lang, durationSec: body.durationSec !== undefined ? body.durationSec : body.duration,
          stylePack: body.stylePack || body.style || body.theme, audience: body.audience, title: body.title, id: body.id, mock: true,
          mode: body.mode, features: body.features, captions: body.captions, popups: body.popups, bubbles: body.bubbles, text: body.text, chrome: body.chrome,
          noCaptions: body.noCaptions, noPopups: body.noPopups, noBubbles: body.noBubbles, noText: body.noText,
          narration: body.narration, narrationPath: body.narrationPath, sourcePath: body.sourcePath,
          director: body.director, directorPath: body.directorPath, allowNetwork: body.allowNetwork !== false,
          format: body.format || body.ratio, orientation: body.orientation, audio: body.audio, sound: body.sound, silent: body.silent, noAudio: body.noAudio
        };
        if (opts.durationSec !== undefined) opts.durationSec = core.parseDurationOption(opts.durationSec);
        const result = await core.create(opts);
        return sendJson(res, 200, result);
      }
      if (pathname === '/api/answer') {
        const result = await core.answer(body.id, body.answers || {}, { auto: Boolean(body.auto), mock: true });
        return sendJson(res, 200, result);
      }
      if (pathname === '/api/confirm') {
        const result = await core.confirmBrief(body.id, body.edits || {}, { auto: Boolean(body.auto) });
        if (body.plan) {
          const plan = await core.planProject(body.id, { auto: true, mock: body.mock === undefined ? true : body.mock, allowNetwork: body.allowNetwork !== false });
          return sendJson(res, 200, Object.assign({}, result, { plan: { ok: plan.ok, scenes: plan.scenesCount, durationSec: plan.durationSec, validation: plan.validation } }));
        }
        return sendJson(res, 200, result);
      }
      if (pathname === '/api/plan') {
        const plan = await core.planProject(body.id, { auto: true, mock: body.mock === undefined ? true : body.mock, allowNetwork: body.allowNetwork !== false });
        return sendJson(res, 200, { ok: plan.ok, projectId: body.id, scenes: plan.scenesCount, durationSec: plan.durationSec, validation: plan.validation });
      }
      if (pathname === '/api/preview') {
        const args = ['preview', body.id, '--seconds', String(body.seconds || 20), '--accept', '--workers', String(body.workers || 1)];
        args.push('--preset', body.preset || 'ultrafast');
        if (body.locale) args.push('--lang', body.locale);
        if (body.format || body.ratio) args.push('--format', String(body.format || body.ratio));
        if (body.audio === false || body.silent) args.push('--no-audio');
        const job = startJob('preview', args);
        return sendJson(res, 200, { ok: true, jobId: job.id });
      }
      if (pathname === '/api/render') {
        const args = ['render', body.id, '--auto', '--workers', String(body.workers || 4)];
        if (body.locale) args.push('--lang', body.locale);
        if (body.preset) args.push('--preset', body.preset);
        if (body.format || body.ratio) args.push('--format', String(body.format || body.ratio));
        if (body.audio === false || body.silent) args.push('--no-audio');
        const job = startJob('render', args);
        return sendJson(res, 200, { ok: true, jobId: job.id });
      }
      if (pathname === '/api/compose') {
        const result = await core.compose(body.script || body.director, Object.assign({
          id: body.id, title: body.title, locale: body.locale || body.lang, stylePack: body.stylePack || body.style || body.theme,
          auto: body.auto !== false, mock: true, allowNetwork: body.allowNetwork !== false,
          format: body.format || body.ratio, audio: body.audio, sound: body.sound, silent: body.silent, noAudio: body.noAudio
        }, body.options || {}));
        return sendJson(res, 200, result);
      }
      if (pathname === '/api/scene/save') {
        const result = await core.saveSceneRevision(body.id, body.sceneId, body.scene, { force: Boolean(body.force), locale: body.locale });
        return sendJson(res, 200, result);
      }
      if (pathname === '/api/scene/edit') {
        const result = await core.applySceneEdit(body.id, body.sceneId, body.operations || body.op, { force: Boolean(body.force), locale: body.locale });
        return sendJson(res, 200, result);
      }
      if (pathname === '/api/asset/add') {
        const result = await core.addAsset(body.id, body);
        return sendJson(res, 200, result);
      }
      if (pathname === '/api/localize') {
        const r = await core.localize(body.id, { locale: body.locale });
        return sendJson(res, 200, r);
      }
      if (pathname === '/api/regenerate-scene') {
        const r = await core.regenerateScene(body.id, body.sceneId, { render: false });
        return sendJson(res, 200, r);
      }
      return sendJson(res, 404, { ok: false, error: 'unknown_api' });
    } catch (error) {
      return sendJson(res, 500, { ok: false, error: String(error.message || error), code: error.code || null });
    }
  }
  // GET
  try {
    if (pathname === '/api/health') return sendJson(res, 200, { ok: true, version: StickStudio.version, renderer: 'node-canvas', audio: false });
    if (pathname === '/api/projects') return sendJson(res, 200, { ok: true, projects: core.list() });
    if (pathname === '/api/themes') return sendJson(res, 200, { ok: true, themes: video.theme.list().map((id) => { const t = video.theme.get(id); return { id, name: t.name, description: t.description }; }) });
    if (pathname === '/api/fonts') {
      const customFonts = require('../src/video/custom-fonts');
      return sendJson(res, 200, {
        ok: true,
        folder: 'assets/fonts/custom',
        fonts: customFonts.scanCustomFonts().map((f) => ({ name: f.name, file: f.file, weight: f.weight, style: f.style, locale: f.locale, url: '/assets/fonts/custom/' + encodeURIComponent(f.file) }))
      });
    }
    const mProj = pathname.match(/^\/api\/project\/([^/]+)$/);
    if (mProj) return sendJson(res, 200, Object.assign({ ok: true }, projectPayload(decodeURIComponent(mProj[1]))));
    const mJob = pathname.match(/^\/api\/job\/([^/]+)$/);
    if (mJob) { const job = jobs[mJob[1]]; return job ? sendJson(res, 200, { ok: true, job }) : sendJson(res, 404, { ok: false, error: 'job_not_found' }); }
    const mStatus = pathname.match(/^\/api\/status\/([^/]+)$/);
    if (mStatus) return sendJson(res, 200, { ok: true, status: core.status(decodeURIComponent(mStatus[1])) });
    return sendJson(res, 404, { ok: false, error: 'unknown_api' });
  } catch (error) {
    return sendJson(res, 500, { ok: false, error: String(error.message || error) });
  }
}

const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://' + (req.headers.host || 'localhost')).pathname); }
  catch (error) { return send(res, 400, 'Bad request'); }
  if (pathname.startsWith('/api/')) return handleApi(req, res, pathname);
  if (pathname === '/studio') pathname = '/studio.html';
  if (pathname.endsWith('/')) pathname += 'index.html';
  const filePath = path.resolve(root, '.' + pathname);
  if (filePath !== root && !filePath.startsWith(root + path.sep)) return send(res, 403, 'Forbidden');
  fs.stat(filePath, (statError, stats) => {
    if (statError) return send(res, 404, 'Not found');
    const finalPath = stats.isDirectory() ? path.join(filePath, 'index.html') : filePath;
    fs.readFile(finalPath, (readError, data) => {
      if (readError) return send(res, 404, 'Not found');
      const type = mimeTypes[path.extname(finalPath).toLowerCase()] || 'application/octet-stream';
      const headers = { 'Content-Type': type, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' };
      if (finalPath.endsWith('.mp4')) { headers['Accept-Ranges'] = 'bytes'; }
      res.writeHead(200, headers);
      res.end(data);
    });
  });
});

if (require.main === module) {
  server.listen(port, host, () => {
    console.log('StickStudio running at http://' + host + ':' + port + '/');
    console.log('Wizard studio: http://' + host + ':' + port + '/studio');
  });
}

module.exports = { server };
