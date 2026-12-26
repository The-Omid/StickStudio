'use strict';

const util = require('../util');
const themeLib = require('../theme');
const camLib = require('../draw/camera');
const primitives = require('../draw/primitives');
const effects = require('../draw/effects');
const captions = require('../draw/captions');
const presentation = require('../draw/presentation');
const propsReg = require('../registry/props');
const actorLib = require('../rig/actor');
const character = require('../rig/character');
const canvasLib = require('../draw/canvas');
const i18n = require('../i18n');
const textLib = require('../text');
const locations = require('../locations');
const bubbles = require('../draw/bubbles');


const DAY_SETTINGS = new Set(['park', 'beach', 'forest', 'mountain', 'street']);
const DAY_PAL = {
  skyTop: '#6fc3ff', skyMid: '#bde7ff', skyWarm: '#ffeccb', sun: '#ffe08a', sunGlow: 'rgba(255,224,138,0.28)',
  cloud: '#ffffff', cloudShade: '#e7f4ff', grass: '#66b86d', grassDark: '#3f8e54', grassLight: '#8ed08a',
  path: '#ead8b0', pavement: '#aeb9c8', pavementDark: '#7f8b9c', water: '#57b4e6', waterDeep: '#2d85bd',
  sand: '#f0d9a6', sandDark: '#d9bc82', forest: '#2f7d4d', forestDark: '#1e5a38', forestLight: '#4b9a63',
  mountain: '#7d9cba', mountainDark: '#55728f', snow: '#ffffff', building: '#dbe7f2', building2: '#c3d4e3',
  ink: '#1c2a3a', shadow: 'rgba(20,35,55,0.25)', road: '#6f7b8b'
};

function isDaySetting(setting, timeOfDay) {
  return timeOfDay !== 'night' && DAY_SETTINGS.has(setting);
}

function dayEnvironmentTheme(theme) {
  const t = Object.assign({}, theme);
  t.palette = Object.assign({}, theme.palette, {
    bg: DAY_PAL.skyMid, bgAlt: DAY_PAL.grassLight,
    surface: '#fff8e8', surfaceAlt: '#eef6ea',
    ink: DAY_PAL.ink, body: '#283847', muted: '#506274', line: '#41525a',
    accent1: '#1f8f86', accent2: '#3f8e54', accent3: '#c7912f', highlight: '#ffd97a',
    textOnAccent: '#ffffff'
  });
  t.id = (theme.id || 'theme') + '-day';
  return t;
}

