'use strict';

const util = require('../util');

const KINDS = new Set(['group', 'line', 'rect', 'ellipse', 'path', 'bezier']);
const LIMITS = { nodes: 48, depth: 3, keys: 12, anchors: 8, points: 64 };

function isPlainObject(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}

function validateVector(data) {
  const errors = [];
  const add = (message, path) => errors.push({ code: 'vector_invalid', path: path || 'vector', message });
  if (!isPlainObject(data)) {
    add('drawing must be an object');
    return { ok: false, errors };
  }
  if (data.layers === undefined) add('missing layers', 'vector.layers');
  const rawText = JSON.stringify(data);
  if (/<script|javascript:|data:|https?:\/\//i.test(rawText)) add('script or external reference is not allowed', 'vector');
  let nodeCount = 0;

  function visit(nodes, depth, path) {
    if (depth > LIMITS.depth) {
      add('max depth ' + LIMITS.depth + ' exceeded', path);
      return;
    }
    if (!Array.isArray(nodes)) {
      add('layers must be an array', path);
      return;
    }
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const np = path + '[' + i + ']';
      nodeCount++;
      if (nodeCount > LIMITS.nodes) {
        add('max nodes ' + LIMITS.nodes + ' exceeded', np);
        return;
      }
      if (!isPlainObject(node)) {
        add('node must be an object', np);
        continue;
      }
      if (!KINDS.has(node.kind)) add('invalid kind ' + JSON.stringify(node.kind), np + '.kind');
      if (node.kind === 'group') {
        if (node.layers !== undefined) visit(node.layers, depth + 1, np + '.layers');
        else add('group requires layers', np);
      }
      if (node.color !== undefined && !/^#[0-9a-fA-F]{6}$/.test(String(node.color))) add('color must be #RRGGBB', np + '.color');
      for (const key of ['stroke', 'opacity', 'width', 'height', 'x', 'y', 'rx', 'ry', 'r']) {
        if (node[key] !== undefined && (typeof node[key] !== 'number' || !isFinite(node[key]))) add(key + ' must be a finite number', np + '.' + key);
      }
      for (const key of ['x', 'y', 'rx', 'ry', 'r', 'width', 'height', 'stroke']) {
        if (node[key] !== undefined && (node[key] < 0 || node[key] > 1)) add(key + ' must be normalized 0..1', np + '.' + key);
      }
      if (node.points !== undefined) {
        if (!Array.isArray(node.points) || node.points.length > LIMITS.points) add('points must be an array of at most ' + LIMITS.points, np + '.points');
        else {
          for (let p = 0; p < node.points.length; p++) {
            const pt = node.points[p];
            if (!Array.isArray(pt) || pt.length !== 2 || pt.some((n) => typeof n !== 'number' || !isFinite(n) || n < 0 || n > 1)) {
              add('points must be normalized [x,y] pairs', np + '.points[' + p + ']');
            }
          }
        }
      }
      if (node.keys !== undefined) {
        if (!Array.isArray(node.keys) || node.keys.length > LIMITS.keys) add('keys must be an array of at most ' + LIMITS.keys, np + '.keys');
        else {
          for (let k = 0; k < node.keys.length; k++) {
            const key = node.keys[k];
            if (!isPlainObject(key) || typeof key.t !== 'number' || key.t < 0 || key.t > 1) add('key requires normalized t 0..1', np + '.keys[' + k + ']');
            for (const field of ['x', 'y', 'scale', 'rotate', 'opacity']) {
              if (key && key[field] !== undefined && (typeof key[field] !== 'number' || !isFinite(key[field]))) add('key ' + field + ' must be a finite number', np + '.keys[' + k + ']');
            }
            if (key) {
              for (const field of ['x', 'y', 'opacity']) {
                if (key[field] !== undefined && (key[field] < 0 || key[field] > 1)) add('key ' + field + ' must be 0..1', np + '.keys[' + k + ']');
              }
            }
          }
        }
      }
      const allowed = new Set(['kind', 'color', 'stroke', 'opacity', 'fill', 'points', 'x', 'y', 'width', 'height', 'rx', 'ry', 'r', 'keys', 'layers', 'closed', 'id']);
      for (const key of Object.keys(node)) {
        if (!allowed.has(key)) add('unknown node property ' + key, np + '.' + key);
      }
    }
  }

  visit(data.layers || [], 1, 'vector.layers');
  if (data.anchors !== undefined) {
    if (!isPlainObject(data.anchors)) add('anchors must be an object', 'vector.anchors');
    else {
      const keys = Object.keys(data.anchors);
      if (keys.length > LIMITS.anchors) add('max anchors ' + LIMITS.anchors + ' exceeded', 'vector.anchors');
      for (const key of keys) {
        const a = data.anchors[key];
        if (!Array.isArray(a) || a.length !== 2 || a.some((n) => typeof n !== 'number' || n < 0 || n > 1)) add('anchor must be normalized [x,y]', 'vector.anchors.' + key);
      }
    }
  }
  return { ok: errors.length === 0, errors, nodeCount };
}

function applyKeys(node, t) {
  if (!node.keys || !node.keys.length) return node;
  const keys = node.keys.slice().sort((a, b) => a.t - b.t);
  let a = keys[0];
  let b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i].t && t <= keys[i + 1].t) {
      a = keys[i];
      b = keys[i + 1];
      break;
    }
  }
  if (t < a.t) b = a;
  if (t > b.t) a = b;
  const span = b.t - a.t;
  const k = span > 1e-9 ? util.clamp01((t - a.t) / span) : 1;
  const out = Object.assign({}, node);
  for (const field of ['x', 'y', 'opacity', 'scale', 'rotate']) {
    if (a[field] !== undefined || b[field] !== undefined) {
      const av = a[field] === undefined ? (field === 'opacity' || field === 'scale' ? 1 : 0) : a[field];
      const bv = b[field] === undefined ? (field === 'opacity' || field === 'scale' ? 1 : 0) : b[field];
      out[field] = util.lerp(av, bv, k);
    }
  }
  return out;
}

