'use strict';

const util = require('../util');

function ctxColors(theme, opts) {
  const p = (theme && theme.palette) || {};
  const o = opts || {};
  return {
    ink: o.ink || p.ink || '#ffffff',
    body: o.body || p.body || '#e5e7eb',
    muted: o.muted || p.muted || '#94a3b8',
    accent: o.accent || p.accent1 || '#5eead4',
    accent2: o.accent2 || p.accent2 || '#fbbf24',
    accent3: o.accent3 || p.accent3 || '#818cf8',
    surface: o.surface || p.surface || '#121c31',
    bg: p.bg || '#070b16',
    success: p.success || '#34d399',
    danger: p.danger || '#fb7185',
    highlight: p.highlight || '#fde68a'
  };
}

function helper(ctx, b) {
  const s = Math.min(b.w, b.h);
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const X = (u) => b.x + u * b.w;
  const Y = (v) => b.y + v * b.h;
  return {
    s, cx, cy, X, Y,
    lw: (v) => Math.max(1.5, v * s),
    rr: (u, v, w, h, r) => util.roundedRect(ctx, X(u), Y(v), w * b.w, h * b.h, r * s),
    circle: (u, v, ru, rv) => {
      ctx.beginPath();
      ctx.ellipse(X(u), Y(v), (ru || 0.1) * b.w, (rv || ru || 0.1) * b.h, 0, 0, Math.PI * 2);
    },
    line: (x1, y1, x2, y2) => {
      ctx.beginPath();
      ctx.moveTo(X(x1), Y(y1));
      ctx.lineTo(X(x2), Y(y2));
      ctx.stroke();
    }
  };
}

