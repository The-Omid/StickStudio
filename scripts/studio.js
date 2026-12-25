#!/usr/bin/env node
'use strict';

const path = require('path');
const fs = require('fs');
const readline = require('readline');
const root = path.resolve(__dirname, '..');
const StickStudio = require(path.join(root, 'index.js'));
const core = StickStudio.studio;
const parse = StickStudio.video.context.parse;

const VALUE_FLAGS = new Set(['context', 'lang', 'locale', 'duration', 'style', 'theme', 'audience', 'tone', 'title', 'id', 'set', 'seconds', 'workers', 'preset', 'crf', 'output', 'frames', 'mock', 'logline', 'prompt', 'owner']);
const BOOL_FLAGS = new Set(['auto', 'json', 'yes', 'accept', 'preview', 'force', 'help', 'version', 'no-cache', 'render-preview', 'render', 'mock']);

function parseArgs(argv) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      let key = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
      let value = eq === -1 ? undefined : arg.slice(eq + 1);
      if (BOOL_FLAGS.has(key) && value === undefined) { flags[key] = true; continue; }
      if (VALUE_FLAGS.has(key) || !BOOL_FLAGS.has(key)) {
        if (value === undefined) {
          const next = argv[i + 1];
          if (next !== undefined && !next.startsWith('--')) { value = next; i++; }
          else value = true;
        }
        flags[key] = value;
        continue;
      }
      flags[key] = true;
    } else if (arg === '-h') flags.help = true;
    else if (arg === '-v') flags.version = true;
    else pos.push(arg);
  }
  return { flags, pos };
}

function out(obj, flags) {
  if (flags && flags.json) console.log(JSON.stringify(obj, null, 2));
  else if (typeof obj === 'string') console.log(obj);
  else console.log(JSON.stringify(obj, null, 2));
}

function createRl() {
  return readline.createInterface({ input: process.stdin, output: process.stdout });
}

async function ask(rl, promptText) {
  return new Promise((resolve) => rl.question(promptText, (a) => resolve(a)));
}

function printBrief(brief) {
  const b = core.briefSummary(brief);
  console.log('Brief — ' + b.title);
  console.log('  Logline: ' + b.logline);
  console.log('  Language: ' + b.language + ' · Duration: ' + b.duration + ' (' + b.durationSec + 's) · ' + b.fps + ' fps · ' + b.ratio + ' · silent');
  console.log('  Audience: ' + b.audience + ' · Tone: ' + b.tone + ' · Style: ' + b.style);
  if (b.assumptions && b.assumptions.length) {
    console.log('  Assumptions:');
    for (const a of b.assumptions) console.log('   - ' + a.field + ' = ' + (typeof a.value === 'object' ? JSON.stringify(a.value) : a.value) + ' (' + a.why + ')');
  }
  console.log('  Approved: ' + b.approved);
}

function printQuestions(qs) {
  console.log('Questions:');
  for (const q of qs) {
    console.log('  [' + q.id + '] ' + q.prompt + ' (default: ' + q.default + ')');
    for (const opt of q.options || []) console.log('     - ' + opt.value + ': ' + opt.label + (opt.recommended ? ' (recommended)' : '') + (String(opt.value) === String(q.default) ? ' [default]' : ''));
    console.log('     - auto: let StickStudio decide');
  }
}

