'use strict';

const fs = require('fs');
const path = require('path');
const util = require('../util');
const themeLib = require('../theme');
const nodeRenderer = require('../render/node');
const frameMetrics = require('./frame-metrics');
const metricsLib = require('./metrics');
const cacheLib = require('../render/cache');
const i18n = require('../i18n');

function esc(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function findSceneAt(compiledScenes, time) {
  let cursor = 0;
  for (let i = 0; i < compiledScenes.length; i++) {
    const c = compiledScenes[i];
    if (time >= cursor && time < cursor + c.duration + 1e-6) return { scene: c, localT: Math.max(0, time - cursor), index: i, globalStart: cursor };
    cursor += c.duration;
  }
  const last = compiledScenes[compiledScenes.length - 1];
  return last ? { scene: last, localT: Math.max(0, last.duration - 0.1), index: compiledScenes.length - 1, globalStart: Math.max(0, cursor - last.duration) } : null;
}

function renderAt(compiledScenes, time, theme, locale, dims, cacheMap, imagesMap) {
  const hit = findSceneAt(compiledScenes, time);
  if (!hit) throw new Error('no scene at time ' + time);
  const key = hit.scene.sceneId;
  if (!cacheMap.has(key)) cacheMap.set(key, nodeRenderer.prepareSceneCache(hit.scene, theme, dims.width, dims.height, imagesMap ? imagesMap.get(key) : {}));
  const cache = cacheMap.get(key);
  const canvas = nodeRenderer.getCanvas(dims.width, dims.height);
  const ctx = canvas.getContext('2d');
  nodeRenderer.renderFrameToCanvas(ctx, hit.scene, hit.localT, cache.theme, locale, cache, dims);
  return { canvas, ctx, scene: hit.scene, localT: hit.localT, sceneIndex: hit.index, cache };
}

function writeStoryboardHtml(bundle, options) {
  const opts = options || {};
  const { project, brief, story, scenes } = bundle;
  const outPath = opts.outPath || path.join(require('../project').projectPaths(project.id).root, 'storyboard.html');
  const validation = opts.validation || project.validation || null;
  const chapterRows = (story && story.acts ? story.acts : []).map((act) => {
    const chs = (act.chapters || []).map((ch) => `<tr><td>${esc(ch.id)}</td><td>${esc(ch.title)}</td><td>${esc(ch.hook)}</td><td>${esc(ch.payoff)}</td><td>${esc((ch.sceneIds || []).join(', '))}</td><td>${esc(ch.durationSec || '')}s</td></tr>`).join('');
    return `<h3>${esc(act.title)} <span class="muted">(${esc(act.durationSec)}s)</span></h3><table><thead><tr><th>Chapter</th><th>Title</th><th>Hook</th><th>Payoff</th><th>Scenes</th><th>Duration</th></tr></thead><tbody>${chs}</tbody></table>`;
  }).join('');
  const sceneCards = (scenes || []).map((s) => {
    const cues = (s.text || []).slice(0, 12).map((c) => `<li><code>${esc(c.lang)}</code> ${esc(c.start.toFixed(1))}–${esc(c.end.toFixed(1))}s: ${esc(c.text)}</li>`).join('');
    const beats = (s.beats || []).map((b) => `<li><code>${esc(b.at.toFixed(1))}s</code> ${esc(b.kind)}: ${esc(b.action || b.description)} ${b.actor ? '(' + esc(b.actor) + ')' : ''} — ${esc(b.description)}</li>`).join('');
    const pres = (s.presentation || []).map((p) => `<li><code>${esc(p.at)}s</code> ${esc(p.type)} ${esc(p.title || p.text || p.label || '')}</li>`).join('');
    const cov = s.context && s.context.coverage ? `<p class="muted">Direction coverage: ${esc(s.context.coverage.covered)}/${esc(s.context.coverage.total)}</p>` : '';
    return `<section class="scene"><h3>${esc(s.id)} — ${esc(s.title)} <span class="muted">${esc(s.duration)}s · ${esc(s.setting)} · ${esc(s.archetype || '')}</span></h3>
      <p>${esc(s.summary || '')}</p>
      <div class="grid"><div><h4>Beats</h4><ul>${beats}</ul></div><div><h4>Text cues</h4><ul>${cues}</ul></div><div><h4>Presentation</h4><ul>${pres}</ul></div></div>${cov}</section>`;
  }).join('');
  const assumptions = (brief.assumptions || []).map((a) => `<li><b>${esc(a.field)}</b> = ${esc(typeof a.value === 'object' ? JSON.stringify(a.value) : a.value)} — ${esc(a.why)}</li>`).join('');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(brief.title)} — Storyboard</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#0b1020;color:#e9eefb;margin:0;padding:40px;line-height:1.5}h1,h2,h3,h4{font-family:Georgia,serif}h1{margin:0 0 4px}.muted{opacity:.65;font-weight:400;font-size:.85em}table{border-collapse:collapse;width:100%;margin:8px 0 22px;font-size:14px}th,td{border:1px solid #26304a;padding:6px 8px;text-align:left;vertical-align:top}th{background:#141d35}code{color:#7dd3fc}.scene{border:1px solid #26304a;border-radius:14px;padding:16px 20px;margin:16px 0;background:#101830}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}ul{margin:4px 0;padding-left:18px;font-size:13px}.badge{display:inline-block;padding:2px 8px;border-radius:999px;background:#1d2a4a;margin-right:6px;font-size:12px}a{color:#7dd3fc}.banner{padding:12px 16px;border-radius:10px;background:${validation && validation.ok ? '#0f3328' : '#3a1c24'};margin:14px 0}</style></head>
<body><p class="muted">StickStudio storyboard · silent film · 1920×1080 · ${esc(brief.fps)} fps</p>
<h1>${esc(brief.title)}</h1><p>${esc(brief.logline || '')}</p>
<p><span class="badge">${esc(brief.locale)}</span><span class="badge">${esc(brief.durationSec)}s</span><span class="badge">${esc(project.theme)}</span><span class="badge">audio: false</span><span class="badge">voice-over: false</span></p>
<div class="banner">Validation: ${validation ? (validation.ok ? 'PASS' : 'FAIL — ' + esc(validation.errors || 0) + ' errors') : 'not run'} · <a href="review/index.html">Review packet</a> · <a href="review/validation.json">validation.json</a></div>
<h2>Brief & assumptions</h2><ul>${assumptions}</ul>
<h2>Story</h2><p><b>Thesis:</b> ${esc(story && story.thesis || '')}</p><p><b>Throughline:</b> ${esc(story && story.throughline || '')}</p>${chapterRows}
<h2>Scenes</h2>${sceneCards}
<p class="muted">Generated by StickStudio. Storyboard is planning evidence; visual approval requires watching the encoded output.</p></body></html>`;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html);
  return outPath;
}

function selectSamples(compiledScenes, mode, previewSeconds) {
  const samples = [];
  const total = compiledScenes.reduce((s, c) => s + c.duration, 0);
  if (mode === 'preview') {
    const end = Math.min(total, previewSeconds || 20);
    const fractions = [0.03, 0.12, 0.26, 0.42, 0.58, 0.74, 0.9];
    for (const f of fractions) {
      const t = Math.round(Math.min(end - 0.3, Math.max(0.4, f * end)) * 100) / 100;
      if (t > 0 && !samples.some((x) => Math.abs(x.globalTime - t) < 0.25)) samples.push({ globalTime: t });
    }
  } else {
    let cursor = 0;
    for (const c of compiledScenes) {
      const local = Math.min(Math.max(0.5, c.duration * 0.5), Math.max(0.4, c.duration - 0.4));
      samples.push({ globalTime: Math.round((cursor + local) * 100) / 100, sceneId: c.sceneId });
      cursor += c.duration;
    }
  }
  return samples;
}

function writeReviewHtml(opts) {
  const { reviewDir, review, outputPath, contactSheet, keyframes } = opts;
  const rel = (p) => path.relative(reviewDir, p).replace(/\\/g, '/');
  const checks = review.validation && review.validation.checks ? review.validation.checks : {};
  const checkRows = Object.keys(checks).map((k) => {
    const c = checks[k];
    const ok = c.ok === null || c.ok === undefined ? 'not checked' : (c.ok ? 'PASS' : 'FAIL');
    return `<tr><td>${esc(k)}</td><td>${esc(ok)}</td><td><code>${esc(JSON.stringify(c)).slice(0, 220)}</code></td></tr>`;
  }).join('');
  const frameRows = (review.frames && review.frames.frames || []).map((f) => `<tr><td>${esc(f.t)}s</td><td>${esc(f.sceneId)}</td><td>${esc(f.meanLuma)}</td><td>${esc(f.contrastStd)}</td><td>${esc(f.activityRatio)}</td><td>${esc((f.issues || []).join(', ') || 'none')}</td></tr>`).join('');
  const keyImgs = (keyframes || []).map((k) => `<figure><img src="${esc(rel(k.path))}" alt="keyframe ${esc(k.sceneId)} ${esc(k.t)}s"><figcaption>${esc(k.sceneId)} · ${esc(k.t)}s</figcaption></figure>`).join('');
  const covScenes = review.contextCoverage ? review.contextCoverage.scenes.map((s) => `<tr><td>${esc(s.sceneId)}</td><td>${esc(s.covered)}/${esc(s.total)}</td><td>${esc(s.unmapped)}</td></tr>`).join('') : '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(review.projectTitle)} — ${esc(review.mode)} review</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#0b1020;color:#e9eefb;margin:0;padding:36px;line-height:1.5}h1,h2{font-family:Georgia,serif}.muted{opacity:.65}table{border-collapse:collapse;width:100%;font-size:13px;margin:8px 0 20px}th,td{border:1px solid #26304a;padding:6px 8px;text-align:left;vertical-align:top}th{background:#141d35}code{color:#7dd3fc;font-size:12px}video{width:100%;max-width:960px;border-radius:12px;border:1px solid #26304a;background:#000}img.sheet{width:100%;border-radius:12px;border:1px solid #26304a}figure{display:inline-block;width:31%;margin:1%;vertical-align:top}figure img{width:100%;border-radius:8px;border:1px solid #26304a}figcaption{font-size:12px;opacity:.7}.banner{padding:12px 16px;border-radius:10px;background:${review.validation && review.validation.ok ? '#0f3328' : '#3a1c24'};margin:12px 0}a{color:#7dd3fc}.note{background:#111c36;border:1px solid #26304a;border-radius:10px;padding:12px 16px;font-size:13px}</style></head>
<body><p class="muted">StickStudio review packet · ${esc(review.mode)} · ${esc(review.locale)} · ${esc(review.theme)}</p>
<h1>${esc(review.projectTitle)}</h1>
<p><span class="muted">${esc(review.output.durationSec)}s · ${esc(review.output.width)}×${esc(review.output.height)} · ${esc(review.output.fps)} fps · silent</span></p>
<div class="banner">Encoded output verification: ${review.output.verification && review.output.verification.ok ? 'PASS' : 'FAIL'} · Validation: ${review.validation && review.validation.ok ? 'PASS' : 'FAIL'} · Frame metrics issues: ${esc(review.frames && review.frames.issues ? review.frames.issues.length : 0)}</div>
<h2>Encoded output</h2><video controls preload="metadata" src="${esc(rel(outputPath))}"></video><p class="muted">File: <a href="${esc(rel(outputPath))}">${esc(path.basename(outputPath))}</a> · packet count ${esc(review.output.packetCount)}</p>
<h2>Contact sheet</h2><img class="sheet" src="${esc(rel(contactSheet))}" alt="contact sheet">
<h2>Frame metrics <span class="muted">(${esc(review.frames && review.frames.evaluation_mode || 'metadata_only')})</span></h2>
<table><thead><tr><th>t</th><th>Scene</th><th>Mean luma</th><th>Contrast std</th><th>Activity</th><th>Issues</th></tr></thead><tbody>${frameRows}</tbody></table>
<h2>Validation checks</h2><table><thead><tr><th>Check</th><th>Status</th><th>Detail</th></tr></thead><tbody>${checkRows}</tbody></table>
${covScenes ? `<h2>Context-guide coverage</h2><table><thead><tr><th>Scene</th><th>Covered</th><th>Unmapped</th></tr></thead><tbody>${covScenes}</tbody></table>` : ''}
<h2>Keyframes</h2><div>${keyImgs}</div>
<div class="note">${esc(review.honest_limits.join(' '))}</div>
<p><a href="../storyboard.html">Storyboard</a> · <a href="validation.json">validation.json</a> · <a href="${esc(rel(review.jsonPath || path.join(reviewDir, 'review.json')))}">review.json</a></p></body></html>`;
  const outPath = opts.htmlPath || path.join(reviewDir, 'review.html');
  fs.writeFileSync(outPath, html);
  return outPath;
}

