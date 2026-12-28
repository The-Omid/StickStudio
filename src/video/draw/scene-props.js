'use strict';

const util = require('../util');
const textLib = require('../text');

function colors(theme) {
  const p = (theme && theme.palette) || {};
  return {
    ink: p.ink || '#f4f7ff', body: p.body || '#dbe4f5', muted: p.muted || '#9aa8c4',
    accent: p.accent1 || '#5eead4', accent2: p.accent2 || '#fbbf24', accent3: p.accent3 || '#818cf8',
    surface: p.surface || '#16223c', bg: p.bg || '#070b16', danger: p.danger || '#fb7185', success: p.success || '#34d399'
  };
}

function rr(ctx, x, y, w, h, r) { util.roundedRect(ctx, x, y, w, h, r || 0); }
function propOf(opts) { return (opts && opts.prop) || {}; }

function drawTextBlock(ctx, text, box, theme, locale, settings) {
  const s = settings || {};
  const fitted = textLib.fitText(ctx, String(text || ''), {
    theme, locale: locale || 'en', role: s.role || 'body', fontSize: s.fontSize || 34,
    maxWidth: box.w, maxLines: s.maxLines || 2, minSize: s.minSize || Math.max(18, Math.round((s.fontSize || 34) * 0.62)),
    lineHeight: s.lineHeight || 1.3, font: s.font || null
  });
  const lines = fitted.bidiLines || fitted.lines.map((line) => textLib.layoutBidiLine(ctx, line, { font: fitted.font, locale: locale || 'en' }));
  const align = s.align || 'center';
  let y = box.y + (s.valign === 'middle' ? Math.max(0, (box.h - fitted.height) / 2) : 0);
  for (const line of lines) {
    let x;
    if (align === 'left') x = box.x;
    else if (align === 'right') x = box.x + box.w - line.width;
    else x = box.x + (box.w - line.width) / 2;
    textLib.drawBidiLine(ctx, line, x, y, { ink: s.ink || '#ffffff', accent: s.accent, baseline: 'top', font: fitted.font });
    y += fitted.lineHeight;
  }
  return fitted;
}

