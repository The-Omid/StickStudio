#!/usr/bin/env node
'use strict';

const path = require('path');
const fs = require('fs');
const readline = require('readline');
const root = path.resolve(__dirname, '..');
const StickStudio = require(path.join(root, 'index.js'));
const core = StickStudio.studio;
const parse = StickStudio.video.context.parse;

const VALUE_FLAGS = new Set(['context', 'lang', 'locale', 'duration', 'style', 'theme', 'audience', 'tone', 'title', 'id', 'set', 'seconds', 'workers', 'preset', 'crf', 'output', 'frames', 'mock', 'logline', 'prompt', 'owner',
  'mode', 'narration', 'source', 'director', 'script', 'timing', 'shape', 'angle', 'source-note', 'editorial', 'perspective', 'research', 'query', 'limit', 'scene', 'item-id', 'name', 'url', 'file', 'alt', 'license', 'creator', 'fit', 'frame', 'shape', 'reveal', 'filter', 'duotone', 'tint', 'caption', 'label', 'top-text', 'bottom-text',
    'x', 'y', 'w', 'h', 'at', 'dur', 'rotate', 'op', 'edit', 'nudge', 'delete', 'scene-json', 'source-url', 'timeout', 'project', 'format', 'ratio', 'resolution', 'fps', 'ssaa', 'codec']);
