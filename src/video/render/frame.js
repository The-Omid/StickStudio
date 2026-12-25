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

function drawStaticBackdrop(ctx, theme, setting, dims, seed) {
  const W = dims.width;
  const H = dims.height;
  const pal = theme.palette;
  const fx = theme.effects || {};
  const rnd = util.rng(seed || 11);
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

  const horizon = (theme.layout && theme.layout.groundY) || 884;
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

function drawDynamicBackdrop(ctx, theme, setting, t, dims, seed) {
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

function drawStaticBackground(ctx, theme, setting, dims, seed) {
  drawStaticBackdrop(ctx, theme, setting, dims, seed);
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

function drawWorldLayer(ctx, compiled, theme, t, cache, locale) {
  const W = compiled.width;
  const H = compiled.height;
  const camera = camLib.evaluateCamera(compiled.camera, t, { width: W, height: H });
  camLib.applyCamera(ctx, camera, { width: W, height: H });

  // Fix: camera transforms all world space including background? We draw background before camera in caller.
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
  const actorStates = [];
  for (const actor of compiled.actors || []) {
    const st = actorLib.evaluateActor(actor, t);
    actorStates.push(st);
    if (st.visible) worldItems.push({ kind: 'actor', z: st.z === undefined ? 5 : st.z, state: st });
  }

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
      propsReg.drawProp(ctx, Object.assign({}, prop, { x: state.x, y: state.y }), theme, t, {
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

function drawChrome(ctx, compiled, theme, locale, t, dims) {
  if (compiled.textless) return;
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
    ctx.globalAlpha = 0.62;
    const rtl = i18nRtl(locale);
    ctx.font = require('../text').fontString(theme, 'label', 26, locale);
    ctx.fillStyle = theme.palette.muted;
    ctx.textAlign = rtl ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(require('../i18n').localizeSceneName(chrome.label, locale), rtl ? safeX : W - safeX, 54);
    ctx.restore();
  }
}

function i18nRtl(locale) {
  return locale === 'fa';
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
  const setting = compiled.setting || 'stage';
  if (cache.bgImageData && cache.bgSetting === setting && cache.bgTheme === theme.id && cache.bgWidth === dims.width && cache.bgHeight === dims.height) {
    ctx.putImageData(cache.bgImageData, 0, 0);
  } else if (cache.bgCanvas && cache.bgSetting === setting && cache.bgTheme === theme.id) {
    ctx.drawImage(cache.bgCanvas, 0, 0, dims.width, dims.height);
  } else {
    drawStaticBackdrop(ctx, theme, setting, dims, compiled.seed || 11);
  }
  drawDynamicBackdrop(ctx, theme, setting, localT, dims, compiled.seed || 11);
  const world = drawWorldLayer(ctx, compiled, theme, localT, cache, locale);
  presentation.drawPresentation(ctx, compiled, theme, locale, localT, compiled.duration, cache, dims);
  const cues = (compiled.text || []).slice().sort((a, b) => a.start - b.start);
  for (const cue of cues) {
    if (cue.lang !== locale && cue.lang !== 'both') continue;
    captions.drawCue(ctx, cue, theme, locale, localT, cache, dims);
  }
  drawChrome(ctx, compiled, theme, locale, localT, dims);
  effects.drawScanlines(ctx, dims.width, dims.height, theme);
  effects.drawGrain(ctx, dims.width, dims.height, theme, localT, compiled.seed || 1);
  drawTransitionOverlay(ctx, compiled, localT, theme, dims);
  ctx.restore();
  return { world, camera: world.camera };
}

module.exports = { drawStaticBackdrop, drawStaticBackground, drawDynamicBackdrop, evaluateProp, drawWorldLayer, renderSceneFrame, drawChrome, drawTransitionOverlay };
