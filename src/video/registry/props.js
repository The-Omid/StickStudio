'use strict';

const util = require('../util');
const vector = require('../draw/vector');
const emblem = require('../draw/emblem');
const sceneProps = require('../draw/scene-props');

const DEFAULT_PROPS = {
  cake: { emblem: 'cake', w: 240, h: 240, anchors: { hand: [0.5, 0.35] } },
  photo: { emblem: 'photo', w: 220, h: 190, anchors: { hand: [0.5, 0.5] } },
  photos: { emblem: 'photos', w: 260, h: 220, anchors: { hand: [0.5, 0.5] } },
  box: { emblem: 'box', w: 230, h: 210, anchors: { button: [0.5, 0.5], hand: [0.5, 0.3] } },
  button: { emblem: 'button', w: 120, h: 120, anchors: { press: [0.5, 0.5] } },
  brain: { emblem: 'brain', w: 300, h: 260, anchors: { center: [0.5, 0.5] } },
  hippocampus: { emblem: 'hippocampus', w: 300, h: 260, anchors: { center: [0.5, 0.5] } },
  library: { emblem: 'library', w: 340, h: 280, anchors: { center: [0.5, 0.5] } },
  book: { emblem: 'book', w: 160, h: 190, anchors: { hand: [0.5, 0.5] } },
  timeline: { emblem: 'timeline', w: 620, h: 180, anchors: { center: [0.5, 0.55] } },
  hardDrive: { emblem: 'hardDrive', w: 280, h: 200, anchors: { center: [0.5, 0.5] } },
  tree: { emblem: 'tree', w: 280, h: 360, anchors: { ground: [0.5, 0.9] } },
  bird: { emblem: 'bird', w: 180, h: 130, anchors: { center: [0.5, 0.5] } },
  hand: { emblem: 'hand', w: 200, h: 220, anchors: { center: [0.5, 0.5] } },
  mirror: { emblem: 'mirror', w: 260, h: 360, anchors: { center: [0.5, 0.5] } },
  puzzle: { emblem: 'puzzle', w: 190, h: 190, anchors: { center: [0.5, 0.5] } },
  memoryBar: { emblem: 'memoryBar', w: 620, h: 170, anchors: { center: [0.5, 0.5] } },
  key: { emblem: 'key', w: 190, h: 190, anchors: { center: [0.5, 0.5] } },
  lock: { emblem: 'lock', w: 180, h: 200, anchors: { center: [0.5, 0.5] } },
  lightbulb: { emblem: 'lightbulb', w: 190, h: 210, anchors: { center: [0.5, 0.5] } },
  clock: { emblem: 'clock', w: 190, h: 190, anchors: { center: [0.5, 0.5] } },
  heart: { emblem: 'heart', w: 180, h: 180, anchors: { center: [0.5, 0.5] } },
  star: { emblem: 'star', w: 160, h: 160, anchors: { center: [0.5, 0.5] } },
  target: { emblem: 'target', w: 190, h: 190, anchors: { center: [0.5, 0.5] } },
  chart: { emblem: 'chart', w: 230, h: 200, anchors: { center: [0.5, 0.5] } },
  plant: { emblem: 'plant', w: 200, h: 250, anchors: { center: [0.5, 0.5] } },
  phone: { emblem: 'phone', w: 130, h: 220, anchors: { center: [0.5, 0.5], hand: [0.5, 0.82] }, grip: [0.5, 0.82], holdUpright: true, holdTilt: -0.08 },
  door: { emblem: 'door', w: 180, h: 280, anchors: { handle: [0.64, 0.52] } },
  window: { emblem: 'window', w: 260, h: 240, anchors: { center: [0.5, 0.5] } },
  lamp: { emblem: 'lamp', w: 180, h: 260, anchors: { center: [0.5, 0.5] } },
  desk: { emblem: 'desk', w: 320, h: 200, anchors: { center: [0.5, 0.4] } },
  paper: { emblem: 'paper', w: 150, h: 190, anchors: { center: [0.5, 0.5] } },
  car: { draw: sceneProps.DRAWERS.car, w: 520, h: 250, anchors: { center: [0.5, 0.55], roof: [0.5, 0.22], top: [0.5, 0.22], hand: [0.55, 0.5] } },
  house: { emblem: 'house', w: 260, h: 260, anchors: { center: [0.5, 0.5] } },
  cloud: { emblem: 'cloud', w: 260, h: 170, anchors: { center: [0.5, 0.5] } },
  arrow: { emblem: 'arrow', w: 150, h: 100, anchors: { center: [0.5, 0.5] } },
  cross: { emblem: 'cross', w: 130, h: 130, anchors: { center: [0.5, 0.5] } },
  check: { emblem: 'check', w: 130, h: 130, anchors: { center: [0.5, 0.5] } },
  orb: { emblem: 'orb', w: 180, h: 180, anchors: { center: [0.5, 0.5] } },
  bench: { emblem: 'bench', w: 360, h: 180, anchors: { center: [0.5, 0.3] } },
  lampPost: { emblem: 'lampPost', w: 160, h: 430, anchors: { center: [0.5, 0.15] } },
  streetLamp: { emblem: 'lampPost', w: 160, h: 430, anchors: { center: [0.5, 0.15] } },
  monitor: { emblem: 'monitor', w: 250, h: 220, anchors: { center: [0.5, 0.5] } },
  laptop: { emblem: 'laptop', w: 220, h: 180, anchors: { center: [0.5, 0.5] } },
  keyboard: { emblem: 'keyboard', w: 220, h: 110, anchors: { center: [0.5, 0.5] } },
  chair: { emblem: 'chair', w: 180, h: 240, anchors: { center: [0.5, 0.5] } },
  table: { emblem: 'table', w: 340, h: 190, anchors: { center: [0.5, 0.35] } },
  sofa: { emblem: 'sofa', w: 360, h: 200, anchors: { center: [0.5, 0.5] } },
  bed: { emblem: 'bed', w: 380, h: 220, anchors: { center: [0.5, 0.5] } },
  whiteboard: { emblem: 'whiteboard', w: 360, h: 240, anchors: { center: [0.5, 0.5] } },
  cup: { emblem: 'cup', w: 100, h: 120, anchors: { hand: [0.5, 0.5] } },
  ball: { emblem: 'ball', w: 120, h: 120, anchors: { center: [0.5, 0.5] } },
  mountain: { emblem: 'mountain', w: 440, h: 300, anchors: { center: [0.5, 0.5] } },
  sun: { emblem: 'sun', w: 240, h: 240, anchors: { center: [0.5, 0.5] } },
  moon: { emblem: 'moon', w: 220, h: 220, anchors: { center: [0.5, 0.5] } },
  building: { emblem: 'building', w: 280, h: 400, anchors: { center: [0.5, 0.5] } },
  sign: { emblem: 'sign', w: 300, h: 180, anchors: { center: [0.5, 0.5] } },
  guitar: { emblem: 'guitar', w: 190, h: 260, anchors: { hand: [0.5, 0.5] } },
  microphone: { emblem: 'microphone', w: 130, h: 240, anchors: { hand: [0.5, 0.5] } },
  trophy: { emblem: 'trophy', w: 170, h: 220, anchors: { center: [0.5, 0.5] } },
  flag: { emblem: 'flag', w: 200, h: 240, anchors: { center: [0.5, 0.5] } },
  umbrella: { emblem: 'umbrella', w: 240, h: 240, anchors: { hand: [0.5, 0.7] } },
  backpack: { emblem: 'backpack', w: 160, h: 200, anchors: { hand: [0.5, 0.4] } },
  freezer: { draw: sceneProps.DRAWERS.freezer, w: 430, h: 540, anchors: { door: [0.5, 0.5], handle: [0.78, 0.48], hand: [0.6, 0.42], center: [0.5, 0.5] } },
  freezerDoor: { draw: sceneProps.DRAWERS.freezer, w: 430, h: 540, anchors: { door: [0.5, 0.5], handle: [0.78, 0.48], hand: [0.6, 0.42], center: [0.5, 0.5] } },
  slidingDoor: { draw: sceneProps.DRAWERS.slidingDoor, w: 380, h: 400, anchors: { hand: [0.5, 0.42], center: [0.5, 0.5] } },
  shoppingCart: { draw: sceneProps.DRAWERS.shoppingCart, w: 340, h: 300, anchors: { handle: [0.92, 0.14], hand: [0.08, 0.28], center: [0.5, 0.5] } },
  cart: { draw: sceneProps.DRAWERS.shoppingCart, w: 340, h: 300, anchors: { handle: [0.92, 0.14], hand: [0.08, 0.28], center: [0.5, 0.5] } },
  can: { draw: sceneProps.DRAWERS.can, w: 110, h: 145, anchors: { center: [0.5, 0.5] }, grip: [0.5, 0.5], holdUpright: true, holdTilt: 0 },
  shelf: { draw: sceneProps.DRAWERS.shelf, w: 360, h: 520, anchors: { center: [0.5, 0.5] }, surfaces: { rows: [0.24, 0.44, 0.64, 0.84], cols: 5, colStart: 0.15, colStep: 0.17 } },
  checkoutCounter: { draw: sceneProps.DRAWERS.checkoutCounter, w: 480, h: 230, anchors: { hand: [0.5, 0.35], center: [0.5, 0.45] } },
  phoneMessage: { draw: sceneProps.DRAWERS.phoneMessage, w: 320, h: 520, anchors: { center: [0.5, 0.5] } },
  calendar: { draw: sceneProps.DRAWERS.calendar, w: 300, h: 380, anchors: { center: [0.5, 0.5] } },
  baseballBat: { draw: sceneProps.DRAWERS.baseballBat, w: 140, h: 340, anchors: { hand: [0.5, 0.86], center: [0.5, 0.5] }, grip: [0.5, 0.86], forward: [0, -1], aim: 'forearm' },
  trafficLight: { draw: sceneProps.DRAWERS.trafficLight, w: 200, h: 430, anchors: { center: [0.5, 0.5] } },
  tv: { draw: sceneProps.DRAWERS.tv, w: 360, h: 250, anchors: { center: [0.5, 0.45] } },
  glassPanel: { draw: sceneProps.DRAWERS.glassPanel, w: 400, h: 480, anchors: { center: [0.5, 0.5] } },
  shadowFigure: { draw: sceneProps.DRAWERS.shadowFigure, w: 460, h: 560, anchors: { center: [0.5, 0.5] } },
  roomDoor: { draw: sceneProps.DRAWERS.roomDoor, w: 200, h: 320, anchors: { hand: [0.78, 0.48], center: [0.5, 0.5] } },
  shoppingBag: { draw: sceneProps.DRAWERS.shoppingBag, w: 170, h: 230, anchors: { center: [0.5, 0.5], hand: [0.5, 0.18] }, grip: [0.5, 0.18], holdUpright: true, holdTilt: 0 },
  remote: { draw: sceneProps.DRAWERS.remote, w: 96, h: 210, anchors: { center: [0.5, 0.5], hand: [0.5, 0.62] }, grip: [0.5, 0.62], holdUpright: true, holdTilt: -0.08 },
  flashlight: { draw: sceneProps.DRAWERS.flashlight, w: 230, h: 90, anchors: { center: [0.5, 0.5], hand: [0.28, 0.5] }, grip: [0.28, 0.5], forward: [1, 0], aim: 'forearm' },
  shoppingBasket: { draw: sceneProps.DRAWERS.shoppingBasket, w: 170, h: 135, anchors: { center: [0.5, 0.5], hand: [0.5, 0.08] }, grip: [0.5, 0.08], holdUpright: true, holdTilt: 0 }
};

