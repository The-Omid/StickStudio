'use strict';

// Open-source icon library resolver (Node-only, expanded at plan time into
// bounded vector props so previews/renders stay offline and dependency-free).
// Bundled library: Font Awesome Free 6.7.2 (Icons: CC BY 4.0).

const fs = require('fs');
const path = require('path');
const util = require('./util');

const ROOT = path.resolve(__dirname, '..', '..');
const LIB_DIR = path.join(ROOT, 'assets', 'icons', 'fontawesome');
const FA_VERSION = '6.7.2';
const FA_ATTRIBUTION = 'Font Awesome Free ' + FA_VERSION + ' by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License) Copyright 2024 Fonticons, Inc.';

const KEYWORDS = {
  'cart-shopping': 'cart trolley shopping buy groceries', 'basket-shopping': 'basket shopping groceries',
  store: 'store shop supermarket market', shop: 'shop store supermarket', warehouse: 'warehouse storage stock',
  snowflake: 'snow cold freeze ice freezer', 'temperature-low': 'cold temperature cool frozen',
  'temperature-arrow-down': 'cold cool freeze temperature', 'door-closed': 'door closed entrance lock',
  'door-open': 'door open exit entrance', box: 'box cardboard package', 'boxes-stacked': 'boxes stack storage crates',
  cube: 'cube block', 'bottle-water': 'water bottle drink', 'wine-bottle': 'bottle wine', jar: 'jar container can',
  'mobile-screen': 'phone mobile screen', 'mobile-screen-button': 'phone mobile tap', phone: 'phone call',
  'comment-dots': 'message chat text comment', message: 'message text chat', 'calendar-days': 'calendar days date',
  calendar: 'calendar date month', 'baseball-bat-ball': 'bat baseball swing weapon', baseball: 'ball baseball',
  tv: 'tv television screen static', couch: 'couch sofa living room', 'window-maximize': 'window room outside',
  house: 'house home outside', car: 'car road vehicle', 'traffic-light': 'traffic light signal road crossing',
  moon: 'moon night', sun: 'sun day light', cloud: 'cloud sky', 'cloud-rain': 'rain cloud weather',
  wind: 'wind air breeze', lightbulb: 'idea light lamp bulb', clock: 'clock time', 'heart-pulse': 'heartbeat pulse fear',
  'triangle-exclamation': 'warning danger alert', skull: 'death skull danger zombie', ghost: 'ghost spooky shadow',
  biohazard: 'biohazard zombie infection', 'person-walking': 'walk person zombie', 'person-running': 'run running chase',
  hand: 'hand palm stop', 'magnifying-glass': 'search inspect look', lock: 'lock locked security', key: 'key unlock',
  fire: 'fire flame burn', eye: 'eye look see watch', 'ear-listen': 'listen hear sound', bolt: 'power electricity energy',
  plug: 'plug power', 'toggle-off': 'off switch', 'arrows-rotate': 'reload rotate cycle', music: 'music notes',
  star: 'star', 'trash-can': 'trash bin', receipt: 'receipt list rules note', 'bottle-droplet': 'bottle liquid',
  'signs-post': 'sign road direction rules', 'baseball-bat-ball': 'bat swing hit weapon'
};

function listIcons() {
  if (!fs.existsSync(LIB_DIR)) return [];
  return fs.readdirSync(LIB_DIR).filter((f) => f.endsWith('.svg')).map((f) => f.replace(/\.svg$/, '')).sort();
}

function searchIcons(query, limit) {
  const q = String(query || '').toLowerCase().trim();
  const all = listIcons();
  if (!q) return all.slice(0, limit || 50);
  return all.filter((name) => name.includes(q) || (KEYWORDS[name] || '').includes(q)).slice(0, limit || 20);
}

function resolveIconSpec(spec) {
  if (!spec) return null;
  if (typeof spec === 'string') {
    const raw = spec.replace(/^icon:/i, '');
    if (raw.includes(':')) {
      const parts = raw.split(':');
      return { library: parts[0].toLowerCase(), name: parts.slice(1).join(':').toLowerCase() };
    }
    return { library: 'fontawesome', name: raw.toLowerCase() };
  }
  if (typeof spec === 'object') {
    const raw = spec.icon || spec.name || (typeof spec.kind === 'string' && /^icon:/.test(spec.kind) ? spec.kind : null);
    if (!raw) return null;
    return resolveIconSpec(raw);
  }
  return null;
}