function printHelp() {
  console.log(`StickStudio — silent procedural stickman animation studio

Usage:
  npm run studio -- <command> [options]

Commands:
  create "<prompt>"             One-prompt wizard. Use --auto for a one-shot project.
  create --context <file>       Build from a Markdown context guide (high-fidelity mode).
  answer <id> --set k=v ...     Answer wizard questions (--auto fills defaults and plans).
  confirm <id> [--title ...]    Confirm/edit the brief (--plan to plan immediately).
  plan <id>                     Generate story, scenes, validation, storyboard.
  preview <id>                  Render first ~20s at 1080p + review packet.
  accept-preview <id>           Mark the preview as accepted (auto projects accept automatically).
  render <id>                   Render the full silent film, verify with ffprobe, build review packet.
  render-scene <id> <sceneId>   Render one scene clip.
  revise-scene <id> <sceneId>   Regenerate one scene (alternate direction or guide rebuild).
  localize <id> --lang fa|en    Switch active locale for bilingual projects (optional --preview/--render).
  status <id>                   Show pipeline state, validation, outputs, cache.
  list                          List projects.
  brief <id>                    Print the confirmed brief.
  review <id>                   Print review artifact locations.
  parse-context <file>          Parse and summarize a context guide.
  doctor                        Environment, fonts, renderer and Persian shaping probe.
  benchmark                     Measure 1080p rendering speed.

Common flags:
  --lang en|fa   --duration 10m|12m|15m|20m|90s   --style midnight-glass|ink-paper|signal-pop
  --context <file>   --auto   --yes   --accept   --workers N   --seconds N   --preset fast|medium|veryfast
  --mock   --json   --id <projectId>   --title <title>   --audience <text>   --tone <text>
`);
}

async function cmdDoctor(flags) {
  const report = StickStudio.doctor ? StickStudio.doctor() : require('../src/video/diagnostics').doctor();
  if (flags.json) { out(report, flags); return report.ok ? 0 : 1; }
  console.log('StickStudio doctor — ' + (report.ok ? 'READY' : 'NOT READY'));
  for (const key of Object.keys(report.checks)) {
    const c = report.checks[key];
    if (key === 'fonts') {
      console.log('  fonts:        ' + (c.ok ? 'OK' : 'MISSING') + ' — ' + c.inventory.map((f) => f.alias + (f.present ? '' : '(missing)')).join(', '));
      continue;
    }
    if (key === 'persian') {
      console.log('  persian:      ' + (c.ok ? 'OK' : 'FAIL') + ' — connected shaping=' + c.connectedShaping + ', ink=' + c.inkPixels + ', width=' + c.fullWidth + ' vs isolated=' + c.isolatedCharWidthSum + (c.fallbackAvailable ? ' · Pillow+Raqm fallback available' : ''));
      continue;
    }
    if (key === 'system') { console.log('  system:       ' + c.cpus + ' cpus · ' + c.memoryGB + ' GB RAM · ' + (c.diskFreeGB || '?') + ' GB free · load ' + c.loadAvg.join('/')); continue; }
    if (key === 'stack') { console.log('  stack:        ' + c.renderer + ' · audio=false · voice_over=false'); continue; }
    const text = c.version || c.ok;
    console.log('  ' + key.padEnd(12) + ' ' + (c.ok ? 'OK' : 'FAIL') + ' — ' + String(text).slice(0, 110));
  }
  if (report.blockers.length) console.log('Blockers: ' + report.blockers.join('; '));
  return report.ok ? 0 : 1;
}

function cmdParseContext(file, flags) {
  if (!file) { console.error('parse-context requires a Markdown file'); return 2; }
  const md = fs.readFileSync(file, 'utf8');
  const guide = parse.parseContextGuide(md);
  const summary = parse.guideSummary(guide);
  if (flags.json) { out({ title: summary.title, scenes: summary.scenes, durationSec: summary.durationSec, locales: summary.locales, topLevelDirections: summary.topLevelDirections, subitems: summary.subitems, scenesWithDirections: summary.scenesWithDirections, validation: guide.validation, sceneDetails: guide.scenes.map((s) => ({ id: s.id, name: s.name, startSec: s.startSec, endSec: s.endSec, directions: s.directions.length, goal: s.goal })) }, flags); return guide.validation.ok ? 0 : 1; }
  console.log('Context guide: ' + summary.title);
  console.log('  Scenes: ' + summary.scenes + ' · Duration: ' + summary.durationSec + 's (' + require('../src/video/util').formatClock(summary.durationSec) + ') · Locales: ' + summary.locales.join(', '));
  console.log('  Directions: ' + summary.topLevelDirections + ' top-level + ' + summary.subitems + ' sub-items · scenes with directions: ' + summary.scenesWithDirections);
  console.log('  Validation: ' + (guide.validation.ok ? 'OK' : 'FAIL') + (guide.validation.errors.length ? ' — ' + guide.validation.errors.map((e) => e.code).join(', ') : ''));
  for (const s of guide.scenes) console.log('   - ' + s.id + ' ' + s.name + ' [' + s.startSec + '–' + s.endSec + 's] dirs=' + s.directions.length + ' en=' + (s.textByLocale.en ? s.textByLocale.en.split(/\s+/).length : 0) + 'w fa=' + (s.textByLocale.fa ? s.textByLocale.fa.split(/\s+/).length : 0) + 'w');
  return guide.validation.ok ? 0 : 1;
}