function drawDayBackdrop(ctx, setting, W, H, horizon, seed) {
  const D = DAY_PAL;
  // bright daytime sky independent of theme
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 40);
  sky.addColorStop(0, D.skyTop);
  sky.addColorStop(0.62, D.skyMid);
  sky.addColorStop(1, D.skyWarm);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // sun + soft glow
  const sunX = W * 0.82, sunY = H * 0.17, sunR = H * 0.075;
  ctx.save();
  const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 4.2);
  glow.addColorStop(0, D.sunGlow);
  glow.addColorStop(1, 'rgba(255,224,138,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - sunR * 4.2, sunY - sunR * 4.2, sunR * 8.4, sunR * 8.4);
  ctx.fillStyle = D.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // shared clouds (flat geometric)
  const rnd = util.rng((seed || 11) + 707);
  ctx.save();
  ctx.fillStyle = D.cloud;
  for (let i = 0; i < 6; i++) {
    const cx = rnd() * W, cy = H * (0.09 + rnd() * 0.17), rw = 60 + rnd() * 90;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rw * 0.28, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - rw * 0.45, cy + rw * 0.06, rw * 0.52, rw * 0.22, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + rw * 0.42, cy + rw * 0.08, rw * 0.48, rw * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (setting === 'park') {
    // distant park hill + lawn
    ctx.fillStyle = D.grassLight;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 10);
    ctx.quadraticCurveTo(W * 0.22, horizon - 120, W * 0.46, horizon - 10);
    ctx.quadraticCurveTo(W * 0.7, horizon - 90, W, horizon + 10);
    ctx.lineTo(W, horizon); ctx.lineTo(0, horizon); ctx.closePath(); ctx.fill();
    const lawn = ctx.createLinearGradient(0, horizon, 0, H);
    lawn.addColorStop(0, D.grass); lawn.addColorStop(1, D.grassDark);
    ctx.fillStyle = lawn;
    ctx.fillRect(0, horizon, W, H - horizon);
    // path
    ctx.fillStyle = util.rgba(D.path, 0.85);
    ctx.beginPath();
    ctx.moveTo(W * 0.32, horizon);
    ctx.quadraticCurveTo(W * 0.48, horizon + (H - horizon) * 0.45, W * 0.72, H);
    ctx.lineTo(W * 0.9, H);
    ctx.quadraticCurveTo(W * 0.62, horizon + (H - horizon) * 0.5, W * 0.42, horizon);
    ctx.closePath(); ctx.fill();
    // flowers/grass tufts
    for (let i = 0; i < 34; i++) {
      const fx = rnd() * W, fy = horizon + 30 + rnd() * (H - horizon - 60);
      ctx.fillStyle = i % 5 === 0 ? '#ffd45e' : (i % 5 === 1 ? '#f7a8b8' : D.grassDark);
      ctx.beginPath(); ctx.arc(fx, fy, i % 5 < 2 ? 4 : 2.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (setting === 'beach') {
    ctx.fillStyle = D.water;
    ctx.fillRect(0, horizon - 100, W, 108);
    ctx.fillStyle = D.waterDeep;
    ctx.fillRect(0, horizon - 22, W, 22);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = util.rgba('#ffffff', 0.45);
      const wx = (i * 173 + 40) % W, wy = horizon - 86 + (i % 3) * 24;
      ctx.fillRect(wx, wy, 84 - (i % 3) * 14, 4);
    }
    const sand = ctx.createLinearGradient(0, horizon, 0, H);
    sand.addColorStop(0, D.sand); sand.addColorStop(1, D.sandDark);
    ctx.fillStyle = sand;
    ctx.fillRect(0, horizon, W, H - horizon);
  } else if (setting === 'forest') {
    ctx.fillStyle = D.forestDark;
    for (let i = 0; i < 12; i++) {
      const x = W * (0.02 + i * 0.09), bh = 210 + (i % 4) * 70;
      ctx.beginPath(); ctx.moveTo(x - 120, horizon); ctx.lineTo(x, horizon - bh); ctx.lineTo(x + 120, horizon); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = D.forest;
    for (let i = 0; i < 10; i++) {
      const x = W * (0.06 + i * 0.105), bh = 140 + (i % 3) * 55;
      ctx.beginPath(); ctx.moveTo(x - 110, horizon); ctx.lineTo(x, horizon - bh); ctx.lineTo(x + 110, horizon); ctx.closePath(); ctx.fill();
    }
    const lawn = ctx.createLinearGradient(0, horizon, 0, H);
    lawn.addColorStop(0, D.grass); lawn.addColorStop(1, D.forestDark);
    ctx.fillStyle = lawn;
    ctx.fillRect(0, horizon, W, H - horizon);
  } else if (setting === 'mountain') {
    ctx.fillStyle = D.mountainDark;
    ctx.beginPath(); ctx.moveTo(-100, horizon); ctx.lineTo(W * 0.22, horizon - 360); ctx.lineTo(W * 0.5, horizon); ctx.closePath(); ctx.fill();
    ctx.fillStyle = D.mountain;
    ctx.beginPath(); ctx.moveTo(W * 0.3, horizon); ctx.lineTo(W * 0.68, horizon - 440); ctx.lineTo(W, horizon); ctx.closePath(); ctx.fill();
    ctx.fillStyle = D.snow;
    ctx.beginPath(); ctx.moveTo(W * 0.54, horizon - 270); ctx.lineTo(W * 0.68, horizon - 440); ctx.lineTo(W * 0.82, horizon - 260); ctx.closePath(); ctx.fill();
    const lawn = ctx.createLinearGradient(0, horizon, 0, H);
    lawn.addColorStop(0, D.grass); lawn.addColorStop(1, D.grassDark);
    ctx.fillStyle = lawn;
    ctx.fillRect(0, horizon, W, H - horizon);
  } else if (setting === 'street') {
    // bright city blocks
    const cols = [D.building, D.building2, '#e8dff0', '#d9e8df'];
    for (let i = 0; i < 11; i++) {
      const bw = 110 + ((i * 47) % 90);
      const bh = 160 + ((i * 71) % 260);
      ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect(i * W / 11 - 26, horizon - bh, bw, bh);
      ctx.fillStyle = 'rgba(95,130,165,0.35)';
      for (let r = 0; r < Math.floor(bh / 60); r++) for (let c = 0; c < 2; c++) ctx.fillRect(i * W / 11 + 8 + c * 34, horizon - bh + 20 + r * 52, 18, 24);
    }
    const road = ctx.createLinearGradient(0, horizon, 0, H);
    road.addColorStop(0, D.pavement); road.addColorStop(1, D.road);
    ctx.fillStyle = road;
    ctx.fillRect(0, horizon, W, H - horizon);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 6;
    ctx.setLineDash([44, 34]);
    ctx.beginPath(); ctx.moveTo(0, horizon + (H - horizon) * 0.42); ctx.lineTo(W, horizon + (H - horizon) * 0.42); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStaticBackdrop(ctx, theme, setting, dims, seed, timeOfDay) {
  const W = dims.width;
  const H = dims.height;
  const pal = theme.palette;
  const fx = theme.effects || {};
  const rnd = util.rng(seed || 11);
  const horizon = (theme.layout && theme.layout.groundY) || 884;
  if (isDaySetting(setting, timeOfDay)) {
    drawDayBackdrop(ctx, setting, W, H, horizon, seed);
    // subtle paper/grain for cohesion, no dark vignette that would fake night
    if (fx.grain) {
      const rg = util.rng((seed || 11) + 991);
      ctx.save();
      ctx.globalAlpha = Math.min(0.05, fx.grain * 0.5);
      ctx.fillStyle = '#17324a';
      const n = Math.round(Math.min(W, H) * 1.1);
      for (let i = 0; i < n; i++) ctx.fillRect(rg() * W, rg() * H, rg() < 0.86 ? 1 : 2, 1);
      ctx.restore();
    }
    return;
  }
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);

  const base = ctx.createLinearGradient(0, 0, W * 0.35, H);
  base.addColorStop(0, util.mixHex(pal.bg, pal.bgAlt || pal.bg, 0.65));
  base.addColorStop(0.55, pal.bg);
  base.addColorStop(1, util.mixHex(pal.bg, pal.bgAlt || pal.bg, 0.35));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  const glow1 = ctx.createRadialGradient(W * 0.78, H * 0.16, 0, W * 0.78, H * 0.16, W * 0.55);
  glow1.addColorStop(0, util.rgba(pal.accent1, 0.13));
  glow1.addColorStop(0.5, util.rgba(pal.accent1, 0.045));
  glow1.addColorStop(1, util.rgba(pal.accent1, 0));
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);
  const glow2 = ctx.createRadialGradient(W * 0.14, H * 0.88, 0, W * 0.14, H * 0.88, W * 0.5);
  glow2.addColorStop(0, util.rgba(pal.accent2, 0.1));
  glow2.addColorStop(0.6, util.rgba(pal.accent2, 0.03));
  glow2.addColorStop(1, util.rgba(pal.accent2, 0));
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  if (fx.paper || (theme.line && theme.line.technique === 'hand_drawn')) {
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    for (let y = 18; y < H; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.restore();
  } else if (theme.id === 'signal-pop') {
    ctx.save();
    ctx.strokeStyle = util.rgba(pal.ink, 0.05);
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= W; x += 96) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += 96) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();
  } else {
    ctx.save();
    for (let i = 0; i < 70; i++) {
      const x = rnd() * W;
      const y = rnd() * H * 0.8;
      const r = 0.5 + rnd() * 1.7;
      ctx.globalAlpha = 0.08 + rnd() * 0.22;
      ctx.fillStyle = i % 4 === 0 ? pal.accent1 : pal.ink;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Soft setting shapes
  ctx.save();
  ctx.globalAlpha = 0.5;
  if (setting === 'stage' || setting === 'void' || setting === 'timeline') {
    const g = ctx.createLinearGradient(0, horizon - 80, 0, H);
    g.addColorStop(0, util.rgba(pal.bgAlt, 0));
    g.addColorStop(1, util.rgba(pal.bgAlt, 0.85));
    ctx.fillStyle = g;
    ctx.fillRect(0, horizon - 80, W, H - horizon + 80);
    ctx.fillStyle = util.rgba(pal.accent1, 0.06);
    ctx.beginPath();
    ctx.ellipse(W * 0.5, horizon + 26, W * 0.62, 44, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (setting === 'room') {
    ctx.fillStyle = util.rgba(pal.surface, 0.35);
    ctx.fillRect(W * 0.66, H * 0.14, W * 0.22, H * 0.42);
    ctx.fillStyle = util.rgba(pal.accent3, 0.28);
    ctx.fillRect(W * 0.68, H * 0.16, W * 0.18, H * 0.38);
    ctx.strokeStyle = util.rgba(pal.ink, 0.22);
    ctx.lineWidth = 6;
    ctx.strokeRect(W * 0.66, H * 0.14, W * 0.22, H * 0.42);
    ctx.beginPath();
    ctx.moveTo(W * 0.77, H * 0.14);
    ctx.lineTo(W * 0.77, H * 0.56);
    ctx.moveTo(W * 0.66, H * 0.35);
    ctx.lineTo(W * 0.88, H * 0.35);
    ctx.stroke();
    ctx.fillStyle = util.rgba(pal.bgAlt, 0.7);
    ctx.fillRect(0, horizon, W, H - horizon);
  } else if (setting === 'park') {
    const g = ctx.createLinearGradient(0, horizon - 30, 0, H);
    g.addColorStop(0, util.rgba(pal.accent2, 0.14));
    g.addColorStop(1, util.rgba(pal.bg, 0.9));
    ctx.fillStyle = g;
    ctx.fillRect(0, horizon - 30, W, H - horizon + 30);
    ctx.fillStyle = util.rgba(pal.accent3, 0.1);
    for (let i = 0; i < 6; i++) {
      const x = W * (0.08 + i * 0.17);
      ctx.beginPath();
      ctx.arc(x, horizon - 90 - (i % 2) * 40, 150, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (setting === 'library') {
    ctx.fillStyle = util.rgba(pal.bgAlt, 0.6);
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = util.rgba(pal.line, 0.18);
    ctx.lineWidth = 4;
    for (let row = 0; row < 5; row++) {
      const y = H * 0.14 + row * H * 0.16;
      ctx.beginPath();
      ctx.moveTo(W * 0.04, y + 86);
      ctx.lineTo(W * 0.96, y + 86);
      ctx.stroke();
      for (let i = 0; i < 34; i++) {
        const x = W * 0.05 + i * W * 0.027;
        const bh = 46 + ((i * 7 + row * 11) % 32);
        ctx.fillStyle = util.rgba([pal.accent1, pal.accent2, pal.accent3, pal.muted][(i + row) % 4], 0.16 + ((i + row) % 3) * 0.06);
        ctx.fillRect(x, y + 86 - bh, W * 0.018, bh);
      }
    }
  } else if (setting === 'mirror') {
    ctx.strokeStyle = util.rgba(pal.accent3, 0.18);
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.ellipse(W * 0.5, H * 0.46, W * 0.2, H * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = util.rgba(pal.bgAlt, 0.7);
    ctx.fillRect(0, horizon, W, H - horizon);
  } else if (setting === 'office' || setting === 'studio' || setting === 'home' || setting === 'bedroom' || setting === 'classroom' || setting === 'kitchen') {
    // interior wall + floor
    ctx.fillStyle = util.rgba(pal.surface, 0.26);
    ctx.fillRect(0, 0, W, horizon);
    ctx.fillStyle = util.rgba(pal.bgAlt, 0.78);
    ctx.fillRect(0, horizon, W, H - horizon);
    // soft wall panels
    ctx.strokeStyle = util.rgba(pal.line, 0.13);
    ctx.lineWidth = 3;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo((W * i) / 6, 0);
      ctx.lineTo((W * i) / 6, horizon);
      ctx.stroke();
    }
    if (setting === 'office' || setting === 'studio') {
      // skyline through a large window? subtle accent blinds
      ctx.fillStyle = util.rgba(pal.accent3, 0.12);
      ctx.fillRect(W * 0.66, H * 0.14, W * 0.22, H * 0.38);
      ctx.strokeStyle = util.rgba(pal.ink, 0.16);
      ctx.lineWidth = 5;
      ctx.strokeRect(W * 0.66, H * 0.14, W * 0.22, H * 0.38);
    }
    if (setting === 'kitchen') {
      ctx.fillStyle = util.rgba(pal.surfaceAlt, 0.5);
      ctx.fillRect(W * 0.06, H * 0.42, W * 0.3, H * 0.12);
      ctx.fillRect(W * 0.64, H * 0.42, W * 0.3, H * 0.12);
    }
  } else if (setting === 'cafe') {
    ctx.fillStyle = util.rgba(pal.surface, 0.24);
    ctx.fillRect(0, 0, W, horizon);
    ctx.fillStyle = util.rgba(pal.bgAlt, 0.76);
    ctx.fillRect(0, horizon, W, H - horizon);
    // warm awning stripes
    ctx.fillStyle = util.rgba(pal.accent2, 0.13);
    for (let i = 0; i < 9; i++) ctx.fillRect(i * W / 9, 0, W / 18, 120);
    ctx.strokeStyle = util.rgba(pal.accent2, 0.28);
    ctx.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      const lx = W * (0.28 + i * 0.22);
      ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, 150); ctx.stroke();
      ctx.fillStyle = util.rgba(pal.accent2, 0.35);
      ctx.beginPath(); ctx.arc(lx, 170, 24, 0, Math.PI * 2); ctx.fill();
    }
  } else if (setting === 'street' || setting === 'transit' || setting === 'hospital') {
    // skyline + road
    ctx.fillStyle = util.rgba(pal.accent3, 0.13);
    for (let i = 0; i < 10; i++) {
      const bw = 100 + ((i * 37) % 90);
      const bh = 120 + ((i * 53) % 220);
      ctx.fillRect(i * W / 10 - 20, horizon - bh, bw, bh);
    }
    ctx.fillStyle = util.rgba(pal.bgAlt, 0.84);
    ctx.fillRect(0, horizon, W, H - horizon);
    ctx.strokeStyle = util.rgba(pal.accent2, 0.22);
    ctx.lineWidth = 5;
    ctx.setLineDash([46, 36]);
    ctx.beginPath(); ctx.moveTo(0, horizon + (H - horizon) * 0.45); ctx.lineTo(W, horizon + (H - horizon) * 0.45); ctx.stroke();
    ctx.setLineDash([]);
  } else if (setting === 'gym') {
    ctx.fillStyle = util.rgba(pal.surface, 0.24);
    ctx.fillRect(0, 0, W, horizon);
    ctx.fillStyle = util.rgba(pal.accent2, 0.12);
    ctx.fillRect(0, horizon - 14, W, 14);
    ctx.fillStyle = util.rgba(pal.bgAlt, 0.78);
    ctx.fillRect(0, horizon, W, H - horizon);
    ctx.strokeStyle = util.rgba(pal.line, 0.2);
    ctx.lineWidth = 5;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo((W * i) / 5, 0); ctx.lineTo((W * i) / 5, horizon); ctx.stroke(); }
  } else if (setting === 'beach') {
    const g = ctx.createLinearGradient(0, horizon - 40, 0, H);
    g.addColorStop(0, util.rgba(pal.accent1, 0.22));
    g.addColorStop(0.35, util.rgba(pal.bgAlt, 0.4));
    g.addColorStop(1, util.rgba(pal.accent2, 0.18));
    ctx.fillStyle = g;
    ctx.fillRect(0, horizon - 40, W, H - horizon + 40);
    ctx.fillStyle = util.rgba(pal.accent1, 0.14);
    ctx.fillRect(0, horizon - 90, W, 80);
  } else if (setting === 'forest') {
    ctx.fillStyle = util.rgba(pal.accent2, 0.12);
    ctx.fillRect(0, horizon - 60, W, H - horizon + 60);
    ctx.fillStyle = util.rgba(pal.accent3, 0.12);
    for (let i = 0; i < 9; i++) {
      const x = W * (0.04 + i * 0.12);
      ctx.beginPath();
      ctx.moveTo(x - 130, horizon - 40);
      ctx.lineTo(x, horizon - 300 - (i % 3) * 55);
      ctx.lineTo(x + 130, horizon - 40);
      ctx.closePath();
      ctx.fill();
    }
  } else if (setting === 'mountain') {
    ctx.fillStyle = util.rgba(pal.accent3, 0.16);
    ctx.beginPath();
    ctx.moveTo(-60, horizon);
    ctx.lineTo(W * 0.2, horizon - 330);
    ctx.lineTo(W * 0.42, horizon);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = util.rgba(pal.accent1, 0.12);
    ctx.beginPath();
    ctx.moveTo(W * 0.36, horizon);
    ctx.lineTo(W * 0.68, horizon - 420);
    ctx.lineTo(W, horizon);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = util.rgba(pal.surface, 0.5);
    ctx.beginPath();
    ctx.moveTo(W * 0.6, horizon - 300);
    ctx.lineTo(W * 0.68, horizon - 420);
    ctx.lineTo(W * 0.76, horizon - 290);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = util.rgba(pal.accent2, 0.14);
    ctx.fillRect(0, horizon, W, H - horizon);
  } else if (setting === 'space') {
    ctx.fillStyle = util.rgba(pal.bg, 0.9);
    ctx.fillRect(0, 0, W, H);
    const r = util.rng(91);
    for (let i = 0; i < 130; i++) {
      ctx.fillStyle = util.rgba(i % 9 === 0 ? pal.accent1 : pal.ink, 0.2 + r() * 0.5);
      ctx.beginPath(); ctx.arc(r() * W, r() * H * 0.85, 0.8 + r() * 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = util.rgba(pal.accent3, 0.16);
    ctx.beginPath(); ctx.ellipse(W * 0.5, horizon + 20, W * 0.55, 60, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = util.rgba(pal.bgAlt, 0.6);
    ctx.fillRect(0, horizon, W, H - horizon);
  }
  ctx.restore();

  effects.drawVignette(ctx, W, H, theme);
  if (fx.grain) {
    const r = util.rng((seed || 11) + 991);
    ctx.save();
    ctx.globalAlpha = Math.min(0.08, fx.grain * 0.8);
    ctx.fillStyle = util.luminance(pal.bg) < 0.45 ? '#ffffff' : '#000000';
    const n = Math.round(Math.min(W, H) * 1.4);
    for (let i = 0; i < n; i++) {
      const x = r() * W;
      const y = r() * H;
      const s = r() < 0.86 ? 1 : 2;
      ctx.fillRect(x, y, s, s);
    }
    ctx.restore();
  }
}

function drawDynamicBackdrop(ctx, theme, setting, t, dims, seed, compiled) {
  const W = dims.width;
  const H = dims.height;
  const pal = theme.palette;
  const drift = Math.sin(t * 0.4 + (seed || 0) * 0.01);
  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = util.rgba(pal.accent1, 0.32);
  ctx.beginPath();
  ctx.arc(W * (0.72 + drift * 0.012), H * 0.18, Math.min(W, H) * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const dayCheck = compiled ? isDaySetting(locations.normalizeLocation(setting), compiled.timeOfDay) : false;
  if (!dayCheck) {
  ctx.save();
  ctx.globalAlpha = 0.5;
  const dots = 18;
  for (let i = 0; i < dots; i++) {
    const x = ((i * 197.3 + (seed || 0) * 13) % W + Math.sin(t * 0.25 + i) * 40) % W;
    const y = ((i * 131.7 + (seed || 0) * 7) % (H * 0.72)) + Math.cos(t * 0.3 + i * 2) * 20;
    ctx.fillStyle = util.rgba(i % 3 === 0 ? pal.accent2 : pal.accent1, 0.16);
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  }
  const norm = locations.normalizeLocation(setting);
  const day = compiled ? isDaySetting(norm, compiled.timeOfDay) : false;
  if (['park', 'forest', 'beach', 'mountain'].includes(norm)) {
    ctx.save();
    ctx.globalAlpha = day ? 0.5 : 0.18;
    ctx.fillStyle = day ? '#ffffff' : pal.accent3;
    for (let i = 0; i < 5; i++) {
      const x = ((i * 421 + t * (18 + i * 4)) % (W + 400)) - 200;
      const y = 120 + i * 46 + Math.sin(t * 0.6 + i) * 10;
      ctx.beginPath(); ctx.ellipse(x, y, 80, 26, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  const weather = compiled && compiled.weather;
  if (weather === 'rain') {
    ctx.save();
    ctx.strokeStyle = util.rgba(pal.accent1, 0.22);
    ctx.lineWidth = 2.5;
    const r = util.rng((seed || 1) + 33);
    for (let i = 0; i < 90; i++) {
      const x = (r() * W + t * 360) % W;
      const y = (r() * H + t * 780) % H;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 12, y + 30); ctx.stroke();
    }
    ctx.restore();
  } else if (weather === 'snow') {
    ctx.save();
    ctx.fillStyle = util.rgba(pal.ink, 0.55);
    const r = util.rng((seed || 1) + 44);
    for (let i = 0; i < 90; i++) {
      const x = (r() * W + Math.sin(t * 0.8 + i) * 40 + W) % W;
      const y = (r() * H + t * (60 + (i % 5) * 18)) % H;
      ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function drawStaticBackground(ctx, theme, setting, dims, seed, timeOfDay) {
  drawStaticBackdrop(ctx, theme, setting, dims, seed, timeOfDay);
}

function evaluateProp(prop, t) {
  let x = prop.x === undefined ? 960 : prop.x;
  let y = prop.y === undefined ? 620 : prop.y;
  let visible = prop.visible !== false && (prop.at === undefined || t >= prop.at) && (prop.end === undefined || t <= prop.end);
  let scale = prop.scale === undefined ? 1 : prop.scale;
  let opacity = 1;
  let lit = Boolean(prop.lit);
  let crossed = Boolean(prop.crossed);
  let highlight = Boolean(prop.highlight);
  let rotate = 0;
  const baseX = x;
  const baseY = y;
  const baseScale = scale;
  for (const a of prop.actions || []) {
    if (t < a.at) continue;
    const u = util.clamp01((t - a.at) / Math.max(0.001, a.dur || 1));
    const params = a.params || {};
    if (a.action === 'show') visible = true;
    else if (a.action === 'hide') { if (u >= 1) visible = false; else opacity = 1 - u; }
    else if (a.action === 'moveTo') {
      const fx = baseX;
      const fy = baseY;
      const tx = params.x === undefined ? fx : params.x;
      const ty = params.y === undefined ? fy : params.y;
      x = util.lerp(fx, tx, util.ease('easeInOutCubic', u));
      y = util.lerp(fy, ty, util.ease('easeInOutCubic', u));
    } else if (a.action === 'pulse') {
      scale *= 1 + Math.sin(Math.PI * u) * (params.amount || 0.12);
      highlight = true;
    } else if (a.action === 'transform') {
      if (u >= 0.5 && params.to) { /* renderer uses item.to for morph items */ }
    } else if (a.action === 'highlight') {
      highlight = true;
    } else if (a.action === 'fill' || a.action === 'countTo') {
      highlight = true;
    } else if (a.action === 'attachTo' || a.action === 'detach') {
      /* resolved position supplied by planner/compiler when needed */
    } else if (a.action === 'fall' || a.action === 'drop') {
      y = util.lerp(baseY, params.toY === undefined ? baseY + 140 : params.toY, util.ease('easeInQuad', u));
    } else if (a.action === 'open' || a.action === 'close') {
      lit = a.action === 'open';
    }
  }
  if (prop.attach && prop.attach.actor) {
    /* Actors' positions are handled at compile time when needed */
  }
  return { x, y, scale, visible, opacity, lit, crossed, highlight, rotate };
}

function collectActorStates(compiled, t, locale) {
  const speakingSet = new Set((compiled.dialogue || []).filter((d) => {
    if (d.lang && d.lang !== 'both' && d.lang !== locale) return false;
    const start = d.at === undefined ? 0 : d.at;
    const end = d.end === undefined ? start + (d.dur || 3) : d.end;
    return t >= start && t <= end;
  }).map((d) => d.actor));
  return (compiled.actors || []).map((actor) => {
    const st = actorLib.evaluateActor(actor, t);
    st.speaking = speakingSet.has(actor.id);
    return st;
  });
}

function evaluateCameraFor(compiled, t, dims, locale, precomputedStates) {
  const W = dims.width;
  const H = dims.height;
  const cache = new Map();
  cache.set(Math.round(t * 1000), precomputedStates || collectActorStates(compiled, t, locale));
  const actorsAt = (time) => {
    const key = Math.round(time * 1000);
    if (cache.has(key)) return cache.get(key);
    const states = collectActorStates(compiled, time, locale);
    cache.set(key, states);
    return states;
  };
  return camLib.evaluateCamera(compiled.camera, t, {
    width: W, height: H, duration: compiled.duration,
    actorStates: precomputedStates || actorsAt(t), actorsAt
  });
}

function drawWorldLayer(ctx, compiled, theme, t, cache, locale, options) {
  const o = options || {};
  const W = compiled.width;
  const H = compiled.height;
  const actorStates = o.actorStates || collectActorStates(compiled, t, locale);
  const camera = o.camera || evaluateCameraFor(compiled, t, { width: W, height: H }, locale, actorStates);

  const worldItems = [];
  const propStates = {};
  for (const prop of compiled.props || []) {
    const st = evaluateProp(prop, t);
    propStates[prop.id] = st;
    if (!st.visible || st.opacity <= 0.001) continue;
    worldItems.push({
      kind: 'prop', z: prop.z === undefined ? 3 : prop.z, prop, state: st
    });
  }
  for (const st of actorStates) {
    if (st.visible) worldItems.push({ kind: 'actor', z: st.z === undefined ? 5 : st.z, state: st });
  }

  camLib.applyCamera(ctx, camera, { width: W, height: H });
  // Effects behind entities
  for (const fx of compiled.effects || []) {
    if (fx.type === 'spotlight') effects.drawSoftSpotlight(ctx, { x: fx.x || W / 2, y: fx.y || H / 2, radius: fx.radius || 480, alpha: fx.alpha, width: W, height: H });
    if (fx.type === 'particles') effects.drawParticles(ctx, Object.assign({ theme, t }, fx));
    if (fx.type === 'speedLines') effects.drawSpeedLines(ctx, Object.assign({ theme, t, width: W, height: H }, fx));
    if (fx.type === 'impact') effects.drawImpact(ctx, Object.assign({ theme, t }, fx));
  }

  worldItems.sort((a, b) => (a.z - b.z));
  for (const item of worldItems) {
    if (item.kind === 'prop') {
      const { prop, state } = item;
      ctx.save();
      if (state.highlight) {
        primitives.glowCircle(ctx, state.x, state.y, 190 * state.scale, theme.palette.accent2, 0.22);
      }
      ctx.globalAlpha *= state.opacity;
      ctx.translate(state.x, state.y);
      ctx.scale(state.scale, state.scale);
      ctx.translate(-state.x, -state.y);
      const propTheme = isDaySetting(locations.normalizeLocation(compiled.setting || 'stage'), compiled.timeOfDay) ? dayEnvironmentTheme(theme) : theme;
      propsReg.drawProp(ctx, Object.assign({}, prop, { x: state.x, y: state.y }), propTheme, t, {
        t: util.clamp01((t - (prop.at || 0)) / Math.max(0.3, prop.revealDur || 0.7)),
        lit: state.lit, crossed: state.crossed, highlight: state.highlight,
        values: prop.values, labels: prop.labels, nodes: prop.nodes, accent: prop.color ? theme.resolveAccent(theme, prop.color) : undefined
      });
      ctx.restore();
    } else {
      const st = item.state;
      const solved = st.solved || require('../rig/skeleton').solveSkeleton(st);
      // Active action effects
      if (st.handTarget) {
        primitives.glowCircle(ctx, st.handTarget.x, st.handTarget.y, 46, theme.palette.accent1, 0.26);
      }
      character.drawCharacter(ctx, st, theme, { solved, time: t, seed: compiled.seed || 0 });
    }
  }
  camLib.resetCamera(ctx);
  return { camera, actorStates, propStates };
}

function isDarkBg(theme) {
  try { return util.luminance(theme.palette.bg) < 0.45; } catch (e) { return true; }
}

function drawChrome(ctx, compiled, theme, locale, t, dims) {
  if (compiled.textless || compiled.chromeEnabled === false) return;
  const W = dims.width;
  const H = dims.height;
  const L = theme.layout || {};
  const safeX = L.safeX || 96;
  const chrome = compiled.chrome || {};
  const p = util.clamp01(t / Math.max(1, compiled.duration));
  const globalP = chrome.progressStart !== undefined ? util.clamp01((chrome.progressStart + p * (chrome.duration || compiled.duration)) / Math.max(1, chrome.progressTotal || 1)) : p;
  ctx.save();
  ctx.globalAlpha = 0.55;
  util.roundedRect(ctx, safeX, 26, W - 2 * safeX, 4, 2);
  ctx.fillStyle = util.rgba(theme.palette.ink, 0.16);
  ctx.fill();
  const fillW = (W - 2 * safeX) * globalP;
  util.roundedRect(ctx, safeX, 26, Math.max(4, fillW), 4, 2);
  ctx.fillStyle = theme.palette.accent1;
  ctx.fill();
  ctx.restore();
  if (chrome.label) {
    ctx.save();
    ctx.globalAlpha = 1;
    const rtl = i18n.isRtl(locale);
    const label = i18n.localizeSceneName(chrome.label, locale);
    textLib.drawBidiText(ctx, label, rtl ? safeX : W - safeX, 54, {
      font: textLib.fontString(theme, 'label', 26, locale, compiled.font || null), locale,
      align: rtl ? 'left' : 'right', baseline: 'middle',
      ink: (theme.palette && (theme.palette.chromeInk || (isDarkBg(theme) ? '#ffffff' : theme.palette.ink))) || '#ffffff'
    });
    ctx.restore();
  }
}

function drawTransitionOverlay(ctx, compiled, t, theme, dims) {
  const W = dims.width;
  const H = dims.height;
  const bg = theme.palette.bg;
  const trIn = compiled.transitionIn || { type: 'fade', dur: 0.45 };
  const trOut = compiled.transitionOut || { type: 'fade', dur: 0.35 };
  const inDur = trIn.type === 'cut' ? 0 : Math.min(0.6, trIn.dur === undefined ? 0.4 : trIn.dur);
  const outDur = trOut.type === 'cut' ? 0 : Math.min(0.5, trOut.dur === undefined ? 0.3 : trOut.dur);
  if (inDur > 0 && t < inDur) {
    const p = 1 - util.ease('easeOutCubic', util.clamp01(t / inDur));
    ctx.save();
    if ((trIn.type === 'wipe' || trIn.type === 'pushMatch') && theme.palette) {
      const x = (W + 120) * (1 - p);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, Math.min(W, Math.max(0, x)), H);
      ctx.fillStyle = util.rgba(theme.palette.accent1, 0.5);
      ctx.fillRect(Math.min(W, Math.max(0, x)), 0, 10, H);
    } else {
      ctx.globalAlpha = p;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }
  if (outDur > 0 && t > compiled.duration - outDur) {
    const p = util.ease('easeInCubic', util.clamp01((t - (compiled.duration - outDur)) / outDur));
    ctx.save();
    ctx.globalAlpha = p;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

function renderSceneFrame(ctx, compiled, t, themeInput, locale, options) {
  const opts = options || {};
  const theme = themeLib.get(themeInput);
  const dims = { width: opts.width || compiled.width || 1920, height: opts.height || compiled.height || 1080 };
  const cache = opts.cache || {};
  const localT = util.clamp(t, 0, compiled.duration);
  ctx.save();
  canvasLib.resetTransform(ctx, dims.width, dims.height);
  const setting = locations.normalizeLocation(compiled.setting || 'stage');
  const timeOfDay = compiled.timeOfDay || null;
  const actorStates = collectActorStates(compiled, localT, locale);
  const camera = evaluateCameraFor(compiled, localT, dims, locale, actorStates);
  const identityCamera = Math.abs(camera.zoom - 1) < 1e-4 && Math.abs(camera.x - dims.width / 2) < 0.01 && Math.abs(camera.y - dims.height / 2) < 0.01 && !camera.shakeX && !camera.shakeY;
  // The backdrop lives in world space so camera moves feel cinematic; cached
  // bitmaps are used for gentle pushes, vector redraw for crisp close-ups.
  ctx.fillStyle = theme.palette.bg;
  ctx.fillRect(0, 0, dims.width, dims.height);
  camLib.applyCamera(ctx, camera, { width: dims.width, height: dims.height });
  const cacheOk = cache.bgSetting === setting && cache.bgTheme === theme.id && cache.bgTime === timeOfDay;
  if (identityCamera && cache.bgImageData && cacheOk && cache.bgWidth === dims.width && cache.bgHeight === dims.height) {
    camLib.resetCamera(ctx);
    ctx.putImageData(cache.bgImageData, 0, 0);
    camLib.applyCamera(ctx, camera, { width: dims.width, height: dims.height });
  } else if (cache.bgCanvas && cacheOk && camera.zoom <= 1.12) {
    ctx.drawImage(cache.bgCanvas, 0, 0, dims.width, dims.height);
  } else {
    drawStaticBackdrop(ctx, theme, setting, dims, compiled.seed || 11, timeOfDay);
  }
  drawDynamicBackdrop(ctx, theme, setting, localT, dims, compiled.seed || 11, compiled);
  camLib.resetCamera(ctx);
  const world = drawWorldLayer(ctx, compiled, theme, localT, cache, locale, { camera, actorStates });
  presentation.drawPresentation(ctx, compiled, theme, locale, localT, compiled.duration, cache, dims);
  bubbles.drawBubbles(ctx, compiled, theme, locale, localT, dims, cache, world.actorStates, camera);
  const cues = (compiled.text || []).slice().sort((a, b) => a.start - b.start);
  for (const cue of cues) {
    if (cue.lang !== locale && cue.lang !== 'both') continue;
    captions.drawCue(ctx, cue, theme, locale, localT, cache, dims);
  }
  drawChrome(ctx, compiled, theme, locale, localT, dims);
  if (compiled.timeOfDay === 'night') {
    ctx.save();
    ctx.fillStyle = util.rgba(theme.palette.bg, 0.22);
    ctx.fillRect(0, 0, dims.width, dims.height);
    ctx.restore();
  }
  effects.drawScanlines(ctx, dims.width, dims.height, theme);
  effects.drawGrain(ctx, dims.width, dims.height, theme, localT, compiled.seed || 1);
  drawTransitionOverlay(ctx, compiled, localT, theme, dims);
  ctx.restore();
  return { world, camera: world.camera };
}

module.exports = { drawStaticBackdrop, drawStaticBackground, drawDynamicBackdrop, evaluateProp, drawWorldLayer, renderSceneFrame, drawChrome, drawTransitionOverlay };
