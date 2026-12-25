'use strict';

const { parseMiobject, createScene } = require('./miobject');
const { createRenderer } = require('./renderer');
const { createStyle } = require('./style');

function fetchModel(url) {
  if (typeof fetch !== 'function') {
    return Promise.reject(new Error('fetch is not available in this environment'));
  }

  return fetch(url).then((response) => {
    if (!response.ok) {
      throw new Error('Failed to load model: ' + response.status + ' ' + response.statusText);
    }
    return response.text();
  });
}

function mount(target, options) {
  const settings = options || {};
  const canvas = typeof target === 'string' ? document.querySelector(target) : target;

  if (!canvas) {
    return Promise.reject(new Error('mount: canvas target not found'));
  }

  const url = settings.model || settings.url || 'assets/Stickman.miobject';
  const style = createStyle(settings.style);

  const controller = {
    canvas: canvas,
    url: url,
    style: style,
    model: null,
    scene: null,
    renderer: null,
    ready: false,
    setStyle: function (overrides) {
      Object.assign(controller.style, overrides || {});
      if (controller.renderer) {
        controller.renderer.setStyle(controller.style);
      }
      return controller;
    },
    fit: function () {
      if (controller.renderer) {
        controller.renderer.resize();
        controller.renderer.render();
      }
      return controller;
    },
    setColorMode: function (mode) {
      return controller.setStyle({ colorMode: mode });
    }
  };

  if (settings.onStatus) settings.onStatus('loading');

  return fetchModel(url)
    .then((text) => {
      const model = parseMiobject(text);
      const scene = createScene(model, { frame: settings.frame });
      const renderer = createRenderer(canvas, scene, { style: controller.style });

      controller.model = model;
      controller.scene = scene;
      controller.renderer = renderer;
      controller.ready = true;

      renderer.render();

      if (settings.onStatus) settings.onStatus('ready');
      if (settings.onReady) settings.onReady(controller);

      return controller;
    })
    .catch((error) => {
      if (settings.onStatus) settings.onStatus('error', error);
      if (settings.onError) settings.onError(error);
      throw error;
    });
}

function load(url, options) {
  const settings = options || {};
  return fetchModel(url).then((text) => {
    const model = parseMiobject(text);
    const scene = createScene(model, { frame: settings.frame });
    return {
      model: model,
      scene: scene
    };
  });
}

module.exports = {
  fetchModel,
  mount,
  load
};