async function interactiveWizard(createResult, flags) {
  let state = createResult;
  let rl;
  if (!process.stdin.isTTY) {
    printQuestions(state.questions || []);
    console.log('Non-interactive session: answer with: npm run studio -- answer ' + state.projectId + ' --set <id>=<value> ...');
    return state;
  }
  rl = createRl();
  try {
    while (state.needsAnswers && state.questions && state.questions.length) {
      printQuestions(state.questions);
      const answers = {};
      for (const q of state.questions) {
        const ans = await ask(rl, q.id + ' [' + q.default + ']: ');
        answers[q.id] = ans.trim() || q.default;
      }
      state = await core.answer(state.projectId, answers);
    }
    if (state.needsConfirmation) {
      let brief = state.brief || (await core.load(state.projectId)).brief;
      printBrief(brief);
      const okAns = await ask(rl, 'Confirm this brief? [Y/n]: ');
      if (/^n/i.test(okAns.trim())) {
        const title = await ask(rl, 'New title (Enter to keep): ');
        const dur = await ask(rl, 'New duration (10m/12m/15m/20m, Enter to keep): ');
        const style = await ask(rl, 'Style (midnight-glass/ink-paper/signal-pop, Enter to keep): ');
        const edits = {};
        if (title.trim()) edits.title = title.trim();
        if (dur.trim()) edits.duration = dur.trim();
        if (style.trim()) edits.stylePack = style.trim();
        const confirmed = await core.confirmBrief(state.projectId, edits, { auto: flags.auto });
        brief = confirmed.brief;
        printBrief(brief);
      } else {
        const confirmed = await core.confirmBrief(state.projectId, {}, {});
        brief = confirmed.brief;
      }
      const planAns = await ask(rl, 'Generate story and scenes now? [Y/n]: ');
      if (!/^n/i.test(planAns.trim())) {
        const plan = await core.planProject(state.projectId, { mock: flags.mock });
        state.plan = plan;
        console.log('Planned ' + plan.scenesCount + ' scenes, ' + plan.durationSec + 's. Validation: ' + (plan.ok ? 'PASS' : 'FAIL (' + plan.validation.errors.length + ' errors)'));
        const pvAns = await ask(rl, 'Render 20s preview now? [Y/n]: ');
        if (!/^n/i.test(pvAns.trim())) {
          const pv = await core.preview(state.projectId, { seconds: 20, accept: true });
          console.log('Preview: ' + (pv.ok ? pv.output : JSON.stringify(pv.errors || pv)));
        }
      }
    }
  } finally { rl.close(); }
  return state;
}

