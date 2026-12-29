'use strict';

const util = require('./util');

// First-class output formats. A project is composed for its own frame: every
// coordinate, safe area, caption band, camera framing goal and default stage
// position adapts to the chosen dimensions rather than cropping a 16:9 film.
const FORMATS = {
  '16:9': { ratio: '16:9', width: 1920, height: 1080, orientation: 'landscape', label: 'Horizontal 16:9' },
  '9:16': { ratio: '9:16', width: 1080, height: 1920, orientation: 'portrait', label: 'Vertical 9:16' },
  '1:1': { ratio: '1:1', width: 1080, height: 1080, orientation: 'square', label: 'Square 1:1' },
  '4:5': { ratio: '4:5', width: 1080, height: 1350, orientation: 'portrait', label: 'Portrait 4:5' }
};

const ALIASES = {
  '16:9': '16:9', '16x9': '16:9', '1.78': '16:9', landscape: '16:9', horizontal: '16:9', wide: '16:9', youtube: '16:9', film: '16:9',
  '9:16': '9:16', '9x16': '9:16', '0.5625': '9:16', vertical: '9:16', portrait: '9:16', shorts: '9:16', short: '9:16', reels: '9:16', tiktok: '9:16', phone: '9:16',
  '1:1': '1:1', '1x1': '1:1', square: '1:1',
  '4:5': '4:5', '4x5': '4:5'
};

function isVerticalDims(width, height) {
  return (height || 0) > (width || 0) * 1.05;
}

function orientationOf(width, height) {
  const w = width || 1920;
  const h = height || 1080;
  if (Math.abs(w - h) < 2) return 'square';
  return h > w ? 'portrait' : 'landscape';
}

function ratioForDims(width, height) {
  const w = Number(width) || 1920;
  const h = Number(height) || 1080;
  const g = (function gcd(a, b) { return b ? gcd(b, a % b) : a; })(Math.round(w), Math.round(h));
  return Math.round(w / g) + ':' + Math.round(h / g);
}

function normalizeFormat(input, fallback) {
  const base = fallback || FORMATS['16:9'];
  if (input === undefined || input === null || input === '') return Object.assign({}, base);
  if (typeof input === 'string') {
    const key = ALIASES[input.trim().toLowerCase()];
    if (key) return Object.assign({}, FORMATS[key]);
    return Object.assign({}, base);
  }
  if (typeof input === 'object') {
    let width = Number(input.width || (input.resolution && input.resolution.width));
    let height = Number(input.height || (input.resolution && input.resolution.height));
    const raw = input.ratio || input.format || input.aspect || input.orientation;
    if ((!width || !height) && raw && typeof raw === 'string') {
      const key = ALIASES[raw.trim().toLowerCase()];
      const preset = key ? FORMATS[key] : null;
      if (preset) { width = preset.width; height = preset.height; }
    }
    if (width && !height) height = Math.round(width * 9 / 16);
    if (height && !width) width = Math.round(height * 16 / 9);
    if (width && height) {
      const orientation = orientationOf(width, height);
      return {
        ratio: input.ratio && /^\d+:\d+$/.test(String(input.ratio)) ? String(input.ratio) : ratioForDims(width, height),
        width: Math.round(width), height: Math.round(height), orientation, label: input.label || (orientation === 'portrait' ? 'Vertical ' : orientation === 'square' ? 'Square ' : 'Horizontal ') + ratioForDims(width, height)
      };
    }
  }
  return Object.assign({}, base);
}

function formatFrom(value, fallback) {
  if (value && typeof value === 'object' && value.ratio && value.width && value.height) return normalizeFormat(value, fallback);
  return normalizeFormat(value, fallback);
}

function dimsFor(input) {
  const f = formatFrom(input);
  return { width: f.width, height: f.height, ratio: f.ratio, orientation: f.orientation };
}

const PORTRAIT = {
  safeX: 65, safeRight: 130, safeTop: 192, safeBottom: 384,
  captionTop: 1320, captionWidth: 885,
  groundY: 1236, fontScale: 1.0, titleOffset: 40
};

const DEFAULT_LAYOUT = { width: 1920, height: 1080, safeX: 96, safeLeft: 96, safeRight: 96, safeTop: 54, safeBottom: 54, groundY: 760, captionTop: 820, captionWidth: 1420, gridColumns: 12, chapterCard: { x: 160, y: 270, w: 1600, h: 520 } };

