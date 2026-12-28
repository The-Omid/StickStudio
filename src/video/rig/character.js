'use strict';

const util = require('../util');
const skeleton = require('./skeleton');
const expressions = require('./expressions');

function colors(theme) {
  const c = theme.character || {};
  const p = theme.palette || {};
  return {
    body: c.body || '#f4f0e6',
    bodyShade: c.bodyShade || util.mixHex(c.body || '#f4f0e6', '#000000', 0.18),
    limbShade: c.limbShade || util.mixHex(c.body || '#f4f0e6', '#000000', 0.25),
    head: c.head || '#fffdf6',
    headShade: c.headShade || util.mixHex(c.head || '#fffdf6', '#000000', 0.14),
    outline: c.outline || p.ink || '#081120',
    eye: c.eye || c.outline || '#0a1830',
    brow: c.brow || c.outline || '#0a1830',
    mouth: c.mouth || c.outline || '#0a1830',
    hair: c.hair || c.outline || '#e9dfca',
    accent: c.accent || p.accent1 || '#5eead4',
    accent2: c.accent2 || p.accent2 || '#fbbf24',
    scarf: c.scarf || c.accent || p.accent1 || '#5eead4',
    rim: c.rim || '#ffffff',
    shadow: c.shadow || '#000000'
  };
}

function jitter(points, wobble, seed) {
  if (!wobble) return points;
  return points.map((p, i) => ({
    x: p.x + Math.sin((i + 1) * 12.9898 + (seed || 0) * 0.31) * wobble,
    y: p.y + Math.cos((i + 1) * 78.233 + (seed || 0) * 0.17) * wobble
  }));
}

function strokeChain(ctx, pts, width, fill, outlineColor, outlineWidth, wobble, seed) {
  const points = jitter(pts, wobble, seed);
  const draw = (w, color) => {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.lineWidth = w;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };
  if (outlineWidth > 0) draw(width + outlineWidth * 2, outlineColor);
  draw(width, fill);
}

