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
const format = require('../format');
const attachments = require('../attachments');
const lighting = require('../draw/lighting');
const moodsLib = require('../moods');


const DAY_SETTINGS = new Set(['park', 'beach', 'forest', 'mountain', 'street']);
const DAY_PAL = {
  skyTop: '#7EC4EA', skyMid: '#B7E2F6', skyWarm: '#D6F0FA', sun: '#F4C95D', sunGlow: 'rgba(244,201,93,0.3)',
  cloud: '#ffffff', cloudShade: '#e7f4ff', grass: '#7CB342', grassDark: '#568B33', grassLight: '#9BCB66',
  path: '#EAD8B0', pavement: '#AEB9C8', pavementDark: '#7F8B9C', water: '#57B4E6', waterDeep: '#2D85BD',
  sand: '#F0D9A6', sandDark: '#D9BC82', forest: '#3B8748', forestDark: '#255E36', forestLight: '#5BA45F',
  mountain: '#7d9cba', mountainDark: '#55728f', snow: '#ffffff', building: '#F1E7D6', building2: '#DCE8F1',
  ink: '#22303F', shadow: 'rgba(20,35,55,0.22)', road: '#6f7b8b'
};

const EVENING_PAL = {
  skyTop: '#D98A45', skyMid: '#C58A6A', skyWarm: '#9C86B8', sun: '#F4C95D', sunGlow: 'rgba(244,201,93,0.26)',
  cloud: '#F6E2D2', cloudShade: '#D9B7A2', grass: '#8A7A3E', grassDark: '#5E4B2B', grassLight: '#B99A55',
  path: '#C99A6B', pavement: '#8B7C80', pavementDark: '#625760', water: '#7A6A9A', waterDeep: '#544879',
  sand: '#D9B183', sandDark: '#B8845A', forest: '#5E6B3A', forestDark: '#3C4227', forestLight: '#7E8C4C',
  mountain: '#7B5E7E', mountainDark: '#543E5C', snow: '#F3E2D2', building: '#D9A77C', building2: '#B77F6A',
  ink: '#2B1D16', shadow: 'rgba(40,25,30,0.25)', road: '#5E5058'
};

function isDaySetting(setting, timeOfDay) {
  return timeOfDay !== 'night' && DAY_SETTINGS.has(setting);
}

function dayEnvironmentTheme(theme) {
  if (theme && theme._day) return theme;
  const t = Object.assign({}, theme);
  t.palette = Object.assign({}, theme.palette, {
    bg: '#d9eef9', bgAlt: '#b9e2f3',
    surface: '#fff8e8', surfaceAlt: '#eef6ea',
    ink: '#132235', body: '#243649', muted: '#445a70', line: '#33495e',
    accent1: '#136f6b', accent2: '#2f7a45', accent3: '#9a6a16', highlight: '#b57a00',
    danger: '#a82c2c', success: '#1f7a4a', textOnAccent: '#ffffff', chromeInk: '#132235'
  });
  t.caption = Object.assign({}, theme.caption || {}, {
    background: '#fffaf0', backgroundAlpha: 0.94, ink: '#132235', muted: '#3f5266',
    accent: '#136f6b', border: '#33495e', borderAlpha: 0.32, pillBackground: '#d6efec', pillInk: '#0d4f4c'
  });
  t.bubble = Object.assign({}, theme.bubble || {}, { background: '#fffaf0', ink: '#132235', border: '#33495e' });
  t.character = Object.assign({}, theme.character || {}, {
    body: '#fffdf6', bodyShade: '#e3dccd', limbShade: '#d2cbbd', head: '#fffdf6', headShade: '#e7e0d1',
    outline: '#122033', eye: '#122033', brow: '#122033', mouth: '#122033', hair: '#2c3a4b', rim: '#ffffff', shadow: '#24364a'
  });
  t.id = (theme.id || 'theme') + '-day';
  t._day = true;
  return t;
}

function isBrightDayScene(compiled) {
  if (!compiled) return false;
  const mood = moodsLib.get(moodIdFor(compiled));
  if (mood && mood.dark) return false;
  const norm = locations.normalizeLocation(compiled.setting || 'stage');
  if (isDaySetting(norm, compiled.timeOfDay)) return true;
  if (mood && (mood.id === 'bright' || mood.id === 'clean')) return true;
  if (compiled.timeOfDay === 'day' && ['home', 'bedroom', 'kitchen', 'supermarket', 'office', 'studio'].includes(norm)) return true;
  return false;
}

function moodIdFor(compiled) {
  if (!compiled) return 'bright';
  const explicit = compiled.mood;
  if (explicit && String(explicit).trim()) return moodsLib.normalizeMood(explicit);
  if (compiled.timeOfDay === 'night') return 'night';
  const setting = locations.normalizeLocation(compiled.setting || 'stage');
  if (setting === 'explainer') return 'clean';
  return 'bright';
}

function applyMoodTheme(base, moodId) {
  const mood = moodsLib.get(moodId);
  if (!mood) return base;
  const t = Object.assign({}, base);
  t.palette = Object.assign({}, base.palette, mood.palette);
  t.caption = Object.assign({}, base.caption || {}, mood.caption || {});
  t.bubble = Object.assign({}, base.bubble || {}, {
    background: mood.caption ? mood.caption.background : (base.bubble && base.bubble.background),
    ink: mood.caption ? mood.caption.ink : (base.bubble && base.bubble.ink),
    border: mood.palette.line
  });
  t.lighting = Object.assign({}, base.lighting || {}, { mood: mood.light });
  t._mood = mood.id;
  t._moodDark = mood.dark;
  t._moodTime = mood.id === 'night' ? 'night' : (mood.id === 'dramatic' ? 'night' : (mood.id === 'warm-evening' ? 'evening' : (mood.id === 'clean' ? 'day' : 'day')));
  t.id = (base.id || 'theme') + '~' + mood.id;
  return t;
}