function layoutFor(theme, dims) {
  const t = theme || {};
  const base = Object.assign({}, DEFAULT_LAYOUT, t.layout || {});
  const W = (dims && dims.width) || base.width || 1920;
  const H = (dims && dims.height) || base.height || 1080;
  const orientation = orientationOf(W, H);
  if (orientation === 'landscape' && W === 1920 && H === 1080) return Object.assign({}, base, { width: W, height: H, safeLeft: base.safeLeft || base.safeX || 96, safeRight: base.safeRight || base.safeX || 96 });
  if (orientation === 'portrait') {
    const widthRatio = W / 1080;
    const sx = Math.round(W * PORTRAIT.safeX / 1080);
    const sr = Math.round(W * PORTRAIT.safeRight / 1080);
    const safeTop = Math.round(H * 0.10);
    const safeBottom = Math.round(H * 0.20);
    const captionWidth = W - sx - sr;
    return Object.assign({}, base, {
      width: W, height: H,
      safeX: sx, safeLeft: sx, safeRight: sr, safeTop, safeBottom,
      groundY: Math.round(H * (PORTRAIT.groundY / 1920)),
      captionTop: H - safeBottom - Math.round(Math.min(236, Math.max(180, W * 0.2))),
      captionWidth,
      gridColumns: 6,
      chapterCard: { x: sx, y: Math.round(H * 0.2), w: W - sx - sr, h: Math.round(H * 0.26) }
    });
  }
  const scale = Math.min(W / 1920, H / 1080);
  const sx = Math.round((base.safeX || 96) * scale);
  const sr = Math.round((base.safeRight || base.safeX || 96) * scale);
  return Object.assign({}, base, {
    width: W, height: H, safeX: sx, safeLeft: sx, safeRight: sr,
    safeTop: Math.round((base.safeTop || 54) * scale),
    safeBottom: Math.round((base.safeBottom || 54) * scale),
    groundY: Math.round((base.groundY || 760) * Math.max(H / 1080, 0.75)),
    captionTop: H - Math.round(Math.min(340, Math.max(220, H * 0.28))),
    captionWidth: Math.min(base.captionWidth || 1420, W - 2 * sx)
  });
}

function scaleSizes(sizes, factor) {
  if (!sizes) return sizes;
  const out = {};
  for (const key of Object.keys(sizes)) {
    const v = sizes[key];
    if (typeof v === 'number') out[key] = Math.round(v * factor);
    else if (v && typeof v === 'object') {
      out[key] = {};
      for (const lang of Object.keys(v)) out[key][lang] = typeof v[lang] === 'number' ? Math.round(v[lang] * factor) : v[lang];
    } else out[key] = v;
  }
  return out;
}

// Effective theme for a target frame: themes own palette/character/style, but
// safe areas and layout tokens must match the actual frame (and phone-readable
// typography in portrait).
function themeFor(theme, dims) {
  const t = theme;
  if (!t || !dims) return t;
  const W = dims.width || t.layout && t.layout.width || 1920;
  const H = dims.height || t.layout && t.layout.height || 1080;
  if (t._formatW === W && t._formatH === H) return t;
  const orientation = orientationOf(W, H);
  const layout = layoutFor(t, { width: W, height: H });
  let typography = t.typography;
  if (orientation === 'portrait' && typography && typography.sizes) {
    typography = Object.assign({}, typography, { sizes: scaleSizes(typography.sizes, PORTRAIT.fontScale) });
  }
  if (orientation === 'landscape' && W === 1920 && H === 1080) return t;
  return Object.assign({}, t, { layout, typography, _formatW: W, _formatH: H });
}

function stageDefaults(input) {
  const f = formatFrom(input);
  const W = f.width;
  const H = f.height;
  if (f.orientation === 'portrait') {
    const L = layoutFor(FORMATS['9:16'], { width: W, height: H });
    const actorHeight = Math.round(Math.min(H * 0.42, W * 0.72));
    return {
      format: f, width: W, height: H, groundY: L.groundY,
      actorHeight, supportHeight: Math.round(actorHeight * 0.96),
      leadX: Math.round(W * 0.5), supportX: Math.round(W * 0.72),
      pairLeadX: Math.round(W * 0.34), pairSupportX: Math.round(W * 0.66),
      centerX: W / 2, centerY: H / 2,
      propX: Math.round(W * 0.62), propY: Math.round(H * 0.6),
      offLeft: -Math.max(160, Math.round(actorHeight * 0.62)),
      offRight: W + Math.max(160, Math.round(actorHeight * 0.62)),
      captionTop: L.captionTop, safeTop: L.safeTop
    };
  }
  const L = layoutFor(FORMATS['16:9'], { width: W, height: H });
  const actorHeight = Math.round(H * 0.5);
  return {
    format: f, width: W, height: H, groundY: L.groundY,
    actorHeight, supportHeight: Math.round(actorHeight * 0.96),
    leadX: Math.round(540 * W / 1920), supportX: Math.round(940 * W / 1920),
    pairLeadX: Math.round(540 * W / 1920), pairSupportX: Math.round(940 * W / 1920),
    centerX: W / 2, centerY: H / 2,
    propX: Math.round(1160 * W / 1920), propY: Math.round(650 * H / 1080),
    offLeft: -Math.max(120, Math.round(actorHeight * 0.62)),
    offRight: W + Math.max(120, Math.round(actorHeight * 0.62)),
    captionTop: L.captionTop, safeTop: L.safeTop
  };
}

