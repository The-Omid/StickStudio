'use strict';

const base = require('./src');
const core = require('./src/video/studio-core');
const video = require('./src/video/browser-api');
const diag = require('./src/video/diagnostics');

const studio = Object.assign({}, base.studio, core, {
  parseContextGuide: video.context.parse.parseContextGuide,
  validateContextGuide: video.context.parse.validateContextGuide,
  doctor: diag.doctor
});

module.exports = Object.assign({}, base, {
  version: '2.0.0',
  studio,
  video,
  themes: video.theme,
  parseContextGuide: video.context.parse.parseContextGuide,
  validateContextGuide: video.context.parse.validateContextGuide,
  doctor: diag.doctor,
  doctorInfo: diag.doctor
});
