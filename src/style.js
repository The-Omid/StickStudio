'use strict';

const math = require('./math');

const DEFAULT_STYLE = {
  colorMode: 'studio',
  background: '#0b0e14',
  backgroundGlow: '#1b2330',
  body: '#ece6da',
  head: '#ffffff',
  eyes: '#0f576b',
  outline: '#0a0d13',
  joints: null,
  nodeColors: null,
  groundShadow: true,
  padding: 0.12,
  maxPixelRatio: 2,
  shadowColor: 'rgba(0, 0, 0, 0.45)'
};

function createStyle(overrides) {
  const style = Object.assign({}, DEFAULT_STYLE, overrides || {});
  style.nodeColors = overrides && overrides.nodeColors
    ? Object.assign({}, overrides.nodeColors)
    : {};
  return style;
}

function parseHex(hex) {
  if (Array.isArray(hex)) return hex.slice(0, 3).map((value) => math.clamp(value, 0, 255));
  if (typeof hex !== 'string') return [255, 255, 255];

  let value = hex.trim();
  if (value[0] === '#') value = value.slice(1);

  if (value.length === 3) {
    value = value.split('').map((char) => char + char).join('');
  }

  if (value.length === 8) value = value.slice(0, 6);

  if (!/^[0-9a-fA-F]{6}$/.test(value)) return [255, 255, 255];

  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16)
  ];
}

function mixRgb(a, b, t) {
  const amount = math.clamp(t, 0, 1);
  return [
    a[0] + (b[0] - a[0]) * amount,
    a[1] + (b[1] - a[1]) * amount,
    a[2] + (b[2] - a[2]) * amount
  ];
}

function shade(rgb, amount) {
  if (amount >= 0) {
    return mixRgb(rgb, [255, 255, 255], amount);
  }
  return mixRgb(rgb, [0, 0, 0], -amount);
}

function rgba(rgb, alpha) {
  const a = alpha === undefined ? 1 : math.clamp(alpha, 0, 1);
  return 'rgba(' +
    Math.round(rgb[0]) + ',' +
    Math.round(rgb[1]) + ',' +
    Math.round(rgb[2]) + ',' +
    a + ')';
}

function isFaceNode(node) {
  const name = (node.name || '').toLowerCase();
  return name.indexOf('eye') !== -1 || name === 'mouth';
}

function isHeadNode(node) {
  if (node.invert) return false;
  return (node.name || '').toLowerCase() === 'head';
}

function resolveBaseColor(node, style) {
  const nodeColors = style.nodeColors || {};
  if (nodeColors[node.id]) {
    return parseHex(nodeColors[node.id]);
  }

  if (style.colorMode === 'model') {
    let color = parseHex(node.color || '#ffffff');
    const keyframe = node.keyframe || {};
    if (keyframe.MIX_COLOR && keyframe.MIX_PERCENT !== undefined) {
      color = mixRgb(color, parseHex(keyframe.MIX_COLOR), keyframe.MIX_PERCENT);
    }
    return color;
  }

  if (node.invert) return parseHex(style.outline);
  if (isFaceNode(node)) return parseHex(style.eyes);
  if (isHeadNode(node)) return parseHex(style.head);
  if (node.isJoint) return parseHex(style.joints || style.body);
  return parseHex(style.body);
}

function resolveNodeStyle(node, style) {
  const color = resolveBaseColor(node, style);
  const isOutline = Boolean(node.invert);
  const alpha = math.clamp(node.alpha === undefined ? 1 : node.alpha, 0, 1);

  return {
    color: color,
    alpha: alpha,
    isOutline: isOutline,
    isFace: isFaceNode(node),
    isHead: isHeadNode(node),
    isJoint: Boolean(node.isJoint),
    flat: isOutline || node.flat === true
  };
}

module.exports = {
  DEFAULT_STYLE,
  createStyle,
  parseHex,
  mixRgb,
  shade,
  rgba,
  resolveBaseColor,
  resolveNodeStyle
};