function shadow(ctx, b, alpha) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,' + (alpha === undefined ? 0.22 : alpha) + ')';
  ctx.beginPath();
  ctx.ellipse(b.x + b.w * 0.5, b.y + b.h * 0.965, b.w * 0.42, b.h * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const DRAWERS = {
  freezer(ctx, b, theme, time, opts) {
    const prop = propOf(opts);
    const open = Boolean(opts && opts.lit);
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
    const t = time || 0;
    shadow(ctx, b, 0.24);
    // Cabinet
    ctx.fillStyle = '#243247';
    rr(ctx, X(0.06), Y(0.03), W * 0.88, H * 0.92, Math.min(20, W * 0.035)); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = Math.max(2, W * 0.006); ctx.stroke();
    // Header strip with vent lines
    ctx.fillStyle = '#1a2436';
    rr(ctx, X(0.1), Y(0.06), W * 0.8, H * 0.085, 8); ctx.fill();
    ctx.fillStyle = 'rgba(143,185,232,0.55)';
    for (let i = 0; i < 4; i++) rr(ctx, X(0.15), Y(0.078 + i * 0.012), W * 0.2, H * 0.005, 2), ctx.fill();
    // Frosted glass door
    const gx = X(0.13), gy = Y(0.19), gw = W * 0.74, gh = H * 0.69;
    const glass = ctx.createLinearGradient(gx, gy, gx + gw * 0.4, gy + gh);
    glass.addColorStop(0, '#cfeaf5'); glass.addColorStop(0.5, '#8dc7de'); glass.addColorStop(1, '#4d97b8');
    ctx.fillStyle = glass;
    rr(ctx, gx, gy, gw, gh, Math.min(14, W * 0.028)); ctx.fill();
    ctx.save();
    rr(ctx, gx, gy, gw, gh, Math.min(14, W * 0.028)); ctx.clip();
    // Soft frost haze
    const frost = ctx.createLinearGradient(gx, gy, gx, gy + gh);
    frost.addColorStop(0, 'rgba(255,255,255,0.62)'); frost.addColorStop(0.4, 'rgba(255,255,255,0.12)'); frost.addColorStop(1, 'rgba(255,255,255,0.34)');
    ctx.fillStyle = frost; ctx.fillRect(gx, gy, gw, gh);
    // Simple interior shelves with muted packages
    const shelfYs = [0.30, 0.52, 0.74];
    for (const syv of shelfYs) {
      const sy = gy + gh * syv;
      ctx.fillStyle = 'rgba(25,70,100,0.20)';
      ctx.fillRect(gx + gw * 0.04, sy, gw * 0.92, Math.max(2, gh * 0.012));
      for (let i = 0; i < 4; i++) {
        const ix = gx + gw * (0.09 + i * 0.22);
        ctx.fillStyle = 'rgba(22,58,84,0.16)';
        rr(ctx, ix, sy - gh * 0.115, gw * 0.15, gh * 0.1, 4); ctx.fill();
      }
    }
    // Clean soft silhouette behind frosted glass (optional)
    if (prop.shadow && (prop.shadowAt === undefined || t >= Number(prop.shadowAt))) {
      const sway = Math.sin(t * 1.1) * gw * 0.012;
      const age = prop.shadowAt === undefined ? 1 : util.clamp((t - Number(prop.shadowAt)) / 1.4, 0, 1);
      const sx = gx + gw * 0.5 + sway, sy = gy + gh * 0.38;
      ctx.save();
      ctx.globalAlpha = 0.34 * age;
      ctx.fillStyle = '#0e2a44';
      ctx.beginPath(); ctx.arc(sx, sy - gh * 0.17, gw * 0.085, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx - gw * 0.12, sy - gh * 0.04);
      ctx.quadraticCurveTo(sx - gw * 0.16, sy + gh * 0.14, sx - gw * 0.1, sy + gh * 0.3);
      ctx.lineTo(sx + gw * 0.1, sy + gh * 0.3);
      ctx.quadraticCurveTo(sx + gw * 0.16, sy + gh * 0.14, sx + gw * 0.12, sy - gh * 0.04);
      ctx.quadraticCurveTo(sx + gw * 0.07, sy - gh * 0.11, sx, sy - gh * 0.11);
      ctx.quadraticCurveTo(sx - gw * 0.07, sy - gh * 0.11, sx - gw * 0.12, sy - gh * 0.04);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // Clean hand press from inside frosted glass (optional)
    if (prop.handprint && (prop.handAt === undefined || t >= Number(prop.handAt))) {
      const age = prop.handAt === undefined ? 1 : util.clamp((t - Number(prop.handAt)) / 0.45, 0, 1);
      const press = 1 - Math.pow(1 - age, 3);
      const hx = gx + gw * (0.66 - (1 - press) * 0.06), hy = gy + gh * 0.47;
      ctx.save();
      ctx.globalAlpha = 0.32 + press * 0.42;
      ctx.fillStyle = '#eaf8ff';
      // palm
      util.roundedRect(ctx, hx - gw * 0.055, hy - gh * 0.035, gw * 0.115, gh * 0.115, gw * 0.045); ctx.fill();
      // four fingers
      for (let f = 0; f < 4; f++) {
        const fx = hx - gw * 0.062 + f * gw * 0.035;
        const fh = gh * (0.085 + (f === 1 || f === 2 ? 0.02 : 0));
        util.roundedRect(ctx, fx - gw * 0.013, hy - gh * 0.035 - fh, gw * 0.028, fh + gh * 0.02, gw * 0.014); ctx.fill();
      }
      // thumb
      ctx.save();
      ctx.translate(hx + gw * 0.062, hy + gh * 0.015);
      ctx.rotate(0.62);
      util.roundedRect(ctx, -gw * 0.014, -gh * 0.065, gw * 0.03, gh * 0.085, gw * 0.015); ctx.fill();
      ctx.restore();
      ctx.restore();
    }
    ctx.restore();
    // Door outline
    ctx.strokeStyle = '#0f1725'; ctx.lineWidth = Math.max(3, W * 0.013);
    rr(ctx, gx, gy, gw, gh, Math.min(14, W * 0.028)); ctx.stroke();
    // Handle (can wiggle when handleAt is set)
    let angle = 0;
    if (prop.handleAt !== undefined && t >= Number(prop.handleAt)) {
      const k = t - Number(prop.handleAt);
      angle = Math.sin(k * 7.5) * 0.22 * Math.exp(-k * 0.45) + Math.sin(k * 3.1) * 0.04;
    }
    const hcx = X(0.795), hcy = gy + gh * 0.44;
    ctx.save();
    ctx.translate(hcx, hcy); ctx.rotate(angle);
    ctx.fillStyle = '#cbd5e1';
    rr(ctx, -W * 0.017, -gh * 0.17, W * 0.034, gh * 0.34, W * 0.014); ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,37,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    if (open) {
      const spill = ctx.createRadialGradient(X(0.5), Y(0.88), 4, X(0.5), Y(0.88), W * 0.55);
      spill.addColorStop(0, 'rgba(125,211,252,0.42)'); spill.addColorStop(1, 'rgba(125,211,252,0)');
      ctx.fillStyle = spill;
      ctx.beginPath(); ctx.ellipse(X(0.5), Y(0.9), W * 0.55, H * 0.11, 0, 0, Math.PI * 2); ctx.fill();
    }
  },

  slidingDoor(ctx, b, theme, time, opts) {
    const c = colors(theme);
    const prop = propOf(opts);
    const openAmt = prop.open ? (opts && opts.lit ? 1 : 0.02) : 0;
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
    shadow(ctx, b, 0.2);
    ctx.fillStyle = '#1d283b';
    rr(ctx, X(0.02), Y(0.02), W * 0.96, H * 0.94, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = Math.max(2, W * 0.008); ctx.stroke();
    // sensor bar
    ctx.fillStyle = '#0d1421';
    rr(ctx, X(0.32), Y(0.045), W * 0.36, H * 0.055, 8); ctx.fill();
    ctx.fillStyle = '#5eead4';
    ctx.beginPath(); ctx.arc(X(0.5), Y(0.072), Math.max(3, W * 0.012), 0, Math.PI * 2); ctx.fill();
    // glass panels sliding apart
    const gap = W * 0.26 * openAmt;
    for (const side of [-1, 1]) {
      const pw = W * 0.44;
      const px = side < 0 ? X(0.04) - gap : X(0.52) + gap;
      const py = Y(0.12), ph = H * 0.81;
      const g = ctx.createLinearGradient(px, py, px + pw, py + ph);
      g.addColorStop(0, 'rgba(150,210,235,0.75)'); g.addColorStop(0.5, 'rgba(80,150,190,0.78)'); g.addColorStop(1, 'rgba(35,90,130,0.8)');
      ctx.fillStyle = g;
      rr(ctx, px, py, pw, ph, 6); ctx.fill();
      // reflection stripes
      ctx.save(); rr(ctx, px, py, pw, ph, 6); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.moveTo(px + pw * 0.18, py); ctx.lineTo(px + pw * 0.36, py); ctx.lineTo(px + pw * 0.18, py + ph); ctx.lineTo(px, py + ph); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#8ea4c0'; ctx.lineWidth = Math.max(3, W * 0.014);
      rr(ctx, px, py, pw, ph, 6); ctx.stroke();
      // center push bar / handle
      ctx.fillStyle = '#cbd5e1';
      const hx = side < 0 ? px + pw - W * 0.05 : px + W * 0.035;
      rr(ctx, hx, py + ph * 0.42, W * 0.018, ph * 0.16, 6); ctx.fill();
    }
    // floor mat / threshold
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(X(0.08), Y(0.91), W * 0.84, H * 0.025);
  },

  shoppingCart(ctx, b, theme, time, opts) {
    const c = colors(theme);
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
    shadow(ctx, b, 0.22);
    // basket
    ctx.fillStyle = '#9fb3cc';
    ctx.beginPath();
    ctx.moveTo(X(0.18), Y(0.2)); ctx.lineTo(X(0.84), Y(0.2)); ctx.lineTo(X(0.78), Y(0.68)); ctx.lineTo(X(0.26), Y(0.68)); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e8eff8'; ctx.lineWidth = Math.max(2, W * 0.012); ctx.stroke();
    // basket grid
    ctx.strokeStyle = 'rgba(20,32,54,0.55)'; ctx.lineWidth = Math.max(2, W * 0.007);
    for (let i = 1; i < 5; i++) {
      const u = 0.18 + (0.84 - 0.18) * i / 5;
      ctx.beginPath(); ctx.moveTo(X(u), Y(0.2)); ctx.lineTo(X(0.26 + (0.78 - 0.26) * i / 5), Y(0.68)); ctx.stroke();
    }
    for (let j = 1; j < 4; j++) {
      const v = 0.2 + 0.48 * j / 4;
      ctx.beginPath(); ctx.moveTo(X(0.18 + 0.02 * j), Y(v)); ctx.lineTo(X(0.84 - 0.02 * j), Y(v)); ctx.stroke();
    }
    // cart items inside (generic groceries)
    ctx.fillStyle = '#fbbf24'; rr(ctx, X(0.34), Y(0.3), W * 0.13, H * 0.16, 5); ctx.fill();
    ctx.fillStyle = '#fb7185'; rr(ctx, X(0.52), Y(0.34), W * 0.11, H * 0.12, 5); ctx.fill();
    ctx.fillStyle = '#34d399'; rr(ctx, X(0.64), Y(0.3), W * 0.09, H * 0.17, 5); ctx.fill();
    // handle
    ctx.strokeStyle = '#dbe6f5'; ctx.lineWidth = Math.max(4, W * 0.028); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(X(0.84), Y(0.2)); ctx.lineTo(X(0.92), Y(0.12)); ctx.lineTo(X(0.96), Y(0.14)); ctx.stroke();
    // wheels / frame
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = Math.max(3, W * 0.016);
    ctx.beginPath(); ctx.moveTo(X(0.3), Y(0.68)); ctx.lineTo(X(0.24), Y(0.82)); ctx.lineTo(X(0.8), Y(0.82)); ctx.lineTo(X(0.75), Y(0.68)); ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    for (const u of [0.27, 0.77]) {
      ctx.beginPath(); ctx.arc(X(u), Y(0.9), Math.max(4, W * 0.035), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(X(u), Y(0.9), Math.max(2, W * 0.016), 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e2e8f0';
    }
  },

  can(ctx, b, theme, time, opts) {
    const c = colors(theme);
    const prop = propOf(opts);
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
    shadow(ctx, b, 0.18);
    const g = ctx.createLinearGradient(b.x, 0, b.x + W, 0);
    g.addColorStop(0, '#7f8ea6'); g.addColorStop(0.22, '#e6eefb'); g.addColorStop(0.55, '#aebcd1'); g.addColorStop(0.8, '#dfe8f5'); g.addColorStop(1, '#75849b');
    ctx.fillStyle = g;
    rr(ctx, X(0.22), Y(0.12), W * 0.56, H * 0.76, W * 0.06); ctx.fill();
    // label band
    ctx.fillStyle = prop.labelColor || c.accent2;
    rr(ctx, X(0.22), Y(0.34), W * 0.56, H * 0.3, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    rr(ctx, X(0.32), Y(0.42), W * 0.36, H * 0.05, 3); ctx.fill();
    rr(ctx, X(0.36), Y(0.51), W * 0.28, H * 0.035, 3); ctx.fill();
    // top/bottom rims
    ctx.fillStyle = '#d7e2f0';
    ctx.beginPath(); ctx.ellipse(X(0.5), Y(0.13), W * 0.28, H * 0.055, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = Math.max(2, W * 0.02); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    rr(ctx, X(0.3), Y(0.19), W * 0.07, H * 0.6, 4); ctx.fill();
  },

  shelf(ctx, b, theme, time, opts) {
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
    // Clean shelving unit body
    ctx.fillStyle = '#1c2a42';
    rr(ctx, X(0.03), Y(0.04), W * 0.94, H * 0.93, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2; ctx.stroke();
    const r = util.rng(429);
    const palette = ['#e8b04b', '#e0707f', '#58c79a', '#5f93d8', '#9a86d8', '#e08a4f', '#e8eef5'];
    const rows = [0.24, 0.44, 0.64, 0.84];
    for (let rI = 0; rI < rows.length; rI++) {
      const sy = Y(rows[rI]);
      // back shadow
      ctx.fillStyle = 'rgba(8,15,28,0.35)';
      ctx.fillRect(X(0.06), sy - H * 0.17, W * 0.88, H * 0.17);
      // products rest exactly on the board
      for (let i = 0; i < 5; i++) {
        const ix = X(0.09 + i * 0.17);
        const ih = H * (0.105 + r() * 0.045);
        ctx.fillStyle = palette[Math.floor(r() * palette.length)];
        rr(ctx, ix, sy - ih, W * 0.12, ih, 3); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
        ctx.fillRect(ix + W * 0.018, sy - ih + ih * 0.2, W * 0.084, ih * 0.1);
      }
      // board
      ctx.fillStyle = '#334562';
      ctx.fillRect(X(0.05), sy, W * 0.9, H * 0.016);
      // price rail
      ctx.fillStyle = 'rgba(232,238,245,0.72)';
      for (let i = 0; i < 5; i++) ctx.fillRect(X(0.1 + i * 0.17), sy + H * 0.02, W * 0.07, H * 0.008);
    }
  },

  checkoutCounter(ctx, b, theme, time, opts) {
    const c = colors(theme);
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
    shadow(ctx, b, 0.24);
    // counter body
    ctx.fillStyle = '#2a3b58';
    rr(ctx, X(0.04), Y(0.42), W * 0.92, H * 0.48, 10); ctx.fill();
    ctx.fillStyle = '#3a5078';
    rr(ctx, X(0.04), Y(0.42), W * 0.92, H * 0.1, 10); ctx.fill();
    // conveyor belt
    ctx.fillStyle = '#111a2a';
    rr(ctx, X(0.12), Y(0.38), W * 0.46, H * 0.055, 6); ctx.fill();
    // register screen
    ctx.fillStyle = '#0f1725';
    rr(ctx, X(0.64), Y(0.16), W * 0.24, H * 0.28, 8); ctx.fill();
    ctx.fillStyle = '#5eead4';
    rr(ctx, X(0.67), Y(0.2), W * 0.18, H * 0.12, 4); ctx.fill();
    ctx.fillStyle = '#1e293b';
    rr(ctx, X(0.74), Y(0.44), W * 0.04, H * 0.1, 4); ctx.fill();
    // card reader
    ctx.fillStyle = '#cbd5e1';
    rr(ctx, X(0.56), Y(0.34), W * 0.06, H * 0.08, 4); ctx.fill();
    // items on belt
    ctx.fillStyle = '#fbbf24'; rr(ctx, X(0.18), Y(0.28), W * 0.08, H * 0.1, 4); ctx.fill();
    ctx.fillStyle = '#34d399'; rr(ctx, X(0.29), Y(0.24), W * 0.07, H * 0.14, 4); ctx.fill();
    ctx.fillStyle = '#fb7185'; rr(ctx, X(0.38), Y(0.31), W * 0.08, H * 0.07, 4); ctx.fill();
  },

  phoneMessage(ctx, b, theme, time, opts) {
    const c = colors(theme);
    const prop = propOf(opts);
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
    shadow(ctx, b, 0.28);
    // body
    ctx.fillStyle = '#0a101b';
    rr(ctx, X(0.12), Y(0.04), W * 0.76, H * 0.92, Math.min(34, W * 0.08)); ctx.fill();
    ctx.strokeStyle = '#485a78'; ctx.lineWidth = Math.max(3, W * 0.012); ctx.stroke();
    // screen
    const sx = X(0.16), sy = Y(0.09), sw = W * 0.68, sh = H * 0.82;
    const g = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    g.addColorStop(0, '#15233d'); g.addColorStop(1, '#0d1729');
    ctx.fillStyle = g;
    rr(ctx, sx, sy, sw, sh, Math.min(22, W * 0.05)); ctx.fill();
    // notch / time
    ctx.fillStyle = '#0a101b';
    rr(ctx, sx + sw * 0.34, sy + 2, sw * 0.32, sh * 0.035, 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    const locale = prop.locale || 'en';
    const title = prop.title || prop.label || '';
    if (title) drawTextBlock(ctx, title, { x: sx + sw * 0.08, y: sy + sh * 0.06, w: sw * 0.84, h: sh * 0.12 }, theme, locale, { role: 'body', fontSize: 30, maxLines: 1, ink: '#dbe8ff', align: 'center' });
    const lines = Array.isArray(prop.lines) ? prop.lines.slice(0, 4) : (prop.text ? [String(prop.text)] : ['']);
    let y = sy + sh * 0.2;
    const bubbleW = sw * 0.82;
    const bubbleX = sx + sw * 0.09;
    for (const line of lines) {
      const fitted = textLib.fitText(ctx, String(line), { theme, locale, role: 'body', fontSize: 36, maxWidth: bubbleW - 36, maxLines: 2, minSize: 22, lineHeight: 1.3 });
      const bh = fitted.height + 34;
      ctx.fillStyle = prop.bubbleColor || c.accent;
      util.roundedRect(ctx, bubbleX, y, bubbleW, bh, 18); ctx.fill();
      const bidiLines = fitted.bidiLines || fitted.lines.map((l) => textLib.layoutBidiLine(ctx, l, { font: fitted.font, locale }));
      let ly = y + 16;
      for (const bl of bidiLines) {
        const lx = bubbleX + (bubbleW - bl.width) / 2;
        textLib.drawBidiLine(ctx, bl, lx, ly, { ink: '#08111f', baseline: 'top', font: fitted.font });
        ly += fitted.lineHeight;
      }
      y += bh + 18;
      if (y > sy + sh * 0.86) break;
    }
    // home bar
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    rr(ctx, sx + sw * 0.32, sy + sh * 0.965, sw * 0.36, 4, 2); ctx.fill();
  },

  calendar(ctx, b, theme, time, opts) {
    const c = colors(theme);
    const prop = propOf(opts);
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
    shadow(ctx, b, 0.22);
    ctx.fillStyle = prop.paper || '#f4f1e8';
    rr(ctx, X(0.08), Y(0.1), W * 0.84, H * 0.82, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,50,0.22)'; ctx.lineWidth = 2; ctx.stroke();
    // binding rings
    ctx.strokeStyle = '#8b96aa'; ctx.lineWidth = Math.max(3, W * 0.014);
    for (let i = 0; i < 6; i++) {
      const rx = X(0.18 + i * 0.128);
      ctx.beginPath(); ctx.arc(rx, Y(0.09), W * 0.018, 0, Math.PI * 2); ctx.stroke();
    }
    // header
    ctx.fillStyle = prop.headerColor || c.danger;
    rr(ctx, X(0.08), Y(0.17), W * 0.84, H * 0.16, 4); ctx.fill();
    const locale = prop.locale || 'en';
    const title = prop.title !== undefined ? String(prop.title) : '';
    if (title) drawTextBlock(ctx, title, { x: X(0.12), y: Y(0.19), w: W * 0.76, h: H * 0.12 }, theme, locale, { role: 'body', fontSize: 34, maxLines: 1, ink: '#ffffff', align: 'center', valign: 'middle' });
    // day grid
    const cols = 7, rows = 5;
    const gx = X(0.13), gy = Y(0.37), gw = W * 0.74, gh = H * 0.48;
    const day = prop.day === undefined ? null : Number(prop.day);
    const crossed = Array.isArray(prop.crossed) ? prop.crossed.map(Number) : [];
    let n = 1;
    ctx.font = 'bold ' + Math.round(W * 0.045) + 'px "SS-Body", sans-serif';
    for (let r = 0; r < rows; r++) {
      for (let cix = 0; cix < cols; cix++) {
        const cw = gw / cols, ch = gh / rows;
        const cx = gx + cix * cw, cy = gy + r * ch;
        ctx.strokeStyle = 'rgba(20,30,50,0.13)'; ctx.lineWidth = 1;
        ctx.strokeRect(cx, cy, cw, ch);
        const num = n;
        if (num <= 31) {
          const isTarget = day === num;
          if (isTarget) { ctx.fillStyle = c.danger; rr(ctx, cx + 3, cy + 3, cw - 6, ch - 6, 5); ctx.fill(); }
          ctx.fillStyle = isTarget ? '#ffffff' : 'rgba(20,30,50,0.72)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(num), cx + cw / 2, cy + ch / 2 + 1);
          if (crossed.includes(num) && !isTarget) {
            ctx.strokeStyle = c.danger; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(cx + 4, cy + 4); ctx.lineTo(cx + cw - 4, cy + ch - 4); ctx.stroke();
          }
        }
        n++;
      }
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  },

  baseballBat(ctx, b, theme, time, opts) {
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
    // Vertical bat with grip at the bottom centre (the hold system rotates it)
    const barrelW = W * 0.16;
    const g = ctx.createLinearGradient(X(0.5) - barrelW / 2, 0, X(0.5) + barrelW / 2, 0);
    g.addColorStop(0, '#8794a8'); g.addColorStop(0.35, '#edf3fb'); g.addColorStop(0.72, '#b3c0d2'); g.addColorStop(1, '#7a879c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(X(0.5) - barrelW * 0.62, Y(0.08));
    ctx.quadraticCurveTo(X(0.5), Y(0.04), X(0.5) + barrelW * 0.62, Y(0.08));
    ctx.lineTo(X(0.5) + barrelW * 0.36, Y(0.7));
    ctx.lineTo(X(0.5) + barrelW * 0.32, Y(0.74));
    ctx.lineTo(X(0.5) + barrelW * 0.32, Y(0.9));
    ctx.lineTo(X(0.5) - barrelW * 0.32, Y(0.9));
    ctx.lineTo(X(0.5) - barrelW * 0.32, Y(0.74));
    ctx.lineTo(X(0.5) - barrelW * 0.36, Y(0.7));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(16,26,42,0.75)'; ctx.lineWidth = Math.max(2, W * 0.018); ctx.stroke();
    // grip wraps
    ctx.fillStyle = '#1c2637';
    util.roundedRect(ctx, X(0.5) - barrelW * 0.36, Y(0.74), barrelW * 0.72, H * 0.17, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(X(0.5) - barrelW * 0.32, Y(0.76 + i * 0.03)); ctx.lineTo(X(0.5) + barrelW * 0.32, Y(0.76 + i * 0.03)); ctx.stroke(); }
  },

  trafficLight(ctx, b, theme, time, opts) {
    const c = colors(theme);
    const prop = propOf(opts);
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => v = b.y + v * H;
    shadow(ctx, b, 0.2);
    // pole
    ctx.fillStyle = '#6b7a90';
    rr(ctx, X(0.45), Y(0.46), W * 0.1, H * 0.52, 5); ctx.fill();
    ctx.fillStyle = '#334155';
    rr(ctx, X(0.3), Y(0.93), W * 0.4, H * 0.045, 6); ctx.fill();
    // housing
    ctx.fillStyle = '#101827';
    rr(ctx, X(0.28), Y(0.04), W * 0.44, H * 0.44, 12); ctx.fill();
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.stroke();
    const lit = String(prop.litColor || 'red');
    const lamps = [['red', '#ef4444'], ['yellow', '#f59e0b'], ['green', '#22c55e']];
    lamps.forEach(([name, col], i) => {
      const cy = Y(0.12 + i * 0.112);
      ctx.fillStyle = name === lit ? col : 'rgba(255,255,255,0.08)';
      ctx.beginPath(); ctx.arc(X(0.5), cy, W * 0.13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2; ctx.stroke();
      if (name === lit) {
        ctx.save(); ctx.globalAlpha = 0.28 + Math.sin((time || 0) * 2.5) * 0.05;
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X(0.5), cy, W * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    });
  },

  tv(ctx, b, theme, time, opts) {
    const c = colors(theme);
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
    shadow(ctx, b, 0.2);
    ctx.fillStyle = '#0c1220';
    rr(ctx, X(0.05), Y(0.1), W * 0.9, H * 0.68, 10); ctx.fill();
    ctx.strokeStyle = '#3b4a63'; ctx.lineWidth = Math.max(2, W * 0.012); ctx.stroke();
    const lit = opts && opts.lit;
    ctx.fillStyle = lit ? '#9fd8ff' : '#060b14';
    rr(ctx, X(0.09), Y(0.15), W * 0.82, H * 0.56, 5); ctx.fill();
    if (lit) {
      const r = util.rng(55);
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.08 + r() * 0.2) + ')';
        ctx.fillRect(X(0.09 + r() * 0.8), Y(0.15 + r() * 0.54), W * 0.05, 2);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(X(0.5), Y(0.43), W * 0.07, 0, Math.PI * 2); ctx.fill();
    }
    // stand
    ctx.fillStyle = '#1e293b';
    rr(ctx, X(0.42), Y(0.78), W * 0.16, H * 0.08, 4); ctx.fill();
    ctx.fillStyle = '#334155';
    rr(ctx, X(0.28), Y(0.84), W * 0.44, H * 0.045, 6); ctx.fill();
  },

  glassPanel(ctx, b, theme, time, opts) {
    const prop = propOf(opts);
    const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
    const g = ctx.createLinearGradient(b.x, b.y, b.x + W, b.y + H);
    g.addColorStop(0, 'rgba(178,224,243,0.78)'); g.addColorStop(0.5, 'rgba(98,168,205,0.78)'); g.addColorStop(1, 'rgba(48,112,154,0.82)');
    ctx.fillStyle = g;
    rr(ctx, X(0.03), Y(0.03), W * 0.94, H * 0.94, 18); ctx.fill();
    ctx.strokeStyle = '#16243b'; ctx.lineWidth = Math.max(5, W * 0.022);
    rr(ctx, X(0.03), Y(0.03), W * 0.94, H * 0.94, 18); ctx.stroke();
    ctx.save();
    rr(ctx, X(0.03), Y(0.03), W * 0.94, H * 0.94, 18); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(X(0.18), Y(0.03)); ctx.lineTo(X(0.34), Y(0.03)); ctx.lineTo(X(0.14), Y(0.97)); ctx.lineTo(X(0.03), Y(0.97)); ctx.lineTo(X(0.03), Y(0.55)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 16; i++) { const fx = X(0.05 + ((i * 37) % 90) / 100), fy = Y(0.05 + ((i * 53) % 80) / 100); ctx.beginPath(); ctx.arc(fx, fy, 2 + (i % 3), 0, Math.PI * 2); ctx.fill(); }
    if (prop.handprint) {
      ctx.fillStyle = 'rgba(245,252,255,0.8)';
      const hx = X(0.68), hy = Y(0.45);
      ctx.beginPath(); ctx.ellipse(hx, hy + H * 0.06, W * 0.08, H * 0.06, 0, 0, Math.PI * 2); ctx.fill();
      for (let f = 0; f < 5; f++) { const a = -0.7 + f * 0.35; ctx.beginPath(); ctx.ellipse(hx + Math.sin(a) * W * 0.075, hy - Math.cos(a) * H * 0.06, W * 0.018, H * 0.045, a, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }
};


DRAWERS.shadowFigure = function (ctx, b, theme, time, opts) {
  const prop = propOf(opts);
  const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
  const fadeStart = prop.at === undefined ? 0 : Number(prop.at);
  const p = util.clamp01(((time || 0) - fadeStart) / (prop.fade === undefined ? 1.1 : Number(prop.fade)));
  if (p <= 0) return;
  const color = prop.color || '#04070e';
  ctx.save();
  ctx.globalAlpha = (prop.opacity === undefined ? 0.82 : Number(prop.opacity)) * p;
  ctx.fillStyle = color;
  // elongated shadow on the floor, projected from a standing figure
  const headR = H * 0.075;
  const hx = X(0.5 + (prop.lean || 0) * 0.2), hy = Y(0.26);
  ctx.beginPath(); ctx.arc(hx, hy, headR * 1.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - W * 0.09, Y(0.36));
  ctx.quadraticCurveTo(hx - W * 0.16, Y(0.52), hx - W * 0.06, Y(0.62));
  ctx.lineTo(hx - W * 0.26, Y(0.93));
  ctx.lineTo(hx - W * 0.1, Y(0.95));
  ctx.lineTo(hx, Y(0.68));
  ctx.lineTo(hx + W * 0.12, Y(0.95));
  ctx.lineTo(hx + W * 0.3, Y(0.93));
  ctx.lineTo(hx + W * 0.08, Y(0.6));
  ctx.quadraticCurveTo(hx + W * 0.17, Y(0.5), hx + W * 0.1, Y(0.36));
  ctx.closePath(); ctx.fill();
  // long arms
  ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineWidth = W * 0.075;
  ctx.beginPath(); ctx.moveTo(hx - W * 0.08, Y(0.4)); ctx.lineTo(hx - W * 0.26, Y(0.62)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx + W * 0.08, Y(0.4)); ctx.lineTo(hx + W * 0.26 + Math.sin((time || 0) * 1.4) * W * 0.01, Y(0.66)); ctx.stroke();
  // faint red glint
  ctx.fillStyle = 'rgba(228,72,72,0.65)';
  ctx.beginPath(); ctx.arc(hx - headR * 0.28, hy - headR * 0.05, headR * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + headR * 0.28, hy - headR * 0.05, headR * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};


DRAWERS.roomDoor = function (ctx, b, theme, time, opts) {
  const prop = propOf(opts);
  const open = Boolean(prop.open || (opts && opts.lit));
  const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
  shadow(ctx, b, 0.2);
  // frame
  ctx.fillStyle = '#162033';
  rr(ctx, X(0.06), Y(0.03), W * 0.88, H * 0.94, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = Math.max(2, W * 0.012); ctx.stroke();
  // doorway opening
  const ox = X(0.12), oy = Y(0.07), ow = W * 0.76, oh = H * 0.86;
  if (open) {
    const g = ctx.createLinearGradient(ox, oy, ox, oy + oh);
    g.addColorStop(0, '#f4e3b4'); g.addColorStop(0.6, '#c9a76a'); g.addColorStop(1, '#5b4a33');
    ctx.fillStyle = g; rr(ctx, ox, oy, ow, oh, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.moveTo(ox, oy + oh * 0.78); ctx.lineTo(ox + ow, oy + oh * 0.66); ctx.lineTo(ox + ow, oy + oh); ctx.lineTo(ox, oy + oh); ctx.closePath(); ctx.fill();
    // open door leaf angled on the left
    ctx.fillStyle = 'rgba(24,36,56,0.88)';
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + ow * 0.2, oy + oh * 0.02); ctx.lineTo(ox + ow * 0.2, oy + oh * 0.98); ctx.lineTo(ox, oy + oh); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#243350'; rr(ctx, ox, oy, ow, oh, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
    ctx.strokeRect(ox + ow * 0.12, oy + oh * 0.08, ow * 0.76, oh * 0.38);
    ctx.strokeRect(ox + ow * 0.12, oy + oh * 0.52, ow * 0.76, oh * 0.4);
  }
  // handle
  ctx.fillStyle = '#d8c28e';
  const hx = open ? ox + ow * 0.23 : ox + ow * 0.84;
  rr(ctx, hx, oy + oh * 0.44, W * 0.055, H * 0.075, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,50,0.7)'; ctx.lineWidth = 2; ctx.stroke();
};

DRAWERS.shoppingBag = function (ctx, b, theme, time, opts) {
  const c = colors(theme);
  const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
  shadow(ctx, b, 0.18);
  // handles
  ctx.strokeStyle = '#c9ad7e'; ctx.lineWidth = Math.max(3, W * 0.045); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(X(0.34), Y(0.28)); ctx.quadraticCurveTo(X(0.5), Y(0.02), X(0.66), Y(0.28)); ctx.stroke();
  // groceries poking out
  ctx.fillStyle = '#fbbf24'; rr(ctx, X(0.24), Y(0.16), W * 0.16, H * 0.2, 5); ctx.fill();
  ctx.fillStyle = '#34d399'; rr(ctx, X(0.58), Y(0.14), W * 0.14, H * 0.22, 5); ctx.fill();
  // paper bag
  const g = ctx.createLinearGradient(b.x, b.y, b.x + W, b.y + H);
  g.addColorStop(0, '#dfc08c'); g.addColorStop(1, '#b78f58');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(X(0.18), Y(0.28)); ctx.lineTo(X(0.82), Y(0.28)); ctx.lineTo(X(0.9), Y(0.94)); ctx.lineTo(X(0.1), Y(0.94)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.5)'; ctx.lineWidth = Math.max(2, W * 0.02); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(X(0.28), Y(0.36), W * 0.06, H * 0.48);
  void c;
};

DRAWERS.remote = function (ctx, b, theme, time, opts) {
  const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
  ctx.save();
  ctx.translate(X(0.5), Y(0.5)); ctx.rotate(-0.35); ctx.translate(-X(0.5), -Y(0.5));
  ctx.fillStyle = '#121a2b';
  rr(ctx, X(0.2), Y(0.08), W * 0.6, H * 0.84, 10); ctx.fill();
  ctx.strokeStyle = '#4c5d7d'; ctx.lineWidth = 2; ctx.stroke();
  const cols = ['#fb7185', '#5eead4', '#fbbf24'];
  for (let r = 0; r < 4; r++) for (let cix = 0; cix < 2; cix++) {
    ctx.fillStyle = (r === 0 && cix === 0) ? cols[0] : (r === 1 ? cols[1] : 'rgba(255,255,255,0.55)');
    ctx.beginPath(); ctx.arc(X(0.36 + cix * 0.28), Y(0.24 + r * 0.16), W * 0.075, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
};


DRAWERS.car = function (ctx, b, theme, time, opts) {
  const c = colors(theme);
  const prop = propOf(opts);
  const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
  const bodyColor = prop.color && /^#[0-9a-fA-F]{6}$/.test(prop.color) ? prop.color : (opts && opts.accent && /^#[0-9a-fA-F]{6}$/.test(opts.accent) ? opts.accent : c.accent1);
  shadow(ctx, b, 0.24);
  // Wheels first (behind body)
  const wr = H * 0.135;
  for (const u of [0.24, 0.76]) {
    ctx.fillStyle = '#0c1320';
    ctx.beginPath(); ctx.arc(X(u), Y(0.82), wr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa9bd';
    ctx.beginPath(); ctx.arc(X(u), Y(0.82), wr * 0.52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(X(u), Y(0.82), wr * 0.2, 0, Math.PI * 2); ctx.fill();
  }
  // Lower body
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(X(0.05), Y(0.68));
  ctx.quadraticCurveTo(X(0.04), Y(0.54), X(0.12), Y(0.5));
  ctx.lineTo(X(0.26), Y(0.47));
  ctx.lineTo(X(0.34), Y(0.3));
  ctx.quadraticCurveTo(X(0.38), Y(0.24), X(0.46), Y(0.23));
  ctx.lineTo(X(0.68), Y(0.23));
  ctx.quadraticCurveTo(X(0.76), Y(0.24), X(0.8), Y(0.33));
  ctx.lineTo(X(0.87), Y(0.48));
  ctx.quadraticCurveTo(X(0.96), Y(0.52), X(0.95), Y(0.68));
  ctx.lineTo(X(0.92), Y(0.75));
  ctx.lineTo(X(0.08), Y(0.75));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(10,18,30,0.78)'; ctx.lineWidth = Math.max(3, W * 0.006); ctx.stroke();
  // Cabin windows
  const glass = ctx.createLinearGradient(0, Y(0.26), 0, Y(0.47));
  glass.addColorStop(0, '#bfe3f5'); glass.addColorStop(1, '#5b8fb3');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(X(0.335), Y(0.45)); ctx.lineTo(X(0.39), Y(0.3)); ctx.quadraticCurveTo(X(0.41), Y(0.275), X(0.46), Y(0.27));
  ctx.lineTo(X(0.67), Y(0.27)); ctx.quadraticCurveTo(X(0.72), Y(0.28), X(0.75), Y(0.35)); ctx.lineTo(X(0.79), Y(0.45));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(10,18,30,0.55)'; ctx.lineWidth = Math.max(2, W * 0.004); ctx.stroke();
  // Window divider + door seam
  ctx.strokeStyle = 'rgba(10,18,30,0.5)'; ctx.lineWidth = Math.max(2, W * 0.0045);
  ctx.beginPath(); ctx.moveTo(X(0.545), Y(0.27)); ctx.lineTo(X(0.53), Y(0.45)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(X(0.535), Y(0.47)); ctx.lineTo(X(0.53), Y(0.73)); ctx.stroke();
  // Highlights, lights, bumpers, handle
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  util.roundedRect(ctx, X(0.12), Y(0.53), W * 0.72, H * 0.035, 8); ctx.fill();
  ctx.fillStyle = '#fff3b0';
  util.roundedRect(ctx, X(0.895), Y(0.56), W * 0.045, H * 0.055, 6); ctx.fill();
  ctx.fillStyle = '#ef4444';
  util.roundedRect(ctx, X(0.06), Y(0.57), W * 0.035, H * 0.05, 5); ctx.fill();
  ctx.fillStyle = '#1a2334';
  util.roundedRect(ctx, X(0.045), Y(0.7), W * 0.08, H * 0.05, 6); ctx.fill();
  util.roundedRect(ctx, X(0.875), Y(0.7), W * 0.08, H * 0.05, 6); ctx.fill();
  ctx.fillStyle = 'rgba(15,23,38,0.75)';
  util.roundedRect(ctx, X(0.585), Y(0.5), W * 0.04, H * 0.022, 3); ctx.fill();
};

DRAWERS.flashlight = function (ctx, b, theme, time, opts) {
  const c = colors(theme);
  const prop = propOf(opts);
  const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
  // Body: handle at left, head/lens at right (+x is forward)
  ctx.fillStyle = prop.color || '#39465c';
  util.roundedRect(ctx, X(0.08), Y(0.34), W * 0.56, H * 0.32, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(8,14,24,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  util.roundedRect(ctx, X(0.58), Y(0.2), W * 0.3, H * 0.6, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(8,14,24,0.8)'; ctx.stroke();
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath(); ctx.ellipse(X(0.86), Y(0.5), W * 0.035, H * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  util.roundedRect(ctx, X(0.14), Y(0.4), W * 0.42, H * 0.06, 4); ctx.fill();
  ctx.fillStyle = c.danger || '#fb7185';
  util.roundedRect(ctx, X(0.3), Y(0.43), W * 0.07, H * 0.1, 3); ctx.fill();
  if (opts && opts.lit) {
    const beam = ctx.createLinearGradient(X(0.9), 0, X(1.6), 0);
    beam.addColorStop(0, 'rgba(255,246,207,0.32)'); beam.addColorStop(1, 'rgba(255,246,207,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(X(0.9), Y(0.32)); ctx.lineTo(X(1.6), Y(0.1)); ctx.lineTo(X(1.6), Y(0.9)); ctx.lineTo(X(0.9), Y(0.68)); ctx.closePath(); ctx.fill();
  }
};


DRAWERS.shoppingBasket = function (ctx, b, theme, time, opts) {
  const W = b.w, H = b.h, X = (u) => b.x + u * W, Y = (v) => b.y + v * H;
  // wire handles
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = Math.max(4, W * 0.035); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(X(0.26), Y(0.36)); ctx.quadraticCurveTo(X(0.5), Y(0.02), X(0.74), Y(0.36)); ctx.stroke();
  // basket body (trapezoid)
  ctx.fillStyle = '#3b4f6d';
  ctx.beginPath(); ctx.moveTo(X(0.1), Y(0.38)); ctx.lineTo(X(0.9), Y(0.38)); ctx.lineTo(X(0.8), Y(0.94)); ctx.lineTo(X(0.2), Y(0.94)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = Math.max(3, W * 0.025); ctx.stroke();
  // wire grid
  ctx.strokeStyle = 'rgba(203,213,225,0.55)'; ctx.lineWidth = Math.max(2, W * 0.012);
  for (let i = 1; i < 4; i++) {
    const u = i / 4;
    ctx.beginPath(); ctx.moveTo(X(0.1 + 0.8 * u), Y(0.38)); ctx.lineTo(X(0.2 + 0.6 * u), Y(0.94)); ctx.stroke();
  }
  for (let j = 1; j < 3; j++) {
    const v = 0.38 + (0.94 - 0.38) * j / 3;
    ctx.beginPath(); ctx.moveTo(X(0.13 + (v - 0.38) * 0.1), Y(v)); ctx.lineTo(X(0.87 - (v - 0.38) * 0.1), Y(v)); ctx.stroke();
  }
};

DRAWERS.freezerDoor = DRAWERS.freezer;
DRAWERS.cart = DRAWERS.shoppingCart;
DRAWERS.couch = null;

module.exports = { DRAWERS, drawTextBlock };