// ---------- SVG path flattening (subset used by solid icon sets) ----------

function tokenizePath(d) {
  const tokens = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/gi;
  let m;
  while ((m = re.exec(d))) {
    if (m[1]) tokens.push({ cmd: m[1] });
    else tokens.push({ num: parseFloat(m[2]) });
  }
  return tokens;
}

function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

function simplify(points, maxPoints, epsilon) {
  if (points.length <= maxPoints) return points;
  // Ramer-Douglas-Peucker on open polyline; callers split closed loops.
  const keep = new Uint8Array(points.length);
  keep[0] = 1; keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  const eps = epsilon || 0.35;
  while (stack.length) {
    const [a, b] = stack.pop();
    let maxD = -1, idx = -1;
    const ax = points[a][0], ay = points[a][1], bx = points[b][0], by = points[b][1];
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1e-9;
    for (let i = a + 1; i < b; i++) {
      const t = Math.max(0, Math.min(1, ((points[i][0] - ax) * dx + (points[i][1] - ay) * dy) / len2));
      const px = ax + t * dx, py = ay + t * dy;
      const dd = Math.hypot(points[i][0] - px, points[i][1] - py);
      if (dd > maxD) { maxD = dd; idx = i; }
    }
    if (maxD > eps && idx > a && idx < b) {
      keep[idx] = 1;
      stack.push([a, idx]); stack.push([idx, b]);
    }
  }
  const out = [];
  for (let i = 0; i < points.length; i++) if (keep[i]) out.push(points[i]);
  if (out.length > maxPoints) {
    // uniform downsample preserving shape
    const thin = [];
    for (let i = 0; i < maxPoints; i++) thin.push(out[Math.round(i * (out.length - 1) / (maxPoints - 1))]);
    return thin;
  }
  return out;
}

