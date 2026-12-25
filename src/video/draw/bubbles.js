'use strict';

const util = require('../util');
const i18n = require('../i18n');
const textLib = require('../text');
const actorLib = require('../rig/actor');
const presentation = require('./presentation');
const captions = require('./captions');
const primitives = require('./primitives');

function idOf(item) { return item.id || ''; }

function bubbleStyle(bubble) {
  // Minimal speech boxes are the only shipped style; old cloud/speech style
  // names are accepted for data compatibility and mapped to the same box.
  return 'box';
}

function activeDialogue(compiled, t, locale) {
  return (compiled.dialogue || []).filter((d) => {
    if (d.lang && d.lang !== 'both' && d.lang !== locale) return false;
    const start = d.at === undefined ? 0 : d.at;
    const end = d.end === undefined ? start + (d.dur || 3) : d.end;
    return t >= start - 1e-6 && t <= end + 1e-6;
  }).sort((a, b) => (a.at || 0) - (b.at || 0) || String(idOf(a)).localeCompare(String(idOf(b))));
}

function bubbleFont(theme, bubble, locale) {
  return textLib.fontString(theme, 'body', 32, locale, bubble.font || null);
}

function fitBubbleText(ctx, text, bubble, theme, locale) {
  const size = typeof bubble.size === 'number' ? bubble.size : 32;
  const maxWidth = typeof bubble.maxWidth === 'number' ? bubble.maxWidth : Math.min(520, (theme.layout && theme.layout.width || 1920) * 0.28);
  const fitted = textLib.fitText(ctx, text, {
    theme, locale, role: 'explanation', fontSize: size, maxWidth, maxLines: bubble.maxLines || 4,
    minSize: Math.round(size * 0.68), lineHeight: 1.3, font: bubble.font || null
  });
  return fitted;
}

function rectsOverlap(a, b, pad) {
  const p = pad || 0;
  return a.x < b.x + b.w + p && a.x + a.w + p > b.x && a.y < b.y + b.h + p && a.y + a.h + p > b.y;
}

function overlapArea(a, b) {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return x * y;
}

function activeObstacles(compiled, t, theme, locale, dims, cache) {
  const obstacles = [];
  for (const item of compiled.presentation || []) {
    const timing = presentation.itemTiming(item, compiled.duration);
    if (t < timing.at || t > timing.end + 1e-6) continue;
    const rect = presentation.resolveRect(item, theme, item.type || 'card', compiled.duration);
    obstacles.push({ kind: 'presentation', id: item.id, x: rect.x, y: rect.y, w: rect.w, h: rect.h });
  }
  for (const cue of compiled.text || []) {
    if (cue.lang && cue.lang !== locale && cue.lang !== 'both') continue;
    if (t < cue.start || t > cue.end) continue;
    const layout = captions.layoutCue(null, cue, theme, locale, dims, null);
    obstacles.push({ kind: 'caption', id: cue.id, x: layout.box.x, y: layout.box.y, w: layout.box.w, h: layout.box.h });
  }
  return obstacles;
}

function headInfo(speaker) {
  const sol = speaker.solved;
  const head = sol && sol.head;
  const r = head && head.r ? head.r : speaker.height * 0.105;
  const hx = head && head.x !== undefined ? head.x : speaker.x;
  const hy = head && head.y !== undefined ? head.y : speaker.y - speaker.height * 0.86;
  const top = hy - r;
  return { x: hx, y: hy, r, top };
}