const BOOL_FLAGS = new Set(['auto', 'json', 'yes', 'accept', 'preview', 'force', 'help', 'version', 'no-cache', 'render-preview', 'render', 'mock',
  'captions', 'popups', 'bubbles', 'text', 'chrome', 'no-captions', 'no-popups', 'no-bubbles', 'no-text', 'word-reveal', 'no-word-reveal', 'allow-network', 'place', 'no-place', 'place-only', 'approve', 'ken-burns', 'no-audio', 'audio', 'silent', 'vertical', 'horizontal', 'no-music', 'no-sfx', 'no-ambience', 'draft', '4k', 'transparent', 'png-sequence']);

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
  console.log('  Language: ' + b.language + ' · Duration: ' + b.duration + ' (' + b.durationSec + 's) · ' + b.fps + ' fps · ' + b.ratio + ' · audio ' + (b.audio === false ? 'off' : 'on') + ' (voice over: off)');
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
  console.log(`StickStudio — procedural stickman animation studio (offline, no human voice)

Usage:
  npm run studio -- <command> [options]

Commands:
  create "<prompt>"             One-prompt wizard. Use --auto for a one-shot project.
  create --context <file>       Build from a Markdown context guide (high-fidelity mode).
  create --narration <file>     Narration-first: captions follow the source verbatim; duration estimated.
  create --director <file>      Compose scenes from a DirectorScript JSON (agent tools).
  compose <script.json>         Create + plan from a DirectorScript JSON (auto by default).
  icons [query]                 List/search bundled open-source icons (Font Awesome Free, CC BY 4.0) + attribution.
  asset search <query>          Search Openverse for optional internet images (offline-safe).
  asset add <id> --url|--file   Download/import an image and place it in a scene (--scene, --at, --x...).
  scene-edit <id> <sceneId>     Human edit: --edit kind:id:field=value | --nudge kind:id:dx:dy | --delete kind:id
  tools                         Print the DirectorScript scene-tool vocabulary + schemas (JSON).
  answer <id> --set k=v ...     Answer wizard questions (--auto fills defaults and plans).
  confirm <id> [--title ...]    Confirm/edit the brief (--plan to plan immediately).
  plan <id>                     Generate story, scenes, validation, storyboard.
  preview <id>                  Render first ~20s at 1080p + review packet.
  accept-preview <id>           Mark the preview as accepted (auto projects accept automatically).
  render <id>                   Render the full film (H.264 video + AAC audio by default), verify with ffprobe, build review packet.
  render-scene <id> <sceneId>   Render one scene clip.
  revise-scene <id> <sceneId>   Regenerate one scene (alternate direction or guide rebuild).
  localize <id> --lang fa|en    Switch active locale for bilingual projects (optional --preview/--render).
  status <id>                   Show pipeline state, validation, outputs, cache.
  list                          List projects.
  brief <id>                    Print the confirmed brief.
  review <id>                   Print review artifact locations.
  describe <id>                 Text description of each scene's key moments (who, where, expression, held props, text).
  prepublish <id>               Pre-publish report: originality, stillness, sameness, safety, licenses, reminders.
  audit <id>                    Geometry + rendered-pixel visual audit (automated evidence, not visual approval).
  licenses                      List bundled font/icon/code/content licenses.
  cast                          List the original StickStudio cast and their traits.
  outfits [--pack id]           List outfit packs, outfits, skin tones and professions.
  parse-context <file>          Parse and summarize a context guide.
  doctor                        Environment, fonts, renderer and Persian shaping probe.
  benchmark                     Measure 1080p rendering speed.

Common flags:
  --lang en|fa   --duration 10m|12m|15m|20m|90s   --style midnight-glass|ink-paper|signal-pop
  --mode animation|dialogue|explainer|presentation   --captions/--no-captions   --popups/--no-popups   --bubbles/--no-bubbles
  --context <file>   --narration <file>   --director <file>   --auto   --yes   --accept   --workers N   --seconds N   --preset fast|medium|veryfast
  --mock   --json   --id <projectId>   --title <title>   --audience <text>   --tone <text>   --allow-network
  --format 9:16|16:9|1:1|4:5   --vertical   --horizontal   --no-audio   --silent   --no-music   --no-sfx   --no-ambience
  --word-reveal/--no-word-reveal   --timing <file>   --shape <storyShape>   --angle <text>   --source-note <text>   --editorial <text>   --perspective <text>
  --fps 30|60   --4k   --ssaa 2   --draft   --transparent (VP9 WebM / ProRes 4444 .mov)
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
    if (key === 'stack') { console.log('  stack:        ' + c.renderer + ' · audio=' + (c.audio === false ? 'false' : 'true') + ' · voice_over=false'); continue; }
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

function audioOpts(flags) {
  const out = {};
  if (flags['no-audio'] || flags.silent) out.audio = false;
  if (flags.noMusic || flags['no-music']) out.noMusic = true;
  const sound = {};
  if (flags['no-music'] || flags.noMusic) sound.music = false;
  if (flags['no-sfx'] || flags.noSfx) sound.sfx = false;
  if (flags['no-ambience'] || flags.noAmbience) sound.ambience = false;
  if (Object.keys(sound).length) out.sound = sound;
  return out;
}
function formatOpts(flags) {
  const out = {};
  const f = flags.vertical ? '9:16' : (flags.horizontal ? '16:9' : (flags.format || flags.ratio));
  if (f && f !== true) out.format = String(f);
  if (flags.resolution && flags.resolution !== true) {
    const m = String(flags.resolution).match(/^(\d+)x(\d+)$/);
    if (m) out.width = Number(m[1]), out.height = Number(m[2]);
  }
  return out;
}

function featureOpts(flags) {
  const f = {};
  if (flags.captions !== undefined) f.captions = true;
  if (flags.popups !== undefined) f.popups = true;
  if (flags.bubbles !== undefined) f.bubbles = true;
  if (flags.text !== undefined) f.text = true;
  if (flags['word-reveal']) f.wordReveal = true;
  if (flags['no-word-reveal']) f.wordReveal = false;
  if (flags.chrome !== undefined) f.chrome = true;
  if (flags['no-captions']) f.noCaptions = true;
  if (flags['no-popups']) f.noPopups = true;
  if (flags['no-bubbles']) f.noBubbles = true;
  if (flags['no-text']) f.noText = true;
  return f;
}

function packLine(p) { return p.id + ' — ' + p.label + ' · ' + p.outfits.length + ' outfits: ' + p.description; }

async function cmdCreate(pos, flags) {
  const contextPath = flags.context && flags.context !== true ? path.resolve(process.cwd(), String(flags.context)) : null;
  const resolveInput = (val) => {
    if (val === undefined || val === true) return null;
    const str = String(val);
    if (fs.existsSync(path.resolve(process.cwd(), str))) return { path: path.resolve(process.cwd(), str) };
    return { text: str };
  };
  const narr = resolveInput(flags.narration || flags.source);
  const dirInput = resolveInput(flags.director || flags.script);
  const prompt = flags.context ? (flags.prompt || '') : pos.join(' ');
  if (!contextPath && !prompt && !narr && !dirInput) { console.error('create requires a prompt, --context, --narration, or --director'); return 2; }
  const opts = Object.assign({
    prompt: prompt || undefined, contextPath,
    auto: Boolean(flags.auto), approve: Boolean(flags.approve || flags.yes), id: flags.id === true ? undefined : flags.id,
    locale: flags.lang || flags.locale, durationSec: flags.duration, stylePack: flags.style || flags.theme, audience: flags.audience, tone: flags.tone, title: flags.title,
    mock: flags.mock, preview: flags.preview, mode: flags.mode, allowNetwork: Boolean(flags['allow-network']),
    timingPath: flags.timing && flags.timing !== true ? path.resolve(process.cwd(), String(flags.timing)) : undefined,
    shape: flags.shape && flags.shape !== true ? flags.shape : undefined,
    angle: flags.angle && flags.angle !== true ? flags.angle : undefined,
    perspective: flags.perspective && flags.perspective !== true ? flags.perspective : undefined,
    research: flags.research && flags.research !== true ? flags.research : undefined,
    sources: flags['source-note'] && flags['source-note'] !== true ? [flags['source-note']] : undefined,
    editorialDecisions: flags.editorial && flags.editorial !== true ? [flags.editorial] : undefined
  }, formatOpts(flags), audioOpts(flags), featureOpts(flags));
  if (narr) { if (narr.path) opts.narrationPath = narr.path; else opts.narration = narr.text; }
  if (dirInput) { if (dirInput.path) opts.directorPath = dirInput.path; else opts.director = dirInput.text; }
  if (opts.durationSec === undefined && flags.duration) opts.durationSec = core.parseDurationOption(flags.duration);
  let result = await core.create(opts);
  if (flags.json && result.needsAnswers) { out(result, flags); return 0; }
  console.log('Project: ' + result.projectId + ' (' + result.projectDir + ')');
  if (result.contextGuideSummary) console.log('Context guide parsed: ' + result.contextGuideSummary.scenes + ' scenes, ' + result.contextGuideSummary.durationSec + 's, bullets ' + result.contextGuideSummary.topLevelDirections + '+' + result.contextGuideSummary.subitems);
  if (result.mode) console.log('Mode: ' + result.mode + (result.features ? ' · ' + JSON.stringify(result.features) : ''));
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

async function cmdCompose(file, flags) {
  if (!file) { console.error('compose requires a DirectorScript JSON file'); return 2; }
  const scriptPath = path.resolve(process.cwd(), String(file));
  if (!fs.existsSync(scriptPath)) { console.error('Script file not found: ' + file); return 2; }
  const opts = Object.assign({
    id: flags.id === true ? undefined : flags.id, title: flags.title, locale: flags.lang || flags.locale,
    stylePack: flags.style || flags.theme, auto: true, mock: flags.mock, preview: flags.preview,
    mode: flags.mode, allowNetwork: Boolean(flags['allow-network'])
  }, formatOpts(flags), audioOpts(flags), featureOpts(flags));
  let result = await core.compose(scriptPath, opts);
  if (flags.json) { out(result, flags); return result.ok === false ? 1 : 0; }
  console.log('Project: ' + result.projectId + ' (' + result.projectDir + ')');
  console.log('Plan: ' + (result.plan ? (result.plan.ok ? 'PASS' : 'FAIL') + ' · ' + result.plan.scenes + ' scenes · ' + result.plan.durationSec + 's · errors ' + result.plan.errors : 'none'));
  if (flags.preview && result.ok !== false) {
    const pv = await core.preview(result.projectId, { seconds: flags.seconds ? Number(flags.seconds) : 20, accept: true, workers: flags.workers ? Number(flags.workers) : 1, preset: flags.preset, crf: flags.crf ? Number(flags.crf) : undefined });
    console.log('Preview: ' + (pv.ok ? pv.output : JSON.stringify(pv.errors || pv)));
    if (!pv.ok) return 1;
  }
  return result.ok === false ? 1 : 0;
}

async function cmdSceneEdit(id, sceneId, flags) {
  if (!id || !sceneId) { console.error('scene-edit requires <projectId> <sceneId>'); return 2; }
  let ops = [];
  const parseOp = (raw) => { try { return JSON.parse(String(raw)); } catch (e) { return null; } };
  if (flags.op && typeof flags.op === 'string') {
    const p = parseOp(flags.op);
    if (p) { if (Array.isArray(p)) ops = p; else if (p.operations) ops = p.operations; else ops.push(p); }
  } else if (Array.isArray(flags.op)) {
    for (const raw of flags.op) { const p = parseOp(raw); if (p) ops.push(p); }
  }
  if (flags['scene-json']) {
    const sc = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), String(flags['scene-json'])), 'utf8'));
    const res = await core.regenerateScene(id, sceneId, { scene: sc });
    if (flags.json) out(res, flags); else console.log(res.ok ? 'Scene saved: ' + sceneId : 'Edit failed: ' + (res.message || (res.errors || []).map((e) => e.code).join(',')));
    return res.ok ? 0 : 1;
  }
  const list = (v) => Array.isArray(v) ? v : (v && v !== true ? [v] : []);
  for (const raw of list(flags.edit)) {
    const m = String(raw).match(/^([^:]+):([^:]+):([^=]+)=(.*)$/s);
    if (!m) { console.error('Invalid --edit (expected kind:id:field=value): ' + raw); return 2; }
    ops.push({ op: 'edit', target: { kind: m[1], id: m[2] }, field: m[3], value: m[4] });
  }
  for (const raw of list(flags.nudge)) {
    const m = String(raw).match(/^([^:]+):([^:]+):(-?[0-9.]+):(-?[0-9.]+)$/);
    if (!m) { console.error('Invalid --nudge (expected kind:id:dx:dy): ' + raw); return 2; }
    ops.push({ op: 'nudge', target: { kind: m[1], id: m[2] }, dx: Number(m[3]), dy: Number(m[4]) });
  }
  for (const raw of list(flags.delete)) {
    const m = String(raw).match(/^([^:]+):(.+)$/);
    if (!m) { console.error('Invalid --delete (expected kind:id): ' + raw); return 2; }
    ops.push({ op: 'delete', target: { kind: m[1], id: m[2] } });
  }
  if (!ops.length) { console.error('scene-edit requires --op, --edit, --nudge, --delete, or --scene-json'); return 2; }
  const res = await core.applySceneEdit(id, sceneId, ops, { force: Boolean(flags.force) });
  if (flags.json) out(res, flags);
  else if (!res.ok) { console.log('Edit failed: ' + (res.message || res.code)); for (const e of (res.errors || []).slice(0, 12)) console.log('  ' + e.code + ': ' + (e.message || '')); }
  else console.log('Scene ' + sceneId + ' updated (' + res.applied.length + ' operation(s)). Validation: ' + (res.validation ? res.validation.ok : true));
  return res.ok ? 0 : 1;
}

function cmdIcons(args, flags) {
  const icons = require('../src/video/icons');
  const query = (args || []).join(' ').trim();
  const names = query ? icons.searchIcons(query, flags.limit ? Number(flags.limit) : 20) : icons.listIcons();
  const meta = icons.metadata();
  if (flags.json) { out({ query: query || null, icons: names, library: meta.libraries[0] }, flags); return 0; }
  console.log('Open-source icon library: ' + meta.libraries[0].name + ' ' + meta.libraries[0].version + ' · ' + meta.libraries[0].license);
  console.log('Attribution: ' + meta.libraries[0].attribution);
  console.log((query ? 'Matches for "' + query + '": ' : 'Icons (' + names.length + '): ') + names.join(', '));
  console.log('Use in DirectorScript props: {"kind":"icon","icon":"fa:cart-shopping","colorRole":"accent","size":220} or per-scene prop.icon.');
  return 0;
}

async function cmdAsset(args, flags) {
  const assetsLib = require('../src/video/assets');
  const action = args[0];
  if (action === 'search') {
    const query = flags.query || args.slice(1).join(' ');
    if (!query) { console.error('asset search requires a query'); return 2; }
    const res = await assetsLib.searchAssets(query, { limit: flags.limit ? Number(flags.limit) : 6, timeoutMs: flags.timeout ? Number(flags.timeout) : 12000 });
    out(res, flags);
    if (!res.ok) console.error('Search failed: ' + res.error + (res.offline ? ' (offline-safe: continue with local files or no assets)' : ''));
    return res.ok ? 0 : 1;
  }
  if (action === 'add' || action === 'fetch') {
    const id = args[1] || (flags.project && String(flags.project));
    if (!id) { console.error('asset add requires a project id'); return 2; }
    if (!flags.url && !flags.file) { console.error('asset add requires --url or --file'); return 2; }
    let filter;
    if (flags.filter) { try { filter = typeof flags.filter === 'string' ? JSON.parse(flags.filter) : flags.filter; } catch (e) { filter = { grayscale: flags.filter }; } }
    let kenBurns;
    if (flags['ken-burns']) kenBurns = { panX: 0.07, panY: 0.02, zoomTo: 1.12, zoomFrom: 1.03 };
    const res = await core.addAsset(id, {
      url: flags.url, file: flags.file, name: flags.name, sceneId: flags.scene,
      at: flags.at !== undefined ? Number(flags.at) : undefined, dur: flags.dur !== undefined ? Number(flags.dur) : undefined,
      x: flags.x !== undefined ? Number(flags.x) : undefined, y: flags.y !== undefined ? Number(flags.y) : undefined,
      w: flags.w !== undefined ? Number(flags.w) : undefined, h: flags.h !== undefined ? Number(flags.h) : undefined,
      fit: flags.fit, frame: flags.frame, shape: flags.shape, reveal: flags.reveal, filter, duotone: flags.duotone, tint: flags.tint,
      caption: flags.caption, topText: flags['top-text'], bottomText: flags['bottom-text'], label: flags.label,
      rotate: flags.rotate !== undefined ? Number(flags.rotate) : undefined,
      alt: flags.alt, license: flags.license, creator: flags.creator, source: flags['source-url'], kenBurns,
      place: flags['no-place'] ? false : true, allowNetwork: flags['allow-network'] !== false, force: Boolean(flags.force)
    });
    if (flags.json) out(res, flags);
    else if (!res.ok) { console.log('Asset failed: ' + (res.error || res.message || res.code)); for (const e of (res.errors || []).slice(0, 10)) console.log('  ' + e.code + ': ' + (e.message || '')); }
    else console.log('Asset ' + res.asset.id + ' -> ' + res.asset.file + (res.placed ? ' placed in ' + res.sceneId : ''));
    return res.ok ? 0 : 1;
  }
  console.error('asset requires subcommand: search | add');
  return 2;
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
  for (const key of ['title', 'logline', 'audience', 'tone', 'shape', 'angle', 'perspective']) if (flags[key] !== undefined) edits[key] = flags[key];
  if (flags['source-note'] !== undefined) edits.sources = [String(flags['source-note'])];
  if (flags.editorial !== undefined) edits.editorialDecisions = [String(flags.editorial)];
  if (flags.research !== undefined) edits.research = [String(flags.research)];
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
  const plan = await core.planProject(id, { auto: Boolean(flags.auto), mock: flags.mock, allowNetwork: Boolean(flags['allow-network']) });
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
    crf: flags.crf ? Number(flags.crf) : undefined, preset: flags.preset,
    fps: flags.fps ? Number(flags.fps) : undefined, ssaa: flags.ssaa ? Number(flags.ssaa) : undefined,
    draft: Boolean(flags.draft), transparent: Boolean(flags.transparent), '4k': Boolean(flags['4k']),
    format: flags.format || flags.ratio, audio: (flags['no-audio'] || flags.silent) ? false : undefined
  });
  if (flags.json) { out(res, flags); return res.ok ? 0 : 1; }
  if (!res.ok) { console.log('Preview failed at stage ' + res.stage + ': ' + (res.message || '')); for (const e of (res.errors || []).slice(0, 10)) console.log('  ' + (e.sceneId || '') + ' ' + e.code + ': ' + (e.message || '')); return 1; }
  console.log('Preview: ' + res.output);
  console.log('  Duration: ' + res.durationSec + 's · frames: ' + res.frames + ' · verified: ' + res.verification.ok + ' · packets: ' + (res.verification.info ? res.verification.info.packetCount : '?') + ' · audio streams: ' + (res.verification.info ? res.verification.info.audioStreams : '?') + (res.verification.info && res.verification.info.loudness ? ' · ' + res.verification.info.loudness.integratedLufs + ' LUFS / ' + res.verification.info.loudness.truePeakDbfs + ' dBTP' : ''));
  console.log('  Review: ' + res.review.html);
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
    previewWorkers: flags.previewWorkers ? Number(flags.previewWorkers) : 1, previewSeconds: flags.seconds ? Number(flags.seconds) : 20,
    format: flags.format || flags.ratio, audio: (flags['no-audio'] || flags.silent) ? false : undefined,
    fps: flags.fps ? Number(flags.fps) : undefined, ssaa: flags.ssaa ? Number(flags.ssaa) : undefined,
    draft: Boolean(flags.draft), transparent: Boolean(flags.transparent), '4k': Boolean(flags['4k']),
    sound: audioOpts(flags).sound, outputName: flags.output && !String(flags.output).includes('/') ? String(flags.output) : undefined,
    outputPath: flags.output && String(flags.output).includes('/') ? path.resolve(process.cwd(), String(flags.output)) : undefined
  });
  if (flags.json) { out(res, flags); return res.ok ? 0 : 1; }
  if (!res.ok) { console.log('Render blocked at stage ' + res.stage + ': ' + (res.message || res.code || '')); for (const e of (res.errors || []).slice(0, 12)) console.log('  ' + (e.sceneId || '') + ' ' + e.code + ': ' + (e.message || '')); return 1; }
  console.log('Film: ' + res.output);
  console.log('  Duration: ' + res.durationSec + 's (' + (res.durationSec / 60).toFixed(2) + ' min) · frames: ' + res.frames + ' · ' + (res.bytes / 1048576).toFixed(1) + ' MB');
  console.log('  Render: ' + (res.renderMs / 1000).toFixed(1) + 's with ' + res.workers + ' worker(s)');
  if (res.verification.info.loudness) console.log('  Audio: AES? AAC 48k stereo · loudness ' + res.verification.info.loudness.integratedLufs + ' LUFS · true peak ' + res.verification.info.loudness.truePeakDbfs + ' dBTP');
  console.log('  Verified: ' + res.verification.ok + ' · packets: ' + res.verification.info.packetCount + ' · codec ' + res.verification.info.codec + ' · ' + res.verification.info.width + 'x' + res.verification.info.height + ' · ' + res.verification.info.fps + ' fps · audio streams: ' + res.verification.info.audioStreams + (res.verification.info.audioStreams ? ' (' + res.verification.info.audioCodec + ')' : ''));
  console.log('  Review: ' + res.review.html);
  console.log('  Validation: ' + (res.validation.ok ? 'PASS' : 'FAIL'));
  return 0;
}

async function cmdStatus(id, flags) {
  if (!id) { console.error('status requires a project id'); return 2; }
  const st = core.status(id);
  if (flags.json) { out(st, flags); return 0; }
  console.log('Project ' + st.id + ' — stage: ' + st.stage);
  printBrief((await core.load(id)).brief);
  console.log('Scenes: ' + st.scenes + ' · ' + st.durationSec + 's · theme ' + st.theme + ' · ' + (st.ratio || '16:9') + ' · audio ' + (st.audio === false ? 'off' : 'on'));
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
    case 'icons': case 'icon': return cmdIcons(args.slice(1), flags);
    case 'compose': return cmdCompose(args[0], flags);
    case 'scene-edit': return cmdSceneEdit(args[0], args[1], flags);
    case 'asset': return cmdAsset(args, flags);
    case 'tools': {
      const composer = require('../src/video/composer');
      const schemaDir = path.join(root, 'schemas');
      const outObj = {
        tools: composer.describeTools(), actions: StickStudio.video.registry.actions.list(),
        props: StickStudio.video.registry.props.list(),
        locations: Object.keys(require('../src/video/locations').CATALOG),
        expressions: Object.keys(require('../src/video/rig/expressions').EXPRESSIONS),
        cast: require('../src/video/rig/cast').list(),
        outfits: require('../src/video/rig/outfits').listOutfits(),
        packs: require('../src/video/rig/outfits').listPacks(),
        professions: require('../src/video/rig/outfits').listProfessions(),
        moods: require('../src/video/moods').list(),
        storyShapes: require('../src/video/story-shapes').list().map((x) => x.id),
        themes: StickStudio.video.theme.list(),
        directorSchema: path.join(schemaDir, 'director.schema.json'), sceneSchema: path.join(schemaDir, 'scene.schema.json')
      };
      if (flags.json) out(outObj, flags); else console.log(JSON.stringify(outObj, null, 2));
      return 0;
    }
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
    case 'lint': {
      const target = args[0];
      if (!target) { console.error('lint requires a project id'); return 2; }
      const lintLib = require('../src/video/lint');
      const projectLib = require('../src/video/project');
      const bundle = projectLib.loadBundle(target);
      if (!bundle) { console.error('Project not found: ' + target); return 2; }
      const dims = { width: bundle.project.render.width || 1920, height: bundle.project.render.height || 1080 };
      const report = lintLib.lintProject(bundle.project, bundle.scenes, { theme: bundle.project.theme || bundle.brief.theme, dims, locale: bundle.project.activeLocale || bundle.brief.locale || 'en' });
      const outPath = path.join(bundle.paths.reviewDir, 'lint.json');
      fs.mkdirSync(bundle.paths.reviewDir, { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
      if (flags.json) { out(report, flags); return report.ok ? 0 : 1; }
      console.log('Lint ' + target + ': ' + (report.ok ? 'PASS' : 'FAIL') + ' · errors ' + report.errors + ' · warnings ' + report.warnings);
      for (const sc of report.scenes) for (const e of sc.errors.slice(0, 20)) console.log('  ERROR ' + sc.sceneId + ' ' + e.code + ': ' + (e.message || '') + (e.id || e.actorId ? ' [' + (e.id || e.actorId) + ']' : ''));
      console.log('Report: ' + outPath);
      return report.ok ? 0 : 1;
    }

    case 'describe': {
      const id = args[0];
      if (!id) { console.error('describe requires a project id'); return 2; }
      const projectLib = require('../src/video/project');
      const compileLib = require('../src/video/scene/compile');
      const describeScene = require('../src/video/review/describe-scene');
      const b = projectLib.loadBundle(id);
      const locale = flags.lang || flags.locale || b.project.activeLocale || b.brief.locale || 'en';
      const dims = { width: b.project.render.width || 1920, height: b.project.render.height || 1080 };
      const compiled = compileLib.compileScenes(b.scenes, { fps: b.project.render.fps || 30, width: dims.width, height: dims.height });
      const report = describeScene.describeProject(compiled, { locale });
      const text = report.map((d) => describeScene.describeCompiledSceneText(compiled.find((c) => c.sceneId === d.sceneId), { locale })).join('\n\n');
      if (flags.json) out(report, flags); else console.log(text);
      return 0;
    }
    case 'prepublish': {
      const id = args[0];
      if (!id) { console.error('prepublish requires a project id'); return 2; }
      const prepub = require('../src/video/review/prepublish');
      const report = prepub.buildPrepublishReport(id, {});
      const b = core.load(id);
      const paths = prepub.writePrepublishReport(report, b.paths.reviewDir);
      if (flags.json) out(report, flags);
      else {
        console.log('Pre-publish report — ' + report.title + ' (' + id + ')');
        console.log('  Originality question: ' + report.originalityQuestion);
        console.log('  Story shape: ' + report.originality.storyShape + ' · cast: ' + report.originality.castUsed.join(', '));
        console.log('  Stillness: longest ' + report.stillness.longestStillSec + 's (warn above ' + report.stillness.maxGapSec + 's)');
        console.log('  Sameness: ' + report.sameness.warnings.length + ' warning(s) vs ' + report.sameness.checkedProjects + ' previous project(s)');
        console.log('  Safety: ' + report.safety.errors.length + ' error(s), ' + report.safety.warnings.length + ' warning(s)');
        console.log('  Contribution record: ' + (report.contributionMissing.length ? 'missing ' + report.contributionMissing.join(', ') : 'complete'));
        console.log('  Warnings: ' + report.warnings.length + ' · Errors: ' + report.errors.length);
        console.log('  Report: ' + paths.htmlPath + ' · ' + paths.jsonPath);
      }
      return 0;
    }
    case 'audit': {
      const id = args[0];
      if (!id) { console.error('audit requires a project id'); return 2; }
      const va = require('../src/video/review/visual-audit');
      const res = va.auditProject(id, { previewSeconds: flags.seconds ? Number(flags.seconds) : undefined, locale: flags.lang || flags.locale });
      const outPath = va.writeVisualAudit(res.report, res.bundle.paths.reviewDir);
      if (flags.json) out(res.report, flags);
      else {
        console.log('Visual audit — ' + id + ': ' + (res.report.ok ? 'automated checks pass' : 'issues found'));
        console.log('  Geometry: ' + (res.report.geometry.ok ? 'OK' : 'issues') + ' · Pixels: ' + (res.report.pixels.ok ? 'OK' : 'issues') + ' · Timeline stillness: ' + res.report.timelineStillness.longestStillSec + 's');
        console.log('  Validation: ' + (res.report.validation.ok ? 'PASS' : 'FAIL') + ' · Lint: ' + (res.report.lint.ok ? 'PASS' : res.report.lint.errors.length + ' errors'));
        console.log('  Report: ' + outPath);
        console.log('  Note: ' + res.report.honestNote);
      }
      return res.report.ok ? 0 : 1;
    }
    case 'outfits': {
      const o = require('../src/video/rig/outfits');
      if (flags.json) out({ packs: o.listPacks(), professions: o.listProfessions(), outfits: o.listOutfits(flags.pack) }, flags);
      else {
        for (const p of o.listPacks()) console.log(packLine(p));
        console.log('Professions: ' + o.listProfessions().join(', '));
        for (const x of o.listOutfits(flags.pack || null)) console.log('  ' + x.id + ' — ' + x.label + ' · ' + x.profession + ' · ' + x.clothing.style + ' · ' + x.clothing.top + (x.clothing.pattern ? ' · ' + x.clothing.pattern : ''));
      }
      return 0;
    }
    case 'licenses': {
      const lib = require('../src/video/licenses');
      if (flags.json) out({ bundled: lib.list(), rules: lib.EXTERNAL_RULES }, flags);
      else {
        for (const item of lib.list()) console.log(item.name + ' — ' + item.license + ' — ' + item.source);
        for (const r of lib.EXTERNAL_RULES) console.log('  note: ' + r);
      }
      return 0;
    }
    case 'cast': {
      const castLib = require('../src/video/rig/cast');
      const rows = castLib.list();
      if (flags.json) out(rows, flags);
      else for (const c of rows) console.log(c.id + ' — ' + c.name + (c.main ? ' [main]' : '') + ' · ' + c.ageGroup + ' · ' + c.gender + ' · hair: ' + c.hair + ' · profession: ' + c.profession + ' · feature: ' + (c.feature || '') + ' · signature: ' + c.signature);
      return 0;
    }

    default: console.error('Unknown command: ' + cmd + ' (run with --help)'); return 2;
  }
}

main().then((code) => { process.exitCode = code || 0; }).catch((error) => {
  console.error('Error: ' + (error && error.message || error));
  if (process.env.STICKSTUDIO_DEBUG && error && error.stack) console.error(error.stack);
  process.exitCode = 1;
});