const ALIASES = {
  birthdayCake: 'cake', birthday: 'cake', photographs: 'photos', familyPhotos: 'photos', cake3: 'cake',
  memoryBox: 'box', toy: 'box', roomBox: 'box', hippocampusRegion: 'hippocampus', books: 'book',
  shelves: 'library', bookshelf: 'library', park: 'tree', fatherHand: 'hand', puzzlePieces: 'puzzle',
  puzzlePiece: 'puzzle', memory: 'brain', harddrive: 'hardDrive', drive: 'hardDrive',
  light: 'lightbulb', idea: 'lightbulb', success: 'check', failure: 'cross', person: 'orb',
  houseHome: 'house', home: 'house', papers: 'paper', photoStack: 'photos',
  parkBench: 'bench', lamp: 'lampPost', lamp_post: 'lampPost', streetlamp: 'streetLamp',
  computer: 'monitor', screen: 'monitor', pc: 'monitor', desk: 'table', computerDesk: 'table',
  coffee: 'cup', mug: 'cup', tea: 'cup', sofaCouch: 'sofa', couch: 'sofa', board: 'whiteboard',
  chalkboard: 'whiteboard', mic: 'microphone', schoolBag: 'backpack', buildings: 'building',
  streetSign: 'sign', guitarAcoustic: 'guitar', football: 'ball', soccer: 'ball',
  storeShelf: 'shelf', shelfUnit: 'shelf', displayShelf: 'shelf', message: 'phoneMessage', phoneScreen: 'phoneMessage', phoneText: 'phoneMessage',
  textPhone: 'phoneMessage', bat: 'baseballBat', metalBat: 'baseballBat', freezerUnit: 'freezer', iceFreezer: 'freezer',
  automaticDoor: 'slidingDoor', glassDoor: 'slidingDoor', entranceDoor: 'slidingDoor', glass: 'glassPanel',
  checkout: 'checkoutCounter', till: 'checkoutCounter', calendarWall: 'calendar', wallCalendar: 'calendar',
  television: 'tv', telly: 'tv', signalLight: 'trafficLight', stoplight: 'trafficLight', groceryCart: 'cart', shoppingBasket: 'cart',
  silhouette: 'shadowFigure', shadowman: 'shadowFigure', darkShadow: 'shadowFigure',
  apartmentDoor: 'roomDoor', frontDoor: 'roomDoor', houseDoor: 'roomDoor', bag: 'shoppingBag', groceryBag: 'shoppingBag', tvRemote: 'remote', controller: 'remote', torch: 'flashlight', basket: 'shoppingBasket', handBasket: 'shoppingBasket'
};

