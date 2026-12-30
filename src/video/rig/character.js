'use strict';

const util = require('../util');
const skeleton = require('./skeleton');
const canon = require('./canon');
const expressions = require('./expressions');
const castLib = require('./cast');
const outfits = require('./outfits');
const lighting = require('../draw/lighting');
const { LINE_STYLE } = require('./line-style');
const styleSettings = require('./style-settings');

const INK = '#1B1B1F';
const CREAM = '#F6F1E4';

function luminanceOf(hex) { try { return util.luminance(hex); } catch (e) { return 0.5; } }

function adaptiveRules() {
  return { body: '#3A3F4C', bodyShade: '#2B303A', limbShade: '#252A33', head: CREAM, headShade: '#DCCFB7', headLight: '#FFF9EA', outline: INK, eye: INK, brow: INK, mouth: INK, hair: '#2A2321', rim: '#FFFFFF', shadow: '#000000', accent: '#E0A84A', accent2: '#4F7C8C' };
}

// Palette helper kept for compatibility; the renderer now uses each character's
// own skin tone + outfit and separates figures by colour/brightness (no rim).
function colors(theme, backgroundLuminance) {
  const rule = adaptiveRules(backgroundLuminance);
  return Object.assign({}, rule, { rim: rule.rim });
}

function jitter(points, wobble, seed) {
  if (!wobble) return points;
  return points.map((p, i) => ({ x: p.x + Math.sin((i + 1) * 12.9898 + (seed || 0) * 0.31) * wobble, y: p.y + Math.cos((i + 1) * 78.233 + (seed || 0) * 0.17) * wobble }));
}

function strokeChain(ctx, pts, width, fill, outlineColor, outlineWidth, wobble, seed) {
  const points = jitter(pts, wobble, seed);
  const draw = (w, color) => {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.lineWidth = w; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  };
  if (outlineWidth > 0) draw(width + outlineWidth * 2, outlineColor);
  draw(width, fill);
}

function drawJoint(ctx, p, r, fill, outline, outlineWidth) {
  if (outlineWidth > 0) { ctx.beginPath(); ctx.arc(p.x, p.y, r + outlineWidth, 0, Math.PI * 2); ctx.fillStyle = outline; ctx.fill(); }
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
}

function headPath(ctx, r) {
  // Soft squashed circle, slightly fuller cheeks (StickStudio signature shape).
  const rx = r * 1.03, ry = r * 0.98;
  ctx.beginPath();
  ctx.moveTo(0, -ry);
  ctx.bezierCurveTo(rx * 0.74, -ry, rx * 0.97, -ry * 0.6, rx, -ry * 0.04);
  ctx.bezierCurveTo(rx * 1.02, ry * 0.38, rx * 0.74, ry * 0.9, 0, ry);
  ctx.bezierCurveTo(-rx * 0.74, ry * 0.9, -rx * 1.02, ry * 0.38, -rx, -ry * 0.04);
  ctx.bezierCurveTo(-rx * 0.97, -ry * 0.6, -rx * 0.74, -ry, 0, -ry);
  ctx.closePath();
}