function buildReviewPacket(opts) {
  const o = opts || {};
  const { project, brief, story, scenes, compiledScenes } = o;
  const locale = o.locale || brief.locale || 'en';
  const theme = themeLib.get(o.theme || brief.theme || project.theme);
  const mode = o.mode || (o.previewSeconds ? 'preview' : 'film');
  const prefix = o.artifactPrefix || mode;
  const reviewDir = o.reviewDir;
  const outputPath = o.outputPath;
  fs.mkdirSync(path.join(reviewDir, 'keyframes'), { recursive: true });
  const dims = { width: (project.render && project.render.width) || 1920, height: (project.render && project.render.height) || 1080 };
  const previewSeconds = mode === 'preview' ? (o.previewSeconds || 20) : null;
  const rawSamples = selectSamples(compiledScenes, mode, previewSeconds);
  const cacheMap = new Map();
  const imagesMap = o.images || new Map();
  const samples = [];
  for (let i = 0; i < rawSamples.length; i++) {
    const sample = rawSamples[i];
    const t = sample.globalTime;
    const rendered = renderAt(compiledScenes, t, theme, locale, dims, cacheMap, imagesMap);
    const image = rendered.canvas.data();
    const m = frameMetrics.analyzeFramePixels(image, dims.width, dims.height, { step: 4 });
    const keyPath = path.join(reviewDir, 'keyframes', prefix + '-' + String(i + 1).padStart(2, '0') + '-' + rendered.scene.sceneId + '.png');
    fs.writeFileSync(keyPath, rendered.canvas.toBuffer('image/png'));
    samples.push({
      t: Math.round(t * 100) / 100, sceneId: rendered.scene.sceneId, localT: Math.round(rendered.localT * 100) / 100,
      meanLuma: m.meanLuma, contrastStd: m.contrastStd, centerStd: m.centerStd, activityRatio: m.activityRatio,
      bottomSafeRatio: m.bottomSafeRatio, edgeRatio: m.edgeRatio, issues: m.issues, fingerprint: m.fingerprint, frameHash: m.frameHash, keyPath
    });
  }
  const allIssues = [];
  for (const s of samples) for (const issue of s.issues) allIssues.push({ t: s.t, sceneId: s.sceneId, issue });
  const avg = (key) => samples.length ? Math.round((samples.reduce((sum, s) => sum + s[key], 0) / samples.length) * 100) / 100 : 0;
  const framesSummary = {
    evaluation_mode: 'metadata_and_frames',
    ok: allIssues.length === 0,
    frames: samples,
    issues: allIssues,
    summary: {
      frameCount: samples.length,
      meanLuma: avg('meanLuma'),
      meanContrast: avg('contrastStd'),
      meanActivity: avg('activityRatio'),
      distinctFrameHashes: new Set(samples.map((s) => s.frameHash)).size
    }
  };
  // Contact sheet
  const cols = Math.min(4, samples.length || 1);
  const rows = Math.ceil(samples.length / cols);
  const tileW = 480;
  const tileH = Math.round((tileW * dims.height) / dims.width);
  const sheetCanvas = nodeRenderer.getCanvas(cols * tileW, rows * (tileH + 34));
  const sheetCtx = sheetCanvas.getContext('2d');
  sheetCtx.fillStyle = theme.palette.bg || '#0b1020';
  sheetCtx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const cx = (i % cols) * tileW;
    const cy = Math.floor(i / cols) * (tileH + 34);
    try { sheetCtx.drawImage(s.keyPath, cx, cy, tileW, tileH); } catch (e) { /* ignore */ }
    sheetCtx.fillStyle = 'rgba(4,8,18,0.82)';
    sheetCtx.fillRect(cx, cy + tileH, tileW, 34);
    sheetCtx.fillStyle = '#ffffff';
    sheetCtx.font = '16px "SS-Body"';
    sheetCtx.textBaseline = 'middle';
    sheetCtx.fillText(s.sceneId + '  ·  ' + s.t.toFixed(1) + 's  ·  L' + s.meanLuma.toFixed(0) + ' C' + s.contrastStd.toFixed(0), cx + 10, cy + tileH + 17);
  }
  const contactSheet = path.join(reviewDir, prefix + '-contact-sheet.png');
  fs.writeFileSync(contactSheet, sheetCanvas.toBuffer('image/png'));

  // Metadata critic per scene
  const metadata = compiledScenes.map((c) => metricsLib.metadataCritique(c, { theme: theme.id }));
  const metadataIssues = metadata.flatMap((m) => (m.issues || []).map((x) => Object.assign({ sceneId: m.sceneId }, x)));
  const contextCoverage = project.contextGuide || (compiledScenes[0] && compiledScenes[0].context) ? {
    guide: Boolean(project.contextGuide),
    scenes: compiledScenes.map((c) => ({ sceneId: c.sceneId, covered: c.context && c.context.coverage ? c.context.coverage.covered : 0, total: c.context && c.context.coverage ? c.context.coverage.total : 0, unmapped: c.context && c.context.coverage ? c.context.coverage.unmapped : 0 }))
  } : null;
  const verification = o.renderResult && o.renderResult.verification ? o.renderResult.verification : null;
  const review = {
    schemaVersion: 1,
    evaluation_mode: 'metadata_and_frames',
    projectId: project.id,
    projectTitle: brief.title,
    mode,
    locale,
    theme: theme.id,
    generatedAt: new Date().toISOString(),
    output: {
      path: outputPath,
      durationSec: o.renderResult ? o.renderResult.durationSec : (previewSeconds || null),
      width: dims.width, height: dims.height, fps: (project.render && project.render.fps) || 30,
      packetCount: verification && verification.info ? verification.info.packetCount : null,
      verification: verification ? { ok: verification.ok, errors: verification.errors, info: verification.info } : { ok: null, not_checked: true }
    },
    validation: o.validation ? { ok: o.validation.ok, errors: o.validation.errors, warnings: o.validation.warnings, summary: o.validation.summary, checks: o.validation.checks } : (project.validation || null),
    frames: framesSummary,
    metadata: { evaluation_mode: 'metadata_only', scenes: metadata, issues: metadataIssues, note: 'Metadata critique checks geometry, bounds, vector safety, and asset presence only.' },
    contextCoverage,
    directionChoices: project.directions || [],
    honest_limits: [
      'Frame metrics are deterministic pixel statistics over sampled frames; they are not a claim of aesthetic approval.',
      'The implementation agent could not view images directly; human review of the contact sheet, keyframes, and encoded video is required for visual acceptance.',
      'ffprobe verification confirms container/codec/packet counts and absence of audio; it does not judge story quality.'
    ],
    artifacts: {}
  };
  const jsonPath = path.join(reviewDir, prefix + '-review.json');
  const htmlPath = path.join(reviewDir, prefix + '-review.html');
  review.jsonPath = jsonPath;
  review.artifacts = { contactSheet, keyframes: samples.map((s) => s.keyPath), reviewJson: jsonPath, reviewHtml: htmlPath, metrics: path.join(reviewDir, prefix + '-metrics.json') };
  fs.writeFileSync(path.join(reviewDir, prefix + '-metrics.json'), JSON.stringify({ evaluation_mode: 'metadata_and_frames', frames: framesSummary, metadata: review.metadata, generatedAt: review.generatedAt }, null, 2));
  fs.writeFileSync(jsonPath, JSON.stringify(review, null, 2));
  writeReviewHtml({ reviewDir, review, outputPath, contactSheet, keyframes: samples.map((s) => ({ path: s.keyPath, sceneId: s.sceneId, t: s.t })), htmlPath });
  writeLandingReview(reviewDir, project);
  return { dir: reviewDir, reviewJson: jsonPath, reviewHtml: htmlPath, contactSheet, keyframes: samples.map((s) => s.keyPath), metrics: review.artifacts.metrics, review };
}

