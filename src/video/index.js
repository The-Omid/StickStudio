'use strict';

const browser = require('./browser-api');
const studio = require('./studio-core');
const diagnostics = require('./diagnostics');
const briefLib = require('./brief');

module.exports = Object.assign({}, browser, {
  studio,
  brief: briefLib,
  doctor: diagnostics.doctor,
  create: studio.create,
  answer: studio.answer,
  confirmBrief: studio.confirmBrief,
  plan: studio.planProject,
  preview: studio.preview,
  render: studio.render,
  status: studio.status,
  list: studio.list
});