function drawFace(ctx, solved, expressionName, theme, state, time, look) {
  const head = solved.head;
  const r = head.r;
  const expr = expressions.getExpression(expressionName);
  const blink = expressions.blinkFactor(time, (state && state.seed) || 0);
  const facing = solved.facing || 1;
  const detailW = Math.max(1.3, r * LINE_STYLE.detailRatio / 0.19 * 0.65);
  const eyeOpen = Math.max(0.06, Math.min(1.35, expr.eyeOpen * (blink < 0.9 ? blink : 1)));
  const gazeX = util.clamp(Number(state && state.gazeX) || 0, -1, 1);
  const gazeY = util.clamp(Number(state && state.gazeY) || 0, -1, 1);
  const eyeY = r * 0.14 + gazeY * r * 0.035;
  const eyeShift = gazeX * r * 0.065 + (expr.pupil || 0) * r * 0.05;
  const eye1X = r * 0.33, eye2X = r * 0.72;
  const eyeRx = r * 0.185, eyeRy = r * 0.235 * Math.max(0.35, Math.min(1.25, eyeOpen));
  const pupilBase = Math.max(r * 0.06, r * 0.105 * Math.min(1, eyeOpen + 0.15));
  const drawEye = (cx) => {
    ctx.beginPath();
    ctx.ellipse(cx, eyeY, eyeRx, eyeRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.lineWidth = detailW; ctx.strokeStyle = INK; ctx.stroke();
    const px = cx + eyeShift + (expr.pupil || 0) * r * 0.025;
    const py = eyeY - r * 0.02 + gazeY * r * 0.018;
    ctx.beginPath(); ctx.ellipse(px, py, pupilBase * 1.05, pupilBase * 1.25, 0, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
    // Signature: paired catchlights in every pupil.
    ctx.beginPath(); ctx.arc(px + pupilBase * 0.34, py - pupilBase * 0.42, Math.max(1.1, pupilBase * 0.34), 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.beginPath(); ctx.arc(px - pupilBase * 0.32, py + pupilBase * 0.36, Math.max(0.8, pupilBase * 0.17), 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
    const closed = util.clamp01(1 - eyeOpen / 1.25);
    const lidCover = util.clamp01(closed * 1.05 + Math.max(0, expr.lidTilt || 0) * 0.9);
    if (lidCover > 0.02) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(cx, eyeY, eyeRx, eyeRy, 0, 0, Math.PI * 2); ctx.clip();
      const lidBottom = eyeY - eyeRy + eyeRy * 2 * lidCover;
      ctx.fillStyle = look.head;
      ctx.fillRect(cx - eyeRx * 1.2, eyeY - eyeRy * 1.2, eyeRx * 2.4, lidBottom - (eyeY - eyeRy * 1.2));
      ctx.strokeStyle = INK; ctx.lineWidth = detailW * 0.85;
      ctx.beginPath(); ctx.moveTo(cx - eyeRx, lidBottom); ctx.quadraticCurveTo(cx, lidBottom + eyeRy * 0.1 * (facing || 1), cx + eyeRx, lidBottom); ctx.stroke();
      ctx.restore();
    }
  };
  drawEye(eye1X); drawEye(eye2X);

  const browY = eyeY - r * 0.4 - (expr.browY || 0) * r;
  const browLen = r * 0.28, browW = Math.max(2, r * 0.082);
  const browAngle = expr.browAngle || 0, browAsym = expr.browAsym || 0;
  const drawBrow = (cx, side, extraAngle, extraY) => {
    const ang = browAngle + extraAngle;
    ctx.beginPath();
    ctx.moveTo(cx - browLen * 0.5, browY + extraY + side * ang * r * 0.4);
    ctx.lineTo(cx + browLen * 0.5, browY + extraY - side * ang * r * 0.4);
    ctx.strokeStyle = INK; ctx.lineWidth = browW; ctx.lineCap = 'round'; ctx.stroke();
  };
  drawBrow(eye1X, 1, -browAsym, -browAsym * r * 0.12);
  drawBrow(eye2X, -1, browAsym, browAsym * r * 0.1);
  if (expressionName === 'laughing') {
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6, r * 0.055);
    for (const cx of [eye1X, eye2X]) { ctx.beginPath(); ctx.arc(cx, eyeY + r * 0.06, r * 0.16, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke(); }
  }

  const mouthX = r * 0.52, mouthY = r * 0.52, mw = r * 0.23;
  ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = Math.max(1.7, r * 0.055); ctx.lineCap = 'round';
  const mouth = state && state.speaking ? 'speaking' : expr.mouth;
  const open = state && state.speaking ? (0.4 + 0.6 * Math.abs(Math.sin(time * 13.5 + ((state.seed || 0) % 7)))) : 0;
  if (mouth === 'speaking') {
    ctx.beginPath(); ctx.ellipse(mouthX, mouthY, r * 0.105, r * (0.05 + 0.08 * open), 0, 0, Math.PI * 2); ctx.fillStyle = '#5A2A2E'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = detailW; ctx.stroke();
  } else if (mouth === 'o' || mouth === 'gasp') {
    ctx.beginPath(); ctx.ellipse(mouthX, mouthY + r * 0.03, mouth === 'gasp' ? r * 0.11 : r * 0.08, mouth === 'gasp' ? r * 0.13 : r * 0.105, 0, 0, Math.PI * 2); ctx.fillStyle = '#4A252B'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = detailW; ctx.stroke();
  } else if (mouth === 'smallO') {
    ctx.beginPath(); ctx.ellipse(mouthX, mouthY, r * 0.05, r * 0.065, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (mouth === 'grin' || mouth === 'laugh') {
    ctx.beginPath(); ctx.moveTo(mouthX - mw, mouthY - r * 0.04); ctx.quadraticCurveTo(mouthX, mouthY + r * (mouth === 'laugh' ? 0.27 : 0.21), mouthX + mw, mouthY - r * 0.04); ctx.closePath();
    ctx.fillStyle = '#4A252B'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = detailW; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(mouthX, mouthY + r * 0.085, mw * 0.5, r * 0.055, 0, 0, Math.PI * 2); ctx.fillStyle = '#E87886'; ctx.fill();
  } else if (mouth === 'smile' || mouth === 'softSmile') {
    ctx.beginPath(); ctx.arc(mouthX, mouthY - r * 0.1, mw * (mouth === 'smile' ? 1 : 0.72), 0.16 * Math.PI, 0.84 * Math.PI); ctx.stroke();
  } else if (mouth === 'frown' || mouth === 'cry') {
    ctx.beginPath(); ctx.arc(mouthX, mouthY + r * 0.2, mw, 1.16 * Math.PI, 1.84 * Math.PI); ctx.stroke();
    if (mouth === 'cry') { ctx.beginPath(); ctx.ellipse(mouthX, mouthY + r * 0.12, mw * 0.55, r * 0.085, 0, 0, Math.PI * 2); ctx.fillStyle = '#4A252B'; ctx.fill(); }
  } else if (mouth === 'smirk') {
    ctx.beginPath(); ctx.moveTo(mouthX - mw * 0.7, mouthY + r * 0.01); ctx.quadraticCurveTo(mouthX + r * 0.02, mouthY + r * 0.09, mouthX + mw * 0.76, mouthY - r * 0.05); ctx.stroke();
  } else if (mouth === 'wavy') {
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) { const x = mouthX - mw + (i * 2 * mw) / 8; const y = mouthY + Math.sin(i * 1.4) * r * 0.032; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
  } else if (mouth === 'pursed') {
    ctx.beginPath(); ctx.moveTo(mouthX - mw * 0.45, mouthY); ctx.lineTo(mouthX + mw * 0.45, mouthY); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(mouthX - mw * 0.55, mouthY + (expr.mouthCurve || 0) * r * 0.03); ctx.quadraticCurveTo(mouthX, mouthY + (expr.mouthCurve || 0) * r * 0.09, mouthX + mw * 0.55, mouthY - (expr.mouthCurve || 0) * r * 0.03); ctx.stroke();
  }

  if ((expr.blush || 0) > 0.05) {
    ctx.save(); ctx.globalAlpha *= Math.min(0.5, expr.blush); ctx.fillStyle = '#E77B7B';
    for (const cx of [r * 0.04, r * 0.97]) { ctx.beginPath(); ctx.ellipse(cx, r * 0.37, r * 0.15, r * 0.085, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  if ((expr.tear || 0) > 0.05) {
    ctx.save(); ctx.globalAlpha *= Math.min(0.9, 0.45 + expr.tear * 0.5); ctx.fillStyle = '#8FC7EE';
    const dropY = eyeY + eyeRy + r * 0.08 + Math.sin(time * 3 + ((state && state.seed) || 0)) * r * 0.012;
    for (const cx of [eye1X + r * 0.04, eye2X - r * 0.03]) {
      ctx.beginPath(); ctx.moveTo(cx, dropY - r * 0.09); ctx.quadraticCurveTo(cx + r * 0.055, dropY, cx, dropY + r * 0.075); ctx.quadraticCurveTo(cx - r * 0.055, dropY, cx, dropY - r * 0.09); ctx.fill();
    }
    ctx.restore();
  }
  if ((expr.sweat || 0) > 0.05) {
    ctx.save(); ctx.globalAlpha *= 0.75; ctx.fillStyle = '#9AD1F2';
    const sx = r * 1.02, sy = -r * 0.34 + Math.sin(time * 2.4) * r * 0.025;
    ctx.beginPath(); ctx.moveTo(sx, sy - r * 0.12); ctx.quadraticCurveTo(sx + r * 0.07, sy + r * 0.02, sx, sy + r * 0.09); ctx.quadraticCurveTo(sx - r * 0.07, sy + r * 0.02, sx, sy - r * 0.12); ctx.fill();
    ctx.restore();
  }
}

// Cute cartoon hair library: every style has a distinct silhouette built from
// at most one back piece and one front piece, smooth curves that rise slightly
// beyond the head outline, a natural hairline, one shade and one highlight, and
// a small bounce in motion. Hair never covers eyes/brows or closes under the chin.
function hairShade(hex) { return util.mixHex(hex, '#000000', 0.2); }
function hairLight(hex) { return util.mixHex(hex, '#FFFFFF', 0.28); }

function drawHairBack(ctx, r, look, time, seed) {
  const style = look.hair;
  const color = look.hairColor || '#2A2321';
  const shade = hairShade(color);
  const bounce = Math.sin(time * 1.8 + (seed || 0) * 0.11) * r * 0.028;
  ctx.save();
  ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.4, r * 0.045); ctx.lineJoin = 'round';
  if (style === 'ponytail') {
    // High tapered tail swinging clear of the face.
    ctx.beginPath();
    ctx.moveTo(r * 0.34, -r * 0.72);
    ctx.bezierCurveTo(r * 1.16, -r * 0.88 + bounce, r * 1.46 + bounce, r * 0.18, r * 1.08 + bounce, r * 0.98);
    ctx.bezierCurveTo(r * 0.92 + bounce, r * 1.22, r * 0.74, r * 0.98, r * 0.82 + bounce, r * 0.72);
    ctx.bezierCurveTo(r * 0.9, r * 0.3, r * 0.72, -r * 0.12, r * 0.3, -r * 0.4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = hairShade(color); ctx.lineWidth = Math.max(1, r * 0.035);
    ctx.beginPath(); ctx.moveTo(r * 0.72, -r * 0.42); ctx.quadraticCurveTo(r * 1.08, r * 0.1, r * 0.95 + bounce * 0.5, r * 0.78); ctx.stroke();
  } else if (style === 'pigtails') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.78, -r * 0.3);
      ctx.bezierCurveTo(side * r * 1.42, -r * 0.5 + bounce, side * r * 1.6 + bounce * side, r * 0.48, side * r * 1.16 + bounce, r * 1.02);
      ctx.bezierCurveTo(side * r * 0.98, r * 1.12, side * r * 0.9, r * 0.86, side * r * 0.98, r * 0.58);
      ctx.bezierCurveTo(side * r * 1.02, r * 0.18, side * r * 0.9, -r * 0.08, side * r * 0.66, -r * 0.2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else if (style === 'topbun') {
    ctx.beginPath();
    ctx.ellipse(-r * 0.04, -r * 1.04, r * 0.36, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = hairLight(color); ctx.lineWidth = Math.max(1.2, r * 0.04);
    ctx.beginPath(); ctx.arc(-r * 0.04, -r * 1.04, r * 0.23, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
  } else if (style === 'elder') {
    // bald crown with small side tufts behind the ears
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.72, -r * 0.18);
      ctx.quadraticCurveTo(side * r * 1.04, r * 0.02, side * r * 0.96, r * 0.3);
      ctx.quadraticCurveTo(side * r * 0.78, r * 0.34, side * r * 0.68, r * 0.14);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else if (style === 'bob') {
    // lower back volume behind the cheeks, open at the chin
    ctx.beginPath();
    ctx.moveTo(-r * 1.0, -r * 0.18);
    ctx.bezierCurveTo(-r * 1.18, r * 0.32, -r * 1.1, r * 0.72, -r * 0.76, r * 0.78);
    ctx.quadraticCurveTo(-r * 0.56, r * 0.62, -r * 0.64, r * 0.32);
    ctx.quadraticCurveTo(0, r * 0.5, r * 0.64, r * 0.32);
    ctx.quadraticCurveTo(r * 0.56, r * 0.62, r * 0.76, r * 0.78);
    ctx.bezierCurveTo(r * 1.1, r * 0.72, r * 1.18, r * 0.32, r * 1.0, -r * 0.18);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  void shade;
}

function drawHairFront(ctx, r, look, time, seed) {
  const style = look.hair;
  if (!style || style === 'elder') return;
  const color = look.hairColor || '#2A2321';
  const shade = hairShade(color), light = hairLight(color);
  const bounce = Math.sin(time * 1.9 + (seed || 0) * 0.13) * r * 0.018;
  ctx.save();
  ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.4, r * 0.045); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const hairline = (depth) => {
    ctx.quadraticCurveTo(r * 0.5, -r * (depth - 0.08), 0, -r * depth);
    ctx.quadraticCurveTo(-r * 0.5, -r * (depth - 0.08), -r * 0.96, -r * 0.32);
  };
  if (style === 'sidepart') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.98, -r * 0.3);
    ctx.bezierCurveTo(-r * 0.98, -r * 0.96, -r * 0.4, -r * 1.16, r * 0.1, -r * 1.12);
    ctx.bezierCurveTo(r * 0.72, -r * 1.08 + bounce, r * 1.06, -r * 0.8, r * 1.02, -r * 0.28);
    ctx.bezierCurveTo(r * 0.72, -r * 0.6, r * 0.28, -r * 0.74, -r * 0.2, -r * 0.66);
    ctx.quadraticCurveTo(-r * 0.58, -r * 0.52, -r * 0.82, -r * 0.12);
    ctx.quadraticCurveTo(-r * 0.94, -r * 0.16, -r * 0.98, -r * 0.3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // clear parting + swept highlight
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.2, r * 0.035);
    ctx.beginPath(); ctx.moveTo(r * 0.06, -r * 1.1); ctx.quadraticCurveTo(r * 0.16, -r * 0.86, r * 0.0, -r * 0.68); ctx.stroke();
    ctx.strokeStyle = light; ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.beginPath(); ctx.moveTo(-r * 0.62, -r * 0.88); ctx.quadraticCurveTo(-r * 0.2, -r * 1.02, r * 0.3, -r * 0.94); ctx.stroke();
    // short side
    ctx.beginPath(); ctx.moveTo(-r * 0.94, -r * 0.26); ctx.quadraticCurveTo(-r * 1.0, r * 0.0, -r * 0.88, r * 0.12); ctx.stroke();
  } else if (style === 'crop') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.98, -r * 0.36);
    ctx.bezierCurveTo(-r * 0.94, -r * 0.94, -r * 0.44, -r * 1.12, r * 0.02, -r * 1.1);
    ctx.bezierCurveTo(r * 0.5, -r * 1.1, r * 0.94, -r * 0.9, r * 0.98, -r * 0.34);
    // 4 soft uneven points at the front hairline
    ctx.quadraticCurveTo(r * 0.72, -r * 0.58, r * 0.5, -r * 0.52);
    ctx.quadraticCurveTo(r * 0.36, -r * 0.72, r * 0.18, -r * 0.62);
    ctx.quadraticCurveTo(r * 0.02, -r * 0.78, -r * 0.16, -r * 0.64);
    ctx.quadraticCurveTo(-r * 0.38, -r * 0.74, -r * 0.54, -r * 0.54);
    ctx.quadraticCurveTo(-r * 0.78, -r * 0.52, -r * 0.98, -r * 0.36);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = light; ctx.lineWidth = Math.max(1.1, r * 0.04);
    ctx.beginPath(); ctx.moveTo(-r * 0.56, -r * 0.9); ctx.quadraticCurveTo(-r * 0.1, -r * 1.02, r * 0.36, -r * 0.92); ctx.stroke();
  } else if (style === 'quiff') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.94, -r * 0.34);
    ctx.bezierCurveTo(-r * 0.96, -r * 0.76, -r * 0.56, -r * 0.94, -r * 0.2, -r * 0.96);
    // raised rounded wave above the forehead
    ctx.bezierCurveTo(-r * 0.16, -r * 1.42 + bounce, r * 0.66, -r * 1.48 + bounce, r * 0.74, -r * 1.04);
    ctx.bezierCurveTo(r * 0.98, -r * 0.86, r * 1.0, -r * 0.52, r * 0.94, -r * 0.3);
    ctx.bezierCurveTo(r * 0.68, -r * 0.52, r * 0.28, -r * 0.64, -r * 0.08, -r * 0.58);
    ctx.quadraticCurveTo(-r * 0.48, -r * 0.5, -r * 0.76, -r * 0.14);
    ctx.quadraticCurveTo(-r * 0.9, -r * 0.2, -r * 0.94, -r * 0.34);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = light; ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.beginPath(); ctx.moveTo(-r * 0.12, -r * 0.96); ctx.quadraticCurveTo(r * 0.4, -r * 1.26 + bounce * 0.5, r * 0.56, -r * 1.02); ctx.stroke();
  } else if (style === 'childtuft') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.94, -r * 0.34);
    ctx.bezierCurveTo(-r * 0.94, -r * 0.94, -r * 0.42, -r * 1.1, 0, -r * 1.08);
    ctx.bezierCurveTo(r * 0.42, -r * 1.08, r * 0.94, -r * 0.9, r * 0.94, -r * 0.34);
    ctx.quadraticCurveTo(r * 0.5, -r * 0.58, 0, -r * 0.58);
    ctx.quadraticCurveTo(-r * 0.5, -r * 0.58, -r * 0.94, -r * 0.34);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // one playful curl on top
    ctx.beginPath();
    ctx.moveTo(-r * 0.08, -r * 1.04);
    ctx.bezierCurveTo(-r * 0.06, -r * 1.44 + bounce, r * 0.42, -r * 1.46 + bounce, r * 0.34, -r * 1.16);
    ctx.bezierCurveTo(r * 0.3, -r * 1.0, r * 0.06, -r * 1.04, r * 0.14, -r * 1.2);
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * 0.14); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, r * 0.09); ctx.stroke();
    ctx.strokeStyle = light; ctx.lineWidth = Math.max(1, r * 0.035);
    ctx.beginPath(); ctx.moveTo(-r * 0.56, -r * 0.86); ctx.quadraticCurveTo(-r * 0.14, -r * 1.0, r * 0.3, -r * 0.9); ctx.stroke();
  } else if (style === 'ponytail') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.96, -r * 0.32);
    ctx.bezierCurveTo(-r * 0.96, -r * 0.96, -r * 0.4, -r * 1.14, r * 0.08, -r * 1.1);
    ctx.bezierCurveTo(r * 0.62, -r * 1.06, r * 0.98, -r * 0.78, r * 0.96, -r * 0.34);
    ctx.bezierCurveTo(r * 0.68, -r * 0.62, r * 0.2, -r * 0.76, -r * 0.24, -r * 0.62);
    ctx.quadraticCurveTo(-r * 0.62, -r * 0.46, -r * 0.82, -r * 0.08);
    ctx.quadraticCurveTo(-r * 0.94, -r * 0.16, -r * 0.96, -r * 0.32);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // tie at the back
    ctx.fillStyle = '#E0893C'; ctx.beginPath(); ctx.ellipse(r * 0.74, -r * 0.64, r * 0.12, r * 0.18, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * 0.035); ctx.stroke();
    ctx.strokeStyle = light; ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.beginPath(); ctx.moveTo(-r * 0.56, -r * 0.86); ctx.quadraticCurveTo(-r * 0.1, -r * 1.0, r * 0.34, -r * 0.9); ctx.stroke();
  } else if (style === 'topbun') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.94, -r * 0.34);
    ctx.bezierCurveTo(-r * 0.94, -r * 0.92, -r * 0.42, -r * 1.08, 0, -r * 1.06);
    ctx.bezierCurveTo(r * 0.42, -r * 1.08, r * 0.94, -r * 0.92, r * 0.94, -r * 0.34);
    // soft fringe
    ctx.quadraticCurveTo(r * 0.66, -r * 0.66, r * 0.3, -r * 0.66);
    ctx.quadraticCurveTo(r * 0.08, -r * 0.52, -r * 0.1, -r * 0.66);
    ctx.quadraticCurveTo(-r * 0.54, -r * 0.68, -r * 0.94, -r * 0.34);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = light; ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.beginPath(); ctx.moveTo(-r * 0.58, -r * 0.86); ctx.quadraticCurveTo(-r * 0.14, -r * 1.0, r * 0.34, -r * 0.88); ctx.stroke();
  } else if (style === 'pigtails') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.96, -r * 0.32);
    ctx.bezierCurveTo(-r * 0.96, -r * 0.96, -r * 0.42, -r * 1.12, 0, -r * 1.1);
    ctx.bezierCurveTo(r * 0.42, -r * 1.12, r * 0.96, -r * 0.96, r * 0.96, -r * 0.32);
    // straight fringe
    ctx.quadraticCurveTo(r * 0.62, -r * 0.52, 0, -r * 0.52);
    ctx.quadraticCurveTo(-r * 0.62, -r * 0.52, -r * 0.96, -r * 0.32);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // hair ties at both sides
    ctx.fillStyle = '#E0893C';
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(side * r * 0.84, -r * 0.34, r * 0.12, r * 0.16, side * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * 0.035); ctx.stroke();
    }
    ctx.strokeStyle = light; ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.86); ctx.quadraticCurveTo(-r * 0.12, -r * 0.98, r * 0.4, -r * 0.86); ctx.stroke();
  } else if (style === 'bob') {
    ctx.beginPath();
    ctx.moveTo(-r * 1.0, -r * 0.26);
    ctx.bezierCurveTo(-r * 1.0, -r * 0.98, -r * 0.4, -r * 1.14, 0, -r * 1.12);
    ctx.bezierCurveTo(r * 0.4, -r * 1.14, r * 1.0, -r * 0.98, r * 1.0, -r * 0.26);
    // forehead partly visible; cheeks-level ends flick outward
    ctx.bezierCurveTo(r * 0.88, -r * 0.62, r * 0.56, -r * 0.76, r * 0.2, -r * 0.7);
    ctx.quadraticCurveTo(-r * 0.32, -r * 0.66, -r * 0.74, -r * 0.42);
    ctx.quadraticCurveTo(-r * 0.9, -r * 0.34, -r * 1.0, -r * 0.26);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // cheek-level side ends flicking outward
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * 0.16); ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * r * 0.9, -r * 0.3); ctx.quadraticCurveTo(side * r * 1.02, r * 0.36, side * r * 1.16, r * 0.62); ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, r * 0.1); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * 0.16);
    }
    ctx.strokeStyle = light; ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.86); ctx.quadraticCurveTo(-r * 0.12, -r * 0.98, r * 0.4, -r * 0.86); ctx.stroke();
  }
  ctx.restore();
}

