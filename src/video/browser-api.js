'use strict';

const util = require('./util');
const i18n = require('./i18n');
const text = require('./text');
const theme = require('./theme');
const schema = require('./schema');
const timing = require('./timing');
const continuity = require('./continuity');
const validate = require('./validate');
const planner = require('./planner');
const story = require('./story');
const context = { parse: require('./context/parse'), normalize: require('./context/normalize'), coverage: require('./context/coverage'), signals: require('./context/signals') };
const registry = {
  actions: require('./registry/actions'), props: require('./registry/props'), archetypes: require('./registry/archetypes'),
  styles: require('./registry/styles'), providers: require('./registry/providers'), templates: require('./registry/templates')
};
const rig = {
  ik: require('./rig/ik'), skeleton: require('./rig/skeleton'), constraints: require('./rig/constraints'), contacts: require('./rig/contacts'),
  gait: require('./rig/gait'), pose: require('./rig/pose'), character: require('./rig/character'), expressions: require('./rig/expressions'), actor: require('./rig/actor'), cast: require('./rig/cast')
};
const draw = {
  canvas: require('./draw/canvas'), primitives: require('./draw/primitives'), vector: require('./draw/vector'), camera: require('./draw/camera'),
  captions: require('./draw/captions'), presentation: require('./draw/presentation'), emblem: require('./draw/emblem'), effects: require('./draw/effects'),
  bubbles: require('./draw/bubbles'), image: require('./draw/image')
};
const scene = { dsl: require('./scene/dsl'), compile: require('./scene/compile'), graph: require('./scene/graph'), transition: require('./scene/transition') };
const review = { metrics: require('./review/metrics'), frameMetrics: require('./review/frame-metrics'), direction: require('./review/direction'), sanitizeText: require('./review/sanitize-text'), describe: require('./review/describe-scene'), contentChecks: require('./review/content-checks') };
const frame = require('./render/frame');
const bidi = require('./bidi');
const layout = require('./layout');
const cameraPlan = require('./camera-plan');
const modes = require('./modes');
const locations = require('./locations');
const composer = require('./composer');
const narration = require('./narration');
const wizard = { questions: require('./wizard/questions') };
const cast = require('./rig/cast');
const moods = require('./moods');
const storyShapes = require('./story-shapes');
const licenses = require('./licenses');

module.exports = {
  version: '2.0.0',
  util, i18n, text, theme, schema, timing, continuity, validate, planner, story, context, registry, rig, draw, scene, review, wizard,
  bidi, layout, cameraPlan, modes, locations, composer, narration, cast, moods, storyShapes, licenses,
  render: { frame, evaluateCamera: draw.camera.evaluateCamera, renderSceneFrame: frame.renderSceneFrame, drawStaticBackdrop: frame.drawStaticBackdrop },
  compileScene: scene.compile.compileScene,
  compileScenes: scene.compile.compileScenes
};