async function cmdCreate(pos, flags) {
  const contextPath = flags.context && flags.context !== true ? path.resolve(process.cwd(), String(flags.context)) : null;
  const prompt = flags.context ? (flags.prompt || '') : pos.join(' ');
  if (!contextPath && !prompt) { console.error('create requires a prompt or --context <file>'); return 2; }
  const opts = {
    prompt: prompt || undefined, contextPath,
    auto: Boolean(flags.auto), approve: Boolean(flags.approve || flags.yes), id: flags.id === true ? undefined : flags.id,
    locale: flags.lang || flags.locale, durationSec: flags.duration, stylePack: flags.style || flags.theme, audience: flags.audience, tone: flags.tone, title: flags.title,
    mock: flags.mock, preview: flags.preview
  };
  if (opts.durationSec === undefined && flags.duration) opts.durationSec = core.parseDurationOption(flags.duration);
  let result = await core.create(opts);
  if (flags.json && result.needsAnswers) { out(result, flags); return 0; }
  console.log('Project: ' + result.projectId + ' (' + result.projectDir + ')');
  if (result.contextGuideSummary) console.log('Context guide parsed: ' + result.contextGuideSummary.scenes + ' scenes, ' + result.contextGuideSummary.durationSec + 's, bullets ' + result.contextGuideSummary.topLevelDirections + '+' + result.contextGuideSummary.subitems);
  if (!flags.auto) result = await interactiveWizard(result, flags);
  if (result.ok === false && flags.auto) { out(result, flags); return 1; }
  if (flags.auto) {
    printBrief((await core.load(result.projectId)).brief);
    console.log('Plan: ' + (result.plan ? (result.plan.ok ? 'PASS' : 'FAIL') + ' · ' + result.plan.scenes + ' scenes · ' + result.plan.durationSec + 's · errors ' + result.plan.errors : 'none'));
    if (flags.preview) {
      const pv = await core.preview(result.projectId, { seconds: 20, accept: true, workers: flags.workers ? Number(flags.workers) : 1 });
      console.log('Preview: ' + (pv.ok ? pv.output + ' (' + pv.durationSec + 's, verified ' + pv.verification.ok + ')' : JSON.stringify(pv.errors || pv)));
      if (!pv.ok) return 1;
    }
  }
  if (flags.json) out(Object.assign({}, result, { plan: result.plan ? { ok: result.plan.ok, scenes: result.plan.scenes, durationSec: result.plan.durationSec, validationOk: result.plan.validationOk } : undefined }), flags);
  return 0;
}

async function cmdAnswer(id, flags) {
  if (!id) { console.error('answer requires a project id'); return 2; }
  const answers = {};
  const sets = Array.isArray(flags.set) ? flags.set : (flags.set && flags.set !== true ? [flags.set] : []);
  for (const s of sets) {
    const eq = String(s).indexOf('=');
    if (eq === -1) { console.error('Invalid --set value (expected key=value): ' + s); return 2; }
    answers[String(s).slice(0, eq)] = String(s).slice(eq + 1);
  }
  for (const key of ['duration', 'lang', 'locale', 'style', 'audience', 'tone', 'title', 'logline', 'focus']) {
    if (flags[key] !== undefined) answers[key] = flags[key];
  }
  const res = await core.answer(id, answers, { auto: Boolean(flags.auto), mock: flags.mock });
  if (flags.json) { out(res, flags); return res.ok === false ? 1 : 0; }
  if (res.questions && res.questions.length) { printQuestions(res.questions); return 0; }
  printBrief(res.brief);
  if (res.plan) console.log('Plan: ' + (res.plan.ok ? 'PASS' : 'FAIL') + ' · ' + res.plan.scenes + ' scenes');
  return res.ok === false ? 1 : 0;
}

async function cmdConfirm(id, flags) {
  if (!id) { console.error('confirm requires a project id'); return 2; }
  const edits = {};
  for (const key of ['title', 'logline', 'audience', 'tone']) if (flags[key] !== undefined) edits[key] = flags[key];
  if (flags.duration !== undefined) edits.duration = flags.duration;
  if (flags.durationSec !== undefined) edits.durationSec = Number(flags.durationSec);
  if (flags.lang !== undefined || flags.locale !== undefined) edits.locale = flags.lang || flags.locale;
  if (flags.style !== undefined || flags.theme !== undefined) edits.stylePack = flags.style || flags.theme;
  const res = await core.confirmBrief(id, edits, { auto: Boolean(flags.auto) });
  if (flags.json) { out(res, flags); } else printBrief(res.brief);
  if (flags.plan || flags.auto) {
    const plan = await core.planProject(id, { auto: true, mock: flags.mock });
    if (flags.json) out({ planOk: plan.ok, scenes: plan.scenesCount, durationSec: plan.durationSec, validation: plan.validation }, flags);
    else console.log('Planned ' + plan.scenesCount + ' scenes, ' + plan.durationSec + 's. Validation: ' + (plan.ok ? 'PASS' : 'FAIL (' + plan.validation.errors.length + ' errors)'));
    return plan.ok ? 0 : 1;
  }
  return 0;
}