function drawHairBackTufts(ctx, r, color) {
  ctx.save();
  ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.4, r * 0.045); ctx.lineJoin = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * r * 0.78, -r * 0.12);
    ctx.quadraticCurveTo(side * r * 1.06, r * 0.02, side * r * 0.98, r * 0.26);
    ctx.quadraticCurveTo(side * r * 0.82, r * 0.3, side * r * 0.72, r * 0.12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawHeadwear(ctx, r, look) {
  const acc = look.accessory;
  ctx.save();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, r * 0.05); ctx.lineJoin = 'round';
  if (acc === 'hat') {
    // Hats sit only on top of the head.
    ctx.fillStyle = '#B8773C';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.86, r * 1.18, r * 0.16, -0.04, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.58, -r * 0.9); ctx.quadraticCurveTo(-r * 0.46, -r * 1.38, r * 0.06, -r * 1.4); ctx.quadraticCurveTo(r * 0.54, -r * 1.36, r * 0.58, -r * 0.9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.56, -r * 0.98); ctx.quadraticCurveTo(0, -r * 0.86, r * 0.56, -r * 0.98); ctx.stroke();
  } else if (acc === 'cap') {
    ctx.fillStyle = '#3D6FA3';
    ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.82); ctx.quadraticCurveTo(-r * 0.5, -r * 1.32, r * 0.06, -r * 1.32); ctx.quadraticCurveTo(r * 0.54, -r * 1.3, r * 0.62, -r * 0.84); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.68, -r * 0.86); ctx.quadraticCurveTo(-r * 1.22, -r * 0.8, -r * 1.18, -r * 0.66); ctx.quadraticCurveTo(-r * 0.9, -r * 0.72, -r * 0.64, -r * 0.72); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (acc === 'glasses') {
    const gy = r * 0.14;
    ctx.lineWidth = Math.max(1.4, r * 0.045);
    for (const cx of [r * 0.33, r * 0.72]) { ctx.beginPath(); ctx.ellipse(cx, gy, r * 0.235, r * 0.195, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(r * 0.56, gy - r * 0.02); ctx.quadraticCurveTo(r * 0.62, gy - r * 0.07, r * 0.66, gy - r * 0.02); ctx.stroke();
  }
  ctx.restore();
}

function drawFacialHair(ctx, r, look) {
  if (!look.facialHair) return;
  ctx.save();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.4, r * 0.045); ctx.lineJoin = 'round';
  ctx.fillStyle = look.facialHairColor || look.hairColor;
  const my = r * 0.45;
  if (look.facialHair === 'mustache') {
    ctx.beginPath(); ctx.moveTo(r * 0.25, my - r * 0.02); ctx.quadraticCurveTo(r * 0.5, my - r * 0.12, r * 0.82, my - r * 0.02);
    ctx.quadraticCurveTo(r * 0.84, my + r * 0.11, r * 0.66, my + r * 0.08); ctx.quadraticCurveTo(r * 0.5, my + r * 0.02, r * 0.28, my + r * 0.08);
    ctx.quadraticCurveTo(r * 0.17, my + r * 0.04, r * 0.25, my - r * 0.02); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (look.facialHair === 'beard') {
    ctx.beginPath(); ctx.moveTo(-r * 0.68, r * 0.3); ctx.quadraticCurveTo(-r * 0.58, r * 0.92, r * 0.04, r * 0.97); ctx.quadraticCurveTo(r * 0.66, r * 0.9, r * 0.82, r * 0.3);
    ctx.quadraticCurveTo(r * 0.48, r * 0.54, r * 0.1, r * 0.5); ctx.quadraticCurveTo(-r * 0.38, r * 0.54, -r * 0.68, r * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawLeg(ctx, a, b, c, color, legW, shoeColor, footDir, outlineW) {
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y);
  ctx.lineWidth = legW; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(c.x + (footDir || 1) * legW * 1.0, c.y + legW * 0.3, legW * 1.9, legW * 0.85, 0, 0, Math.PI * 2);
  ctx.fillStyle = shoeColor || '#2B2B33'; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, outlineW * 0.6); ctx.stroke();
}

function drawMitten(ctx, p, elbow, shape, color, tc, outlineW, H, handStyle) {
  const r = H * (skeleton.RIG.handRadius || 0.043);
  const dx = elbow ? p.x - elbow.x : 0, dy = elbow ? p.y - elbow.y : -1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len, px = -uy, py = ux;
  if (handStyle !== 'fingers') {
    // Rounded mitten with thumb.
    const tx = p.x + px * r * 0.78 + ux * r * 0.1, ty = p.y + py * r * 0.78 + uy * r * 0.1;
    strokeChain(ctx, [{ x: p.x + px * r * 0.34, y: p.y + py * r * 0.34 }, { x: tx, y: ty }], r * 0.6, color, tc.outline || INK, outlineW * 0.55, 0, 0);
    drawJoint(ctx, p, shape === 'open' ? r * 1.08 : r, color, tc.outline || INK, outlineW * 0.6);
    return;
  }
  const radius = shape === 'open' ? r * 1.12 : shape === 'fist' ? r * 1.04 : r;
  drawJoint(ctx, p, radius, color, tc.outline || INK, outlineW * 0.6);
  const tx = p.x + px * r * 0.85 - ux * r * 0.25, ty = p.y + py * r * 0.85 - uy * r * 0.25;
  strokeChain(ctx, [{ x: p.x + px * r * 0.25, y: p.y + py * r * 0.25 }, { x: tx, y: ty }], r * 0.6, color, tc.outline || INK, outlineW * 0.5, 0, 0);
  if (shape === 'point') strokeChain(ctx, [{ x: p.x + ux * r * 0.4, y: p.y + uy * r * 0.4 }, { x: p.x + ux * r * 2.1, y: p.y + uy * r * 2.1 }], r * 0.5, color, tc.outline || INK, outlineW * 0.5, 0, 0);
  else if (shape === 'open') {
    for (const s of [-0.55, 0, 0.55]) {
      const fx = ux * 0.94 + px * s, fy = uy * 0.94 + py * s, fl = Math.hypot(fx, fy) || 1;
      strokeChain(ctx, [{ x: p.x + (fx / fl) * r * 0.55, y: p.y + (fy / fl) * r * 0.55 }, { x: p.x + (fx / fl) * r * 1.75, y: p.y + (fy / fl) * r * 1.75 }], r * 0.4, color, tc.outline || INK, outlineW * 0.5, 0, 0);
    }
  }
}

function armSleeveMode(style) {
  if (style === 'tee' || style === 'pinafore') return 'short';
  if (style === 'vest') return 'under';
  return 'long';
}

function drawTorso(ctx, j, look, H, facing, outlineW, detailW) {
  const clothing = look.clothing;
  const style = clothing.style;
  const top = clothing.top, under = clothing.under || '#F3E7CF';
  const shade = util.mixHex(top, '#000000', 0.18);
  const px = j.pelvis.x, py = j.pelvis.y, cx = j.chest.x, cy = j.chest.y, nx = j.neck.x;
  const shoulderW = H * 0.078, waistW = H * 0.06;
  const topY = cy - H * 0.012;
  const bottomY = py + H * (style === 'coat' || style === 'pinafore' ? 0.055 : 0.035);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(px - facing * waistW, py);
  ctx.quadraticCurveTo(cx - facing * shoulderW * 1.06, cy + H * 0.01, nx - facing * shoulderW * 0.72, topY);
  ctx.quadraticCurveTo(nx, topY - H * 0.012, nx + facing * shoulderW * 0.72, topY);
  ctx.quadraticCurveTo(cx + facing * shoulderW * 1.06, cy + H * 0.01, px + facing * waistW, py);
  if (style === 'coat' || style === 'pinafore') {
    ctx.lineTo(px + facing * waistW * 1.34, bottomY);
    ctx.quadraticCurveTo(px, bottomY + H * 0.018, px - facing * waistW * 1.34, bottomY);
  } else {
    ctx.lineTo(px - facing * waistW * 0.93, bottomY);
    ctx.quadraticCurveTo(px, bottomY + H * 0.014, px + facing * waistW * 0.93, bottomY);
  }
  ctx.closePath();
  ctx.fillStyle = top; ctx.fill();
  ctx.lineWidth = outlineW; ctx.strokeStyle = INK; ctx.stroke();
  ctx.save(); ctx.clip();
  // one shade step on the side away from the light
  ctx.fillStyle = shade;
  ctx.beginPath(); ctx.moveTo(cx + facing * shoulderW * 0.28, topY - 4); ctx.lineTo(cx + facing * shoulderW * 1.2, topY - 4); ctx.lineTo(px + facing * waistW * 1.6, bottomY + 12); ctx.lineTo(px + facing * waistW * 0.15, bottomY + 12); ctx.closePath(); ctx.fill();
  // simple flat pattern
  if (clothing.pattern === 'stripe') {
    ctx.strokeStyle = util.rgba('#FFFFFF', 0.35); ctx.lineWidth = Math.max(2, H * 0.008);
    for (let y = cy - H * 0.1; y < bottomY; y += H * 0.048) { ctx.beginPath(); ctx.moveTo(px - H * 0.12, y); ctx.lineTo(px + H * 0.12, y); ctx.stroke(); }
  } else if (clothing.pattern === 'dots') {
    ctx.fillStyle = util.rgba('#FFFFFF', 0.32);
    for (let yy = cy - H * 0.12; yy < bottomY; yy += H * 0.055) for (let xx = -2; xx <= 2; xx++) { ctx.beginPath(); ctx.arc(px + xx * H * 0.04 + ((Math.round(yy / 5) % 2) ? H * 0.02 : 0), yy, H * 0.008, 0, Math.PI * 2); ctx.fill(); }
  } else if (clothing.pattern === 'plaid') {
    ctx.strokeStyle = util.rgba('#FFFFFF', 0.26); ctx.lineWidth = Math.max(1.5, H * 0.006);
    for (let y = cy - H * 0.1; y < bottomY; y += H * 0.052) { ctx.beginPath(); ctx.moveTo(px - H * 0.13, y); ctx.lineTo(px + H * 0.13, y); ctx.stroke(); }
    for (let x = -3; x <= 3; x++) { ctx.beginPath(); ctx.moveTo(px + x * H * 0.032, cy - H * 0.15); ctx.lineTo(px + x * H * 0.032, bottomY); ctx.stroke(); }
  }
  // folds
  ctx.strokeStyle = util.rgba(INK, 0.22); ctx.lineWidth = detailW * 0.8;
  for (let i = 0; i < 2; i++) { const fy = py - H * (0.04 + i * 0.06); ctx.beginPath(); ctx.moveTo(cx - facing * waistW * 0.3, fy); ctx.quadraticCurveTo(cx + facing * waistW * 0.1, fy + H * 0.012, cx + facing * waistW * 0.5, fy - H * 0.004); ctx.stroke(); }
  ctx.restore();

  // neckline / lapels / tie / buttons / belt / pinafore bib
  if (style === 'suit' || style === 'jacket' || style === 'coat' || style === 'cardigan' || style === 'vest' || style === 'uniform') {
    ctx.beginPath(); ctx.moveTo(nx - facing * shoulderW * 0.3, topY + 2); ctx.lineTo(cx, cy + H * 0.022); ctx.lineTo(nx + facing * shoulderW * 0.3, topY + 2); ctx.closePath();
    ctx.fillStyle = under; ctx.fill(); ctx.lineWidth = detailW * 0.8; ctx.strokeStyle = INK; ctx.stroke();
    if (style === 'suit' || style === 'jacket' || style === 'coat') {
      ctx.strokeStyle = INK; ctx.lineWidth = detailW;
      ctx.beginPath(); ctx.moveTo(nx - facing * shoulderW * 0.34, topY + 2); ctx.lineTo(cx - facing * H * 0.004, cy + H * 0.016); ctx.lineTo(cx - facing * H * 0.03, cy + H * 0.055); ctx.moveTo(nx + facing * shoulderW * 0.34, topY + 2); ctx.lineTo(cx + facing * H * 0.004, cy + H * 0.016); ctx.lineTo(cx + facing * H * 0.026, cy + H * 0.05); ctx.stroke();
    }
    if (style === 'suit' && clothing.tie) {
      ctx.fillStyle = clothing.tie; ctx.beginPath(); ctx.moveTo(cx - facing * H * 0.01, cy + H * 0.012); ctx.lineTo(cx + facing * H * 0.01, cy + H * 0.012); ctx.lineTo(cx + facing * H * 0.017, cy + H * 0.1); ctx.lineTo(cx, cy + H * 0.118); ctx.lineTo(cx - facing * H * 0.017, cy + H * 0.1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = detailW * 0.7; ctx.stroke();
    }
    if (style === 'cardigan' || style === 'vest' || style === 'jacket') {
      ctx.strokeStyle = INK; ctx.lineWidth = detailW;
      ctx.beginPath(); ctx.moveTo(cx, cy + H * 0.015); ctx.lineTo(cx + facing * H * 0.003, bottomY - H * 0.02); ctx.stroke();
      ctx.fillStyle = INK;
      for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(cx + facing * H * 0.018, cy + H * (0.05 + i * 0.05), Math.max(1.1, H * 0.005), 0, Math.PI * 2); ctx.fill(); }
    }
    if (style === 'uniform') {
      ctx.strokeStyle = INK; ctx.lineWidth = detailW;
      ctx.beginPath(); ctx.moveTo(cx - facing * shoulderW * 0.5, cy - H * 0.02); ctx.lineTo(cx + facing * shoulderW * 0.2, cy - H * 0.02); ctx.stroke();
    }
  } else if (style === 'pinafore') {
    ctx.beginPath(); ctx.moveTo(px - facing * waistW * 0.9, py - H * 0.075); ctx.lineTo(px + facing * waistW * 0.9, py - H * 0.075); ctx.lineTo(px + facing * waistW * 1.34, bottomY); ctx.quadraticCurveTo(px, bottomY + H * 0.018, px - facing * waistW * 1.34, bottomY); ctx.closePath();
    ctx.fillStyle = top; ctx.fill(); ctx.lineWidth = outlineW * 0.8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(nx - facing * shoulderW * 0.36, topY + 1); ctx.lineTo(px - facing * waistW * 0.8, py - H * 0.075); ctx.moveTo(nx + facing * shoulderW * 0.36, topY + 1); ctx.lineTo(px + facing * waistW * 0.8, py - H * 0.075); ctx.lineWidth = outlineW * 0.8; ctx.stroke();
  } else if (style === 'shirt' || style === 'tee' || style === 'sweater') {
    if (style === 'shirt') { ctx.strokeStyle = INK; ctx.lineWidth = detailW; ctx.beginPath(); ctx.moveTo(cx, cy + H * 0.01); ctx.lineTo(cx + facing * H * 0.002, bottomY - H * 0.015); ctx.stroke(); }
    if (style === 'sweater') { ctx.beginPath(); ctx.moveTo(nx - facing * shoulderW * 0.42, topY + 2); ctx.quadraticCurveTo(nx, topY + H * 0.035, nx + facing * shoulderW * 0.42, topY + 2); ctx.strokeStyle = INK; ctx.lineWidth = detailW; ctx.stroke(); }
  }
  // waistline / belt
  if (['suit', 'shirt', 'cardigan', 'uniform', 'pinafore', 'coat'].includes(style)) {
    ctx.strokeStyle = INK; ctx.lineWidth = detailW * 0.9;
    ctx.beginPath(); ctx.moveTo(px - facing * waistW * 0.9, py - H * 0.012); ctx.lineTo(px + facing * waistW * 0.9, py - H * 0.012); ctx.stroke();
  }
  ctx.restore();
}

function drawCharacter(ctx, state, theme, options) {
  const opts = options || {};
  const solved = opts.solved || skeleton.solveSkeleton(state);
  const cast = state.cast || castLib.resolve(state.castId, state.name, state.id);
  if (!state.cast) state = Object.assign({}, state, { cast });
  const look = outfits.resolveAppearance(cast, state);
  const isZombie = state.variant === 'zombie';
  const isShadow = state.variant === 'shadow';
  const H = solved.H;
  const time = opts.time || 0;
  const seed = (state.seed || 0) + (opts.seed || 0);
  const j = solved.joints;
  const facing = solved.facing;
  const handStyle = state.handStyle || canon.DEFAULT_HAND_STYLE;
  const legW = Math.max(2.4, H * LINE_STYLE.legRatio * LINE_STYLE.scale);
  const armW = Math.max(3.2, H * LINE_STYLE.armRatio * LINE_STYLE.scale);
  const outlineW = Math.max(1.8, H * LINE_STYLE.outlineRatio * LINE_STYLE.scale);
  const headOutlineW = Math.max(2.1, H * LINE_STYLE.headOutlineRatio * LINE_STYLE.scale);
  const detailW = Math.max(1.2, H * LINE_STYLE.detailRatio * LINE_STYLE.scale);
  const wobble = (theme && theme.line && theme.line.technique === 'hand_drawn' ? (theme.line.wobble || 1) : 0) * (H / 360) * LINE_STYLE.wobbleScale;
  const clothing = look.clothing;
  const skin = isZombie ? '#D5E2D0' : (isShadow ? '#141B2A' : '#FFFFFF');
  const skinShade = isZombie ? '#A8BFAF' : (isShadow ? '#0B101B' : '#E8E9EC');
  const skinLight = isZombie ? '#EEF7E8' : (isShadow ? '#1C2638' : '#FFFFFF');
  const hairLook = Object.assign({}, look, { hair: look.hair, hairColor: isZombie ? '#4B5C50' : (isShadow ? '#05070D' : look.hairColor), facialHair: look.facialHair, facialHairColor: look.facialHairColor, accessory: isShadow ? null : look.accessory });
  if (isZombie) { clothing.top = '#7C9586'; clothing.under = '#A7BCAF'; clothing.shoes = '#3E4D44'; }
  if (isShadow) { clothing.top = '#070B14'; clothing.under = '#0D1422'; clothing.shoes = '#04060B'; }

  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (state.visible === false) { ctx.restore(); return solved; }

  const light = opts.lighting || lighting.resolveLight(theme, null);
  const shadowOpacity = (theme && theme.effects && theme.effects.shadowAlpha) ? theme.effects.shadowAlpha : (light.shadowOpacity || 0.3);
  lighting.drawContactShadow(ctx, { x: state.x, groundY: state.groundY === undefined ? state.y : state.groundY, height: H, airborne: state.airborne || 0, opacity: Math.min(0.38, Math.max(0.22, shadowOpacity)), moving: state.moving, color: '#000000' });

  const style = clothing.style;
  const sleeveMode = armSleeveMode(style);
  const sleeveColor = (back) => sleeveMode === 'short' ? clothing.top : sleeveMode === 'under' ? (clothing.under || '#F3E7CF') : (back ? util.mixHex(clothing.top, '#000000', 0.12) : clothing.top);
  const drawArm = (a, b, c, handShape, back) => {
    const col = sleeveColor(back);
    if (sleeveMode === 'short') {
      const mid = { x: util.lerp(a.x, b.x, 0.72), y: util.lerp(a.y, b.y, 0.72) };
      strokeChain(ctx, [a, mid], armW, col, INK, outlineW, wobble, seed + (back ? 1 : 5));
      strokeChain(ctx, [mid, b, c], armW * 0.7, skin, INK, outlineW * 0.85, wobble, seed + (back ? 2 : 6));
    } else {
      const wrist = { x: util.lerp(b.x, c.x, 0.8), y: util.lerp(b.y, c.y, 0.8) };
      strokeChain(ctx, [a, b, wrist], armW, col, INK, outlineW, wobble, seed + (back ? 1 : 5));
      strokeChain(ctx, [wrist, c], armW * 0.42, skin, INK, outlineW * 0.55, 0, seed);
    }
    drawMitten(ctx, c, b, handShape || 'relaxed', skin, { outline: INK }, outlineW, H, handStyle);
  };

  drawArm(j.shoulderB, j.elbowB, j.handB, state.handBShape || 'relaxed', true);
  drawLeg(ctx, j.hipB, j.kneeB, j.ankleB, isShadow ? '#04060B' : '#15171E', legW, clothing.shoes, facing, outlineW);
  drawTorso(ctx, j, look, H, facing, outlineW, detailW);
  // Visible neck: skin column between chest and head (short, clearly readable).
  const neckTop = { x: j.head.x, y: j.head.y + solved.head.r * 0.35 };
  strokeChain(ctx, [j.neck, neckTop], H * 0.032, skin, INK, outlineW * 0.75, 0, seed);
  drawLeg(ctx, j.hipF, j.kneeF, j.ankleF, isShadow ? '#060911' : '#181A22', legW * 1.04, clothing.shoes, facing, outlineW);
  drawArm(j.shoulderF, j.elbowF, j.handF, state.handFShape || 'relaxed', false);

  if (look.accessories && look.accessories.bag) {
    const bx = j.chest.x - facing * H * 0.085, by = j.pelvis.y - H * 0.015;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(time * 2.2 + seed) * 0.03);
    util.roundedRect(ctx, -H * 0.04, -H * 0.015, H * 0.08, H * 0.105, H * 0.018);
    ctx.fillStyle = clothing.under || '#C98F66'; ctx.fill(); ctx.lineWidth = outlineW * 0.8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }

  const head = solved.head, r = head.r;
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.scale(facing, 1);
  if (head.angle) ctx.rotate(head.angle);
  const hairOn = styleSettings.hairEnabled();
  if (hairOn) drawHairBack(ctx, r, hairLook, time, seed);

  const lightFromLeft = (light.key && light.key.x <= 0);
  const gx0 = lightFromLeft ? -r * 0.4 : r * 0.4;
  const grad = ctx.createLinearGradient(gx0, -r * 0.4, -gx0, r * 0.55);
  grad.addColorStop(0, skinLight);
  grad.addColorStop(0.55, skin);
  grad.addColorStop(1, skinShade);
  headPath(ctx, r);
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = headOutlineW; ctx.strokeStyle = INK; ctx.stroke();

  if (hairOn) drawHairFront(ctx, r, hairLook, time, seed);
  drawFacialHair(ctx, r, hairLook);
  drawHeadwear(ctx, r, hairLook);
  ctx.restore();

  const faceSolved = { H: solved.H, facing, head: { x: 0, y: 0, r, angle: 0 } };
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.scale(facing, 1);
  if (head.angle) ctx.rotate(head.angle);
  drawFace(ctx, faceSolved, state.expression || 'neutral', theme, state, time, { head: skin });
  ctx.restore();

  ctx.restore();
  return solved;
}

module.exports = { drawCharacter, drawFace, colors, adaptiveRules, drawMitten, headPath, INK, CREAM };