function flattenPath(d, vw, vh) {
  const tokens = tokenizePath(d);
  const contours = [];
  let cur = null;
  let pos = [0, 0];
  let start = [0, 0];
  let prevCtrl = null;
  let prevCmd = '';
  let i = 0;
  const num = () => (tokens[i] && tokens[i].num !== undefined ? tokens[i++].num : 0);
  const ensure = () => { if (!cur) { cur = []; contours.push(cur); } };
  const lineTo = (x, y) => { ensure(); cur.push([x, y]); pos = [x, y]; prevCtrl = null; };
  while (i < tokens.length) {
    let cmd = prevCmd;
    if (tokens[i].cmd) cmd = tokens[i++].cmd;
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === 'M') {
      let x = num(), y = num();
      if (rel) { x += pos[0]; y += pos[1]; }
      cur = [];
      contours.push(cur);
      cur.push([x, y]); pos = [x, y]; start = [x, y]; prevCtrl = null;
      prevCmd = rel ? 'l' : 'L';
    } else if (C === 'L') {
      let x = num(), y = num(); if (rel) { x += pos[0]; y += pos[1]; }
      lineTo(x, y);
      prevCmd = cmd;
    } else if (C === 'H') {
      let x = num(); if (rel) x += pos[0];
      lineTo(x, pos[1]);
      prevCmd = cmd;
    } else if (C === 'V') {
      let y = num(); if (rel) y += pos[1];
      lineTo(pos[0], y);
      prevCmd = cmd;
    } else if (C === 'C') {
      let x1 = num(), y1 = num(), x2 = num(), y2 = num(), x = num(), y = num();
      if (rel) { x1 += pos[0]; y1 += pos[1]; x2 += pos[0]; y2 += pos[1]; x += pos[0]; y += pos[1]; }
      const p0 = pos;
      for (let k = 1; k <= 8; k++) {
        const t = k / 8, mt = 1 - t;
        const bx = mt * mt * mt * p0[0] + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x;
        const by = mt * mt * mt * p0[1] + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y;
        ensure(); cur.push([bx, by]);
      }
      pos = [x, y]; prevCtrl = [x2, y2]; prevCmd = cmd;
    } else if (C === 'S') {
      let x2 = num(), y2 = num(), x = num(), y = num();
      if (rel) { x2 += pos[0]; y2 += pos[1]; x += pos[0]; y += pos[1]; }
      const x1 = prevCtrl ? 2 * pos[0] - prevCtrl[0] : pos[0];
      const y1 = prevCtrl ? 2 * pos[1] - prevCtrl[1] : pos[1];
      const p0 = pos;
      for (let k = 1; k <= 8; k++) {
        const t = k / 8, mt = 1 - t;
        const bx = mt * mt * mt * p0[0] + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x;
        const by = mt * mt * mt * p0[1] + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y;
        ensure(); cur.push([bx, by]);
      }
      pos = [x, y]; prevCtrl = [x2, y2]; prevCmd = cmd;
    } else if (C === 'Q') {
      let x1 = num(), y1 = num(), x = num(), y = num();
      if (rel) { x1 += pos[0]; y1 += pos[1]; x += pos[0]; y += pos[1]; }
      const p0 = pos;
      for (let k = 1; k <= 6; k++) {
        const t = k / 6, mt = 1 - t;
        ensure(); cur.push([mt * mt * p0[0] + 2 * mt * t * x1 + t * t * x, mt * mt * p0[1] + 2 * mt * t * y1 + t * t * y]);
      }
      pos = [x, y]; prevCtrl = [x1, y1]; prevCmd = cmd;
    } else if (C === 'T') {
      let x = num(), y = num(); if (rel) { x += pos[0]; y += pos[1]; }
      const x1 = prevCtrl ? 2 * pos[0] - prevCtrl[0] : pos[0];
      const y1 = prevCtrl ? 2 * pos[1] - prevCtrl[1] : pos[1];
      const p0 = pos;
      for (let k = 1; k <= 6; k++) {
        const t = k / 6, mt = 1 - t;
        ensure(); cur.push([mt * mt * p0[0] + 2 * mt * t * x1 + t * t * x, mt * mt * p0[1] + 2 * mt * t * y1 + t * t * y]);
      }
      pos = [x, y]; prevCtrl = [x1, y1]; prevCmd = cmd;
    } else if (C === 'A') {
      let rx = Math.abs(num()), ry = Math.abs(num()), rot = num(), large = num(), sweep = num(), x = num(), y = num();
      if (rel) { x += pos[0]; y += pos[1]; }
      const p0 = pos;
      // endpoint to center parameterization (SVG spec)
      if (rx < 1e-6 || ry < 1e-6) { lineTo(x, y); }
      else {
        const phi = rot * Math.PI / 180;
        const cos = Math.cos(phi), sin = Math.sin(phi);
        const dx2 = (p0[0] - x) / 2, dy2 = (p0[1] - y) / 2;
        const x1p = cos * dx2 + sin * dy2, y1p = -sin * dx2 + cos * dy2;
        const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
        if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
        const sign = large !== sweep ? 1 : -1;
        const numr = Math.max(0, rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p);
        const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p || 1e-9;
        const coef = sign * Math.sqrt(numr / den);
        const cxp = coef * (rx * y1p / ry), cyp = coef * (-ry * x1p / rx);
        const cx = cos * cxp - sin * cyp + (p0[0] + x) / 2;
        const cy = sin * cxp + cos * cyp + (p0[1] + y) / 2;
        const ang = (ux, uy, vx, vy) => {
          const dot = ux * vx + uy * vy;
          const len = Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1e-9;
          let a = Math.acos(Math.max(-1, Math.min(1, dot / len)));
          if (ux * vy - uy * vx < 0) a = -a;
          return a;
        };
        const th1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
        let dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
        if (!sweep && dth > 0) dth -= 2 * Math.PI;
        if (sweep && dth < 0) dth += 2 * Math.PI;
        const steps = Math.max(4, Math.min(16, Math.ceil(Math.abs(dth) / (Math.PI / 8))));
        for (let k = 1; k <= steps; k++) {
          const th = th1 + dth * k / steps;
          const px = cx + cos * rx * Math.cos(th) - sin * ry * Math.sin(th);
          const py = cy + sin * rx * Math.cos(th) + cos * ry * Math.sin(th);
          ensure(); cur.push([px, py]);
        }
      }
      pos = [x, y]; prevCtrl = null; prevCmd = cmd;
    } else if (C === 'Z') {
      if (cur && cur.length > 1) {
        // close to start point; start a fresh contour on next M/L
        cur.push([start[0], start[1]]);
      }
      pos = start; cur = null; prevCtrl = null; prevCmd = cmd;
    } else {
      // unknown command: skip one token to guarantee progress
      if (tokens[i] && tokens[i].num !== undefined) i++;
    }
  }
  return contours.filter((c) => c.length >= 3);
}

