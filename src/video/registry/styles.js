'use strict';

const theme = require('../theme');
const providers = require('./providers');

const rendererBackends = providers.createRegistry('renderer');

function register(id, def) {
  const t = theme.register(id, def);
  return t;
}

function get(id) {
  return theme.get(id);
}

function list() {
  return theme.list();
}

function has(id) {
  return theme.has(id);
}

function registerRenderer(id, def) {
  return rendererBackends.register(id, def);
}

module.exports = { register, get, list, has, registerRenderer, rendererBackends, resolveAccent: theme.resolveAccent, palette: theme.palette };
