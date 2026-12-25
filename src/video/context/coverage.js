'use strict';

function computeCoverage(scene) {
  const ctx = scene.context || {};
  const dirs = ctx.directions || [];
  const beatIds = new Set((scene.beats || []).map((b) => b.id));
  const textIds = new Set((scene.text || []).map((t) => t.id));
  const presIds = new Set((scene.presentation || []).map((p) => p.id));
  const propIds = new Set((scene.props || []).map((p) => p.id));
  const cameraIds = new Set();
  for (const b of scene.beats || []) if (b.kind === 'camera' || (b.kind === 'stage' && ['cameraTo', 'focusOn'].includes(b.action))) cameraIds.add(b.id);
  for (const k of (scene.camera && scene.camera.keyframes) || []) if (k.id) cameraIds.add(k.id);
  const map = [];
  let covered = 0;
  let unmapped = 0;
  for (const dir of dirs) {
    const targets = dir.targets || dir.mapped || [];
    const valid = [];
    for (const t of targets) {
      const id = typeof t === 'string' ? t : t.id;
      const type = typeof t === 'string' ? guessType(t) : (t.type || guessType(id));
      const exists = type === 'beat' ? beatIds.has(id) : type === 'text' ? textIds.has(id) : type === 'presentation' ? presIds.has(id) : type === 'prop' ? propIds.has(id) : type === 'camera' ? cameraIds.has(id) : (beatIds.has(id) || textIds.has(id) || presIds.has(id));
      if (exists) valid.push({ type, id });
    }
    if (valid.length) covered++;
    else unmapped++;
    map.push({ id: dir.id, text: dir.text, subitems: dir.subitems || [], targets: valid, covered: valid.length > 0 });
  }
  return {
    total: dirs.length,
    covered,
    unmapped,
    strict: Boolean(ctx.strictCoverage),
    ok: unmapped === 0,
    map
  };
}

function guessType(id) {
  if (/^b\d|^beat|^b-/.test(id)) return 'beat';
  if (/^t\d|^txt|^cue/.test(id)) return 'text';
  if (/^p\d|^pr\d|^pres/.test(id) || /-(pres|card|puzzle|timeline|brain|library|memory|mirror|photos)/.test(id)) return 'presentation';
  if (/^prop|^obj/.test(id)) return 'prop';
  if (/^cam/.test(id)) return 'camera';
  return 'any';
}

function attachCoverage(scene, mapping) {
  const s = scene;
  s.context = s.context || {};
  if (!s.context.directions && mapping && mapping.directions) s.context.directions = mapping.directions;
  if (mapping && mapping.map) {
    for (const m of mapping.map) {
      const dir = (s.context.directions || []).find((d) => d.id === m.id);
      if (dir) dir.targets = m.targets;
    }
  }
  s.context.coverage = computeCoverage(s);
  return s.context.coverage;
}

function coverageReport(scene) {
  return computeCoverage(scene);
}

module.exports = { computeCoverage, attachCoverage, coverageReport };
