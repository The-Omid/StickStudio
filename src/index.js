'use strict';

const math = require('./math');
const miobject = require('./miobject');
const style = require('./style');
const renderer = require('./renderer');
const studio = require('./studio');
const video = require('./video/browser-api');

module.exports = {
  math: math,
  miobject: miobject,
  style: style,
  renderer: renderer,
  studio: studio,
  video: video,

  parseMiobject: miobject.parseMiobject,
  createScene: miobject.createScene,
  createStyle: style.createStyle,
  createRenderer: renderer.createRenderer,
  mount: studio.mount,
  load: studio.load
};