function writeLandingReview(reviewDir, project) {
  const links = [];
  const files = fs.existsSync(reviewDir) ? fs.readdirSync(reviewDir).filter((f) => /^(preview|film)(-[a-z]{2})?-review\.html$/.test(f)).sort() : [];
  for (const f of files) {
    const label = f.replace(/-review\.html$/, '').replace(/-/g, ' ');
    links.push('<li><a href="' + f + '">' + label.charAt(0).toUpperCase() + label.slice(1) + ' review</a> — contact sheet, sampled frame metrics, verification</li>');
  }
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(project.brief && project.brief.title || project.id)} — Review</title><style>body{font-family:system-ui,sans-serif;background:#0b1020;color:#e9eefb;padding:40px;line-height:1.6}a{color:#7dd3fc}code{color:#7dd3fc}</style></head><body><h1>Review packet — ${esc(project.brief && project.brief.title || project.id)}</h1><ul>${links.join('')}<li><a href="validation.json">validation.json</a> — automated gate report</li><li><a href="../storyboard.html">storyboard.html</a> — story, beats, cues, coverage</li></ul><p style="opacity:.7">Technical gates and sampled frame metrics are evidence, not visual approval. Watch the encoded MP4 and inspect the contact sheets before accepting the film.</p></body></html>`;
  fs.writeFileSync(path.join(reviewDir, 'index.html'), html);
}

module.exports = { esc, findSceneAt, renderAt, writeStoryboardHtml, buildReviewPacket, writeLandingReview, selectSamples };