async function cmdPlan(id, flags) {
  if (!id) { console.error('plan requires a project id'); return 2; }
  const plan = await core.planProject(id, { auto: Boolean(flags.auto), mock: flags.mock });
  if (flags.json) { out({ ok: plan.ok, projectId: id, scenes: plan.scenesCount, durationSec: plan.durationSec, validation: plan.validation, provider: plan.provider, storyboard: plan.storyboardPath }, flags); return plan.ok ? 0 : 1; }
  console.log('Planned ' + plan.scenesCount + ' scenes for ' + plan.durationSec + 's (' + (plan.durationSec / 60).toFixed(1) + ' min)');
  console.log('Validation: ' + (plan.ok ? 'PASS' : 'FAIL') + ' · errors ' + plan.validation.errors.length + ' · warnings ' + plan.validation.warnings.length);
  const checks = plan.validation.checks || {};
  console.log('Checks: ' + Object.keys(checks).filter((k) => checks[k] && checks[k].ok === true).join(', '));
  if (!plan.ok) {
    for (const e of plan.validation.errors.slice(0, 12)) console.log('  ERROR ' + (e.sceneId || '') + ' ' + e.code + ': ' + (e.message || ''));
  }
  console.log('Provider: ' + (plan.provider ? plan.provider.name + ' (' + plan.provider.model + ')' : 'n/a'));
  console.log('Storyboard: ' + plan.storyboardPath);
  return plan.ok ? 0 : 1;
}

async function cmdPreview(id, flags) {
  if (!id) { console.error('preview requires a project id'); return 2; }
  const res = await core.preview(id, {
    locale: flags.lang || flags.locale, seconds: flags.seconds ? Number(flags.seconds) : 20,
    workers: flags.workers ? Number(flags.workers) : 1, accept: Boolean(flags.accept || flags.auto), auto: Boolean(flags.auto),
    crf: flags.crf ? Number(flags.crf) : undefined, preset: flags.preset
  });
  if (flags.json) { out(res, flags); return res.ok ? 0 : 1; }
  if (!res.ok) { console.log('Preview failed at stage ' + res.stage + ': ' + (res.message || '')); for (const e of (res.errors || []).slice(0, 10)) console.log('  ' + (e.sceneId || '') + ' ' + e.code + ': ' + (e.message || '')); return 1; }
  console.log('Preview: ' + res.output);
  console.log('  Duration: ' + res.durationSec + 's · frames: ' + res.frames + ' · verified: ' + res.verification.ok + ' · packets: ' + (res.verification.info ? res.verification.info.packetCount : '?') + ' · audio streams: ' + (res.verification.info ? res.verification.info.audioStreams : '?'));
  console.log('  Review: ' + res.review.html);
  console.log('  Contact sheet: ' + res.review.contactSheet);
  console.log('  Frame metrics: ' + JSON.stringify(res.review.frames));
  console.log('  Validation: ' + (res.validation.ok ? 'PASS' : 'FAIL') + ' · Accepted: ' + res.preview.accepted);
  return 0;
}

