'use strict';

function createRegistry(kind) {
  const defs = {};
  function register(id, def) {
    if (!id || typeof id !== 'string') throw new Error(kind + '.register: id required');
    if (!def || typeof def !== 'object') throw new Error(kind + '.register: object definition required');
    defs[id] = Object.assign({ id }, def);
    return defs[id];
  }
  function get(id) {
    return defs[id] || null;
  }
  function has(id) {
    return Boolean(defs[id]);
  }
  function list() {
    return Object.keys(defs).sort();
  }
  return { kind, register, get, has, list };
}

const llmProviders = createRegistry('llm');
const rendererBackends = createRegistry('renderer');

llmProviders.register('mock', {
  description: 'Deterministic offline planner; no network, no API key.',
  create: function () { return require('../wizard/mock-provider'); }
});

llmProviders.register('openai-compatible', {
  description: 'Text-only OpenAI-compatible chat completions adapter via env config.',
  create: function (options) { return require('../wizard/llm').createProvider(options); }
});

rendererBackends.register('node-canvas', {
  description: 'Offscreen 1920x1080 Canvas2D frames + ffmpeg libx264 silent MP4.',
  create: function (options) { return require('../render/node').createRenderer(options); }
});

rendererBackends.register('browser-canvas', {
  description: 'Browser Canvas2D preview using the same renderFrame function.',
  create: function () { return { name: 'browser-canvas' }; }
});

module.exports = { createRegistry, llmProviders, rendererBackends };
