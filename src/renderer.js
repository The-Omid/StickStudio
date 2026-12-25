'use strict';

const math = require('./math');
const styleModule = require('./style');
const { SPHERE_RADIUS, CYLINDER_RADIUS, CYLINDER_LENGTH } = require('./miobject');

const LIGHT_DIRECTION = normalize2(-0.45, -0.89);

function normalize2(x, y) {
  const length = Math.hypot(x, y) || 1;
  return [x / length, y / length];
}

function layerFor(node, nodeStyle) {
  if (nodeStyle.isOutline) return -100;
  if (nodeStyle.isFace) return 60;
  if (nodeStyle.isHead) return 50;
  if (nodeStyle.isJoint) return 10;
  return 0;
}

function createRenderer(canvas, scene, options) {
  const settings = options || {};

  if (typeof canvas === 'string') {
    canvas = document.querySelector(canvas);
  }
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new Error('createRenderer: a canvas element is required');
  }

  const ctx = canvas.getContext('2d');
  const style = styleModule.createStyle(settings.style);

  let width = 1;
  let height = 1;
  let pixelRatio = 1;
  let frameRequest = 0;
  let destroyed = false;

  const camera = {
    scale: 1,
    centerX: 0,
    centerZ: 0,
    width: 1,
    height: 1
  };

  function fitCamera() {
    const bounds = scene.bounds;
    const worldWidth = Math.max(bounds.maxX - bounds.minX, 0.0001);
    const worldHeight = Math.max(bounds.maxZ - bounds.minZ, 0.0001);
    const padding = Math.min(width, height) * style.padding;
    const availableWidth = Math.max(1, width - padding * 2);
    const availableHeight = Math.max(1, height - padding * 2);

    camera.scale = Math.min(availableWidth / worldWidth, availableHeight / worldHeight);
    camera.centerX = (bounds.minX + bounds.maxX) / 2;
    camera.centerZ = (bounds.minZ + bounds.maxZ) / 2;
    camera.width = width;
    camera.height = height;
  }

  function project(x, z) {
    return [
      width / 2 + (x - camera.centerX) * camera.scale,
      height / 2 - (z - camera.centerZ) * camera.scale
    ];
  }

  function resize() {
    if (destroyed) return;

    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width || canvas.clientWidth || window.innerWidth || 1));
    height = Math.max(1, Math.round(rect.height || canvas.clientHeight || window.innerHeight || 1));

    const ratio = window.devicePixelRatio || 1;
    pixelRatio = Math.min(ratio, style.maxPixelRatio || 2);

    const backingWidth = Math.max(1, Math.round(width * pixelRatio));
    const backingHeight = Math.max(1, Math.round(height * pixelRatio));

    if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
      canvas.width = backingWidth;
      canvas.height = backingHeight;
    }

    fitCamera();
  }

  function buildItems() {
    const items = [];

    for (const node of scene.nodes) {
      if (!node.renderable || node.hide) continue;

      const nodeStyle = styleModule.resolveNodeStyle(node, style);
      if (nodeStyle.alpha <= 0.001) continue;

      const m = node.world;
      const layer = layerFor(node, nodeStyle);

      if (node.shape === 'sphere') {
        const center = [m[12], m[13], m[14]];
        const screen = project(center[0], center[2]);
        const radiusX = SPHERE_RADIUS * Math.hypot(m[0], m[4], m[8]) * camera.scale;
        const radiusY = SPHERE_RADIUS * Math.hypot(m[2], m[6], m[10]) * camera.scale;

        if (radiusX < 0.05 || radiusY < 0.05) continue;

        items.push({
          kind: 'sphere',
          node: node,
          nodeStyle: nodeStyle,
          x: screen[0],
          y: screen[1],
          radiusX: radiusX,
          radiusY: radiusY,
          depth: center[1],
          layer: layer,
          order: node.order
        });
        continue;
      }

      if (node.shape === 'cylinder') {
        const startWorld = math.transformPoint(m, [0, 0, 0]);
        const endWorld = math.transformPoint(m, [0, 0, -CYLINDER_LENGTH]);
        const start = project(startWorld[0], startWorld[2]);
        const end = project(endWorld[0], endWorld[2]);

        const dx = end[0] - start[0];
        const dy = end[1] - start[1];
        const length = Math.hypot(dx, dy);

        const normalX = length > 0.0001 ? -dy / length : 1;
        const normalY = length > 0.0001 ? dx / length : 0;

        const localXAxis = [
          CYLINDER_RADIUS * m[0] * camera.scale,
          -CYLINDER_RADIUS * m[2] * camera.scale
        ];
        const localYAxis = [
          CYLINDER_RADIUS * m[4] * camera.scale,
          -CYLINDER_RADIUS * m[6] * camera.scale
        ];

        const alongX = localXAxis[0] * normalX + localXAxis[1] * normalY;
        const alongY = localYAxis[0] * normalX + localYAxis[1] * normalY;
        const radius = Math.hypot(alongX, alongY);

        if (radius < 0.05 && length < 0.05) continue;

        items.push({
          kind: 'cylinder',
          node: node,
          nodeStyle: nodeStyle,
          start: start,
          end: end,
          radius: radius,
          length: length,
          normalX: normalX,
          normalY: normalY,
          depth: (startWorld[1] + endWorld[1]) / 2,
          layer: layer,
          order: node.order
        });
      }
    }

    items.sort((a, b) => {
      if (a.nodeStyle.isOutline !== b.nodeStyle.isOutline) {
        return a.nodeStyle.isOutline ? -1 : 1;
      }
      if (Math.abs(a.depth - b.depth) > 0.05) return a.depth - b.depth;
      if (a.layer !== b.layer) return a.layer - b.layer;
      return a.order - b.order;
    });

    return items;
  }

  function drawBackground() {
    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.36,
      0,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    glow.addColorStop(0, style.backgroundGlow);
    glow.addColorStop(1, style.background);

    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  function drawGroundShadow() {
    if (!style.groundShadow) return;

    const bounds = scene.bounds;
    const centerWorldX = (bounds.minX + bounds.maxX) / 2;
    const center = project(centerWorldX, bounds.minZ - 0.15);
    const radius = Math.max(20, ((bounds.maxX - bounds.minX) / 2) * camera.scale * 0.52);
    const flatten = 0.14;

    ctx.save();
    ctx.translate(center[0], center[1]);
    ctx.scale(1, flatten);

    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    gradient.addColorStop(0, style.shadowColor);
    gradient.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function fillSphere(item) {
    const color = item.nodeStyle.color;
    const x = item.x;
    const y = item.y;
    const rx = item.radiusX;
    const ry = item.radiusY;

    ctx.save();
    ctx.globalAlpha = item.nodeStyle.alpha;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);

    if (item.nodeStyle.flat) {
      ctx.fillStyle = styleModule.rgba(color, 1);
      ctx.fill();
      ctx.restore();
      return;
    }

    const highlight = styleModule.shade(color, 0.44);
    const base = styleModule.rgba(color, 1);
    const mid = styleModule.rgba(styleModule.shade(color, -0.16), 1);
    const edge = styleModule.rgba(styleModule.shade(color, -0.5), 1);

    const gradient = ctx.createRadialGradient(
      x - rx * 0.34,
      y - ry * 0.42,
      Math.min(rx, ry) * 0.04,
      x - rx * 0.08,
      y - ry * 0.1,
      Math.max(rx, ry) * 1.16
    );
    gradient.addColorStop(0, styleModule.rgba(highlight, 1));
    gradient.addColorStop(0.34, base);
    gradient.addColorStop(0.72, mid);
    gradient.addColorStop(1, edge);

    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.restore();
  }

  function fillCylinder(item) {
    const color = item.nodeStyle.color;
    const start = item.start;
    const end = item.end;
    const radius = item.radius;
    const nx = item.normalX;
    const ny = item.normalY;

    const midX = (start[0] + end[0]) / 2;
    const midY = (start[1] + end[1]) / 2;
    const facing = nx * LIGHT_DIRECTION[0] + ny * LIGHT_DIRECTION[1];
    const sign = facing >= 0 ? 1 : -1;
    const lightX = midX + nx * radius * sign;
    const lightY = midY + ny * radius * sign;
    const darkX = midX - nx * radius * sign;
    const darkY = midY - ny * radius * sign;

    let fillStyle;
    if (item.nodeStyle.flat) {
      fillStyle = styleModule.rgba(color, 1);
    } else {
      const gradient = ctx.createLinearGradient(lightX, lightY, darkX, darkY);
      gradient.addColorStop(0, styleModule.rgba(styleModule.shade(color, 0.06), 1));
      gradient.addColorStop(0.2, styleModule.rgba(styleModule.shade(color, 0.42), 1));
      gradient.addColorStop(0.48, styleModule.rgba(color, 1));
      gradient.addColorStop(0.8, styleModule.rgba(styleModule.shade(color, -0.22), 1));
      gradient.addColorStop(1, styleModule.rgba(styleModule.shade(color, -0.52), 1));
      fillStyle = gradient;
    }

    ctx.save();
    ctx.globalAlpha = item.nodeStyle.alpha;
    ctx.fillStyle = fillStyle;

    const sx = nx * radius;
    const sy = ny * radius;

    ctx.beginPath();
    ctx.moveTo(start[0] + sx, start[1] + sy);
    ctx.lineTo(end[0] + sx, end[1] + sy);
    ctx.lineTo(end[0] - sx, end[1] - sy);
    ctx.lineTo(start[0] - sx, start[1] - sy);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(start[0], start[1], radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(end[0], end[1], radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    if (destroyed) return;

    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    drawBackground();
    drawGroundShadow();

    const items = buildItems();
    for (const item of items) {
      if (item.kind === 'sphere') fillSphere(item);
      else fillCylinder(item);
    }
  }

  function requestRender() {
    if (destroyed || frameRequest) return;
    frameRequest = requestAnimationFrame(() => {
      frameRequest = 0;
      render();
    });
  }

  function handleResize() {
    resize();
    requestRender();
  }

  let resizeObserver = null;

  if (typeof window !== 'undefined') {
    window.addEventListener('resize', handleResize);
  }
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);
  }

  resize();

  const renderer = {
    canvas: canvas,
    ctx: ctx,
    scene: scene,
    style: style,
    camera: camera,
    resize: resize,
    fit: fitCamera,
    render: render,
    requestRender: requestRender,
    setStyle: function (overrides) {
      const next = styleModule.createStyle(Object.assign({}, style, overrides || {}));
      Object.keys(style).forEach((key) => { delete style[key]; });
      Object.assign(style, next);
      fitCamera();
      render();
    },
    project: project,
    destroy: function () {
      destroyed = true;
      if (frameRequest) cancelAnimationFrame(frameRequest);
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', handleResize);
      }
      if (resizeObserver) resizeObserver.disconnect();
    }
  };

  return renderer;
}

module.exports = {
  createRenderer
};