async function cmdRender(id, flags) {
  if (!id) { console.error('render requires a project id'); return 2; }
  const res = await core.render(id, {
    locale: flags.lang || flags.locale, workers: flags.workers === undefined ? undefined : Number(flags.workers),
    auto: Boolean(flags.auto || flags.yes), accept: Boolean(flags.accept), crf: flags.crf ? Number(flags.crf) : undefined,
    preset: flags.preset, outputName: flags.output && !String(flags.output).includes('/') ? String(flags.output) : undefined,
    outputPath: flags.output && String(flags.output).includes('/') ? path.resolve(process.cwd(), String(flags.output)) : undefined,
    previewWorkers: flags.previewWorkers ? Number(flags.previewWorkers) : 1, previewSeconds: flags.seconds ? Number(flags.seconds) : 20
  });
  if (flags.json) { out(res, flags); return res.ok ? 0 : 1; }
  if (!res.ok) { console.log('Render blocked at stage ' + res.stage + ': ' + (res.message || res.code || '')); for (const e of (res.errors || []).slice(0, 12)) console.log('  ' + (e.sceneId || '') + ' ' + e.code + ': ' + (e.message || '')); return 1; }
  console.log('Film: ' + res.output);
  console.log('  Duration: ' + res.durationSec + 's (' + (res.durationSec / 60).toFixed(2) + ' min) · frames: ' + res.frames + ' · ' + (res.bytes / 1048576).toFixed(1) + ' MB');
  console.log('  Render: ' + (res.renderMs / 1000).toFixed(1) + 's with ' + res.workers + ' worker(s)');
  console.log('  Verified: ' + res.verification.ok + ' · packets: ' + res.verification.info.packetCount + ' · codec ' + res.verification.info.codec + ' · ' + res.verification.info.width + 'x' + res.verification.info.height + ' · ' + res.verification.info.fps + ' fps · audio streams: ' + res.verification.info.audioStreams);
  console.log('  Review: ' + res.review.html);
  console.log('  Contact sheet: ' + res.review.contactSheet);
  console.log('  Validation: ' + (res.validation.ok ? 'PASS' : 'FAIL'));
  return 0;
}

async function cmdStatus(id, flags) {
  if (!id) { console.error('status requires a project id'); return 2; }
  const st = core.status(id);
  if (flags.json) { out(st, flags); return 0; }
  console.log('Project ' + st.id + ' — stage: ' + st.stage);
  printBrief((await core.load(id)).brief);
  console.log('Scenes: ' + st.scenes + ' · ' + st.durationSec + 's · theme ' + st.theme);
  console.log('Validation: ' + (st.validation ? (st.validation.ok ? 'PASS' : 'FAIL') + ' · errors ' + st.validation.errors + ' · warnings ' + st.validation.warnings : 'not run'));
  console.log('Preview: ' + (st.preview ? st.preview.output + ' · ' + st.preview.durationSec + 's · accepted=' + st.preview.accepted + ' · file=' + st.preview.file.exists : 'none'));
  console.log('Film: ' + (st.film ? st.film.output + ' · ' + st.film.durationSec + 's · ' + (st.film.bytes / 1048576).toFixed(1) + ' MB · verified=' + st.film.verified + ' · file=' + st.film.file.exists : 'none'));
  console.log('Storyboard: ' + st.files.storyboard);
  console.log('Review: ' + st.files.reviewIndex);
  console.log('Cache: ' + st.cache.files + ' files · ' + st.cache.mb + ' MB');
  return 0;
}

async function cmdRevise(id, sceneId, flags) {
  if (!id || !sceneId) { console.error('revise-scene requires <projectId> <sceneId>'); return 2; }
  const res = await core.regenerateScene(id, sceneId, { render: Boolean(flags.render), duration: flags.duration ? core.parseDurationOption(flags.duration) : undefined, locale: flags.lang || flags.locale });
  if (flags.json) { out(res, flags); return res.ok ? 0 : 1; }
  if (!res.ok) { console.log('Revise failed: ' + (res.message || res.code)); for (const e of (res.errors || []).slice(0, 10)) console.log('  ' + e.code + ': ' + (e.message || '')); return 1; }
  console.log('Regenerated scene ' + sceneId + '. Validation: ' + (res.validation ? res.validation.ok : true));
  if (res.render) console.log('Clip: ' + res.render.output + ' (' + res.render.durationSec + 's, verified ' + res.render.verification.ok + ')');
  return 0;
}

