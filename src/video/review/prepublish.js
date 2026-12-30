'use strict';

// Pre-publish report: originality question, stillness, repetition/sameness,
// safety, creator contribution record, licenses, honest title/thumbnail and
// platform reminders. Advisory only — it never claims to guarantee
// monetization or legal safety.

const fs = require('fs');
const path = require('path');
const projectLib = require('../project');
const compile = require('../scene/compile');
const validate = require('../validate');
const contentChecks = require('./content-checks');
const sameness = require('./sameness');
const describeScene = require('./describe-scene');
const licenses = require('../licenses');
const storyShapes = require('../story-shapes');
const castLib = require('../rig/cast');

function esc(v) {
  return String(v === undefined || v === null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function collectContribution(brief) {
  const b = brief || {};
  const c = b.contribution && typeof b.contribution === 'object' ? b.contribution : {};
  const pick = (key, alt) => c[key] !== undefined ? c[key] : b[alt];
  const out = {
    angle: pick('angle', 'angle') || b.perspective || '',
    research: Array.isArray(pick('research', 'research')) ? pick('research', 'research') : (pick('research', 'research') ? [pick('research', 'research')] : []),
    sources: Array.isArray(pick('sources', 'sources')) ? pick('sources', 'sources') : (Array.isArray(b.sourceFacts) ? b.sourceFacts : []),
    editorialDecisions: Array.isArray(pick('editorialDecisions', 'editorialDecisions')) ? pick('editorialDecisions', 'editorialDecisions') : (Array.isArray(b.editorialDecisions) ? b.editorialDecisions : []),
    personalPerspective: pick('personalPerspective', 'personalPerspective') || b.perspective || ''
  };
  const missing = [];
  if (!String(out.angle).trim()) missing.push('angle');
  if (!out.sources.length) missing.push('sources');
  if (!out.editorialDecisions.length) missing.push('editorialDecisions');
  return { record: out, missing };
}

function collectAssetLicenses(bundle, theme) {
  const out = [];
  for (const asset of (bundle.project && bundle.project.assets) || []) out.push({ id: asset.id, file: asset.file, license: asset.license || null, creator: asset.creator || null, sourceUrl: asset.sourceUrl || null });
  for (const scene of bundle.scenes || []) {
    for (const asset of scene.assets || []) {
      if (!out.some((x) => x.id === asset.id)) out.push({ id: asset.id, file: asset.file, license: asset.license || null, creator: asset.creator || null, sourceUrl: asset.sourceUrl || null });
    }
  }
  for (const attr of (bundle.project && bundle.project.attributions) || []) out.push({ id: attr.propId || attr.id || 'icon', license: attr.license || 'CC BY 4.0', attribution: attr.attribution || null, source: attr.source || null });
  const fonts = ((theme && theme.typography && theme.typography.fonts) || {});
  const fontNames = new Set();
  for (const role of Object.keys(fonts)) for (const loc of Object.keys(fonts[role] || {})) fontNames.add(fonts[role][loc]);
  const customDir = path.join(__dirname, '..', '..', '..', 'assets', 'fonts', 'custom');
  let customFonts = [];
  try { customFonts = fs.existsSync(customDir) ? fs.readdirSync(customDir).filter((f) => /\.(ttf|otf|woff2?)$/i.test(f)) : []; } catch (e) { customFonts = []; }
  return {
    bundled: licenses.list(),
    projectAssets: out,
    fontsUsed: Array.from(fontNames),
    customFonts,
    unknownLicenses: out.filter((a) => !a.license),
    note: 'Every bundled font is OFL and the icon set is CC BY 4.0 (attributed). All characters, sets, props and samples are original to this project. Verify licenses for any imported asset or custom font before publishing.'
  };
}

function buildPrepublishReport(id, options) {
  const opts = options || {};
  const bundle = projectLib.loadBundle(id);
  const { project, brief, story, scenes } = bundle;
  const locale = project.activeLocale || (brief && brief.locale) || 'en';
  const themeId = project.theme || (brief && brief.theme) || 'midnight-glass';
  const dims = { width: (project.render && project.render.width) || 1920, height: (project.render && project.render.height) || 1080 };
  const compiled = compile.compileScenes(scenes, { fps: (project.render && project.render.fps) || 30, width: dims.width, height: dims.height, assetsBase: bundle.paths.root });
  const validation = validate.validateProject({ brief, theme: themeId, story, contextGuide: project.contextGuide || bundle.guide }, compiled, { theme: themeId, locales: [locale], strictCoverage: false });
  const stillness = contentChecks.stillnessReport(compiled, { maxGap: opts.maxGap });
  const safety = contentChecks.safetyReview(scenes, { title: (brief && brief.title) || project.storyTitle });
  const same = sameness.samenessReport(bundle, { projectsRoot: projectLib.projectsRoot() });
  const contribution = collectContribution(brief);
  const assetLicenses = collectAssetLicenses(bundle, require('../theme').get(themeId));
  const descriptions = compiled.map((c) => ({ sceneId: c.sceneId, text: describeScene.describeCompiledSceneText(c, { locale }) }));
  const shape = storyShapes.get((brief && brief.storyShape) || (story && story.storyShape)) || storyShapes.choose([(brief && brief.title), (brief && brief.topic), (story && story.thesis)].filter(Boolean).join(' '));
  const castUsed = Array.from(new Set(scenes.flatMap((s) => (s.actors || []).map((a) => a.castId || a.id))));
  const warnings = [];
  const errors = [];
  for (const w of stillness.warnings) warnings.push(w);
  for (const w of same.warnings) warnings.push(w);
  for (const w of safety.warnings) warnings.push(w);
  for (const e of safety.errors) errors.push(e);
  for (const m of contribution.missing) warnings.push({ code: 'contribution_missing', severity: 'warning', field: m, message: 'Creator contribution record is missing "' + m + '". Add your own angle, sources and editorial decisions instead of publishing an auto-generated episode unchanged.' });
  for (const a of assetLicenses.unknownLicenses) warnings.push({ code: 'asset_license_unknown', severity: 'warning', assetId: a.id, message: 'Imported asset has no license recorded; verify commercial use or remove it.' });
  const firstScene = compiled[0];
  const originalQuestion = 'Without my channel name, why would someone choose this over ten similar videos?';
  const report = {
    schemaVersion: 1,
    projectId: id,
    title: (brief && brief.title) || '',
    locale,
    theme: themeId,
    generatedAt: new Date().toISOString(),
    evaluation_mode: 'metadata_and_frames_planning',
    disclaimer: 'These checks warn and explain; they never guarantee monetization, policy compliance or legal safety. Visual quality is awaiting human review.',
    originalityQuestion: originalQuestion,
    originality: {
      question: originalQuestion,
      storyShape: shape.id,
      storyShapeLabel: shape.label,
      uniqueAngleNow: Boolean(String(contribution.record.angle || '').trim()),
      castUsed,
      sets: Array.from(new Set(scenes.map((s) => s.setting || 'stage'))),
      distinctStructure: same.matches.filter((m) => m.flags.some((f) => f.dimension === 'structure')).length === 0,
      checklist: [
        'State your own angle in the creator contribution record.',
        'Cite sources for factual claims; never present guesses as facts.',
        'Vary the opening image, sets, shot order and ending from your previous uploads.',
        'Make motion serve the story (on-the-word reveals, actions, prop participation).',
        'Ensure the title and thumbnail honestly describe the video.'
      ]
    },
    contribution: contribution.record,
    contributionMissing: contribution.missing,
    stillness,
    sameness: same,
    safety,
    sensitiveTopics: safety.findings,
    honestTitleThumbnail: {
      title: (brief && brief.title) || '',
      clickbaitWarnings: safety.warnings.filter((w) => w.category === 'honest-title'),
      checks: ['Title matches the actual content', 'Thumbnail uses an original frame/character from this video', 'No misleading numbers or promises', 'Text on the thumbnail is legible and not copied from another channel']
    },
    assetLicenses,
    madeForKidsReminder: 'Set the "made for kids" audience setting truthfully in YouTube Studio; it changes features and ads.',
    aiDisclosureReminder: 'If the video includes realistic AI-generated or altered material, disclose it truthfully using the platform disclosure tool. This project uses procedural Canvas2D animation and optional text-only JSON planning; it does not generate realistic images or video.',
    storyboard: {
      storyShape: shape.id,
      beats: shape.beats,
      descriptions,
      cast: castUsed.map((c) => { const member = castLib.resolve(c); return { id: c, name: member.name, ageGroup: member.ageGroup, signature: member.signature }; })
    },
    validation: { ok: validation.ok, errors: validation.errors, warnings: validation.warnings, summary: validation.summary },
    warnings,
    errors,
    ok: errors.length === 0
  };
  return report;
}

function writePrepublishReport(report, reviewDir) {
  fs.mkdirSync(reviewDir, { recursive: true });
  const jsonPath = path.join(reviewDir, 'prepublish.json');
  const htmlPath = path.join(reviewDir, 'prepublish.html');
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  const rows = (list) => (list || []).map((x) => '<li>' + esc(typeof x === 'string' ? x : (x.message || JSON.stringify(x))) + '</li>').join('') || '<li class="muted">None</li>';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(report.title)} — Pre-publish report</title>
<style>body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#0d1424;color:#eef2fb;margin:0;padding:36px;line-height:1.5}h1,h2{font-family:Georgia,serif}section{border:1px solid #26304a;border-radius:12px;padding:14px 18px;margin:14px 0;background:#121b30}.muted{opacity:.65}li{margin:3px 0}.bad{color:#ffb4a8}.warn{color:#ffd88a}.ok{color:#a9e8c0}code{color:#8fd3ff}.big{font-size:1.15em;font-weight:700}.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:800px){.grid{grid-template-columns:1fr}}</style></head>
<body><p class="muted">StickStudio pre-publish report · advisory only · never a guarantee of monetization or legal safety</p>
<h1>${esc(report.title)}</h1>
<p class="warn">${esc(report.disclaimer)}</p>
<div class="grid">
<section><h2>Originality question</h2><p class="big">${esc(report.originality.question)}</p><ul>${rows(report.originality.checklist)}</ul><p>Story shape: <b>${esc(report.originality.storyShape)}</b> · Cast: ${esc(report.originality.castUsed.join(', '))} · Sets: ${esc(report.originality.sets.join(', '))}</p></section>
<section><h2>Creator contribution</h2><p><b>Angle:</b> ${esc(report.contribution.angle || 'missing')}</p><p><b>Research:</b> ${esc((report.contribution.research || []).join('; ') || 'none')}</p><p><b>Sources:</b> ${esc((report.contribution.sources || []).join('; ') || 'missing')}</p><p><b>Editorial decisions:</b> ${esc((report.contribution.editorialDecisions || []).join('; ') || 'missing')}</p></section>
<section><h2>Stillness</h2><p>Longest still stretch: <b>${esc(report.stillness.longestStillSec)}s</b> (warn above ${esc(report.stillness.maxGapSec)}s; camera drift/filters do not count)</p><ul class="${report.stillness.ok ? 'ok' : 'warn'}">${rows(report.stillness.warnings)}</ul></section>
<section><h2>Repetition / sameness</h2><p>Compared with ${esc(report.sameness.checkedProjects)} previous project(s).</p><ul class="${report.sameness.ok ? 'ok' : 'warn'}">${rows(report.sameness.warnings)}</ul></section>
<section><h2>Safety / sensitive topics</h2><p>${esc(report.safety.safeDefaults)}</p><ul class="${report.safety.ok ? 'ok' : 'bad'}">${rows(report.safety.findings)}</ul></section>
<section><h2>Honest title & thumbnail</h2><p>Title: <b>${esc(report.honestTitleThumbnail.title)}</b></p><ul>${rows(report.honestTitleThumbnail.checks)}</ul></section>
<section><h2>Asset licenses</h2><ul>${rows(report.assetLicenses.bundled.map((b) => b.name + ' — ' + b.license + ' — ' + b.source))}${rows(report.assetLicenses.projectAssets.map((a) => a.id + ' — ' + (a.license || 'UNKNOWN LICENSE'))) }</ul><p class="muted">${esc(report.assetLicenses.note)}</p></section>
</div>
<section><h2>Platform reminders</h2><p><b>Made for kids:</b> ${esc(report.madeForKidsReminder)}</p><p><b>AI disclosure:</b> ${esc(report.aiDisclosureReminder)}</p></section>
<section><h2>Warnings (${esc(report.warnings.length)}) & errors (${esc(report.errors.length)})</h2><ul class="warn">${rows(report.warnings)}</ul><ul class="bad">${rows(report.errors)}</ul></section>
<section><h2>Scene descriptions (check intent without seeing)</h2>${report.storyboard.descriptions.map((d) => '<pre style="white-space:pre-wrap;font-size:12px">' + esc(d.text) + '</pre>').join('')}</section>
<p class="muted">Generated by StickStudio. Automated checks are evidence, not approval; watch the output and use your own judgment.</p></body></html>`;
  fs.writeFileSync(htmlPath, html);
  return { jsonPath, htmlPath };
}

module.exports = { buildPrepublishReport, writePrepublishReport, collectContribution, collectAssetLicenses };