const defs = {};
for (const id of Object.keys(DEFAULT_PROPS)) defs[id] = Object.assign({ id }, DEFAULT_PROPS[id]);

function register(id, def) {
  if (!id || typeof id !== 'string') throw new Error('props.register: id required');
  if (!def || typeof def !== 'object') throw new Error('props.register: def required');
  if (def.vector) {
    const check = vector.validateVector(def.vector);
    if (!check.ok) throw new Error('props.register: invalid vector for ' + id + ': ' + check.errors[0].message);
  }
  if (!def.vector && def.emblem !== undefined && !emblem.hasEmblem(def.emblem)) {
    throw new Error('props.register: unknown emblem ' + def.emblem);
  }
  defs[id] = Object.assign({ w: 200, h: 200, anchors: { center: [0.5, 0.5] } }, def, { id });
  return defs[id];
}

function resolveKind(kind) {
  if (defs[kind]) return kind;
  if (ALIASES[kind] && defs[ALIASES[kind]]) return ALIASES[kind];
  const text = String(kind || '').toLowerCase();
  if (text) {
    for (const key of Object.keys(ALIASES)) {
      if (text.includes(key.toLowerCase()) && defs[ALIASES[key]]) return ALIASES[key];
    }
    for (const key of Object.keys(defs)) {
      if (text.includes(key.toLowerCase())) return key;
    }
  }
  return 'orb';
}