function layoutBubbles(ctx, compiled, t, theme, locale, dims, cache, actorStates) {
  const active = activeDialogue(compiled, t, locale);
  if (!active.length) return [];
  const W = dims.width || 1920;
  const H = dims.height || 1080;
  const L = theme.layout || {};
  const safeX = L.safeX || 60;
  const safeTop = Math.max(96, (L.safeTop || 72) + 24);
  const captionTop = L.captionTop || 780;
  const states = actorStates || (compiled.actors || []).map((a) => actorLib.evaluateActor(a, t));
  const byId = {};
  for (const st of states) byId[st.id] = st;
  const obstacles = activeObstacles(compiled, t, theme, locale, dims, cache);
  const placed = [];
  const results = [];
  const TAIL_GAP = 30;

  for (const bubble of active) {
    const speaker = byId[bubble.actor] || states[0];
    if (!speaker || speaker.visible === false) continue;
    const fitted = fitBubbleText(ctx, bubble.text, bubble, theme, locale);
    const padX = 36;
    const padY = 22;
    const w = Math.max(180, Math.min(W - 2 * safeX, fitted.width + padX * 2 + 8));
    const h = Math.max(84, fitted.height + padY * 2 + 4);
    const face = speaker.facing === -1 ? -1 : 1;
    const head = headInfo(speaker);
    // Tail tip stays strictly above the head silhouette with breathing room.
    const anchor = { x: head.x + face * head.r * 0.18, y: head.top - 16 };
    const maxBottom = anchor.y - TAIL_GAP;
    const maxY = Math.max(safeTop, maxBottom - h);
    const baseX = speaker.x - w / 2;
    const xShifts = [0, -w * 0.46, w * 0.46, -w * 0.82, w * 0.82, -w * 1.1, w * 1.1];
    const yLifts = [0, h * 0.42, h * 0.84];
    const candidates = [];
    if (bubble.x !== undefined && bubble.y !== undefined) {
      candidates.push({ x: Number(bubble.x), y: Math.min(Number(bubble.y), maxY) });
    }
    for (let yi = 0; yi < yLifts.length; yi++) {
      for (let xi = 0; xi < xShifts.length; xi++) {
        candidates.push({ x: baseX + xShifts[xi], y: maxY - yLifts[yi] });
      }
    }
    const speakerBox = { x: head.x - head.r * 1.3, y: head.top - 8, w: head.r * 2.6, h: speaker.height * 0.98 };
    let best = null;
    for (let ci = 0; ci < candidates.length; ci++) {
      const c = candidates[ci];
      const box = { x: util.clamp(c.x, safeX, W - safeX - w), y: util.clamp(c.y, safeTop, Math.min(maxY, Math.min(captionTop - h - 12, H - 80 - h))), w, h };
      // Hard invariant: the bubble may never sit lower than the tail gap above the head.
      if (box.y + box.h > maxBottom + 0.5 && c !== candidates[0]) box.y = Math.max(safeTop, maxBottom - h);
      let score = 0;
      for (const ob of obstacles) if (rectsOverlap(box, ob, 10)) score += overlapArea(box, ob) + 300;
      for (const other of placed) if (rectsOverlap(box, other.box, 12)) score += overlapArea(box, other.box) + 500;
      for (const st of states) {
        if (st.id === speaker.id || st.visible === false) continue;
        const ab = { x: st.x - st.height * 0.22, y: st.y - st.height, w: st.height * 0.44, h: st.height };
        if (rectsOverlap(box, ab, 8)) score += overlapArea(box, ab) + 200;
      }
      if (rectsOverlap(box, speakerBox, 4)) score += 4000;
      const dist = Math.hypot((box.x + w / 2) - speaker.x, (box.y + h) - head.top);
      score += (bubble.lockedLayout ? 0 : dist * 0.18 + ci * 2.5);
      if (!best || score < best.score) best = { box, score, index: ci };
    }
    placed.push({ box: best.box, bubble });
    results.push({
      bubble, id: bubble.id, actor: bubble.actor, box: best.box, anchor, headTop: head.top,
      speaker: { x: speaker.x, y: speaker.y, height: speaker.height, facing: face },
      fitted, style: bubbleStyle(bubble), alphaIn: 1
    });
  }
  return results;
}