const EMBLEMS = {
  cake(ctx, b, c, h, opts) {
    ctx.fillStyle = util.rgba(c.ink, 0.12);
    h.rr(0.08, 0.78, 0.84, 0.1, 0.04); ctx.fill();
    ctx.fillStyle = c.accent2;
    h.rr(0.16, 0.5, 0.68, 0.34, 0.06); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
    ctx.fillStyle = c.highlight;
    h.rr(0.16, 0.5, 0.68, 0.1, 0.04); ctx.fill();
    ctx.fillStyle = c.surface;
    ctx.beginPath(); ctx.moveTo(h.X(0.16), h.Y(0.56));
    for (let i = 0; i <= 8; i++) ctx.lineTo(h.X(0.16 + (i * 0.68) / 8), h.Y(0.56 + (i % 2 ? 0.055 : 0)));
    ctx.lineTo(h.X(0.84), h.Y(0.5)); ctx.lineTo(h.X(0.16), h.Y(0.5)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.accent;
    for (let i = 0; i < 3; i++) {
      const x = 0.32 + i * 0.18;
      ctx.fillRect(h.X(x - 0.012), h.Y(0.3), 0.024 * b.w, 0.2 * b.h);
      ctx.fillStyle = c.accent2;
      ctx.beginPath(); ctx.ellipse(h.X(x), h.Y(0.26), 0.045 * b.w, 0.07 * b.h, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.accent;
    }
  },
  photo(ctx, b, c, h) {
    ctx.fillStyle = c.surface;
    h.rr(0.1, 0.14, 0.8, 0.72, 0.05); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.02); ctx.stroke();
    ctx.fillStyle = util.mixHex(c.accent3, c.bg, 0.35);
    h.rr(0.18, 0.22, 0.64, 0.46, 0.02); ctx.fill();
    ctx.fillStyle = c.accent2;
    h.circle(0.66, 0.35, 0.08, 0.08); ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.beginPath(); ctx.moveTo(h.X(0.18), h.Y(0.68)); ctx.lineTo(h.X(0.4), h.Y(0.4)); ctx.lineTo(h.X(0.56), h.Y(0.58)); ctx.lineTo(h.X(0.68), h.Y(0.46)); ctx.lineTo(h.X(0.82), h.Y(0.68)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = util.rgba(c.ink, 0.5);
    h.rr(0.3, 0.75, 0.4, 0.035, 0.02); ctx.fill();
  },
  photos(ctx, b, c, h) {
    ctx.save(); ctx.translate(-0.1 * b.w, -0.06 * b.h); ctx.rotate(-0.12);
    EMBLEMS.photo(ctx, { x: b.x, y: b.y, w: b.w * 0.8, h: b.h * 0.8 }, c, helper(ctx, { x: b.x, y: b.y, w: b.w * 0.8, h: b.h * 0.8 }));
    ctx.restore();
    ctx.save(); ctx.translate(0.14 * b.w, 0.08 * b.h); ctx.rotate(0.08);
    EMBLEMS.photo(ctx, { x: b.x, y: b.y, w: b.w * 0.8, h: b.h * 0.8 }, c, helper(ctx, { x: b.x, y: b.y, w: b.w * 0.8, h: b.h * 0.8 }));
    ctx.restore();
  },
  box(ctx, b, c, h, opts) {
    const lit = opts && opts.lit;
    // Plain cardboard box: body, open top flaps and a tape strip (no chest/lock look)
    ctx.fillStyle = c.accent2;
    h.rr(0.12, 0.36, 0.76, 0.5, 0.035); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = util.mixHex(c.accent2, c.ink, 0.12);
    h.rr(0.12, 0.28, 0.34, 0.16, 0.02); ctx.fill(); ctx.stroke();
    h.rr(0.54, 0.28, 0.34, 0.16, 0.02); ctx.fill(); ctx.stroke();
    ctx.fillStyle = util.rgba(c.ink, 0.16);
    h.rr(0.44, 0.36, 0.12, 0.2, 0.01); ctx.fill();
    ctx.strokeStyle = util.rgba(c.ink, 0.22); ctx.lineWidth = h.lw(0.01);
    h.line(0.12, 0.62, 0.88, 0.62);
    if (lit) {
      ctx.fillStyle = c.highlight;
      h.circle(0.78, 0.78, 0.045, 0.045); ctx.fill();
    }
  },
  button(ctx, b, c, h) {
    ctx.fillStyle = c.accent;
    h.circle(0.5, 0.5, 0.3, 0.3); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.02); ctx.stroke();
    ctx.fillStyle = c.surface;
    h.circle(0.5, 0.5, 0.14, 0.14); ctx.fill();
  },
  brain(ctx, b, c, h, opts) {
    ctx.fillStyle = c.accent3;
    ctx.beginPath();
    ctx.moveTo(h.X(0.16), h.Y(0.5));
    ctx.bezierCurveTo(h.X(0.1), h.Y(0.26), h.X(0.32), h.Y(0.14), h.X(0.46), h.Y(0.2));
    ctx.bezierCurveTo(h.X(0.58), h.Y(0.08), h.X(0.86), h.Y(0.2), h.X(0.86), h.Y(0.42));
    ctx.bezierCurveTo(h.X(0.94), h.Y(0.58), h.X(0.8), h.Y(0.78), h.X(0.64), h.Y(0.78));
    ctx.bezierCurveTo(h.X(0.58), h.Y(0.92), h.X(0.38), h.Y(0.9), h.X(0.34), h.Y(0.78));
    ctx.bezierCurveTo(h.X(0.2), h.Y(0.82), h.X(0.1), h.Y(0.66), h.X(0.16), h.Y(0.5));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.strokeStyle = util.rgba(c.ink, 0.55); ctx.lineWidth = h.lw(0.012);
    ctx.beginPath(); ctx.moveTo(h.X(0.5), h.Y(0.2)); ctx.bezierCurveTo(h.X(0.45), h.Y(0.36), h.X(0.56), h.Y(0.42), h.X(0.5), h.Y(0.58)); ctx.bezierCurveTo(h.X(0.46), h.Y(0.68), h.X(0.52), h.Y(0.74), h.X(0.5), h.Y(0.88)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(h.X(0.28), h.Y(0.36)); ctx.bezierCurveTo(h.X(0.36), h.Y(0.42), h.X(0.38), h.Y(0.5), h.X(0.32), h.Y(0.58)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(h.X(0.68), h.Y(0.3)); ctx.bezierCurveTo(h.X(0.62), h.Y(0.4), h.X(0.72), h.Y(0.48), h.X(0.68), h.Y(0.58)); ctx.stroke();
    if (opts && opts.hippocampus) {
      ctx.strokeStyle = c.accent2; ctx.lineWidth = h.lw(0.05); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(h.X(0.38), h.Y(0.62)); ctx.bezierCurveTo(h.X(0.46), h.Y(0.56), h.X(0.56), h.Y(0.66), h.X(0.62), h.Y(0.58)); ctx.stroke();
    }
  },
  hippocampus(ctx, b, c, h) {
    EMBLEMS.brain(ctx, b, c, h, { hippocampus: true });
  },
  library(ctx, b, c, h, opts) {
    ctx.fillStyle = util.mixHex(c.surface, c.ink, 0.08);
    h.rr(0.06, 0.1, 0.88, 0.8, 0.04); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
    const colors = [c.accent, c.accent2, c.accent3, c.success];
    for (let row = 0; row < 3; row++) {
      const y = 0.24 + row * 0.24;
      ctx.strokeStyle = util.rgba(c.ink, 0.55); ctx.lineWidth = h.lw(0.012);
      h.line(0.12, y + 0.15, 0.88, y + 0.15);
      for (let i = 0; i < 8; i++) {
        const fill = ((i + row * 3) % 5 === 4) ? null : colors[(i + row) % colors.length];
        const bh = 0.1 + ((i * 7 + row * 3) % 5) * 0.008;
        ctx.fillStyle = fill || util.rgba(c.ink, 0.08);
        h.rr(0.15 + i * 0.09, y + 0.15 - bh, 0.065, bh, 0.012);
        if (fill) { ctx.fill(); ctx.strokeStyle = util.rgba(c.ink, 0.35); ctx.lineWidth = h.lw(0.008); ctx.stroke(); }
      }
    }
    if (opts && opts.progress !== undefined) {
      ctx.fillStyle = util.rgba(c.accent2, 0.75);
      h.rr(0.68, 0.56, 0.1, 0.19, 0.015); ctx.fill();
    }
  },
  book(ctx, b, c, h) {
    ctx.fillStyle = c.accent;
    h.rr(0.2, 0.16, 0.6, 0.7, 0.04); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.surface;
    h.rr(0.3, 0.16, 0.5, 0.7, 0.02); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.surface;
    ctx.beginPath(); ctx.moveTo(h.X(0.3), h.Y(0.16)); ctx.quadraticCurveTo(h.X(0.38), h.Y(0.68), h.X(0.3), h.Y(0.86)); ctx.lineTo(h.X(0.26), h.Y(0.84)); ctx.lineTo(h.X(0.26), h.Y(0.16)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = util.rgba(c.ink, 0.4); ctx.lineWidth = h.lw(0.01);
    for (let i = 0; i < 4; i++) h.line(0.42, 0.3 + i * 0.11, 0.68, 0.3 + i * 0.11);
  },
  timeline(ctx, b, c, h, opts) {
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.02); ctx.lineCap = 'round';
    h.line(0.08, 0.55, 0.92, 0.55);
    const vals = (opts && opts.nodes) || [0.2, 0.42, 0.64, 0.84];
    for (let i = 0; i < vals.length; i++) {
      ctx.fillStyle = i === 0 ? c.accent : c.surface;
      ctx.beginPath(); ctx.arc(h.X(vals[i]), h.Y(0.55), 0.055 * b.w, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = i === 0 ? c.ink : c.accent; ctx.lineWidth = h.lw(0.014); ctx.stroke();
      if (i % 2 === 0) {
        ctx.fillStyle = util.mixHex(c.accent, c.surface, 0.55);
        h.rr(vals[i] - 0.06, 0.24, 0.12, 0.12, 0.03); ctx.fill();
      }
    }
  },
  hardDrive(ctx, b, c, h, opts) {
    ctx.fillStyle = c.muted;
    h.rr(0.12, 0.28, 0.76, 0.44, 0.05); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.surface;
    h.rr(0.2, 0.38, 0.4, 0.07, 0.02); ctx.fill();
    ctx.fillStyle = c.accent;
    h.circle(0.74, 0.5, 0.06, 0.06); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.014); ctx.stroke();
    if (opts && opts.crossed) {
      ctx.strokeStyle = c.danger; ctx.lineWidth = h.lw(0.045); ctx.lineCap = 'round';
      h.line(0.14, 0.22, 0.86, 0.8); h.line(0.86, 0.22, 0.14, 0.8);
    }
  },
  tree(ctx, b, c, h) {
    ctx.fillStyle = util.mixHex(c.accent2, c.ink, 0.42);
    h.rr(0.44, 0.5, 0.12, 0.4, 0.03); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
    ctx.fillStyle = c.success;
    h.circle(0.5, 0.4, 0.28, 0.28); ctx.fill();
    h.circle(0.32, 0.46, 0.18, 0.18); ctx.fill();
    h.circle(0.68, 0.46, 0.18, 0.18); ctx.fill();
    ctx.strokeStyle = util.rgba(c.ink, 0.35); ctx.lineWidth = h.lw(0.012);
    h.circle(0.5, 0.4, 0.28, 0.28); ctx.stroke();
    ctx.fillStyle = c.surface;
    ctx.beginPath(); ctx.ellipse(h.X(0.5), h.Y(0.9), 0.28 * b.w, 0.04 * b.h, 0, 0, Math.PI * 2); ctx.fill();
  },
  bird(ctx, b, c, h) {
    ctx.fillStyle = c.accent3;
    ctx.beginPath();
    ctx.moveTo(h.X(0.12), h.Y(0.52)); ctx.quadraticCurveTo(h.X(0.3), h.Y(0.28), h.X(0.5), h.Y(0.5));
    ctx.quadraticCurveTo(h.X(0.7), h.Y(0.28), h.X(0.88), h.Y(0.52));
    ctx.quadraticCurveTo(h.X(0.68), h.Y(0.44), h.X(0.5), h.Y(0.64));
    ctx.quadraticCurveTo(h.X(0.32), h.Y(0.44), h.X(0.12), h.Y(0.52)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.014); ctx.stroke();
  },
  hand(ctx, b, c, h) {
    ctx.fillStyle = c.body;
    h.rr(0.34, 0.5, 0.3, 0.34, 0.1); ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const x = 0.34 + i * 0.075;
      const top = 0.32 - (i === 1 || i === 2 ? 0.06 : 0);
      h.rr(x, top, 0.06, 0.32, 0.03); ctx.fill(); ctx.stroke();
    }
    h.rr(0.26, 0.56, 0.09, 0.2, 0.045); ctx.fill(); ctx.stroke();
  },
  mirror(ctx, b, c, h) {
    ctx.fillStyle = c.accent2;
    h.rr(0.28, 0.06, 0.44, 0.8, 0.18); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.02); ctx.stroke();
    ctx.fillStyle = util.mixHex(c.accent3, c.surface, 0.55);
    h.rr(0.33, 0.12, 0.34, 0.64, 0.14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = util.rgba(c.surface, 0.55);
    ctx.beginPath(); ctx.moveTo(h.X(0.4), h.Y(0.66)); ctx.lineTo(h.X(0.6), h.Y(0.2)); ctx.lineTo(h.X(0.66), h.Y(0.2)); ctx.lineTo(h.X(0.46), h.Y(0.66)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.accent2;
    h.rr(0.46, 0.84, 0.08, 0.08, 0.02); ctx.fill();
  },
  puzzle(ctx, b, c, h, opts) {
    const col = (opts && opts.color) || c.accent;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(h.X(0.16), h.Y(0.2)); ctx.lineTo(h.X(0.44), h.Y(0.2));
    ctx.bezierCurveTo(h.X(0.44), h.Y(0.1), h.X(0.6), h.Y(0.1), h.X(0.6), h.Y(0.2));
    ctx.lineTo(h.X(0.84), h.Y(0.2)); ctx.lineTo(h.X(0.84), h.Y(0.46));
    ctx.bezierCurveTo(h.X(0.94), h.Y(0.46), h.X(0.94), h.Y(0.62), h.X(0.84), h.Y(0.62));
    ctx.lineTo(h.X(0.84), h.Y(0.84)); ctx.lineTo(h.X(0.16), h.Y(0.84)); ctx.lineTo(h.X(0.16), h.Y(0.62));
    ctx.bezierCurveTo(h.X(0.08), h.Y(0.62), h.X(0.08), h.Y(0.46), h.X(0.16), h.Y(0.46));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
  },
  memoryBar(ctx, b, c, h, opts) {
    const values = (opts && opts.values) || [1, 1, 1, 0.22];
    const labels = (opts && opts.labels) || [];
    const n = values.length;
    const gap = 0.035;
    const w = (0.9 - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      const x = 0.05 + i * (w + gap);
      ctx.fillStyle = util.rgba(c.ink, 0.1);
      h.rr(x, 0.26, w, 0.34, 0.04); ctx.fill();
      ctx.strokeStyle = util.rgba(c.ink, 0.3); ctx.lineWidth = h.lw(0.01); ctx.stroke();
      const v = util.clamp01(values[i]);
      ctx.fillStyle = i === n - 1 ? util.mixHex(c.accent1, c.muted, 0.55) : [c.accent, c.accent2, c.accent3][i % 3];
      const wh = 0.34 * v;
      h.rr(x, 0.26 + (0.34 - wh), w, wh, 0.04); ctx.fill();
      if (labels[i]) {
        const fontSize = Math.round(0.085 * b.h);
        const loc = /[\u0600-\u06FF]/.test(String(labels[i])) ? 'fa' : 'en';
        const font = fontSize + 'px "SS-Body"';
        const lay = require('../text').layoutBidiLine(ctx, String(labels[i]), { font, locale: loc });
        require('../text').drawBidiLine(ctx, lay, h.X(x + w / 2) - lay.width / 2, h.Y(0.72), {
          ink: util.rgba(c.ink, 0.85), accent: util.rgba(c.ink, 0.85), baseline: 'middle'
        });
      }
    }
  },
  key(ctx, b, c, h) {
    ctx.strokeStyle = c.accent2; ctx.lineWidth = h.lw(0.05); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(h.X(0.3), h.Y(0.38), 0.13 * b.w, 0, Math.PI * 2); ctx.stroke();
    h.line(0.4, 0.48, 0.82, 0.86);
    h.line(0.66, 0.72, 0.76, 0.6);
    h.line(0.74, 0.8, 0.84, 0.68);
  },
  lock(ctx, b, c, h) {
    ctx.strokeStyle = c.accent2; ctx.lineWidth = h.lw(0.045); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(h.X(0.5), h.Y(0.4), 0.18 * b.w, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = c.accent2;
    h.rr(0.26, 0.4, 0.48, 0.42, 0.07); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.surface;
    ctx.beginPath(); ctx.arc(h.X(0.5), h.Y(0.58), 0.05 * b.w, 0, Math.PI * 2); ctx.fill();
    h.rr(0.48, 0.6, 0.04, 0.12, 0.02); ctx.fill();
  },
  lightbulb(ctx, b, c, h) {
    ctx.fillStyle = c.highlight;
    ctx.beginPath(); ctx.arc(h.X(0.5), h.Y(0.4), 0.24 * b.w, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
    ctx.fillStyle = c.muted;
    h.rr(0.38, 0.66, 0.24, 0.14, 0.03); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = c.highlight; ctx.lineWidth = h.lw(0.025); ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.9 + i * Math.PI * 0.2;
      h.line(0.5 + Math.cos(a) * 0.3, 0.4 + Math.sin(a) * 0.3, 0.5 + Math.cos(a) * 0.38, 0.4 + Math.sin(a) * 0.38);
    }
  },
  clock(ctx, b, c, h) {
    ctx.fillStyle = c.surface;
    h.circle(0.5, 0.5, 0.34, 0.34); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.025); ctx.stroke();
    ctx.strokeStyle = c.accent; ctx.lineWidth = h.lw(0.022); ctx.lineCap = 'round';
    h.line(0.5, 0.5, 0.5, 0.28); h.line(0.5, 0.5, 0.68, 0.58);
  },
  heart(ctx, b, c, h) {
    ctx.fillStyle = c.danger;
    ctx.beginPath();
    ctx.moveTo(h.X(0.5), h.Y(0.82));
    ctx.bezierCurveTo(h.X(0.12), h.Y(0.58), h.X(0.14), h.Y(0.22), h.X(0.36), h.Y(0.24));
    ctx.bezierCurveTo(h.X(0.44), h.Y(0.25), h.X(0.49), h.Y(0.32), h.X(0.5), h.Y(0.38));
    ctx.bezierCurveTo(h.X(0.52), h.Y(0.32), h.X(0.57), h.Y(0.25), h.X(0.65), h.Y(0.24));
    ctx.bezierCurveTo(h.X(0.87), h.Y(0.22), h.X(0.88), h.Y(0.58), h.X(0.5), h.Y(0.82));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
  },
  star(ctx, b, c, h) {
    ctx.fillStyle = c.accent2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 0.36 : 0.16;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = h.X(0.5 + Math.cos(a) * r);
      const py = h.Y(0.5 + Math.sin(a) * r);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
  },
  target(ctx, b, c, h, opts) {
    const rings = [c.ink, c.surface, c.accent, c.accent2];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = rings[i];
      h.circle(0.5, 0.5, 0.36 - i * 0.09, 0.36 - i * 0.09); ctx.fill();
    }
  },
  chart(ctx, b, c, h, opts) {
    const vals = (opts && opts.values) || [0.35, 0.55, 0.7, 0.9];
    const bw = 0.14; const gap = 0.06;
    for (let i = 0; i < vals.length; i++) {
      const x = 0.14 + i * (bw + gap);
      ctx.fillStyle = util.rgba(c.ink, 0.1);
      h.rr(x, 0.16, bw, 0.62, 0.025); ctx.fill();
      ctx.fillStyle = [c.accent, c.accent2, c.accent3, c.success][i % 4];
      const vh = 0.62 * util.clamp01(vals[i]);
      h.rr(x, 0.78 - vh, bw, vh, 0.025); ctx.fill();
    }
    ctx.strokeStyle = util.rgba(c.ink, 0.35); ctx.lineWidth = h.lw(0.01);
    h.line(0.08, 0.82, 0.92, 0.82);
  },
  plant(ctx, b, c, h) {
    ctx.fillStyle = util.mixHex(c.accent2, c.ink, 0.25);
    ctx.beginPath(); ctx.moveTo(h.X(0.32), h.Y(0.62)); ctx.lineTo(h.X(0.68), h.Y(0.62)); ctx.lineTo(h.X(0.62), h.Y(0.88)); ctx.lineTo(h.X(0.38), h.Y(0.88)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
    ctx.strokeStyle = c.success; ctx.lineWidth = h.lw(0.028); ctx.lineCap = 'round';
    h.line(0.5, 0.62, 0.5, 0.24);
    ctx.fillStyle = c.success;
    ctx.beginPath(); ctx.ellipse(h.X(0.36), h.Y(0.4), 0.15 * b.w, 0.08 * b.h, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(h.X(0.64), h.Y(0.32), 0.15 * b.w, 0.08 * b.h, 0.5, 0, Math.PI * 2); ctx.fill();
  },
  phone(ctx, b, c, h) {
    ctx.fillStyle = c.ink;
    h.rr(0.3, 0.08, 0.4, 0.84, 0.08); ctx.fill();
    ctx.fillStyle = c.surface;
    h.rr(0.34, 0.15, 0.32, 0.66, 0.04); ctx.fill();
    ctx.fillStyle = c.accent;
    h.rr(0.38, 0.3, 0.24, 0.05, 0.02); ctx.fill();
    h.rr(0.38, 0.42, 0.18, 0.04, 0.02); ctx.fill();
  },
  door(ctx, b, c, h) {
    ctx.fillStyle = c.accent3;
    h.rr(0.26, 0.1, 0.48, 0.8, 0.03); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.02); ctx.stroke();
    ctx.fillStyle = c.accent2;
    h.circle(0.64, 0.52, 0.035, 0.035); ctx.fill();
    ctx.strokeStyle = util.rgba(c.ink, 0.4); ctx.lineWidth = h.lw(0.012);
    h.rr(0.32, 0.18, 0.36, 0.3, 0.02); ctx.stroke();
  },
  window(ctx, b, c, h) {
    ctx.fillStyle = util.mixHex(c.accent3, c.bg, 0.45);
    h.rr(0.16, 0.12, 0.68, 0.74, 0.04); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.025); ctx.stroke();
    h.line(0.5, 0.12, 0.5, 0.86); h.line(0.16, 0.49, 0.84, 0.49);
    ctx.fillStyle = c.accent2;
    h.circle(0.7, 0.28, 0.07, 0.07); ctx.fill();
  },
  lamp(ctx, b, c, h) {
    ctx.fillStyle = c.accent2;
    ctx.beginPath(); ctx.moveTo(h.X(0.28), h.Y(0.38)); ctx.lineTo(h.X(0.72), h.Y(0.38)); ctx.lineTo(h.X(0.62), h.Y(0.14)); ctx.lineTo(h.X(0.38), h.Y(0.14)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
    ctx.strokeStyle = c.muted; ctx.lineWidth = h.lw(0.025); ctx.lineCap = 'round';
    h.line(0.5, 0.38, 0.5, 0.78);
    ctx.fillStyle = c.muted;
    h.rr(0.34, 0.78, 0.32, 0.08, 0.03); ctx.fill();
    ctx.fillStyle = util.rgba(c.highlight, 0.18);
    ctx.beginPath(); ctx.moveTo(h.X(0.3), h.Y(0.4)); ctx.lineTo(h.X(0.7), h.Y(0.4)); ctx.lineTo(h.X(0.9), h.Y(0.68)); ctx.lineTo(h.X(0.1), h.Y(0.68)); ctx.closePath(); ctx.fill();
  },
  desk(ctx, b, c, h) {
    ctx.fillStyle = util.mixHex(c.accent2, c.ink, 0.4);
    h.rr(0.06, 0.4, 0.88, 0.12, 0.03); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.muted;
    h.rr(0.14, 0.52, 0.07, 0.36, 0.02); ctx.fill();
    h.rr(0.79, 0.52, 0.07, 0.36, 0.02); ctx.fill();
    ctx.fillStyle = c.accent;
    h.rr(0.38, 0.2, 0.34, 0.2, 0.02); ctx.fill(); ctx.stroke();
  },
  paper(ctx, b, c, h) {
    ctx.fillStyle = c.surface;
    h.rr(0.24, 0.1, 0.52, 0.8, 0.03); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.strokeStyle = util.rgba(c.ink, 0.45); ctx.lineWidth = h.lw(0.012);
    for (let i = 0; i < 5; i++) h.line(0.32, 0.26 + i * 0.11, i === 4 ? 0.58 : 0.68, 0.26 + i * 0.11);
  },
  car(ctx, b, c, h) {
    ctx.fillStyle = c.accent1;
    ctx.beginPath(); ctx.moveTo(h.X(0.1), h.Y(0.62)); ctx.lineTo(h.X(0.16), h.Y(0.42)); ctx.lineTo(h.X(0.36), h.Y(0.36)); ctx.lineTo(h.X(0.5), h.Y(0.2)); ctx.lineTo(h.X(0.74), h.Y(0.2)); ctx.lineTo(h.X(0.86), h.Y(0.42)); ctx.lineTo(h.X(0.9), h.Y(0.62)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.surface;
    h.rr(0.52, 0.28, 0.2, 0.12, 0.02); ctx.fill();
    ctx.fillStyle = c.ink;
    h.circle(0.3, 0.68, 0.1, 0.1); ctx.fill(); h.circle(0.7, 0.68, 0.1, 0.1); ctx.fill();
    ctx.fillStyle = c.muted;
    h.circle(0.3, 0.68, 0.045, 0.045); ctx.fill(); h.circle(0.7, 0.68, 0.045, 0.045); ctx.fill();
  },
  house(ctx, b, c, h) {
    ctx.fillStyle = c.accent2;
    ctx.beginPath(); ctx.moveTo(h.X(0.12), h.Y(0.46)); ctx.lineTo(h.X(0.5), h.Y(0.12)); ctx.lineTo(h.X(0.88), h.Y(0.46)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.surface;
    h.rr(0.22, 0.46, 0.56, 0.42, 0.02); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.accent1;
    h.rr(0.42, 0.6, 0.16, 0.28, 0.02); ctx.fill(); ctx.stroke();
  },
  cloud(ctx, b, c, h) {
    ctx.fillStyle = c.surface;
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018);
    h.circle(0.36, 0.52, 0.18, 0.18); ctx.fill(); ctx.stroke();
    h.circle(0.52, 0.42, 0.22, 0.22); ctx.fill(); ctx.stroke();
    h.circle(0.68, 0.52, 0.16, 0.16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.surface;
    h.rr(0.28, 0.5, 0.46, 0.2, 0.05); ctx.fill();
  },
  arrow(ctx, b, c, h) {
    ctx.strokeStyle = c.accent; ctx.lineWidth = h.lw(0.045); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    h.line(0.14, 0.5, 0.8, 0.5);
    ctx.beginPath(); ctx.moveTo(h.X(0.62), h.Y(0.3)); ctx.lineTo(h.X(0.84), h.Y(0.5)); ctx.lineTo(h.X(0.62), h.Y(0.7)); ctx.stroke();
  },
  check(ctx, b, c, h) {
    ctx.strokeStyle = c.success; ctx.lineWidth = h.lw(0.07); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(h.X(0.18), h.Y(0.52)); ctx.lineTo(h.X(0.42), h.Y(0.76)); ctx.lineTo(h.X(0.82), h.Y(0.26)); ctx.stroke();
  },
  cross(ctx, b, c, h) {
    ctx.strokeStyle = c.danger; ctx.lineWidth = h.lw(0.07); ctx.lineCap = 'round';
    h.line(0.22, 0.22, 0.78, 0.78); h.line(0.78, 0.22, 0.22, 0.78);
  },
  orb(ctx, b, c, h) {
    ctx.fillStyle = util.mixHex(c.accent, c.surface, 0.35);
    h.circle(0.5, 0.5, 0.32, 0.32); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.strokeStyle = c.accent; ctx.lineWidth = h.lw(0.02);
    ctx.beginPath(); ctx.ellipse(h.X(0.5), h.Y(0.5), 0.4 * b.w, 0.16 * b.h, -0.5, 0, Math.PI * 2); ctx.stroke();
  },
  bench(ctx, b, c, h) {
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.02);
    ctx.fillStyle = util.mixHex(c.accent2, c.ink, 0.32);
    h.rr(0.1, 0.34, 0.8, 0.16, 0.04); ctx.fill(); ctx.stroke();
    ctx.fillStyle = util.rgba(c.ink, 0.16);
    h.rr(0.12, 0.55, 0.76, 0.07, 0.02); ctx.fill();
    ctx.fillStyle = c.muted;
    h.rr(0.17, 0.58, 0.06, 0.3, 0.02); ctx.fill();
    h.rr(0.77, 0.58, 0.06, 0.3, 0.02); ctx.fill();
  },
  lampPost(ctx, b, c, h) {
    ctx.fillStyle = c.muted;
    h.rr(0.47, 0.2, 0.06, 0.72, 0.02); ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
    ctx.fillStyle = util.rgba(c.accent2, 0.28);
    h.circle(0.5, 0.16, 0.32, 0.16); ctx.fill();
    ctx.fillStyle = c.accent2;
    h.rr(0.28, 0.06, 0.44, 0.16, 0.08); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.ink;
    h.rr(0.36, 0.9, 0.28, 0.06, 0.02); ctx.fill();
  },
  monitor(ctx, b, c, h) {
    ctx.fillStyle = c.surface;
    h.rr(0.1, 0.1, 0.8, 0.56, 0.04); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.02); ctx.stroke();
    ctx.fillStyle = util.mixHex(c.accent1, c.bg, 0.42);
    h.rr(0.16, 0.16, 0.68, 0.44, 0.02); ctx.fill();
    ctx.fillStyle = c.accent1;
    h.rr(0.22, 0.24, 0.3, 0.05, 0.02); ctx.fill();
    h.rr(0.22, 0.34, 0.5, 0.04, 0.02); ctx.fill();
    h.rr(0.22, 0.43, 0.38, 0.04, 0.02); ctx.fill();
    ctx.fillStyle = c.muted;
    h.rr(0.44, 0.66, 0.12, 0.18, 0.02); ctx.fill();
    h.rr(0.28, 0.82, 0.44, 0.08, 0.03); ctx.fill();
  },
  keyboard(ctx, b, c, h) {
    ctx.fillStyle = c.muted;
    h.rr(0.08, 0.32, 0.84, 0.42, 0.06); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.surface;
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) h.rr(0.14 + i * 0.125, 0.39 + r * 0.14, 0.09, 0.09, 0.015), ctx.fill();
  },
  laptop(ctx, b, c, h) {
    ctx.fillStyle = c.surface;
    h.rr(0.16, 0.14, 0.68, 0.46, 0.04); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.02); ctx.stroke();
    ctx.fillStyle = util.mixHex(c.accent1, c.bg, 0.42);
    h.rr(0.22, 0.2, 0.56, 0.34, 0.02); ctx.fill();
    ctx.fillStyle = c.muted;
    ctx.beginPath(); ctx.moveTo(h.X(0.08), h.Y(0.7)); ctx.lineTo(h.X(0.92), h.Y(0.7)); ctx.lineTo(h.X(0.84), h.Y(0.82)); ctx.lineTo(h.X(0.16), h.Y(0.82)); ctx.closePath(); ctx.fill(); ctx.stroke();
  },
  chair(ctx, b, c, h) {
    ctx.fillStyle = util.mixHex(c.accent1, c.surface, 0.55);
    h.rr(0.24, 0.12, 0.52, 0.44, 0.06); ctx.fill(); ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.muted;
    h.rr(0.2, 0.56, 0.6, 0.12, 0.04); ctx.fill();
    h.rr(0.28, 0.68, 0.06, 0.24, 0.02); ctx.fill();
    h.rr(0.66, 0.68, 0.06, 0.24, 0.02); ctx.fill();
  },
  table(ctx, b, c, h) {
    ctx.fillStyle = util.mixHex(c.accent2, c.ink, 0.34);
    h.rr(0.06, 0.34, 0.88, 0.12, 0.03); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.muted;
    h.rr(0.14, 0.46, 0.07, 0.42, 0.02); ctx.fill();
    h.rr(0.79, 0.46, 0.07, 0.42, 0.02); ctx.fill();
  },
  sofa(ctx, b, c, h) {
    ctx.fillStyle = util.mixHex(c.accent3, c.surface, 0.45);
    h.rr(0.08, 0.28, 0.84, 0.5, 0.12); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = util.rgba(c.ink, 0.16);
    h.rr(0.16, 0.52, 0.68, 0.18, 0.06); ctx.fill();
    ctx.fillStyle = c.muted;
    h.rr(0.12, 0.76, 0.08, 0.12, 0.02); ctx.fill();
    h.rr(0.8, 0.76, 0.08, 0.12, 0.02); ctx.fill();
  },
  bed(ctx, b, c, h) {
    ctx.fillStyle = c.muted;
    h.rr(0.06, 0.46, 0.88, 0.26, 0.04); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.surface;
    h.rr(0.12, 0.34, 0.26, 0.18, 0.06); ctx.fill(); ctx.stroke();
    ctx.fillStyle = util.mixHex(c.accent1, c.surface, 0.5);
    h.rr(0.4, 0.38, 0.5, 0.22, 0.06); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.muted;
    h.rr(0.08, 0.7, 0.07, 0.2, 0.02); ctx.fill();
    h.rr(0.85, 0.7, 0.07, 0.2, 0.02); ctx.fill();
  },
  whiteboard(ctx, b, c, h) {
    ctx.fillStyle = c.surface;
    h.rr(0.08, 0.1, 0.84, 0.56, 0.04); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.02); ctx.stroke();
    ctx.strokeStyle = c.accent1; ctx.lineWidth = h.lw(0.02);
    h.line(0.18, 0.28, 0.5, 0.28); h.line(0.18, 0.4, 0.68, 0.4); h.line(0.18, 0.52, 0.42, 0.52);
    ctx.fillStyle = c.muted;
    h.rr(0.3, 0.68, 0.4, 0.05, 0.02); ctx.fill();
  },
  cup(ctx, b, c, h) {
    ctx.fillStyle = c.surface;
    h.rr(0.26, 0.3, 0.44, 0.46, 0.08); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.beginPath(); ctx.arc(h.X(0.76), h.Y(0.52), 0.15 * b.w, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.strokeStyle = util.rgba(c.ink, 0.5); ctx.lineWidth = h.lw(0.014);
    for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(h.X(0.4 + i * 0.16), h.Y(0.24)); ctx.lineTo(h.X(0.4 + i * 0.16), h.Y(0.14)); ctx.stroke(); }
  },
  ball(ctx, b, c, h) {
    ctx.fillStyle = c.accent2;
    h.circle(0.5, 0.5, 0.36, 0.36); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.02); ctx.stroke();
    ctx.strokeStyle = util.rgba(c.ink, 0.4); ctx.lineWidth = h.lw(0.016);
    ctx.beginPath(); ctx.moveTo(h.X(0.18), h.Y(0.5)); ctx.lineTo(h.X(0.82), h.Y(0.5)); ctx.stroke();
    ctx.beginPath(); ctx.arc(h.X(0.5), h.Y(0.5), 0.24 * b.w, 0.2, Math.PI - 0.2); ctx.stroke();
  },
  mountain(ctx, b, c, h) {
    ctx.fillStyle = util.mixHex(c.accent3, c.surface, 0.35);
    ctx.beginPath(); ctx.moveTo(h.X(0.04), h.Y(0.86)); ctx.lineTo(h.X(0.38), h.Y(0.22)); ctx.lineTo(h.X(0.64), h.Y(0.86)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
    ctx.fillStyle = c.surface;
    ctx.beginPath(); ctx.moveTo(h.X(0.3), h.Y(0.38)); ctx.lineTo(h.X(0.38), h.Y(0.22)); ctx.lineTo(h.X(0.46), h.Y(0.38)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = util.mixHex(c.accent1, c.surface, 0.35);
    ctx.beginPath(); ctx.moveTo(h.X(0.4), h.Y(0.86)); ctx.lineTo(h.X(0.7), h.Y(0.4)); ctx.lineTo(h.X(0.96), h.Y(0.86)); ctx.closePath(); ctx.fill(); ctx.stroke();
  },
  sun(ctx, b, c, h) {
    ctx.fillStyle = c.accent2;
    h.circle(0.5, 0.5, 0.22, 0.22); ctx.fill();
    ctx.strokeStyle = c.accent2; ctx.lineWidth = h.lw(0.028);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; ctx.beginPath(); ctx.moveTo(h.X(0.5 + Math.cos(a) * 0.3), h.Y(0.5 + Math.sin(a) * 0.3)); ctx.lineTo(h.X(0.5 + Math.cos(a) * 0.42), h.Y(0.5 + Math.sin(a) * 0.42)); ctx.stroke(); }
  },
  moon(ctx, b, c, h) {
    ctx.fillStyle = c.highlight;
    h.circle(0.5, 0.5, 0.34, 0.34); ctx.fill();
    ctx.fillStyle = c.surface;
    h.circle(0.62, 0.4, 0.28, 0.28); ctx.fill();
  },
  building(ctx, b, c, h) {
    ctx.fillStyle = util.mixHex(c.accent3, c.surface, 0.4);
    h.rr(0.26, 0.12, 0.48, 0.76, 0.03); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.accent2;
    for (let r = 0; r < 4; r++) for (let i = 0; i < 2; i++) { h.rr(0.34 + i * 0.17, 0.2 + r * 0.15, 0.11, 0.08, 0.01); ctx.fill(); }
    ctx.fillStyle = c.surface;
    h.rr(0.44, 0.72, 0.12, 0.16, 0.02); ctx.fill(); ctx.stroke();
  },
  streetLamp(ctx, b, c, h) { EMBLEMS.lampPost(ctx, b, c, h); },
  sign(ctx, b, c, h) {
    ctx.fillStyle = c.accent1;
    h.rr(0.08, 0.14, 0.84, 0.34, 0.06); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.surface;
    h.rr(0.2, 0.25, 0.6, 0.06, 0.02); ctx.fill();
    ctx.fillStyle = c.muted;
    h.rr(0.47, 0.48, 0.06, 0.4, 0.02); ctx.fill();
  },
  guitar(ctx, b, c, h) {
    ctx.fillStyle = c.accent2;
    h.circle(0.42, 0.66, 0.22, 0.22); ctx.fill();
    h.circle(0.55, 0.48, 0.15, 0.15); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.muted;
    ctx.beginPath(); ctx.moveTo(h.X(0.56), h.Y(0.36)); ctx.lineTo(h.X(0.84), h.Y(0.12)); ctx.lineTo(h.X(0.9), h.Y(0.18)); ctx.lineTo(h.X(0.64), h.Y(0.44)); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.ink;
    h.circle(0.44, 0.62, 0.07, 0.07); ctx.fill();
  },
  microphone(ctx, b, c, h) {
    ctx.fillStyle = c.muted;
    h.rr(0.46, 0.42, 0.08, 0.44, 0.02); ctx.fill();
    ctx.fillStyle = c.accent1;
    h.rr(0.34, 0.08, 0.32, 0.36, 0.14); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.fillStyle = c.muted;
    h.rr(0.3, 0.84, 0.4, 0.06, 0.03); ctx.fill();
  },
  trophy(ctx, b, c, h) {
    ctx.fillStyle = c.accent2;
    h.rr(0.3, 0.12, 0.4, 0.36, 0.08); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.strokeStyle = c.accent2; ctx.lineWidth = h.lw(0.034);
    ctx.beginPath(); ctx.arc(h.X(0.2), h.Y(0.26), 0.13 * b.w, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(h.X(0.8), h.Y(0.26), 0.13 * b.w, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.fillStyle = c.muted;
    h.rr(0.45, 0.48, 0.1, 0.24, 0.02); ctx.fill();
    h.rr(0.3, 0.72, 0.4, 0.1, 0.03); ctx.fill();
  },
  flag(ctx, b, c, h) {
    ctx.fillStyle = c.muted;
    h.rr(0.22, 0.1, 0.06, 0.8, 0.02); ctx.fill();
    ctx.fillStyle = c.accent1;
    ctx.beginPath(); ctx.moveTo(h.X(0.28), h.Y(0.14)); ctx.lineTo(h.X(0.84), h.Y(0.24)); ctx.lineTo(h.X(0.28), h.Y(0.44)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
  },
  umbrella(ctx, b, c, h) {
    ctx.fillStyle = c.accent1;
    ctx.beginPath(); ctx.arc(h.X(0.5), h.Y(0.42), 0.42 * Math.min(b.w, b.h), Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.016); ctx.stroke();
    ctx.strokeStyle = c.muted; ctx.lineWidth = h.lw(0.03);
    ctx.beginPath(); ctx.moveTo(h.X(0.5), h.Y(0.4)); ctx.lineTo(h.X(0.5), h.Y(0.82)); ctx.arc(h.X(0.44), h.Y(0.82), 0.06 * b.w, 0, Math.PI); ctx.stroke();
  },
  backpack(ctx, b, c, h) {
    ctx.fillStyle = c.accent2;
    h.rr(0.24, 0.22, 0.52, 0.62, 0.1); ctx.fill();
    ctx.strokeStyle = c.ink; ctx.lineWidth = h.lw(0.018); ctx.stroke();
    ctx.strokeStyle = c.muted; ctx.lineWidth = h.lw(0.024);
    ctx.beginPath(); ctx.arc(h.X(0.5), h.Y(0.22), 0.14 * b.w, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = util.rgba(c.ink, 0.2);
    h.rr(0.32, 0.52, 0.36, 0.2, 0.05); ctx.fill();
  }
};

function drawEmblem(ctx, name, bbox, theme, opts) {
  const c = ctxColors(theme, opts);
  const h = helper(ctx, bbox);
  const fn = EMBLEMS[name] || EMBLEMS.orb;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  fn(ctx, bbox, c, h, opts || {});
  ctx.restore();
}

function hasEmblem(name) {
  return Boolean(EMBLEMS[name]);
}

module.exports = { drawEmblem, hasEmblem, EMBLEMS, ctxColors };