function drawVector(ctx, drawing, box, options) {
  const opts = options || {};
  const t = util.clamp01(opts.t === undefined ? 1 : opts.t);
  const theme = opts.theme || {};
  const accent = opts.accent || '#ffffff';
  const ox = box.x;
  const oy = box.y;
  const sx = box.w;
  const sy = box.h;
  const drawLayer = (node, depth) => {
    if (depth > LIMITS.depth) return;
    const n = applyKeys(node, t);
    const opacity = n.opacity === undefined ? 1 : n.opacity;
    if (opacity <= 0.001) return;
    ctx.save();
    ctx.globalAlpha *= opacity;
    const color = n.color || accent;
    if (n.kind === 'group') {
      const gx = (n.x || 0) * sx;
      const gy = (n.y || 0) * sy;
      const scale = n.scale === undefined ? 1 : n.scale;
      ctx.translate(ox + gx, oy + gy);
      if (n.rotate) ctx.rotate((n.rotate * Math.PI) / 180);
      ctx.scale(scale, scale);
      ctx.translate(-ox, -oy);
      for (const child of n.layers || []) drawLayer(child, depth + 1);
      ctx.restore();
      return;
    }
    const lw = Math.max(1, (n.stroke || 0.035) * Math.min(sx, sy));
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (n.kind === 'line' && n.points && n.points.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(ox + n.points[0][0] * sx, oy + n.points[0][1] * sy);
      for (let i = 1; i < n.points.length; i++) ctx.lineTo(ox + n.points[i][0] * sx, oy + n.points[i][1] * sy);
      ctx.stroke();
    } else if (n.kind === 'path' && n.points && n.points.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(ox + n.points[0][0] * sx, oy + n.points[0][1] * sy);
      for (let i = 1; i < n.points.length; i++) ctx.lineTo(ox + n.points[i][0] * sx, oy + n.points[i][1] * sy);
      if (n.closed) ctx.closePath();
      if (n.fill) ctx.fill();
      ctx.stroke();
    } else if (n.kind === 'bezier' && n.points && n.points.length >= 3) {
      ctx.beginPath();
      const p = n.points.map((pt) => [ox + pt[0] * sx, oy + pt[1] * sy]);
      ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i + 2 < p.length; i += 2) ctx.bezierCurveTo(p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], p[i + 2][0], p[i + 2][1]);
      ctx.stroke();
    } else if (n.kind === 'rect') {
      const x = ox + (n.x || 0) * sx;
      const y = oy + (n.y || 0) * sy;
      const w = (n.width === undefined ? 0.2 : n.width) * sx;
      const h = (n.height === undefined ? 0.2 : n.height) * sy;
      const r = Math.min((n.r || 0) * Math.min(sx, sy), w / 2, h / 2);
      util.roundedRect(ctx, x, y, w, h, r);
      if (n.fill !== false) ctx.fill();
      else ctx.stroke();
    } else if (n.kind === 'ellipse') {
      const cx = ox + (n.x === undefined ? 0.5 : n.x) * sx;
      const cy = oy + (n.y === undefined ? 0.5 : n.y) * sy;
      const rx = (n.rx === undefined ? 0.1 : n.rx) * sx;
      const ry = (n.ry === undefined ? 0.1 : n.ry) * sy;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      if (n.fill === false) ctx.stroke();
      else ctx.fill();
    }
    ctx.restore();
  };
  for (const layer of drawing.layers || []) drawLayer(layer, 1);
}

