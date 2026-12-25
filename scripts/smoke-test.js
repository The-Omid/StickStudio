'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const modelText = fs.readFileSync(path.join(root, 'assets', 'Stickman.miobject'), 'utf8');
const StickStudio = require(path.join(root, 'dist', 'stickstudio.js'));

function createContext() {
  const gradient = { addColorStop: function () {} };
  return {
    setTransform: function () {},
    clearRect: function () {},
    fillRect: function () {},
    save: function () {},
    restore: function () {},
    translate: function () {},
    scale: function () {},
    beginPath: function () {},
    closePath: function () {},
    moveTo: function () {},
    lineTo: function () {},
    arc: function () {},
    ellipse: function () {},
    fill: function () {},
    createRadialGradient: function () { return gradient; },
    createLinearGradient: function () { return gradient; }
  };
}

function createCanvas() {
  const context = createContext();
  return {
    width: 0,
    height: 0,
    clientWidth: 1280,
    clientHeight: 800,
    getContext: function () { return context; },
    getBoundingClientRect: function () {
      return { width: 1280, height: 800, left: 0, top: 0 };
    }
  };
}

async function main() {
  const model = StickStudio.parseMiobject(modelText);
  const scene = StickStudio.createScene(model);

  assert.strictEqual(scene.nodes.length, model.timelines.length);
  assert.strictEqual(scene.nodes.filter((node) => node.renderable).length, 26);
  assert.ok(scene.bounds.minZ < 1, 'model should stand on the ground plane');
  assert.ok(scene.bounds.maxZ > 20, 'model should extend upward');
  assert.ok(scene.bounds.maxX > 0 && scene.bounds.minX < 0, 'model should be centered on X');

  const head = scene.nodes.find((node) => node.name === 'Head');
  const eye = scene.nodes.find((node) => node.name === 'Left Eye');
  assert.ok(head && eye, 'Head and eye nodes should exist');
  assert.ok(eye.world[13] > head.world[13], 'eyes should face the camera');
  assert.ok(eye.world[14] > head.world[14], 'eyes should sit above the head center');

  const canvas = createCanvas();

  global.window = {
    devicePixelRatio: 2,
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener: function () {},
    removeEventListener: function () {}
  };
  global.document = {
    querySelector: function (selector) {
      return selector === '#stage' ? canvas : null;
    }
  };
  global.requestAnimationFrame = function (callback) {
    callback();
    return 1;
  };
  global.cancelAnimationFrame = function () {};
  global.ResizeObserver = function () {
    return {
      observe: function () {},
      disconnect: function () {}
    };
  };
  global.fetch = function () {
    return Promise.resolve({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: function () { return Promise.resolve(modelText); }
    });
  };

  const controller = await StickStudio.mount('#stage', {
    model: 'assets/Stickman.miobject',
    style: { colorMode: 'studio' }
  });

  assert.strictEqual(controller.ready, true);
  assert.ok(controller.renderer, 'renderer should be created');
  assert.strictEqual(canvas.width, 2560);
  assert.strictEqual(canvas.height, 1600);

  controller.setColorMode('model');
  assert.strictEqual(controller.style.colorMode, 'model');
  controller.fit();

  console.log('Smoke test passed: parsed ' + scene.nodes.length + ' nodes, rendered ' + canvas.width + 'x' + canvas.height + ' backing store.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