function iconSvgToVector(svg, color, opts) {
  const o = opts || {};
  const raw = String(svg || '').replace(/<!--[\s\S]*?-->/g, '').replace(/\sxmlns(?::\w+)?\s*=\s*["'][^"']*["']/gi, '');
  if (/<script\b|on\w+\s*=|javascript:|https?:\/\/|xlink:href|href\s*=|<!\[CDATA\[|<foreignObject|<image|<use\b/i.test(raw)) {
    return { ok: false, error: 'unsafe_svg' };
  }
  const vb = raw.match(/viewBox\s*=\s*["']\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i) || raw.match(/viewBox\s*=\s*["']\s*0\s+0\s+(\d+)\s+(\d+)\s*["']/i);
  let vw = 512, vh = 512;
  if (vb) {
    if (vb.length === 5) { vw = parseFloat(vb[3]); vh = parseFloat(vb[4]); }
    else { vw = parseFloat(vb[1]); vh = parseFloat(vb[2]); }
  }
  const paths = [];
  const re = /<path\b([^>]*)\/?>/gi;
  let m;
  while ((m = re.exec(raw))) {
    const dm = m[1].match(/\bd\s*=\s*["']([^"']+)["']/i);
    if (dm) paths.push(dm[1]);
  }
  if (!paths.length) return { ok: false, error: 'no_path' };
  const nodes = [];
  const maxContours = 20;
  let contourCount = 0;
  for (const d of paths) {
    const contours = flattenPath(d, vw, vh);
    for (const contour of contours) {
      if (contourCount >= maxContours || nodes.length >= 44) break;
      // normalize
      const norm = contour.map(([x, y]) => [util.clamp01(x / vw), util.clamp01(y / vh)]);
      const closed = norm.length > 4 && dist(norm[0], norm[norm.length - 1]) < 0.02;
      const pts = simplify(norm, 56, 0.004);
      if (pts.length < 3) continue;
      nodes.push({ kind: 'path', color, stroke: o.stroke === undefined ? 0.012 : o.stroke, fill: true, closed, points: pts.map((p) => [Math.round(p[0] * 10000) / 10000, Math.round(p[1] * 10000) / 10000]) });
      contourCount++;
    }
  }
  if (!nodes.length) return { ok: false, error: 'empty_path' };
  const drawing = { width: 512, height: 512, layers: nodes, anchors: { center: [0.5, 0.5] } };
  const check = require('./draw/vector').validateVector(drawing);
  if (!check.ok) return { ok: false, error: check.errors[0].message };
  return { ok: true, vector: drawing, width: vw, height: vh, contours: nodes.length };
}

function paletteColor(theme, role) {
  const p = (theme && theme.palette) || {};
  const map = {
    accent: p.accent1 || '#5eead4', accent1: p.accent1 || '#5eead4', accent2: p.accent2 || '#fbbf24', accent3: p.accent3 || '#818cf8',
    ink: p.ink || '#ffffff', body: p.body || '#e5e7eb', muted: p.muted || '#94a3b8', surface: p.surface || '#121c31',
    danger: p.danger || '#fb7185', success: p.success || '#34d399', highlight: p.highlight || '#fde68a'
  };
  if (!role) return map.accent;
  if (/^#[0-9a-fA-F]{6}$/.test(String(role))) return role;
  return map[String(role)] || map.accent;
}

function resolveIconProp(spec, options) {
  const opts = options || {};
  const parsed = resolveIconSpec(spec);
  if (!parsed) return { ok: false, error: 'icon_spec_missing' };
  if (parsed.library !== 'fontawesome' && parsed.library !== 'fa') return { ok: false, error: 'unknown_icon_library:' + parsed.library };
  const file = path.join(LIB_DIR, parsed.name + '.svg');
  if (!file.startsWith(LIB_DIR) || !fs.existsSync(file)) return { ok: false, error: 'icon_not_found:' + parsed.name, suggestions: searchIcons(parsed.name.split('-')[0], 6) };
  const svg = fs.readFileSync(file, 'utf8');
  const color = paletteColor(opts.theme, opts.colorRole || 'accent');
  const conv = iconSvgToVector(svg, color, { stroke: opts.stroke });
  if (!conv.ok) return { ok: false, error: 'icon_convert_failed:' + conv.error };
  const size = opts.size || 200;
  const ratio = conv.width && conv.height ? conv.width / conv.height : 1;
  let w = size, h = size;
  if (ratio > 1) h = Math.round(size / ratio); else if (ratio < 1) w = Math.round(size * ratio);
  return {
    ok: true,
    vector: conv.vector, w, h,
    meta: {
      icon: parsed.name, iconLibrary: 'fontawesome', source: 'Font Awesome Free ' + FA_VERSION + ' (solid)',
      sourceUrl: 'https://fontawesome.com/icons/' + parsed.name + '?s=solid&f=classic',
      license: 'CC BY 4.0 (icons)',
      attribution: FA_ATTRIBUTION,
      creator: 'Fonticons, Inc.'
    }
  };
}

function expandPropIcons(prop, options) {
  if (!prop || typeof prop !== 'object') return { prop, resolved: false };
  const spec = prop.icon || (typeof prop.kind === 'string' && /^(fa:|icon:)/i.test(prop.kind) ? prop.kind : null);
  if (!spec) return { prop, resolved: false };
  const res = resolveIconProp(spec, Object.assign({}, options, { colorRole: prop.colorRole || prop.tint || prop.color || 'accent', size: prop.size }));
  if (!res.ok) return { prop, resolved: false, error: res.error, suggestions: res.suggestions };
  const out = Object.assign({}, prop, res.meta, {
    kind: prop.kind && !/^(fa:|icon:)/i.test(prop.kind) ? prop.kind : 'customIcon',
    vector: res.vector,
    w: prop.w || res.w,
    h: prop.h || res.h,
    anchors: prop.anchors || { center: [0.5, 0.5] }
  });
  delete out.icon;
  return { prop: out, resolved: true };
}

function expandScriptIcons(script, options) {
  const out = util.clone(script || {});
  const attributions = [];
  const errors = [];
  for (const scene of out.scenes || []) {
    scene.props = (scene.props || []).map((p) => {
      const r = expandPropIcons(p, options);
      if (r.error) errors.push({ sceneId: scene.id, propId: p.id, error: r.error, suggestions: r.suggestions });
      if (r.resolved) {
        const key = r.prop.attribution || r.prop.source;
        if (!attributions.some((a) => a.source === r.prop.source && a.license === r.prop.license)) {
          attributions.push({ source: r.prop.source, sourceUrl: r.prop.sourceUrl, license: r.prop.license, attribution: r.prop.attribution, icon: r.prop.icon, library: r.prop.iconLibrary });
        }
      }
      return r.prop;
    });
  }
  return { script: out, attributions, errors };
}

function metadata() {
  return {
    libraries: [{ id: 'fontawesome', name: 'Font Awesome Free', version: FA_VERSION, license: 'CC BY 4.0 (icons), SIL OFL 1.1 (fonts), MIT (code)', attribution: FA_ATTRIBUTION, dir: 'assets/icons/fontawesome', count: listIcons().length }]
  };
}

module.exports = { listIcons, searchIcons, resolveIconSpec, resolveIconProp, expandPropIcons, expandScriptIcons, iconSvgToVector, metadata, FA_ATTRIBUTION, FA_VERSION, LIB_DIR };