function resolveRenderTheme(themeInput, compiled, dims) {
  const baseObj = typeof themeInput === 'string' ? themeLib.get(themeInput) : (themeInput && themeInput.layout ? themeInput : themeLib.get((themeInput && themeInput.id) || 'storybook-bright'));
  const base = format.themeFor(baseObj, dims || { width: (compiled && compiled.width) || 1920, height: (compiled && compiled.height) || 1080 });
  if (base._day) return base;
  if (themeInput && (themeInput._mood || String(themeInput.id || '').includes('~'))) return base;
  const moodId = moodIdFor(compiled);
  return applyMoodTheme(base, moodId);
}

const NIGHT_PAL = {
  skyTop: '#0F1A38', skyMid: '#1B2F57', skyWarm: '#27447A', moon: '#F6F1DF', moonGlow: 'rgba(246,241,223,0.16)',
  star: '#dbe8ff', grass: '#1f4a38', grassDark: '#123126', grassLight: '#2d6b4f',
  sand: '#6d6455', sandDark: '#4a4438', water: '#143a5a', waterDeep: '#0b263d',
  pavement: '#2e3644', pavementDark: '#1b212b', road: '#202733', building: '#1b2740', building2: '#141e33', window: '#FFC978'
};

function drawNightBackdrop(ctx, setting, W, H, horizon, seed) {
  const D = NIGHT_PAL;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 40);
  sky.addColorStop(0, D.skyTop); sky.addColorStop(0.62, D.skyMid); sky.addColorStop(1, D.skyWarm);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const rnd = util.rng((seed || 11) + 919);
  // stars
  ctx.save();
  for (let i = 0; i < 90; i++) {
    ctx.globalAlpha = 0.35 + rnd() * 0.55;
    ctx.fillStyle = D.star;
    const sx = rnd() * W, sy = rnd() * horizon * 0.85, r = 1 + rnd() * 2.2;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // moon (single source for night outdoor scenes)
  const mx = W * 0.76, my = H * 0.14, mr = Math.min(W, H) * 0.06;
  ctx.save();
  const glow = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 4);
  glow.addColorStop(0, D.moonGlow); glow.addColorStop(1, 'rgba(246,241,223,0)');
  ctx.fillStyle = glow; ctx.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
  ctx.fillStyle = D.moon;
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = util.rgba(D.skyMid, 0.85);
  ctx.beginPath(); ctx.arc(mx + mr * 0.42, my - mr * 0.18, mr * 0.86, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (setting === 'street') {
    for (let i = 0; i < 9; i++) {
      const bw = 130 + ((i * 47) % 100), bh = 200 + ((i * 71) % 320);
      ctx.fillStyle = i % 2 ? D.building : D.building2;
      ctx.fillRect(i * W / 9 - 30, horizon - bh, bw, bh);
      // unlit window recesses; lit windows are painted dynamically so they can switch off individually
      ctx.fillStyle = 'rgba(120,150,190,0.13)';
      for (let r = 0; r < Math.floor(bh / 80); r++) for (let c = 0; c < 2; c++) {
        ctx.fillRect(i * W / 9 + 12 + c * 42, horizon - bh + 26 + r * 66, 20, 26);
      }
    }
    ctx.fillStyle = D.road; ctx.fillRect(0, horizon, W, H - horizon);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 6; ctx.setLineDash([44, 34]);
    ctx.beginPath(); ctx.moveTo(0, horizon + (H - horizon) * 0.42); ctx.lineTo(W, horizon + (H - horizon) * 0.42); ctx.stroke(); ctx.setLineDash([]);
  } else if (setting === 'beach') {
    ctx.fillStyle = D.waterDeep; ctx.fillRect(0, horizon - 70, W, 70);
    ctx.fillStyle = D.sandDark; ctx.fillStyle = D.sand; ctx.fillRect(0, horizon, W, H - horizon);
  } else {
    const lawn = ctx.createLinearGradient(0, horizon, 0, H);
    lawn.addColorStop(0, D.grass); lawn.addColorStop(1, D.grassDark);
    ctx.fillStyle = lawn; ctx.fillRect(0, horizon, W, H - horizon);
    if (setting === 'park') {
      ctx.fillStyle = D.grassLight;
      ctx.beginPath(); ctx.moveTo(0, horizon + 10); ctx.quadraticCurveTo(W * 0.3, horizon - 120, W * 0.55, horizon - 10); ctx.quadraticCurveTo(W * 0.78, horizon - 80, W, horizon + 10); ctx.closePath(); ctx.fill();
    } else if (setting === 'mountain') {
      ctx.fillStyle = '#1c2b47';
      ctx.beginPath(); ctx.moveTo(-80, horizon); ctx.lineTo(W * 0.26, horizon - 360); ctx.lineTo(W * 0.56, horizon); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#24375a';
      ctx.beginPath(); ctx.moveTo(W * 0.34, horizon); ctx.lineTo(W * 0.7, horizon - 430); ctx.lineTo(W, horizon); ctx.closePath(); ctx.fill();
    } else if (setting === 'forest') {
      ctx.fillStyle = '#0d241f';
      for (let i = 0; i < 12; i++) {
        const x = W * (0.02 + i * 0.09), bh = 230 + (i % 4) * 80;
        ctx.beginPath(); ctx.moveTo(x - 130, horizon); ctx.lineTo(x, horizon - bh); ctx.lineTo(x + 130, horizon); ctx.closePath(); ctx.fill();
      }
    }
  }
}