function get(kind) {
  return defs[resolveKind(kind)] || defs.orb;
}

function list() {
  return Object.keys(defs).sort();
}

function anchor(prop, name) {
  const def = get(prop && prop.kind);
  const anchors = def.anchors || {};
  const fallbackNames = name === 'hand' ? ['handle', 'press', 'button', 'center'] : (name === 'handle' ? ['hand', 'center'] : ['center']);
  let local = anchors[name];
  if (!local) for (const alt of fallbackNames) if (anchors[alt]) { local = anchors[alt]; break; }
  if (!local) local = [0.5, 0.5];
  const scale = (prop && prop.scale) || 1;
  const w = ((prop && prop.w) || def.w) * scale;
  const h = ((prop && prop.h) || def.h) * scale;
  return {
    x: (prop ? prop.x : 0) - w / 2 + local[0] * w,
    y: (prop ? prop.y : 0) - h / 2 + local[1] * h
  };
}

function drawProp(ctx, prop, theme, time, options) {
  const opts = options || {};
  const def = get(prop && prop.kind);
  const scale = (prop && prop.scale) || 1;
  const w = (prop && prop.w) || def.w * scale;
  const h = (prop && prop.h) || def.h * scale;
  const x = prop.x - w / 2;
  const y = prop.y - h / 2;
  const bbox = { x, y, w, h };
  if (prop.vector) {
    const check = vector.validateVector(prop.vector);
    if (check.ok) {
      vector.drawVector(ctx, prop.vector, bbox, { t: opts.t === undefined ? 1 : opts.t, theme, accent: opts.accent || theme.palette.accent1 });
      return;
    }
  }
  if (typeof def.draw === 'function') {
    def.draw(ctx, bbox, theme, time, opts);
    return;
  }
  emblem.drawEmblem(ctx, def.emblem || 'orb', bbox, theme, {
    t: opts.t, lit: opts.lit, crossed: opts.crossed, hippocampus: opts.hippocampus,
    values: opts.values, labels: opts.labels, nodes: opts.nodes, color: opts.color,
    accent: opts.accent, ink: opts.ink, body: opts.body, muted: opts.muted, surface: opts.surface
  });
}