function drawHighlight(ctx, pts, width, color, alpha) {
  if (!color || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.lineWidth = Math.max(1, width * 0.26);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawJoint(ctx, p, r, fill, outline, outlineWidth) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + outlineWidth, 0, Math.PI * 2);
  ctx.fillStyle = outline;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawFace(ctx, solved, expressionName, theme, state, time) {
  let tc = colors(theme);
  const isZombie = state.variant === 'zombie';
  if (isZombie) {
    tc = Object.assign({}, tc, {
      body: '#c8d8cc', bodyShade: '#93aa9c', limbShade: '#7f998b', head: '#d4e2d1', headShade: '#a9c0b2',
      outline: '#17231f', eye: '#d64242', brow: '#17231f', mouth: '#17231f', hair: '#4b5c50', rim: '#e6f5e8'
    });
  }
  if (state && state.variant === 'shadow') {
    tc = Object.assign({}, tc, { eye: '#9b2626', brow: '#050810', mouth: '#050810' });
  }
  const customColor = state && state.color && /^#[0-9a-fA-F]{6}$/.test(state.color) ? state.color : null;
  if (customColor && !isZombie && !(state && state.variant === 'shadow')) tc.body = customColor;
  const H = solved.H;
  const head = solved.head;
  const expr = expressions.getExpression(expressionName);
  const blink = expressions.blinkFactor(time, (state && state.seed) || 0);
  const r = head.r;
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.scale(solved.facing, 1);
  if (head.angle) ctx.rotate(head.angle);

  const eyeY = -r * 0.12;
  const eye1X = r * 0.26;
  const eye2X = r * 0.68;
  const rx = r * 0.16;
  const ry = r * 0.27 * expr.eyeOpen * blink;

  const drawEye = (cx) => {
    ctx.fillStyle = tc.eye;
    ctx.beginPath();
    ctx.ellipse(cx, eyeY, rx, Math.max(r * 0.045, ry), 0, 0, Math.PI * 2);
    ctx.fill();
    if (expr.eyeOpen >= 0.6 && blink > 0.5) {
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.arc(cx + rx * 0.32, eyeY - ry * 0.35, Math.max(1, rx * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawEye(eye1X);
  drawEye(eye2X);

  ctx.strokeStyle = tc.brow;
  ctx.lineWidth = Math.max(2, r * 0.075);
  ctx.lineCap = 'round';
  const browY = eyeY - r * 0.42 - expr.browY * r;
  const browLen = r * 0.26;
  const angle = expr.browAngle;
  const drawBrow = (cx, dir) => {
    ctx.beginPath();
    ctx.moveTo(cx - browLen * 0.5, browY + dir * angle * r * 0.3);
    ctx.lineTo(cx + browLen * 0.5, browY - dir * angle * r * 0.3);
    ctx.stroke();
  };
  drawBrow(eye1X, 1);
  drawBrow(eye2X, 1);

  const mouthX = r * 0.5;
  const mouthY = r * 0.38;
  const w = r * 0.26;
  ctx.strokeStyle = tc.mouth;
  ctx.fillStyle = tc.mouth;
  ctx.lineWidth = Math.max(2, r * 0.075);
  const mouth = expr.mouth;
  if (state && state.speaking) {
    const open = 0.45 + 0.55 * Math.abs(Math.sin(time * 13.5 + ((state.seed || 0) % 7)));
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY + r * 0.02, r * 0.09, r * (0.055 + 0.1 * open), 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mouth === 'o') {
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY + r * 0.04, r * 0.10, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mouth === 'smallO') {
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY + r * 0.02, r * 0.07, r * 0.09, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (mouth === 'grin') {
    ctx.beginPath();
    ctx.arc(mouthX, mouthY - r * 0.04, w, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.closePath();
    ctx.fill();
  } else if (mouth === 'smile' || mouth === 'softSmile') {
    ctx.beginPath();
    ctx.arc(mouthX, mouthY - r * 0.06, w * (mouth === 'smile' ? 1.0 : 0.75), 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  } else if (mouth === 'frown') {
    ctx.beginPath();
    ctx.arc(mouthX, mouthY + r * 0.16, w, 1.18 * Math.PI, 1.82 * Math.PI);
    ctx.stroke();
  } else if (mouth === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(mouthX - w * 0.7, mouthY);
    ctx.quadraticCurveTo(mouthX + w * 0.1, mouthY + r * 0.09, mouthX + w * 0.8, mouthY - r * 0.06);
    ctx.stroke();
  } else if (mouth === 'wavy') {
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const x = mouthX - w + (i * 2 * w) / 8;
      const y = mouthY + Math.sin(i * 1.4) * r * 0.035;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (mouth === 'pursed') {
    ctx.beginPath();
    ctx.moveTo(mouthX - w * 0.5, mouthY);
    ctx.lineTo(mouthX + w * 0.5, mouthY);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(mouthX - w * 0.55, mouthY + expr.mouthCurve * r * 0.05);
    ctx.quadraticCurveTo(mouthX, mouthY + expr.mouthCurve * r * 0.08, mouthX + w * 0.55, mouthY - expr.mouthCurve * r * 0.03);
    ctx.stroke();
  }

  if (expressionName === 'happy' || expressionName === 'excited') {
    ctx.fillStyle = util.rgba('#ff8a8a', 0.32);
    ctx.beginPath();
    ctx.ellipse(r * 0.05, r * 0.2, r * 0.2, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCharacter(ctx, state, theme, options) {
  const opts = options || {};
  const solved = opts.solved || skeleton.solveSkeleton(state);
  let tc = colors(theme);
  const isZombie = state.variant === 'zombie';
  if (isZombie) {
    tc = Object.assign({}, tc, {
      body: '#c8d8cc', bodyShade: '#93aa9c', limbShade: '#7f998b', head: '#d4e2d1', headShade: '#a9c0b2',
      outline: '#17231f', eye: '#d64242', brow: '#17231f', mouth: '#17231f', hair: '#4b5c50', rim: '#e6f5e8'
    });
  }
  const isShadow = state.variant === 'shadow';
  if (isShadow) {
    tc = Object.assign({}, tc, {
      body: '#050810', bodyShade: '#03050a', limbShade: '#03050a', head: '#050810', headShade: '#03050a',
      outline: '#0d1626', eye: '#9b2626', brow: '#050810', mouth: '#050810', hair: '#050810', rim: '#1b2942', shadow: '#000000'
    });
  }
  const customColor = state.color && /^#[0-9a-fA-F]{6}$/.test(state.color) ? state.color : null;
  if (customColor) {
    if (!isZombie) {
      tc.body = customColor;
      tc.bodyShade = util.mixHex(customColor, '#000000', 0.28);
      tc.limbShade = util.mixHex(customColor, '#000000', 0.18);
    } else {
      tc.body = customColor;
    }
  }
  const H = solved.H;
  const line = theme.line || {};
  const wScale = (line.width || 10) / 10;
  const limbW = H * 0.06 * (0.92 + 0.08 * wScale);
  const torsoW = H * 0.088 * (0.92 + 0.08 * wScale);
  const outlineW = Math.max(2.2, (line.outline || 4) * H / 360 * 0.82);
  const wobble = (line.technique === 'hand_drawn' ? (line.wobble || 1) : 0) * (H / 360) * 0.55;
  const time = opts.time || 0;
  const seed = (state.seed || 0) + (opts.seed || 0);
  const j = solved.joints;
  const facing = solved.facing;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (state.visible === false) {
    ctx.restore();
    return solved;
  }

  const shadowAlpha = ((theme.effects && theme.effects.shadowAlpha) || 0.35) * 0.85;
  ctx.fillStyle = util.rgba(tc.shadow, shadowAlpha);
  ctx.beginPath();
  ctx.ellipse(state.x, state.y + H * 0.012, H * (state.moving ? 0.2 : 0.23), H * 0.038, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawHand = (p, color) => drawJoint(ctx, p, H * skeleton.RIG.handRadius, color, tc.outline, outlineW * 0.85);
  const footChain = (ankle, toe, color) => {
    strokeChain(ctx, [ankle, toe], limbW * 0.78, color, tc.outline, outlineW, wobble, seed + 9);
    drawJoint(ctx, ankle, limbW * 0.39, color, tc.outline, outlineW);
  };

  const darkCustom = customColor && (function (hex) { const v = parseInt(hex.slice(1), 16); const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255; return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.3; })(customColor);
  // Back arm
  strokeChain(ctx, [j.shoulderB, j.elbowB, j.handB], limbW * 0.86, tc.limbShade, tc.outline, outlineW, wobble, seed + 1);
  if (darkCustom) drawHighlight(ctx, [j.shoulderB, j.elbowB, j.handB], limbW * 0.86, tc.rim, 0.22);
  drawHand(j.handB, tc.limbShade);

  // Back leg
  strokeChain(ctx, [j.hipB, j.kneeB, j.ankleB], limbW * 0.95, tc.limbShade, tc.outline, outlineW, wobble, seed + 2);
  if (darkCustom) drawHighlight(ctx, [j.hipB, j.kneeB, j.ankleB], limbW * 0.95, tc.rim, 0.22);
  footChain(j.ankleB, j.toeB, tc.limbShade);

  // Torso
  const torsoPts = [j.pelvis, { x: (j.pelvis.x + j.chest.x) / 2, y: (j.pelvis.y + j.chest.y) / 2 }, j.chest];
  strokeChain(ctx, torsoPts, torsoW, tc.body, tc.outline, outlineW, wobble, seed + 3);
  const grad = ctx.createLinearGradient(j.pelvis.x - H * 0.05, j.pelvis.y, j.chest.x + H * 0.05, j.chest.y);
  grad.addColorStop(0, util.rgba(tc.bodyShade, 0.28));
  grad.addColorStop(0.55, util.rgba(tc.rim, 0.0));
  grad.addColorStop(1, util.rgba(tc.rim, 0.2));
  ctx.beginPath();
  ctx.moveTo(j.pelvis.x - facing * torsoW * 0.22, j.pelvis.y);
  ctx.lineTo(j.chest.x - facing * torsoW * 0.26, j.chest.y);
  ctx.lineWidth = torsoW * 0.44;
  ctx.strokeStyle = grad;
  ctx.stroke();
  drawHighlight(ctx, [j.pelvis, j.chest], torsoW, tc.rim, 0.28);
  if (isZombie) {
    // torn clothing marks on the plain body (no cape/scarf/tail)
    ctx.save();
    ctx.strokeStyle = util.rgba(tc.outline, 0.75);
    ctx.lineWidth = Math.max(1.5, torsoW * 0.12);
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const u = 0.3 + k * 0.2;
      const cx = util.lerp(j.pelvis.x, j.chest.x, u);
      const cy = util.lerp(j.pelvis.y, j.chest.y, u);
      const off = facing * torsoW * (k % 2 ? 0.16 : -0.12);
      ctx.beginPath();
      ctx.moveTo(cx + off, cy - torsoW * 0.2);
      ctx.lineTo(cx + off + facing * torsoW * 0.12, cy);
      ctx.lineTo(cx + off - facing * torsoW * 0.06, cy + torsoW * 0.18);
      ctx.stroke();
    }
    // torn notch on front arm
    const ua = 0.45;
    const ax = util.lerp(j.shoulderF.x, j.elbowF.x, ua), ay = util.lerp(j.shoulderF.y, j.elbowF.y, ua);
    ctx.beginPath(); ctx.moveTo(ax - limbW * 0.4, ay - limbW * 0.2); ctx.lineTo(ax + limbW * 0.25, ay + limbW * 0.25); ctx.stroke();
    ctx.restore();
  }

  // Front leg
  strokeChain(ctx, [j.hipF, j.kneeF, j.ankleF], limbW, tc.body, tc.outline, outlineW, wobble, seed + 4);
  footChain(j.ankleF, j.toeF, tc.body);
  drawHighlight(ctx, [j.hipF, j.kneeF, j.ankleF], limbW, tc.rim, 0.32);

  // Front arm
  strokeChain(ctx, [j.shoulderF, j.elbowF, j.handF], limbW * 0.92, tc.body, tc.outline, outlineW, wobble, seed + 5);
  drawHand(j.handF, tc.body);
  drawHighlight(ctx, [j.shoulderF, j.elbowF, j.handF], limbW * 0.92, tc.rim, 0.36);

  // Characters are intentionally simple and plain: no scarf/cape/collar
  // accessories are drawn. Only an explicitly requested bag remains optional.
  const accessories = state.accessories || {};
  if (accessories.bag === true) {
    const bx = j.chest.x - facing * H * 0.075;
    const by = j.pelvis.y - H * 0.01;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.sin(time * 2.2 + seed) * 0.03);
    util.roundedRect(ctx, -H * 0.045, -H * 0.03, H * 0.09, H * 0.11, H * 0.02);
    ctx.fillStyle = tc.accent2;
    ctx.fill();
    ctx.lineWidth = outlineW;
    ctx.strokeStyle = tc.outline;
    ctx.stroke();
    ctx.restore();
  }

  // Head
  const head = solved.head;
  const r = head.r;
  const headGrad = ctx.createRadialGradient(head.x + facing * r * 0.32, head.y - r * 0.38, r * 0.1, head.x, head.y, r * 1.15);
  headGrad.addColorStop(0, tc.head);
  headGrad.addColorStop(0.72, tc.head);
  headGrad.addColorStop(1, tc.headShade);
  ctx.beginPath();
  ctx.arc(head.x, head.y, r, 0, Math.PI * 2);
  ctx.fillStyle = headGrad;
  ctx.fill();
  ctx.lineWidth = outlineW * 1.15;
  ctx.strokeStyle = tc.outline;
  ctx.stroke();

  // Rim arc
  ctx.save();
  ctx.beginPath();
  ctx.arc(head.x, head.y, r - outlineW * 0.9, Math.PI * 1.08, Math.PI * 1.62);
  ctx.strokeStyle = util.rgba(tc.rim, 0.55);
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // Hair tuft
  if (accessories.hair !== false) {
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.scale(facing, 1);
    ctx.rotate(head.angle || 0);
    ctx.beginPath();
    ctx.moveTo(r * 0.32, -r * 0.86);
    ctx.quadraticCurveTo(r * 0.52, -r * 1.24, r * 0.82, -r * 1.06);
    ctx.quadraticCurveTo(r * 0.62, -r * 1.0, r * 0.66, -r * 0.8);
    ctx.quadraticCurveTo(r * 0.9, -r * 0.96, r * 0.98, -r * 0.7);
    ctx.quadraticCurveTo(r * 0.7, -r * 0.72, r * 0.5, -r * 0.62);
    ctx.closePath();
    ctx.fillStyle = tc.hair;
    ctx.fill();
    ctx.lineWidth = outlineW * 0.8;
    ctx.strokeStyle = tc.outline;
    ctx.stroke();
    ctx.restore();
  }

  // Face
  drawFace(ctx, solved, state.expression || 'neutral', theme, state, time);
  if (isZombie) {
    // menacing red eye glow over the pale face
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.scale(facing, 1);
    ctx.fillStyle = 'rgba(235,70,70,0.32)';
    for (const cx of [r * 0.26, r * 0.68]) {
      ctx.beginPath(); ctx.arc(cx, -r * 0.12, r * 0.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
  return solved;
}

module.exports = { drawCharacter, drawFace, colors };