function cloudBodyPath(ctx, box) {
  // Legacy export: draws the minimal cut-corner bubble frame.
  primitives.panelPath(ctx, box.x, box.y, box.w, box.h, { cut: 16, radius: 7 });
}

function drawTail(ctx, item, theme) {
  const box = item.box;
  const anchor = item.anchor;
  const stroke = util.rgba((theme.bubble && theme.bubble.border) || (theme.caption && theme.caption.border) || theme.palette.ink, 0.62);
  const fill = util.rgba((theme.bubble && theme.bubble.background) || theme.palette.surface, 0.97);
  const cx = util.clamp(anchor.x, box.x + Math.min(26, box.w * 0.2), box.x + box.w - Math.min(26, box.w * 0.2));
  const left = { x: cx - 13, y: box.y + box.h - 2 };
  const right = { x: cx + 13, y: box.y + box.h - 2 };
  // Tail fill first covers the body border at the base, then two crisp edges.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(anchor.x, anchor.y);
  ctx.lineTo(right.x, right.y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(anchor.x, anchor.y);
  ctx.lineTo(right.x, right.y);
  ctx.stroke();
  ctx.restore();
}

function drawBubbleBody(ctx, item, theme) {
  const box = item.box;
  const fill = util.rgba((theme.bubble && theme.bubble.background) || theme.palette.surface, 0.97);
  const stroke = util.rgba((theme.bubble && theme.bubble.border) || (theme.caption && theme.caption.border) || theme.palette.ink, 0.62);
  ctx.save();
  primitives.panelPath(ctx, box.x, box.y, box.w, box.h, { cut: 16, radius: 7 });
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

function drawBubbles(ctx, compiled, theme, locale, t, dims, cache, actorStates) {
  const items = layoutBubbles(ctx, compiled, t, theme, locale, dims, cache, actorStates);
  const ink = (theme.bubble && theme.bubble.ink) || theme.palette.ink;
  const accent = (theme.bubble && theme.bubble.accent) || theme.palette.accent1;
  for (const item of items) {
    const b = item.bubble;
    const start = b.at === undefined ? 0 : b.at;
    const end = b.end === undefined ? start + (b.dur || 3) : b.end;
    const inDur = Math.min(0.24, Math.max(0.12, (end - start) * 0.2));
    const outDur = Math.min(0.18, Math.max(0.08, (end - start) * 0.12));
    const pIn = util.clamp01((t - start) / inDur);
    const pOut = util.clamp01((end - t) / outDur);
    const alpha = Math.min(util.ease('easeOutCubic', pIn), util.ease('easeOutQuad', pOut));
    if (alpha <= 0.001) continue;
    const scale = 0.88 + 0.12 * util.ease('easeOutCubic', pIn);
    const cx = item.box.x + item.box.w / 2;
    const cy = item.box.y + item.box.h / 2;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
    drawBubbleBody(ctx, item, theme);
    drawTail(ctx, item, theme);
    const fitted = item.fitted;
    const padX = 36;
    const innerX = item.box.x + padX;
    const innerW = item.box.w - padX * 2;
    const lines = fitted.bidiLines || fitted.lines.map((line) => textLib.layoutBidiLine(ctx, line, { font: fitted.font, locale }));
    const blockH = fitted.lines.length * fitted.lineHeight;
    let y = item.box.y + Math.max(22, (item.box.h - blockH) / 2);
    for (const line of lines) {
      const align = b.align || 'left';
      let x;
      if (align === 'center') x = innerX + (innerW - line.width) / 2;
      else if (align === 'right') x = innerX + innerW - line.width;
      else x = innerX;
      textLib.drawBidiLine(ctx, line, x, y, { ink, accent, baseline: 'top', font: fitted.font });
      y += fitted.lineHeight;
    }
    ctx.restore();
  }
  return items;
}

module.exports = { layoutBubbles, drawBubbles, activeDialogue, fitBubbleText, cloudBodyPath, bubbleStyle, rectsOverlap };