function semanticEmblem(keywords) {
  const text = Array.isArray(keywords) ? keywords.join(' ').toLowerCase() : String(keywords || '').toLowerCase();
  const map = [
    ['cake', ['birthday', 'cake']], ['photos', ['photo', 'picture', 'photograph']],
    ['box', ['box', 'button', 'toy']], ['brain', ['brain', 'hippocampus', 'memory']],
    ['library', ['library', 'shelf', 'book', 'catalog']], ['timeline', ['timeline', 'years', 'time']],
    ['hardDrive', ['hard drive', 'drive', 'storage', 'disk']], ['tree', ['park', 'tree', 'nature']],
    ['bird', ['bird', 'sound']], ['hand', ['hand', 'parent', 'father', 'touch']],
    ['mirror', ['mirror', 'reflection', 'self']], ['puzzle', ['puzzle', 'piece', 'connect']],
    ['key', ['key', 'unlock', 'language']], ['lightbulb', ['idea', 'insight', 'learn', 'habit', 'focus']],
    ['chart', ['data', 'growth', 'statistic', 'progress']], ['target', ['goal', 'target', 'focus']],
    ['clock', ['time', 'clock', 'routine', 'habit']], ['heart', ['love', 'emotion', 'feeling', 'care']],
    ['house', ['home', 'house', 'family']], ['door', ['door', 'choice', 'opportunity']],
    ['star', ['dream', 'star', 'success', 'excellence']], ['plant', ['grow', 'plant', 'seed', 'habit']],
    ['bench', ['bench', 'park bench']], ['lampPost', ['lamp post', 'street lamp', 'streetlamp', 'lantern']],
    ['monitor', ['computer', 'monitor', 'screen', 'workstation', 'desk']], ['laptop', ['laptop', 'notebook computer']],
    ['cup', ['coffee', 'tea', 'cup', 'mug']], ['chair', ['chair', 'seat']], ['table', ['table', 'desk']],
    ['sofa', ['sofa', 'couch', 'living room']], ['bed', ['bed', 'bedroom', 'sleep']],
    ['whiteboard', ['whiteboard', 'board', 'classroom']], ['ball', ['ball', 'football', 'soccer', 'sport']],
    ['mountain', ['mountain', 'hike', 'peak']], ['sun', ['sun', 'sunny', 'morning']], ['moon', ['moon', 'night']],
    ['building', ['building', 'city', 'street', 'office']], ['sign', ['sign', 'signpost', 'direction']],
    ['guitar', ['guitar', 'music']], ['microphone', ['microphone', 'sing', 'podcast']],
    ['trophy', ['trophy', 'win', 'award']], ['flag', ['flag', 'goal', 'finish']], ['umbrella', ['umbrella', 'rain']],
    ['backpack', ['backpack', 'bag', 'school']], ['phone', ['phone', 'call', 'mobile']],
    ['freezer', ['freezer', 'frozen', 'frost']], ['shoppingCart', ['shopping cart', 'cart', 'trolley']],
    ['shelf', ['shelf', 'aisle', 'supermarket']], ['calendar', ['calendar', 'days', 'date']],
    ['baseballBat', ['bat', 'baseball']], ['checkoutCounter', ['checkout', 'counter', 'register']],
    ['slidingDoor', ['automatic door', 'sliding door', 'entrance']], ['trafficLight', ['traffic light', 'signal', 'crosswalk']],
    ['tv', ['tv', 'television', 'screen']], ['can', ['can', 'tin', 'soup']], ['phoneMessage', ['message', 'text', 'phone screen']],
    ['car', ['car', 'vehicle', 'sedan']], ['flashlight', ['flashlight', 'torch', 'beam']], ['remote', ['remote', 'controller']], ['shoppingBasket', ['basket', 'shopping basket']]
  ];
  for (const [kind, terms] of map) if (terms.some((t) => text.includes(t))) return kind;
  return 'orb';
}

module.exports = { register, get, list, anchor, drawProp, resolveKind, semanticEmblem, ALIASES, DEFAULT_PROPS };