function drawDayBackdrop(ctx, setting, W, H, horizon, seed, palette) {
  const D = palette || DAY_PAL;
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

function drawSupermarketBackdrop(ctx, W, H, horizon, seed, night) {
  const rnd = util.rng((seed || 17) + 501);
  const wallTop = night ? '#20303d' : '#e9f4f0';
  const wallBot = night ? '#172530' : '#cfe0df';
  const bg = ctx.createLinearGradient(0, 0, 0, horizon);
  bg.addColorStop(0, wallTop); bg.addColorStop(1, wallBot);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, horizon);
  // ceiling band + fluorescent strips
  const ceilH = horizon * (W > H ? 0.34 : 0.32);
  ctx.fillStyle = night ? '#101b24' : '#f6fbfa';
  ctx.fillRect(0, 0, W, ceilH);
  const strips = W > H ? 5 : 4;
  for (let i = 0; i < strips; i++) {
    const x = W * (0.08 + i * (0.84 / Math.max(1, strips - 1)));
    const sw = W > H ? W * 0.1 : W * 0.07, sh = night ? 12 : 16;
    const glow = ctx.createRadialGradient(x, ceilH * 0.55, 0, x, ceilH * 0.55, sw * 2.4);
    glow.addColorStop(0, night ? 'rgba(180,230,255,0.30)' : 'rgba(255,255,255,0.75)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - sw * 2.4, 0, sw * 4.8, ceilH * 1.25);
    ctx.fillStyle = night ? '#c7e6f7' : '#ffffff';
    util.roundedRect(ctx, x - sw / 2, ceilH * 0.5, sw, sh, 6); ctx.fill();
  }
  // floor tiles in perspective
  const floor = ctx.createLinearGradient(0, horizon, 0, H);
  floor.addColorStop(0, night ? '#263541' : '#c6d5d6'); floor.addColorStop(1, night ? '#182430' : '#eef4f3');
  ctx.fillStyle = floor; ctx.fillRect(0, horizon, W, H - horizon);
  ctx.save();
  ctx.strokeStyle = night ? 'rgba(180,220,255,0.12)' : 'rgba(40,70,80,0.16)';
  ctx.lineWidth = Math.max(1.5, W * 0.0025);
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    const bx = W * (u - 0.5) * 1.1 + W * 0.5;
    ctx.beginPath(); ctx.moveTo(W * 0.5 + (bx - W * 0.5) * 0.38, horizon); ctx.lineTo(W * (u * 1.6 - 0.3), H); ctx.stroke();
  }
  for (let j = 1; j <= 4; j++) {
    const v = j / 5, y = horizon + (H - horizon) * v * v;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.restore();
  // back wall with glass freezer doors & cold glow
  const backW = W * 0.44, backH = horizon * 0.5;
  const bx = (W - backW) / 2, by = horizon - backH;
  ctx.fillStyle = night ? '#132130' : '#dfeeed';
  ctx.fillRect(bx - W * 0.04, by - horizon * 0.08, backW + W * 0.08, backH + horizon * 0.08);
  const cold = ctx.createLinearGradient(bx, by, bx, by + backH);
  cold.addColorStop(0, '#aee7f5'); cold.addColorStop(1, '#3e8fb5');
  ctx.fillStyle = cold;
  ctx.fillRect(bx, by, backW, backH);
  ctx.strokeStyle = '#263c52'; ctx.lineWidth = Math.max(4, W * 0.008);
  ctx.strokeRect(bx, by, backW, backH);
  ctx.beginPath(); ctx.moveTo(bx + backW / 2, by); ctx.lineTo(bx + backW / 2, by + backH); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let k = 0; k < 3; k++) ctx.fillRect(bx + backW * (0.1 + k * 0.3), by + backH * (0.18 + (k % 2) * 0.36), backW * 0.16, backH * 0.05);
  ctx.fillStyle = 'rgba(160,235,255,0.16)';
  ctx.beginPath(); ctx.ellipse(W * 0.5, horizon + 8, W * 0.3, horizon * 0.05, 0, 0, Math.PI * 2); ctx.fill();
  // side shelving running toward camera
  const palette = ['#f59e0b', '#ef4444', '#22c55e', '#3b82f6', '#a855f7', '#f97316', '#e2e8f0', '#14b8a6'];
  const sides = W > H ? 2 : 2;
  for (let side = 0; side < sides; side++) {
    const dir = side === 0 ? 1 : -1;
    const innerTop = side === 0 ? W * 0.05 : W * 0.95;
    const innerBot = side === 0 ? W * 0.25 : W * 0.75;
    const outerTop = side === 0 ? 0 : W;
    const outerBot = side === 0 ? -W * 0.08 : W * 1.08;
    // shelf body side panel
    ctx.fillStyle = night ? '#293a4b' : '#9fb2b4';
    ctx.beginPath();
    ctx.moveTo(outerTop, horizon * 0.32); ctx.lineTo(innerTop, horizon * 0.4);
    ctx.lineTo(innerBot, horizon); ctx.lineTo(outerBot, H * 0.92); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = night ? 'rgba(200,225,255,0.18)' : 'rgba(30,55,65,0.25)';
    ctx.lineWidth = 2; ctx.stroke();
    // product rows in perspective
    for (let row = 0; row < 4; row++) {
      const t0 = (row + 0.25) / 4, t1 = (row + 0.78) / 4;
      const yT = util.lerp(horizon * 0.38, horizon * 0.96, t0);
      const yB = util.lerp(horizon * 0.38, horizon * 0.96, t1);
      const xT = util.lerp(outerTop + dir * W * 0.02, innerTop, 0.85);
      const xB = util.lerp(outerBot + dir * W * 0.02, innerBot, 0.85);
      const xT2 = util.lerp(xT, innerTop, 0.35);
      const xB2 = util.lerp(xB, innerBot, 0.35);
      const items = W > H ? 7 : 5;
      for (let i = 0; i < items; i++) {
        const u0 = i / items, u1 = (i + 0.72) / items;
        const tA = row / 4 + 0.04 / 4;
        const ax = util.lerp(util.lerp(xT, innerTop, tA), util.lerp(xB, innerBot, tA), 0.5);
        const ay = util.lerp(yT, yB, 0.5);
        ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
        const ix = util.lerp(xT2, xB2, (u0 + u1) / 2);
        const iy = util.lerp(yT, yB, 0.55);
        const w = Math.max(4, Math.abs(xB2 - xT2) * (u1 - u0) * 0.8);
        const h = (yB - yT) * 0.72;
        ctx.globalAlpha = night ? 0.72 : 0.9;
        util.roundedRect(ctx, ix - w / 2, iy - h / 2, w, h, Math.min(4, w * 0.15)); ctx.fill();
        ctx.globalAlpha = 1;
        void ax; void ay;
      }
    }
  }
}