function parseSvgColor(value) {
  if (!value) return null;
  const raw = String(value).trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) return '#' + raw.slice(1).split('').map((c) => c + c).join('');
  const named = { black: '#000000', white: '#ffffff', red: '#ff0000', blue: '#0000ff', green: '#008000', yellow: '#ffff00', gray: '#808080', grey: '#808080', transparent: null };
  if (named[raw.toLowerCase()] !== undefined) return named[raw.toLowerCase()];
  return null;
}

function svgToVector(svg) {
  const errors = [];
  const raw = String(svg || '');
  if (/<script\b|on\w+\s*=|javascript:|https?:\/\/|xlink:href|href\s*=|<!\[CDATA\[|<foreignObject|<image|<use\b/i.test(raw)) {
    return { ok: false, errors: [{ code: 'svg_unsafe', message: 'unsafe SVG content rejected' }], drawing: null };
  }
  const vb = raw.match(/viewBox\s*=\s*["']\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i);
  const vw = vb ? parseFloat(vb[3]) : 100;
  const vh = vb ? parseFloat(vb[4]) : 100;
  const layers = [];
  const norm = (x, y) => [util.clamp01(x / vw), util.clamp01(y / vh)];
  const tagRe = /<(line|rect|circle|ellipse|path)\b([^>]*)\/?>/gi;
  let match;
  while ((match = tagRe.exec(raw))) {
    const kind = match[1].toLowerCase();
    const attrs = {};
    const attrRe = /([a-zA-Z0-9:-]+)\s*=\s*["']([^"']*)["']/g;
    let a;
    while ((a = attrRe.exec(match[2]))) attrs[a[1].toLowerCase()] = a[2];
    const color = parseSvgColor(attrs.stroke) || parseSvgColor(attrs.fill) || '#ffffff';
    const stroke = util.clamp(parseFloat(attrs['stroke-width'] || '3') / Math.min(vw, vh) * 6, 0.01, 0.12);
    if (kind === 'line') {
      layers.push({ kind: 'line', color, stroke, points: [norm(parseFloat(attrs.x1 || 0), parseFloat(attrs.y1 || 0)), norm(parseFloat(attrs.x2 || 0), parseFloat(attrs.y2 || 0))] });
    } else if (kind === 'rect') {
      layers.push({ kind: 'rect', color, x: util.clamp01(parseFloat(attrs.x || 0) / vw), y: util.clamp01(parseFloat(attrs.y || 0) / vh), width: util.clamp01(parseFloat(attrs.width || 0) / vw), height: util.clamp01(parseFloat(attrs.height || 0) / vh), r: util.clamp01(parseFloat(attrs.rx || 0) / Math.min(vw, vh)), fill: true });
    } else if (kind === 'circle' || kind === 'ellipse') {
      layers.push({ kind: 'ellipse', color, x: util.clamp01(parseFloat(attrs.cx || 0) / vw), y: util.clamp01(parseFloat(attrs.cy || 0) / vh), rx: util.clamp01(parseFloat(attrs.rx || attrs.r || 0) / vw), ry: util.clamp01(parseFloat(attrs.ry || attrs.r || 0) / vh), fill: true });
    } else if (kind === 'path') {
      const d = attrs.d || '';
      const nums = (d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
      const pts = [];
      for (let i = 0; i + 1 < nums.length; i += 2) pts.push(norm(nums[i], nums[i + 1]));
      if (pts.length >= 2) layers.push({ kind: 'path', color, stroke, points: pts.slice(0, 64), closed: /z/i.test(d) });
    }
  }
  const drawing = { width: 512, height: 512, layers: layers.slice(0, LIMITS.nodes), anchors: {} };
  const check = validateVector(drawing);
  if (!check.ok) errors.push(...check.errors);
  return { ok: errors.length === 0, errors, drawing };
}

module.exports = { KINDS, LIMITS, validateVector, drawVector, svgToVector, applyKeys };