async function cmdLocalize(id, flags) {
  if (!id) { console.error('localize requires a project id'); return 2; }
  const res = await core.localize(id, { locale: flags.lang || flags.locale, renderPreview: Boolean(flags.preview), render: Boolean(flags.render), accept: Boolean(flags.accept), auto: Boolean(flags.auto), workers: flags.workers ? Number(flags.workers) : undefined });
  if (flags.json) { out(res, flags); return res.ok ? 0 : 1; }
  if (!res.ok) { console.log(res.message); return 1; }
  console.log('Localized: active locale ' + res.locale + (res.preview ? ' · preview ' + res.preview.output : '') + (res.film ? ' · film ' + res.film.output : ''));
  return 0;
}

async function cmdBenchmark(flags) {
  const nodeRenderer = require('../src/video/render/node');
  let compiled = null;
  if (flags.project) {
    const b = core.load(flags.project);
    compiled = StickStudio.video.scene.compile.compileScenes(b.scenes, { fps: 30, width: 1920, height: 1080 })[0];
  } else {
    const planner = StickStudio.video.planner;
    const brief = { id: 'bench', rawPrompt: 'Why habits defeat us and how to build focus', title: 'Benchmark', logline: 'x', topic: 'habit loop', locale: 'en', durationSec: 600, ratio: '16:9', resolution: { width: 1920, height: 1080 }, fps: 30, stylePack: 'midnight-glass', theme: 'midnight-glass', assumptions: [], approved: true };
    compiled = planner.planPrompt(brief).compiled[0];
  }
  const res = await nodeRenderer.benchmark({ compiled, frames: flags.frames ? Number(flags.frames) : 60, width: 1920, height: 1080, theme: flags.style || 'midnight-glass', locale: flags.lang || 'en' });
  out(res, flags);
  return 0;
}

async function main() {
  const { flags, pos } = parseArgs(process.argv.slice(2));
  if (flags.version) { console.log(StickStudio.version || '2.0.0'); return 0; }
  if (flags.help || !pos.length) { printHelp(); return 0; }
  const cmd = pos[0];
  const args = pos.slice(1);
  switch (cmd) {
    case 'doctor': return cmdDoctor(flags);
    case 'parse-context': return cmdParseContext(args[0], flags);
    case 'create': return cmdCreate(args, flags);
    case 'answer': return cmdAnswer(args[0], flags);
    case 'confirm': return cmdConfirm(args[0], flags);
    case 'plan': return cmdPlan(args[0], flags);
    case 'preview': return cmdPreview(args[0], flags);
    case 'render': return cmdRender(args[0], flags);
    case 'render-scene': {
      const r = await core.renderScene(args[0], args[1], { locale: flags.lang || flags.locale, preset: flags.preset, crf: flags.crf ? Number(flags.crf) : undefined });
      out(r, flags); return r.ok ? 0 : 1;
    }
    case 'revise-scene':
    case 'regenerate-scene': return cmdRevise(args[0], args[1], flags);
    case 'localize': return cmdLocalize(args[0], flags);
    case 'status': return cmdStatus(args[0], flags);
    case 'brief': { const b = core.load(args[0]); if (flags.json) out(b.brief, flags); else printBrief(b.brief); return 0; }
    case 'list': { const l = core.list(); if (flags.json) out(l, flags); else { console.log(l.length ? l.map((p) => p.id + '  ' + p.title + '  [' + p.stage + ']  ' + p.scenes + ' scenes · ' + p.locale + ' · ' + p.durationSec + 's').join('\n') : 'No projects yet.'); } return 0; }
    case 'review': { const r = core.reviewInfo(args[0]); out(r, flags); return 0; }
    case 'accept-preview': { const r = core.acceptPreview(args[0]); if (!r.ok) { console.log(r.message); return 1; } if (flags.json) out(r, flags); else console.log('Preview accepted for ' + args[0]); return 0; }
    case 'benchmark': return cmdBenchmark(flags);
    default: console.error('Unknown command: ' + cmd + ' (run with --help)'); return 2;
  }
}

main().then((code) => { process.exitCode = code || 0; }).catch((error) => {
  console.error('Error: ' + (error && error.message || error));
  if (process.env.STICKSTUDIO_DEBUG && error && error.stack) console.error(error.stack);
  process.exitCode = 1;
});