// Re-frame a scene authored for one frame size so the same project can render
// a different format without cropping. Captions, pop-ups and actors re-layout
// in the target frame; the scene graph (ids, beats, timing) is preserved.
function reframeScene(scene, fromDims, toDims) {
  if (!scene || !fromDims || !toDims) return scene;
  const sw = fromDims.width || 1920, sh = fromDims.height || 1080;
  const tw = toDims.width || 1920, th = toDims.height || 1080;
  if (sw === tw && sh === th) return scene;
  const sx = tw / sw;
  const sy = th / sh;
  const s = util.clone(scene);
  const fromStage = stageDefaults({ width: sw, height: sh });
  const toStage = stageDefaults({ width: tw, height: th });
  const mapX = (x) => Math.round((x * sx) * 100) / 100;
  const mapY = (y) => Math.round((y * sy) * 100) / 100;
  const heightScale = toStage.actorHeight / fromStage.actorHeight;
  for (const actor of s.actors || []) {
    const st = actor.start || (actor.start = {});
    if (typeof st.x === 'number') st.x = mapX(st.x);
    if (typeof st.y === 'number') st.y = mapY(st.y);
    if (typeof st.height === 'number') st.height = Math.round(st.height * heightScale);
    for (const a of actor.actions || []) {
      const p = a.params || {};
      if (typeof p.x === 'number') p.x = mapX(p.x);
      if (typeof p.y === 'number') p.y = mapY(p.y);
      if (typeof p.dx === 'number') p.dx = Math.round(p.dx * sx * 100) / 100;
      if (typeof p.height === 'number' && a.action === 'jump') p.height = Math.round(p.height * heightScale);
    }
  }
  for (const prop of s.props || []) {
    if (typeof prop.x === 'number') prop.x = mapX(prop.x);
    if (typeof prop.y === 'number') prop.y = mapY(prop.y);
    if (typeof prop.scale === 'number') prop.scale = Math.round(prop.scale * heightScale * 100) / 100;
    if (prop.x === undefined && prop.y !== undefined) prop.y = mapY(prop.y);
    for (const a of prop.actions || []) {
      const p = a.params || {};
      if (typeof p.x === 'number') p.x = mapX(p.x);
      if (typeof p.y === 'number') p.y = mapY(p.y);
      if (typeof p.toY === 'number') p.toY = mapY(p.toY);
    }
  }
  for (const beat of s.beats || []) {
    const p = beat.params || {};
    if (typeof p.x === 'number') p.x = mapX(p.x);
    if (typeof p.y === 'number') p.y = mapY(p.y);
    if (typeof p.dx === 'number' && (beat.action === 'push' || beat.action === 'pull')) p.dx = Math.round(p.dx * sx * 100) / 100;
  }
  for (const cue of s.text || []) {
    if (typeof cue.x === 'number') cue.x = mapX(cue.x);
    if (typeof cue.y === 'number') cue.y = mapY(cue.y);
    if (typeof cue.w === 'number') cue.w = Math.round(cue.w * sx);
    if (typeof cue.h === 'number') cue.h = Math.round(cue.h * sy);
    if (cue.lockedLayout === undefined) cue.lockedLayout = false;
  }
  for (const d of s.dialogue || []) {
    if (typeof d.x === 'number') d.x = mapX(d.x);
    if (typeof d.y === 'number') d.y = mapY(d.y);
  }
  for (const item of s.presentation || []) {
    if (typeof item.x === 'number') item.x = mapX(item.x);
    if (typeof item.y === 'number') item.y = mapY(item.y);
    if (typeof item.w === 'number') item.w = Math.round(item.w * sx);
    if (typeof item.h === 'number') item.h = Math.round(item.h * sy);
  }
  if (s.camera) {
    const cam = util.clone(s.camera);
    if (cam.start) {
      cam.start.x = mapX(cam.start.x === undefined ? sw / 2 : cam.start.x);
      cam.start.y = mapY(cam.start.y === undefined ? sh / 2 : cam.start.y);
    }
    if (Array.isArray(cam.keyframes)) for (const k of cam.keyframes) {
      if (typeof k.x === 'number') k.x = mapX(k.x);
      if (typeof k.y === 'number') k.y = mapY(k.y);
    }
    if (Array.isArray(cam.shots)) for (const sh2 of cam.shots) {
      if (sh2.shot === 'custom' || typeof sh2.x === 'number' || typeof sh2.y === 'number') {
        if (typeof sh2.x === 'number') sh2.x = mapX(sh2.x);
        if (typeof sh2.y === 'number') sh2.y = mapY(sh2.y);
      }
    }
    s.camera = cam;
  }
  if (s.layout && typeof s.layout === 'object') {
    if (typeof s.layout.groundY === 'number') s.layout.groundY = toStage.groundY;
  }
  return s;
}

module.exports = { FORMATS, ALIASES, normalizeFormat, formatFrom, dimsFor, isVerticalDims, orientationOf, ratioForDims, layoutFor, themeFor, stageDefaults, reframeScene };
