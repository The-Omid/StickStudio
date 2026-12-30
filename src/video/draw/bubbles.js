'use strict';

const util = require('../util');
const i18n = require('../i18n');
const textLib = require('../text');
const actorLib = require('../rig/actor');
const presentation = require('./presentation');
const captions = require('./captions');
const primitives = require('./primitives');
const cameraPlan = require('../camera-plan');
const format = require('../format');

function idOf(item) { return item.id || ''; }

function bubbleStyle(bubble) {
  // Minimal cut-corner boxes are the only shipped speech-box style; legacy
  // cloud/round/speech names are accepted for data compatibility.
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

function fitBubbleText(ctx, text, bubble, theme, locale) {
  const L = theme.layout || {};
  const portrait = (L.height || 1080) > (L.width || 1920);
  const size = typeof bubble.size === 'number' ? bubble.size : (portrait ? 40 : 32);
  const maxWidth = typeof bubble.maxWidth === 'number' ? bubble.maxWidth : Math.min(portrait ? 520 : 520, (L.width || 1920) * (portrait ? 0.54 : 0.28));
  return textLib.fitText(ctx, text, {
    theme, locale, role: 'explanation', fontSize: size, maxWidth, maxLines: bubble.maxLines || 4,
    minSize: Math.round(size * 0.68), lineHeight: 1.3, font: bubble.font || null
  });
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
  const dimsUse = dims || { width: compiled.width || 1920, height: compiled.height || 1080 };
  for (const item of compiled.presentation || []) {
    const timing = presentation.itemTiming(item, compiled.duration);
    if (t < timing.at || t > timing.end + 1e-6) continue;
    const rect = presentation.resolveRect(item, theme, item.type || 'card', compiled.duration, dimsUse);
    obstacles.push({ kind: 'presentation', id: item.id, x: rect.x, y: rect.y, w: rect.w, h: rect.h });
  }
  for (const cue of compiled.text || []) {
    if (cue.lang && cue.lang !== locale && cue.lang !== 'both') continue;
    if (t < cue.start || t > cue.end) continue;
    const layout = captions.layoutCue(null, cue, theme, locale, dimsUse, null);
    obstacles.push({ kind: 'caption', id: cue.id, x: layout.box.x, y: layout.box.y, w: layout.box.w, h: layout.box.h });
  }
  return obstacles;
}

function headInfo(speaker) {
  const sol = speaker.solved;
  const head = sol && sol.head;
  const r = head && head.r ? head.r : speaker.height * 0.105;
  const hx = head && head.x !== undefined ? head.x : speaker.x;
  const hy = head && head.y !== undefined ? head.y : speaker.y - speaker.height * 0.91;
  return { x: hx, y: hy, r, top: hy - r };
}

function tailForBox(box, head, placement) {
  if (placement === 'above') {
    const tip = { x: util.clamp(head.x + (box.cxHint || 0), box.x + 28, box.x + box.w - 28), y: head.top - 5 };
    const cx = util.clamp(tip.x, box.x + 26, box.x + box.w - 26);
    return {
      kind: 'above', tip: { x: cx, y: head.top - 5 },
      base: [{ x: cx - 13, y: box.y + box.h - 2 }, { x: cx + 13, y: box.y + box.h - 2 }]
    };
  }
  if (placement === 'right') {
    const anchorY = util.clamp(box.y + box.h * 0.42, head.y - head.r * 0.55, head.y + head.r * 0.35);
    const tip = { x: head.x + head.r + 18, y: anchorY };
    const cy = util.clamp(anchorY, box.y + 16, box.y + box.h - 16);
    return {
      kind: 'right', tip,
      base: [{ x: box.x + 2, y: cy - 11 }, { x: box.x + 2, y: cy + 11 }]
    };
  }
  if (placement === 'left') {
    const anchorY = util.clamp(box.y + box.h * 0.42, head.y - head.r * 0.55, head.y + head.r * 0.35);
    const tip = { x: head.x - head.r - 18, y: anchorY };
    const cy = util.clamp(anchorY, box.y + 16, box.y + box.h - 16);
    return {
      kind: 'left', tip,
      base: [{ x: box.x + box.w - 2, y: cy - 11 }, { x: box.x + box.w - 2, y: cy + 11 }]
    };
  }
  return null;
}

function placementForBox(box, head, preferred) {
  if (preferred === 'above' || preferred === 'left' || preferred === 'right') return preferred;
  if (box.y + box.h <= head.top - 6) return 'above';
  if (box.x >= head.x + head.r * 0.8) return 'right';
  if (box.x + box.w <= head.x - head.r * 0.8) return 'left';
  if (box.y >= head.y + head.r) return 'above';
  return 'above';
}

function layoutBubbles(ctx, compiled, t, themeInput, locale, dims, cache, actorStates, camera) {
  const active = activeDialogue(compiled, t, locale);
  if (!active.length) return [];
  const W = dims.width || 1920;
  const H = dims.height || 1080;
  const theme = format.themeFor(themeInput, { width: W, height: H });
  const L = theme.layout || {};
  const portrait = H > W;
  const safeX = L.safeX || 60;
  const safeTop = Math.max(56, (L.safeTop || 72));
  const captionTop = L.captionTop || 780;
  const rawStates = actorStates || (compiled.actors || []).map((a) => actorLib.evaluateActor(a, t));
  const states = camera ? rawStates.map((st) => cameraPlan.projectActorState(st, camera, W, H)) : rawStates;
  const byId = {};
  for (const st of states) byId[st.id] = st;
  const obstacles = activeObstacles(compiled, t, theme, locale, dims, cache);
  const placed = [];
  const results = [];
  const TAIL_GAP = 12;

  for (const bubble of active) {
    const speaker = byId[bubble.actor] || states[0];
    if (!speaker || speaker.visible === false) continue;
    let fitted = fitBubbleText(ctx, bubble.text, bubble, theme, locale);
    const padX = 36;
    const padY = 22;
    const face = speaker.facing === -1 ? -1 : 1;
    const head = headInfo(speaker);
    const anchorAbove = { x: head.x + face * head.r * 0.16, y: head.top - 5 };
    let w = Math.max(180, Math.min(W - 2 * safeX, fitted.width + padX * 2 + 8));
    let h = Math.max(84, fitted.height + padY * 2 + 4);
    let maxBottom = anchorAbove.y - TAIL_GAP;
    let maxY = maxBottom - h;
    // In tight close-ups, refit the box to the available side space instead of
    // clamping it back over the speaker's head.
    if (maxY < safeTop) {
      const sideSpace = Math.max(head.x - safeX, W - safeX - head.x);
      const available = Math.max(160, Math.min(head.x - head.r * 1.12 - safeX, W - safeX - head.x - head.r * 1.12));
      if (w > available && available > 160) {
        const refit = Object.assign({}, bubble, { maxWidth: Math.min(bubble.maxWidth || 520, available - padX * 2 - 8) });
        fitted = fitBubbleText(ctx, bubble.text, refit, theme, locale);
        w = Math.max(160, Math.min(available, fitted.width + padX * 2 + 8));
        h = Math.max(84, fitted.height + padY * 2 + 4);
        maxBottom = anchorAbove.y - TAIL_GAP;
        maxY = maxBottom - h;
      }
      void sideSpace;
    }
    const baseX = speaker.x - w / 2;
    const candidates = [];

    // Custom manual position always first (clamped into safe area and away from head).
    if (bubble.x !== undefined && bubble.y !== undefined) {
      const cy = util.clamp(Number(bubble.y), safeTop, Math.max(safeTop, Math.min(maxY, captionTop - h - 12, H - 80 - h)));
      candidates.push({ x: Number(bubble.x), y: cy, placement: bubble.tailSide || 'auto', custom: true });
    }
    // Preferred: directly above the head when there is enough headroom.
    if (maxY >= safeTop) {
      const xShifts = [0, -w * 0.46, w * 0.46, -w * 0.82, w * 0.82, -w * 1.15, w * 1.15];
      const lifts = [0, Math.min(h * 0.42, maxY - safeTop)];
      for (const lift of lifts) {
        for (const dx of xShifts) candidates.push({ x: baseX + dx, y: maxY - lift, placement: 'above' });
      }
    }
    // Side fallback (also preferred when above cannot fit in close shots): box
    // sits cleanly beside the head; the tail tip stops outside the head halo.
    const sideGap = head.r * 1.12 + 16;
    const sideYOptions = [head.y - head.r * 0.35 - h * 0.45, head.y - h * 0.5, head.y + head.r * 0.1 - h * 0.5];
    for (const side of [1, -1]) {
      for (const sy of sideYOptions) {
        candidates.push({
          x: side > 0 ? head.x + sideGap : head.x - sideGap - w,
          y: sy,
          placement: side > 0 ? 'right' : 'left'
        });
      }
    }
    // Last-resort higher above positions.
    if (maxY >= safeTop) {
      for (const dx of [-w * 0.7, w * 0.7]) candidates.push({ x: baseX + dx, y: Math.max(safeTop, maxY - h * 0.7), placement: 'above' });
    }

    const headBox = { x: head.x - head.r, y: head.top, w: head.r * 2, h: head.r * 2 };
    const speakerBox = { x: head.x - head.r * 1.45, y: head.top - 8, w: head.r * 2.9, h: speaker.height * 0.98 };
    let best = null;
    for (let ci = 0; ci < candidates.length; ci++) {
      const c = candidates[ci];
      const isAboveCand = c.placement === 'above';
      const yLimit = isAboveCand
        ? Math.min(maxY, captionTop - h - 12, H - 80 - h)
        : Math.min(captionTop - h - 12, H - 80 - h);
      const box = {
        x: util.clamp(c.x, safeX, W - safeX - w),
        y: util.clamp(c.y, safeTop, Math.max(safeTop, yLimit)),
        w, h
      };
      const placement = placementForBox(box, head, c.placement);
      const tail = tailForBox(box, head, placement);
      let score = 0;
      for (const ob of obstacles) if (rectsOverlap(box, ob, 10)) score += overlapArea(box, ob) + 300;
      for (const other of placed) if (rectsOverlap(box, other.box, 12)) score += overlapArea(box, other.box) + 500;
      for (const st of states) {
        if (st.id === speaker.id || st.visible === false) continue;
        const ab = { x: st.x - st.height * 0.24, y: st.y - st.height * 1.02, w: st.height * 0.48, h: st.height * 1.02 };
        if (rectsOverlap(box, ab, 8)) score += overlapArea(box, ab) * 2 + 900;
      }
      if (rectsOverlap(box, speakerBox, 4)) score += 12000;
      if (rectsOverlap(box, headBox, 2)) score += 30000;
      if (tail) {
        // Tip must stay outside the head circle (with a small halo margin).
        const tipDist = Math.hypot(tail.tip.x - head.x, tail.tip.y - head.y);
        if (tipDist < head.r + 3) score += 30000;
      }
      if (placement !== 'above') score += 120;
      if (bubble.x !== undefined && bubble.y !== undefined && c.custom) score -= 10000 - ci;
      const dist = Math.hypot((box.x + w / 2) - speaker.x, (box.y + h) - head.top);
      score += (bubble.lockedLayout ? 0 : dist * 0.15 + ci * 2.0);
      if (!best || score < best.score) best = { box, score, placement, tail, index: ci };
    }
    placed.push({ box: best.box, bubble });
    results.push({
      bubble, id: bubble.id, actor: bubble.actor, box: best.box, anchor: best.tail ? best.tail.tip : anchorAbove,
      tail: best.tail || tailForBox(best.box, head, 'above'), placement: best.placement,
      head: { x: head.x, y: head.y, r: head.r, top: head.top },
      headTop: head.top, speaker: { x: speaker.x, y: speaker.y, height: speaker.height, facing: face },
      fitted, style: bubbleStyle(bubble), alphaIn: 1
    });
  }
  return results;
}

function cloudBodyPath(ctx, box) {
  // Legacy export: draws the minimal cut-corner speech box frame.
  primitives.panelPath(ctx, box.x, box.y, box.w, box.h, { cut: 16, radius: 7 });
}

function drawTail(ctx, item, theme) {
  const tail = item.tail;
  if (!tail) return;
  const stroke = util.rgba((theme.bubble && theme.bubble.border) || (theme.caption && theme.caption.border) || theme.palette.ink, 0.62);
  const fill = util.rgba((theme.bubble && theme.bubble.background) || theme.palette.surface, 0.97);
  const a = tail.base[0], b = tail.base[1], tip = tail.tip;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(tip.x, tip.y); ctx.lineTo(b.x, b.y); ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(tip.x, tip.y); ctx.lineTo(b.x, b.y);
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

function drawBubbles(ctx, compiled, theme, locale, t, dims, cache, actorStates, camera) {
  const items = layoutBubbles(ctx, compiled, t, theme, locale, dims, cache, actorStates, camera);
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