function drawFreezerBackdrop(ctx, W, H, horizon, seed) {
  const rnd = util.rng((seed || 23) + 733);
  const wall = ctx.createLinearGradient(0, 0, W, H);
  wall.addColorStop(0, '#bfe3ee'); wall.addColorStop(0.55, '#8fc3d6'); wall.addColorStop(1, '#5f97b4');
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
  // ice ceiling panels
  ctx.fillStyle = 'rgba(240,252,255,0.78)';
  ctx.fillRect(0, 0, W, horizon * 0.16);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  const panels = W > H ? 4 : 2;
  for (let i = 0; i < panels; i++) {
    const pw = W * (0.16 / panels * 2), px = W * (0.16 + i * (0.56 / panels));
    util.roundedRect(ctx, px, horizon * 0.05, pw, 18, 9); ctx.fill();
  }
  // back wall frosted panel
  ctx.fillStyle = 'rgba(224,246,252,0.6)';
  util.roundedRect(ctx, W * 0.12, horizon * 0.14, W * 0.76, horizon * 0.74, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(30,70,95,0.45)'; ctx.lineWidth = Math.max(3, W * 0.008); ctx.stroke();
  // frost crystals
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 40; i++) {
    const fx = rnd() * W, fy = rnd() * horizon;
    ctx.beginPath(); ctx.arc(fx, fy, 1 + rnd() * 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // side ice shelves
  for (const side of [0, 1]) {
    const ex = side === 0 ? W * 0.1 : W * 0.9;
    for (let s = 0; s < 3; s++) {
      const y = horizon * (0.32 + s * 0.2);
      ctx.fillStyle = 'rgba(235,250,255,0.65)';
      util.roundedRect(ctx, ex - W * 0.08, y, W * 0.16, 12, 5); ctx.fill();
      for (let i = 0; i < 2; i++) {
        ctx.fillStyle = 'rgba(70,120,150,0.45)';
        util.roundedRect(ctx, ex - W * 0.06 + i * W * 0.065, y - 46, W * 0.05, 44, 5); ctx.fill();
      }
    }
  }
  // icy floor
  const floor = ctx.createLinearGradient(0, horizon, 0, H);
  floor.addColorStop(0, '#d7eff6'); floor.addColorStop(1, '#7fb2c8');
  ctx.fillStyle = floor; ctx.fillRect(0, horizon, W, H - horizon);
  ctx.strokeStyle = 'rgba(30,80,110,0.18)'; ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) { const y = horizon + (H - horizon) * (i / 5); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  // cold haze
  const haze = ctx.createLinearGradient(0, horizon * 0.5, 0, H);
  haze.addColorStop(0, 'rgba(230,250,255,0)'); haze.addColorStop(1, 'rgba(230,250,255,0.25)');
  ctx.fillStyle = haze; ctx.fillRect(0, 0, W, H);
  // frost edges
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(0, 0, W * 0.03, H); ctx.fillRect(W * 0.97, 0, W * 0.03, H);
}

function drawInteriorBackdrop(ctx, setting, W, H, horizon, seed, night) {
  const rnd = util.rng((seed || 31) + 811);
  const wallTop = night ? '#101a30' : '#fff4e0';
  const wallBot = night ? '#1a2740' : '#f3dfc0';
  const wall = ctx.createLinearGradient(0, 0, W, horizon);
  wall.addColorStop(0, wallTop); wall.addColorStop(1, wallBot);
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, horizon);
  // floor
  const floor = ctx.createLinearGradient(0, horizon, 0, H);
  floor.addColorStop(0, night ? '#2a2438' : '#c99662'); floor.addColorStop(1, night ? '#171426' : '#a67345');
  ctx.fillStyle = floor; ctx.fillRect(0, horizon, W, H - horizon);
  ctx.save();
  ctx.strokeStyle = night ? 'rgba(255,255,255,0.07)' : 'rgba(80,45,20,0.16)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) { const y = horizon + (H - horizon) * (i / 6); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
  // baseboard
  ctx.fillStyle = night ? '#0c1424' : '#e7cfae';
  ctx.fillRect(0, horizon - 16, W, 16);
  // large window at upper-right with sky
  const wx = W * (W > H ? 0.62 : 0.55), wy = H * (W > H ? 0.12 : 0.17), ww = W * (W > H ? 0.25 : 0.36), wh = H * (W > H ? 0.42 : 0.26);
  ctx.fillStyle = night ? '#0b1a35' : '#9fdcff';
  util.roundedRect(ctx, wx, wy, ww, wh, 10); ctx.fill();
  if (night) {
    ctx.fillStyle = '#f6f1df';
    ctx.beginPath(); ctx.arc(wx + ww * 0.68, wy + wh * 0.3, ww * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(11,26,53,0.9)';
    ctx.beginPath(); ctx.arc(wx + ww * 0.74, wy + wh * 0.26, ww * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dbe8ff';
    for (let i = 0; i < 18; i++) {
      ctx.globalAlpha = 0.4 + rnd() * 0.5;
      ctx.beginPath(); ctx.arc(wx + rnd() * ww, wy + rnd() * wh * 0.8, 1 + rnd() * 1.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // moonlight beam into the room
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#cfe4ff';
    ctx.beginPath();
    ctx.moveTo(wx + ww * 0.2, wy + wh * 0.4); ctx.lineTo(wx + ww * 0.95, wy + wh * 0.55);
    ctx.lineTo(wx + ww * 0.2, H * 0.94); ctx.lineTo(wx - ww * 0.55, H * 0.86); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(wx + ww * 0.68, wy + wh * 0.3, ww * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [u, v] of [[0.22, 0.32], [0.4, 0.2], [0.86, 0.55]]) {
      ctx.beginPath(); ctx.ellipse(wx + ww * u, wy + wh * v, ww * 0.1, wh * 0.05, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = night ? '#3a4a66' : '#fffaf0'; ctx.lineWidth = Math.max(6, W * 0.012);
  util.roundedRect(ctx, wx, wy, ww, wh, 10); ctx.stroke();
  ctx.lineWidth = Math.max(4, W * 0.007);
  ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
  // curtains
  ctx.fillStyle = night ? 'rgba(70,90,130,0.55)' : 'rgba(255,255,255,0.65)';
  util.roundedRect(ctx, wx - W * 0.03, wy - H * 0.02, W * 0.045, wh + H * 0.04, 8); ctx.fill();
  util.roundedRect(ctx, wx + ww - W * 0.015, wy - H * 0.02, W * 0.045, wh + H * 0.04, 8); ctx.fill();
  // subtle wall art / picture frame
  ctx.fillStyle = night ? 'rgba(60,80,120,0.45)' : 'rgba(255,255,255,0.6)';
  util.roundedRect(ctx, W * 0.12, H * 0.2, W * 0.14, H * 0.12, 8); ctx.fill();
  ctx.strokeStyle = night ? '#4a5c7e' : '#c99b63'; ctx.lineWidth = 4; ctx.stroke();
  if (setting === 'kitchen') {
    ctx.fillStyle = night ? '#22314c' : '#fffaf0';
    ctx.fillRect(W * 0.06, horizon - H * 0.22, W * 0.34, H * 0.05);
    ctx.fillStyle = night ? '#162238' : '#d8c2a0';
    ctx.fillRect(W * 0.06, horizon - H * 0.17, W * 0.34, H * 0.17);
  }
  // warm floor lamp glow in night/day corner
  ctx.save();
  const gx = W * 0.12, gy = horizon - H * 0.25;
  const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, W * 0.3);
  glow.addColorStop(0, night ? 'rgba(255,214,140,0.22)' : 'rgba(255,245,220,0.35)'); glow.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawStaticBackdrop(ctx, themeInput, setting, dims, seed, timeOfDay) {
  const W = dims.width;
  const H = dims.height;
  const theme = format.themeFor(themeInput, dims);
  const pal = theme.palette;
  const fx = theme.effects || {};
  const rnd = util.rng(seed || 11);
  const horizon = (theme.layout && theme.layout.groundY) || 884;
  const normSetting0 = locations.normalizeLocation(setting);
  const mood = theme._mood || null;
  if (normSetting0 === 'explainer') {
    ctx.fillStyle = '#FDFCF8';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(207,227,242,0.5)';
    ctx.beginPath(); ctx.ellipse(W * 0.5, horizon + 40, W * 0.62, 90, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(224,137,60,0.1)';
    ctx.beginPath(); ctx.arc(W * 0.86, H * 0.16, H * 0.22, 0, Math.PI * 2); ctx.fill();
    // minimal ground island
    ctx.fillStyle = 'rgba(207,227,242,0.85)';
    ctx.beginPath(); ctx.ellipse(W * 0.5, horizon + 72, W * 0.4, 60, 0, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (mood === 'dramatic' && !['supermarket', 'freezer'].includes(normSetting0)) {
    ctx.fillStyle = '#0C0C10';
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.42, W * 0.62);
    glow.addColorStop(0, 'rgba(229,72,61,0.24)');
    glow.addColorStop(0.5, 'rgba(255,154,60,0.08)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, horizon, W, H - horizon);
    // rim horizon line
    ctx.strokeStyle = 'rgba(229,72,61,0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, horizon); ctx.lineTo(W, horizon); ctx.stroke();
    return;
  }
  if (isDaySetting(setting, timeOfDay)) {
    if (mood === 'warm-evening') drawDayBackdrop(ctx, setting, W, H, horizon, seed, EVENING_PAL);
    else drawDayBackdrop(ctx, setting, W, H, horizon, seed, DAY_PAL);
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
  const normSetting = locations.normalizeLocation(setting);
  if (timeOfDay === 'night' && ['park', 'beach', 'forest', 'mountain', 'street'].includes(normSetting)) {
    drawNightBackdrop(ctx, normSetting, W, H, horizon, seed);
    return;
  }
  if (normSetting === 'supermarket') { drawSupermarketBackdrop(ctx, W, H, horizon, seed, timeOfDay === 'night'); return; }
  if (normSetting === 'freezer') { drawFreezerBackdrop(ctx, W, H, horizon, seed); return; }
  if (['home', 'bedroom', 'kitchen'].includes(normSetting) && (timeOfDay === 'day' || timeOfDay === 'night')) {
    drawInteriorBackdrop(ctx, normSetting, W, H, horizon, seed, timeOfDay === 'night');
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
    const mx = W * 0.76, my = H * 0.16, mr = Math.min(W, H) * 0.065;
    ctx.fillStyle = util.rgba(pal.accent3, 0.16);
    ctx.beginPath(); ctx.arc(mx, my, mr * 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f3edd8';
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = util.rgba('#0b1020', 0.55);
    ctx.beginPath(); ctx.arc(mx + mr * 0.42, my - mr * 0.16, mr * 0.86, 0, Math.PI * 2); ctx.fill();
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
  if (norm === 'street' && compiled && compiled.timeOfDay === 'night') {
    const horizon = (compiled.stage && compiled.stage.groundY) || ((theme.layout && theme.layout.groundY) || H * 0.644);
    const lightsFx = (compiled.effects || []).find((f) => f && f.type === 'lightsOut');
    let p = -1;
    if (lightsFx) p = util.clamp01((t - (lightsFx.at || 0)) / Math.max(0.05, lightsFx.dur || 2.5));
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const bw = 130 + ((i * 47) % 100), bh = 200 + ((i * 71) % 320);
      // buildings shut off left-to-right in small groups with a soft fade
      let local = 1;
      if (lightsFx) {
        const threshold = (i / 9) * 0.86;
        local = util.clamp01(1 - (p - threshold) / 0.14);
      }
      if (local <= 0.01) continue;
      const rows = Math.floor(bh / 80);
      for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) {
        if ((i + r + c) % 6 === 0) continue;
        const flick = Math.sin(t * 2.2 + i * 1.3 + r * 0.7 + c) * 0.12 + 0.88;
        ctx.globalAlpha = local * flick;
        ctx.fillStyle = NIGHT_PAL.window;
        ctx.fillRect(i * W / 9 + 13 + c * 42, horizon - bh + 27 + r * 66, 18, 24);
      }
    }
    ctx.restore();
  }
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
  let rotate = prop.rotate === undefined ? 0 : Number(prop.rotate) || 0;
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
    } else if (a.action === 'rotate') {
      const fromR = params.from === undefined ? (prop.rotate || 0) : Number(params.from);
      const toR = params.to === undefined ? fromR + 360 : Number(params.to);
      rotate = util.lerp(fromR, toR, util.ease(params.ease || 'easeInOutCubic', u));
    } else if (a.action === 'scaleTo') {
      scale = util.lerp(baseScale, params.scale === undefined ? baseScale : Number(params.scale), util.ease('easeInOutCubic', u));
    } else if (a.action === 'setLit') {
      lit = params.lit === undefined ? true : Boolean(params.lit);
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

function resolvePropAccent(theme, color) {
  if (!color) return undefined;
  const c = String(color);
  if (/^#[0-9a-fA-F]{6}$/.test(c)) return c;
  const pal = (theme && theme.palette) || {};
  const map = { accent: pal.accent1, accent1: pal.accent1, accent2: pal.accent2, accent3: pal.accent3, ink: pal.ink, body: pal.body, muted: pal.muted, surface: pal.surface, danger: pal.danger, success: pal.success, highlight: pal.highlight };
  return map[c] || pal.accent1;
}

function localBackgroundLuminance(compiled, theme) {
  const setting = locations.normalizeLocation(compiled.setting || 'stage');
  if (theme && theme._moodDark) return 0.16;
  if (theme && theme._mood && !theme._moodDark) return 0.84;
  if (isDaySetting(setting, compiled.timeOfDay)) return 0.82;
  if (compiled.timeOfDay === 'day' && ['home', 'bedroom', 'kitchen'].includes(setting)) return 0.78;
  if (setting === 'supermarket' && compiled.timeOfDay !== 'day') return util.luminance('#172530');
  try { return util.luminance(theme.palette.bg); } catch (e) { return 0.2; }
}

function drawWorldLayer(ctx, compiled, theme, t, cache, locale, options) {
  const o = options || {};
  const W = compiled.width;
  const H = compiled.height;
  const actorStates = o.actorStates || collectActorStates(compiled, t, locale);
  const camera = o.camera || evaluateCameraFor(compiled, t, { width: W, height: H }, locale, actorStates);

  const worldItems = [];
  const propStates = {};
  const actorById = {};
  for (const st of actorStates) actorById[st.id] = st;
  for (const prop of compiled.props || []) {
    const def = propsReg.get(prop.kind);
    let st = evaluateProp(prop, t);
    let z = prop.z === undefined ? 3 : prop.z;
    const held = attachments.isHeldAt(prop, t);
    if (held) {
      const holder = actorById[attachments.holderId(prop)];
      const tr = holder && holder.visible !== false ? attachments.heldPropTransform(prop, holder, def, t) : null;
      if (tr) {
        st = Object.assign({}, st, { x: tr.x, y: tr.y, rotate: tr.rotate, visible: true });
        z = Math.max(9, (holder.z === undefined ? 5 : holder.z) + 1);
      } else {
        st.visible = false;
      }
    } else if ((prop.heldBy || prop.held) && prop.dropAt !== undefined && t >= prop.dropAt) {
      // Released prop: drops from the hand to the floor and rolls/settles.
      const holderId = attachments.holderId(prop);
      const holderActor = (compiled.actors || []).find((a) => a.id === holderId);
      let rel = null;
      if (holderActor) {
        const relState = actorLib.evaluateActor(holderActor, prop.dropAt);
        rel = attachments.heldPropTransform(prop, relState, def, prop.dropAt);
      }
      const dropDur = prop.dropDur === undefined ? 0.35 : Number(prop.dropDur);
      const dY = prop.dropY === undefined ? st.y : Number(prop.dropY);
      const dX = prop.dropX === undefined ? (rel ? rel.x : st.x) : Number(prop.dropX);
      const rx = rel ? rel.x : st.x, ry = rel ? rel.y : st.y, rr0 = rel ? rel.rotate : st.rotate;
      const rollToX = prop.rollToX === undefined ? null : Number(prop.rollToX);
      const rollDur = prop.rollDur === undefined ? 1.6 : Number(prop.rollDur);
      const spin = prop.rollSpin === undefined ? 0 : Number(prop.rollSpin);
      if (t <= prop.dropAt + dropDur) {
        const u = util.clamp01((t - prop.dropAt) / Math.max(0.001, dropDur));
        st = Object.assign({}, st, { x: util.lerp(rx, dX, util.ease('easeInQuad', u)), y: util.lerp(ry, dY, util.ease('easeInQuad', u)), rotate: rr0 + spin * 0.3 * u, visible: true });
      } else if (rollToX !== null) {
        const u = util.clamp01((t - prop.dropAt - dropDur) / Math.max(0.001, rollDur));
        const e = 1 - (1 - u) * (1 - u);
        const bounce = Math.max(0, Math.sin(Math.min(1, u * 4) * Math.PI)) * 10 * (1 - u);
        st = Object.assign({}, st, { x: util.lerp(dX, rollToX, e), y: dY - bounce, rotate: rr0 + spin * (0.3 + 0.1 * u) + spin * e * 0.6 * (1 - u * 0.35), visible: true });
      } else {
        st = Object.assign({}, st, { x: dX, y: dY, rotate: rr0 + spin * 0.3, visible: true });
      }
    } else if ((prop.heldBy || prop.held) && prop.heldTo !== undefined && t > prop.heldTo && prop.hideAfterHold !== false) {
      st.visible = false;
    }
    propStates[prop.id] = st;
    if (!st.visible || st.opacity <= 0.001) continue;
    worldItems.push({
      kind: 'prop', z, prop, state: st
    });
  }
  const heldHands = {};
  for (const prop of compiled.props || []) {
    if (!attachments.isHeldAt(prop, t)) continue;
    const holder = attachments.holderId(prop);
    if (!holder) continue;
    const hand = prop.holdHand || (prop.held && prop.held.hand) || 'handF';
    heldHands[holder] = heldHands[holder] || {};
    heldHands[holder][hand] = true;
  }
  for (const st of actorStates) {
    if (st.visible) {
      const hands = heldHands[st.id];
      if (hands) {
        if (hands.handF) st.handFShape = 'grip';
        if (hands.handB) st.handBShape = 'grip';
      }
      worldItems.push({ kind: 'actor', z: st.z === undefined ? 5 : st.z, state: st });
    }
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
      if (state.rotate) ctx.rotate(state.rotate * Math.PI / 180);
      ctx.scale(state.scale, state.scale);
      ctx.translate(-state.x, -state.y);
      const propTheme = theme;
      propsReg.drawProp(ctx, Object.assign({}, prop, { x: state.x, y: state.y }), propTheme, t, {
        t: util.clamp01((t - (prop.at || 0)) / Math.max(0.3, prop.revealDur || 0.7)),
        lit: state.lit, crossed: state.crossed, highlight: state.highlight,
        values: prop.values, labels: prop.labels, nodes: prop.nodes, accent: resolvePropAccent(theme, prop.color),
        prop, time: t, rotate: state.rotate
      });
      ctx.restore();
    } else {
      const st = item.state;
      const solved = st.solved || require('../rig/skeleton').solveSkeleton(st);
      // Active action effects
      if (st.handTarget) {
        primitives.glowCircle(ctx, st.handTarget.x, st.handTarget.y, 46, theme.palette.accent1, 0.26);
      }
      character.drawCharacter(ctx, st, theme, { solved, time: t, seed: compiled.seed || 0, backgroundLuminance: localBackgroundLuminance(compiled, theme), lighting: lighting.resolveLight(theme, compiled) });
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
  const portrait = H > W;
  const safeLeft = L.safeLeft !== undefined ? L.safeLeft : (L.safeX || (portrait ? 65 : 96));
  const safeRight = L.safeRight !== undefined ? L.safeRight : (L.safeX || (portrait ? 130 : 96));
  const safeTop = L.safeTop !== undefined ? L.safeTop : (portrait ? 192 : 54);
  const barY = safeTop + 4;
  const labelY = safeTop + 34;
  const chrome = compiled.chrome || {};
  const p = util.clamp01(t / Math.max(1, compiled.duration));
  const globalP = chrome.progressStart !== undefined ? util.clamp01((chrome.progressStart + p * (chrome.duration || compiled.duration)) / Math.max(1, chrome.progressTotal || 1)) : p;
  ctx.save();
  ctx.globalAlpha = 0.55;
  const barW = W - safeLeft - safeRight;
  util.roundedRect(ctx, safeLeft, barY, barW, portrait ? 5 : 4, 2);
  ctx.fillStyle = util.rgba(theme.palette.ink, 0.16);
  ctx.fill();
  const fillW = barW * globalP;
  util.roundedRect(ctx, safeLeft, barY, Math.max(4, fillW), portrait ? 5 : 4, 2);
  ctx.fillStyle = theme.palette.accent1;
  ctx.fill();
  ctx.restore();
  if (chrome.label) {
    ctx.save();
    ctx.globalAlpha = 1;
    const rtl = i18n.isRtl(locale);
    const label = i18n.localizeSceneName(chrome.label, locale);
    textLib.drawBidiText(ctx, label, rtl ? safeLeft : W - safeRight, labelY, {
      font: textLib.fontString(theme, 'label', portrait ? 34 : 26, locale, compiled.font || null), locale,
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
  const hardIn = trIn.type === 'cut' || trIn.type === 'matchCut';
  const hardOut = trOut.type === 'cut' || trOut.type === 'matchCut';
  const inDur = hardIn ? 0 : Math.min(0.6, trIn.dur === undefined ? 0.4 : trIn.dur);
  const outDur = hardOut ? 0 : Math.min(0.5, trOut.dur === undefined ? 0.3 : trOut.dur);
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
  const dims = { width: opts.width || compiled.width || 1920, height: opts.height || compiled.height || 1080 };
  const theme = resolveRenderTheme(themeInput, compiled, dims);
  const cache = opts.cache || {};
  const localT = util.clamp(t, 0, compiled.duration);
  const pixelRatio = Math.max(1, Number(opts.pixelRatio) || 1);
  const transparent = opts.transparent === true;
  ctx.save();
  canvasLib.resetTransform(ctx, dims.width * pixelRatio, dims.height * pixelRatio);
  if (pixelRatio !== 1) ctx.scale(pixelRatio, pixelRatio);
  const setting = locations.normalizeLocation(compiled.setting || 'stage');
  const rawTime = compiled.timeOfDay || null;
  const timeOfDay = theme._moodTime === 'night' ? 'night' : (theme._moodTime === 'evening' ? rawTime : rawTime);
  // mood-derived night is applied inside drawStaticBackdrop via theme._moodTime
  const actorStates = collectActorStates(compiled, localT, locale);
  const camera = evaluateCameraFor(compiled, localT, dims, locale, actorStates);
  const identityCamera = Math.abs(camera.zoom - 1) < 1e-4 && Math.abs(camera.x - dims.width / 2) < 0.01 && Math.abs(camera.y - dims.height / 2) < 0.01 && !camera.shakeX && !camera.shakeY;
  // The backdrop lives in world space so camera moves feel cinematic; cached
  // bitmaps are used for gentle pushes, vector redraw for crisp close-ups.
  if (!transparent) {
    ctx.fillStyle = theme.palette.bg;
    ctx.fillRect(0, 0, dims.width, dims.height);
  }
  camLib.applyCamera(ctx, camera, { width: dims.width, height: dims.height });
  const cacheOk = cache.bgSetting === setting && cache.bgTheme === theme.id && cache.bgTime === timeOfDay;
  if (transparent) {
    // transparent export keeps only world/characters/text on a clear canvas
  } else if (pixelRatio === 1 && identityCamera && cache.bgImageData && cacheOk && cache.bgWidth === dims.width && cache.bgHeight === dims.height) {
    camLib.resetCamera(ctx);
    ctx.putImageData(cache.bgImageData, 0, 0);
    camLib.applyCamera(ctx, camera, { width: dims.width, height: dims.height });
  } else if (pixelRatio === 1 && cache.bgCanvas && cacheOk && camera.zoom <= 1.12) {
    ctx.drawImage(cache.bgCanvas, 0, 0, dims.width, dims.height);
  } else {
    drawStaticBackdrop(ctx, theme, setting, dims, compiled.seed || 11, (theme._moodTime === 'night' ? 'night' : timeOfDay));
  }
  if (!transparent) {
    drawDynamicBackdrop(ctx, theme, setting, localT, dims, compiled.seed || 11, compiled);
    const gPlane = format.layoutFor(theme, dims);
    lighting.drawGroundPool(ctx, { width: dims.width, height: dims.height, groundY: gPlane.groundY || Math.round(dims.height * 0.7), theme, compiled });
  }
  camLib.resetCamera(ctx);
  const world = drawWorldLayer(ctx, compiled, theme, localT, cache, locale, { camera, actorStates });
  // World-space mood overlays (night dimming, darkness, flicker, light beams,
  // blackout) stay under UI text so captions and pop-ups remain readable.
  if ((compiled.timeOfDay === 'night' || theme._moodDark) && !transparent) {
    ctx.save();
    ctx.fillStyle = util.rgba(theme.palette.bg, 0.18);
    ctx.fillRect(0, 0, dims.width, dims.height);
    ctx.restore();
  }
  if (!transparent) effects.drawScreenEffects(ctx, compiled, localT, theme, dims);
  presentation.drawPresentation(ctx, compiled, theme, locale, localT, compiled.duration, cache, dims);
  bubbles.drawBubbles(ctx, compiled, theme, locale, localT, dims, cache, world.actorStates, camera);
  const cues = (compiled.text || []).slice().sort((a, b) => a.start - b.start);
  for (const cue of cues) {
    if (cue.lang !== locale && cue.lang !== 'both') continue;
    captions.drawCue(ctx, cue, theme, locale, localT, cache, dims);
  }
  drawChrome(ctx, compiled, theme, locale, localT, dims);
  if (!transparent) {
    effects.drawScanlines(ctx, dims.width, dims.height, theme);
    effects.drawGrain(ctx, dims.width, dims.height, theme, localT, compiled.seed || 1);
    drawTransitionOverlay(ctx, compiled, localT, theme, dims);
  }
  ctx.restore();
  return { world, camera: world.camera };
}

module.exports = { drawStaticBackdrop, drawStaticBackground, drawDynamicBackdrop, evaluateProp, drawWorldLayer, renderSceneFrame, drawChrome, drawTransitionOverlay, resolveRenderTheme, dayEnvironmentTheme, isBrightDayScene, moodIdFor, applyMoodTheme };
